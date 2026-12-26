import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_CELESTIAL_FLARE_KEY,
  SKILL_CELESTIAL_FROST_BURST_KEY,
  SKILL_CELESTIAL_METEOR_KEY,
  SKILL_CELESTIAL_NEBULA_BURST_KEY,
  SKILL_CELESTIAL_PETAL_BURST_KEY,
  SKILL_CELESTIAL_PETAL_KEY,
  SKILL_CELESTIAL_SPARK_KEY
} from "../../textures";
import { isBossFightable, isCircleHittingBoss, isCircleHittingEnemy } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type CelestialVariant = "normal" | "crystal" | "memoryRain" | "fadingTears";
type ImpactStyle = "flare" | "nebula" | "frost" | "petal";

interface CelestialDropSlot {
  active: boolean;
  meteorObj: Phaser.GameObjects.Image;
  startX: number;
  startY: number;
  tx: number;
  ty: number;
  elapsedMs: number;
  fallMs: number;
  blastRadius: number;
  damageMul: number;
  color: number;
  variant: CelestialVariant;
}

interface PendingCelestialBatch {
  active: boolean;
  delayLeftMs: number;
  count: number;
  fallMs: number;
  blastRadius: number;
  damageMul: number;
  variant: CelestialVariant;
}

interface CelestialImpactSlot {
  active: boolean;
  obj: Phaser.GameObjects.Image;
  style: ImpactStyle;
  elapsedMs: number;
  durationMs: number;
  baseScaleX: number;
  baseScaleY: number;
  baseAlpha: number;
  rotSpeed: number;
}

interface CelestialShardSlot {
  active: boolean;
  obj: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  elapsedMs: number;
  lifeMs: number;
  scale: number;
  rotSpeed: number;
  drag: number;
}

// Thiên Thể (Lv1–7): vệt rơi thanh mảnh như giọt mưa phát sáng (không vẽ dấu sắp rơi).
// Khi chạm đích tạo hiệu ứng thiên văn mềm mại (0 hình tròn cứng, 0 đa giác thô):
// Thường (loang tinh vân + lóe tinh quang + bụi sao), Tinh Thể (hoa sương băng + lóe trắng),
// Mưa Kí Ức (đóa hoa ánh sáng kiểu Cyrene HSR + tinh vân + cánh hoa), Lệ Tàn (vệt sao kéo dài + tinh vân hổ phách).
export class CelestialBodySkill implements SkillBehavior {
  private readonly drops: CelestialDropSlot[] = [];
  private readonly pending: PendingCelestialBatch[] = [];
  private readonly impacts: CelestialImpactSlot[] = [];
  private readonly shards: CelestialShardSlot[] = [];
  private memoryColorIdx = 0;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;

    for (let i = 0; i < cfg.DROP_POOL_SIZE; i++) {
      const meteorObj = rt.scene.add
        .image(0, 0, SKILL_CELESTIAL_METEOR_KEY)
        .setOrigin(0.5, 0.9)
        .setDepth(8.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.drops.push({
        active: false,
        meteorObj,
        startX: 0,
        startY: 0,
        tx: 0,
        ty: 0,
        elapsedMs: 0,
        fallMs: cfg.FALL_DELAY_MS,
        blastRadius: cfg.BASE_EXPLOSION_RADIUS_PX,
        damageMul: 1,
        color: cfg.BASE_COLOR,
        variant: "normal"
      });
    }

    for (let i = 0; i < cfg.PENDING_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        count: 1,
        fallMs: cfg.FALL_DELAY_MS,
        blastRadius: cfg.BASE_EXPLOSION_RADIUS_PX,
        damageMul: 1,
        variant: "normal"
      });
    }

    for (let i = 0; i < cfg.IMPACT_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_CELESTIAL_FLARE_KEY)
        .setDepth(8.2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.impacts.push({
        active: false,
        obj,
        style: "flare",
        elapsedMs: 0,
        durationMs: cfg.IMPACT_MS,
        baseScaleX: 1,
        baseScaleY: 1,
        baseAlpha: 0.9,
        rotSpeed: 0
      });
    }

    for (let i = 0; i < cfg.SHARD_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_CELESTIAL_SPARK_KEY)
        .setDepth(8.4)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.shards.push({
        active: false,
        obj,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        elapsedMs: 0,
        lifeMs: cfg.SHARD_LIFE_MS,
        scale: 1,
        rotSpeed: 0,
        drag: 3.2
      });
    }
  }

  isBusy(): boolean {
    for (const item of this.pending) {
      if (item.active) return true;
    }
    return false;
  }

  reset(): void {
    this.memoryColorIdx = 0;
    for (const drop of this.drops) {
      drop.active = false;
      drop.meteorObj.setVisible(false);
    }
    for (const item of this.pending) {
      item.active = false;
    }
    for (const impact of this.impacts) {
      impact.active = false;
      impact.obj.setVisible(false);
    }
    for (const shard of this.shards) {
      shard.active = false;
      shard.obj.setVisible(false);
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;
    const isCrystal = stats.attrs.has("crystal");
    const isMemoryRain = stats.attrs.has("memoryRain");
    const isFadingTears = stats.attrs.has("fadingTears");

    const variant: CelestialVariant = isMemoryRain
      ? "memoryRain"
      : isFadingTears
        ? "fadingTears"
        : isCrystal
          ? "crystal"
          : "normal";

    const fallMs = isMemoryRain ? cfg.MEMORY_FALL_DELAY_MS : cfg.FALL_DELAY_MS;
    const baseRadius = cfg.BASE_EXPLOSION_RADIUS_PX * stats.rangeMul;

    if (isFadingTears) {
      const batchSize = cfg.FADING_BATCH_SIZE;
      const intervalMs = cfg.BASE_CHAIN_INTERVAL_MS * cfg.FADING_CHAIN_MUL;
      let remaining = stats.quantity;
      let batchIndex = 0;
      while (remaining > 0) {
        const count = Math.min(batchSize, remaining);
        const linearMul = 1 + cfg.FADING_STEP_BONUS * batchIndex;
        const radius = baseRadius * linearMul;
        const damageMul = stats.damageMultiplier * linearMul;
        if (batchIndex === 0) {
          for (let i = 0; i < count; i++) {
            this.spawnDrop(fallMs, radius, damageMul, variant);
          }
        } else {
          this.queueBatch(batchIndex * intervalMs, count, fallMs, radius, damageMul, variant);
        }
        remaining -= count;
        batchIndex += 1;
      }
      return true;
    }

    const intervalMs = isMemoryRain
      ? cfg.BASE_CHAIN_INTERVAL_MS * cfg.MEMORY_CHAIN_MUL
      : cfg.BASE_CHAIN_INTERVAL_MS;
    this.spawnDrop(fallMs, baseRadius, stats.damageMultiplier, variant);
    for (let i = 1; i < stats.quantity; i++) {
      this.queueBatch(i * intervalMs, 1, fallMs, baseRadius, stats.damageMultiplier, variant);
    }
    return true;
  }

  update(dtMs: number): void {
    const dtSec = dtMs / 1000;

    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      for (let i = 0; i < item.count; i++) {
        this.spawnDrop(item.fallMs, item.blastRadius, item.damageMul, item.variant);
      }
    }

    for (const drop of this.drops) {
      if (!drop.active) continue;
      drop.elapsedMs += dtMs;
      const t = Math.min(1, drop.elapsedMs / Math.max(1, drop.fallMs));
      const eased = drop.variant === "memoryRain" ? t : t * t;

      const x = drop.startX + (drop.tx - drop.startX) * eased;
      const y = drop.startY + (drop.ty - drop.startY) * eased;
      drop.meteorObj.setPosition(x, y);
      drop.meteorObj.setAlpha(t < 0.15 ? (t / 0.15) * 0.94 : 0.94);

      if (t >= 1) {
        drop.active = false;
        drop.meteorObj.setVisible(false);
        this.detonateDrop(drop);
      }
    }

    for (const impact of this.impacts) {
      if (!impact.active) continue;
      impact.elapsedMs += dtMs;
      const t = impact.elapsedMs / Math.max(1, impact.durationMs);
      if (t >= 1) {
        impact.active = false;
        impact.obj.setVisible(false);
        continue;
      }

      const inv = 1 - t;
      const ease = 1 - inv * inv * inv;
      const fade = inv * inv;

      if (impact.style === "flare") {
        const s = 0.42 + 0.72 * ease;
        impact.obj.setScale(impact.baseScaleX * s, impact.baseScaleY * (0.48 + 0.42 * ease));
        impact.obj.setAlpha(impact.baseAlpha * fade);
      } else if (impact.style === "nebula") {
        const s = 0.3 + 0.85 * ease;
        impact.obj.setScale(impact.baseScaleX * s, impact.baseScaleY * s);
        impact.obj.setAlpha(impact.baseAlpha * fade);
      } else if (impact.style === "frost") {
        const s = 0.35 + 0.77 * ease;
        impact.obj.setScale(impact.baseScaleX * s, impact.baseScaleY * s);
        impact.obj.setAlpha(impact.baseAlpha * fade);
      } else {
        const s = 0.32 + 0.82 * ease;
        impact.obj.setScale(impact.baseScaleX * s, impact.baseScaleY * s);
        impact.obj.setAlpha(impact.baseAlpha * fade);
      }
      impact.obj.rotation += impact.rotSpeed * dtSec;
    }

    for (const shard of this.shards) {
      if (!shard.active) continue;
      shard.elapsedMs += dtMs;
      const t = shard.elapsedMs / Math.max(1, shard.lifeMs);
      if (t >= 1) {
        shard.active = false;
        shard.obj.setVisible(false);
        continue;
      }
      const k = Math.exp(-shard.drag * dtSec);
      shard.vx *= k;
      shard.vy *= k;
      shard.x += shard.vx * dtSec;
      shard.y += shard.vy * dtSec;
      shard.obj.setPosition(shard.x, shard.y);
      shard.obj.rotation += shard.rotSpeed * dtSec;
      const inv = 1 - t;
      shard.obj.setScale(shard.scale * (0.55 + 0.45 * inv));
      shard.obj.setAlpha(inv * inv * 0.92);
    }
  }

  private spawnDrop(
    fallMs: number,
    blastRadius: number,
    damageMul: number,
    variant: CelestialVariant
  ): void {
    const cfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;
    let slot: CelestialDropSlot | undefined;
    for (const candidate of this.drops) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const tx = 56 + Math.random() * Math.max(40, w - 112);
    const ty = 72 + Math.random() * Math.max(80, h - 182);
    const startX = tx + cfg.FALL_OFFSET_X;
    const startY = ty - cfg.FALL_OFFSET_Y;

    let color: number;
    if (variant === "memoryRain") {
      color = cfg.MEMORY_COLORS[this.memoryColorIdx++ % cfg.MEMORY_COLORS.length];
    } else if (variant === "crystal") {
      color = cfg.CRYSTAL_COLOR;
    } else if (variant === "fadingTears") {
      color = cfg.FADING_COLOR;
    } else {
      color = cfg.BASE_COLOR;
    }

    slot.active = true;
    slot.startX = startX;
    slot.startY = startY;
    slot.tx = tx;
    slot.ty = ty;
    slot.elapsedMs = 0;
    slot.fallMs = fallMs;
    slot.blastRadius = blastRadius;
    slot.damageMul = damageMul;
    slot.color = color;
    slot.variant = variant;

    const rot = Math.atan2(ty - startY, tx - startX) - Math.PI / 2;
    const sizeFactor = Math.max(0.75, Math.min(1.25, blastRadius / cfg.BASE_EXPLOSION_RADIUS_PX));
    const scaleX = (variant === "memoryRain" ? 1.05 : 0.9) * sizeFactor;
    const scaleY = (variant === "memoryRain" ? 1.25 : 1.1) * sizeFactor;

    if (slot.meteorObj.texture.key !== SKILL_CELESTIAL_METEOR_KEY) {
      slot.meteorObj.setTexture(SKILL_CELESTIAL_METEOR_KEY);
    }
    slot.meteorObj
      .setTint(color)
      .setScale(scaleX, scaleY)
      .setRotation(rot)
      .setPosition(startX, startY)
      .setAlpha(0)
      .setVisible(true);
  }

  private detonateDrop(drop: CelestialDropSlot): void {
    const cfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;
    const { tx, ty, blastRadius, damageMul, color, variant } = drop;
    const radiusScale = Math.max(0.65, blastRadius / cfg.BASE_EXPLOSION_RADIUS_PX);
    const burstScale = (blastRadius * 1.95) / cfg.BURST_TEX_PX;

    if (variant === "crystal") {
      const rot = Math.random() * Math.PI;
      this.spawnImpact(
        tx,
        ty,
        "frost",
        SKILL_CELESTIAL_FROST_BURST_KEY,
        burstScale,
        burstScale,
        color,
        0.92,
        cfg.CRYSTAL_IMPACT_MS,
        rot,
        0.35
      );
      this.spawnImpact(
        tx,
        ty,
        "flare",
        SKILL_CELESTIAL_FLARE_KEY,
        burstScale * 0.92,
        burstScale * 0.92,
        0xe0f2fe,
        0.86,
        Math.round(cfg.CRYSTAL_IMPACT_MS * 0.85),
        rot + Math.PI / 6,
        0.2
      );
      this.spawnShardBurst(tx, ty, 5, SKILL_CELESTIAL_SPARK_KEY, color, radiusScale, 195, 3.0, cfg.SHARD_LIFE_MS);
    } else if (variant === "memoryRain") {
      const baseRot = Math.random() * Math.PI;
      const nebColor = cfg.MEMORY_COLORS[(this.memoryColorIdx + 1) % cfg.MEMORY_COLORS.length];
      this.spawnImpact(
        tx,
        ty,
        "petal",
        SKILL_CELESTIAL_PETAL_BURST_KEY,
        burstScale * 1.05,
        burstScale * 1.05,
        0xf472b6,
        0.92,
        cfg.BLOOM_IMPACT_MS,
        baseRot,
        0.85
      );
      this.spawnImpact(
        tx,
        ty,
        "nebula",
        SKILL_CELESTIAL_NEBULA_BURST_KEY,
        burstScale * 0.92,
        burstScale * 0.92,
        nebColor === 0xf472b6 ? 0x7dd3fc : nebColor,
        0.78,
        Math.round(cfg.BLOOM_IMPACT_MS * 0.95),
        baseRot + Math.PI / 6,
        -0.7
      );
      this.spawnShardBurst(tx, ty, 6, SKILL_CELESTIAL_PETAL_KEY, color, radiusScale * 0.82, 165, 2.2, 440);
    } else if (variant === "fadingTears") {
      const baseRot = Math.random() * Math.PI;
      this.spawnImpact(
        tx,
        ty,
        "nebula",
        SKILL_CELESTIAL_NEBULA_BURST_KEY,
        burstScale * 1.05,
        burstScale * 1.05,
        cfg.FADING_CORE_COLOR,
        0.82,
        cfg.IMPACT_MS,
        baseRot,
        -0.45
      );
      this.spawnImpact(
        tx,
        ty,
        "flare",
        SKILL_CELESTIAL_FLARE_KEY,
        burstScale * 1.25,
        burstScale * 0.85,
        color,
        0.96,
        Math.round(cfg.IMPACT_MS * 0.92),
        baseRot + (Math.random() - 0.5) * 0.35,
        0.25
      );
      this.spawnShardBurst(tx, ty, 6, SKILL_CELESTIAL_SPARK_KEY, cfg.FADING_CORE_COLOR, radiusScale * 1.0, 265, 2.8, cfg.SHARD_LIFE_MS);
    } else {
      const baseRot = Math.random() * Math.PI;
      this.spawnImpact(
        tx,
        ty,
        "nebula",
        SKILL_CELESTIAL_NEBULA_BURST_KEY,
        burstScale,
        burstScale,
        color,
        0.8,
        cfg.IMPACT_MS,
        baseRot,
        0.4
      );
      this.spawnImpact(
        tx,
        ty,
        "flare",
        SKILL_CELESTIAL_FLARE_KEY,
        burstScale * 0.96,
        burstScale * 0.96,
        cfg.BASE_CORE_COLOR,
        0.9,
        Math.round(cfg.IMPACT_MS * 0.88),
        baseRot + Math.PI / 4,
        0.15
      );
      this.spawnShardBurst(tx, ty, 5, SKILL_CELESTIAL_SPARK_KEY, cfg.BASE_CORE_COLOR, radiusScale * 0.88, 190, 3.0, cfg.SHARD_LIFE_MS);
    }

    this.rt.ctx.soundMgr.playSkillCelestial(variant);

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, tx, ty, blastRadius)) continue;
      this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);
      if (variant === "crystal" && enemy.active) {
        this.rt.enemies.applyImmobilize(enemy, cfg.CRYSTAL_IMMOBILIZE_MS);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, tx, ty, blastRadius)) {
        this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
      }
    }
  }

  private spawnImpact(
    x: number,
    y: number,
    style: ImpactStyle,
    texKey: string,
    baseScaleX: number,
    baseScaleY: number,
    tint: number,
    baseAlpha: number,
    durationMs: number,
    rotation: number,
    rotSpeed: number
  ): void {
    let slot: CelestialImpactSlot | undefined;
    let oldest = this.impacts[0];
    for (const candidate of this.impacts) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.style = style;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.baseScaleX = baseScaleX;
    slot.baseScaleY = baseScaleY;
    slot.baseAlpha = baseAlpha;
    slot.rotSpeed = rotSpeed;

    slot.obj
      .setTexture(texKey)
      .setPosition(x, y)
      .setRotation(rotation)
      .setTint(tint)
      .setScale(baseScaleX * 0.32, baseScaleY * 0.32)
      .setAlpha(baseAlpha)
      .setVisible(true);
  }

  private spawnShardBurst(
    x: number,
    y: number,
    count: number,
    texKey: string,
    tint: number,
    scaleMul: number,
    speedMax: number,
    drag: number,
    lifeMs: number
  ): void {
    const cfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;
    const isPetal = texKey === SKILL_CELESTIAL_PETAL_KEY;
    for (let i = 0; i < count; i++) {
      let slot: CelestialShardSlot | undefined;
      let oldest = this.shards[0];
      for (const candidate of this.shards) {
        if (!candidate.active) {
          slot = candidate;
          break;
        }
        if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
      }
      slot ??= oldest;

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.48;
      const speed = speedMax * (0.5 + Math.random() * 0.55);
      const shardTint = isPetal
        ? cfg.MEMORY_COLORS[(this.memoryColorIdx + i) % cfg.MEMORY_COLORS.length]
        : tint;

      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed;
      slot.elapsedMs = 0;
      slot.lifeMs = lifeMs * (0.78 + Math.random() * 0.36);
      slot.scale = (isPetal ? 0.5 : 0.85) * scaleMul * (0.72 + Math.random() * 0.48);
      slot.rotSpeed = isPetal ? (Math.random() < 0.5 ? 2.4 : -2.4) : (Math.random() - 0.5) * 4.2;
      slot.drag = drag;

      slot.obj
        .setTexture(texKey)
        .setPosition(x, y)
        .setRotation(angle + Math.PI / 2)
        .setTint(shardTint)
        .setScale(slot.scale)
        .setAlpha(0.92)
        .setVisible(true);
    }
  }

  private queueBatch(
    delayMs: number,
    count: number,
    fallMs: number,
    blastRadius: number,
    damageMul: number,
    variant: CelestialVariant
  ): void {
    for (const slot of this.pending) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.count = count;
        slot.fallMs = fallMs;
        slot.blastRadius = blastRadius;
        slot.damageMul = damageMul;
        slot.variant = variant;
        return;
      }
    }
  }
}
