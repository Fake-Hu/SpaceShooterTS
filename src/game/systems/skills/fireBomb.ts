import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_FIRE_BOMB_CORROSIVE_KEY,
  SKILL_FIRE_BOMB_FW_CYAN_KEY,
  SKILL_FIRE_BOMB_FW_GOLD_KEY,
  SKILL_FIRE_BOMB_FW_PINK_KEY,
  SKILL_FIRE_BOMB_TEXTURE_KEY,
  SKILL_FIRE_BOMB_THERMO_KEY,
  SKILL_GAS_CLOUD_TEXTURE_KEY,
  SKILL_ZONE_WISP_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import {
  applyAoeDamage,
  collectNearestTargetsInCone,
  createTargetBuffer,
  findFirstCircleHit
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

const FIREWORKS_TEXTURE_KEYS = [
  SKILL_FIRE_BOMB_FW_PINK_KEY,
  SKILL_FIRE_BOMB_FW_GOLD_KEY,
  SKILL_FIRE_BOMB_FW_CYAN_KEY
] as const;

interface BombSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  baseScale: number;
  damageMul: number;
  blastRadius: number;
  hitRadius: number;
  elapsedMs: number;
  canSplit: boolean;
  spawnGas: boolean;
  gasDurationMs: number;
  blastColor: number;
  isThermonuclear: boolean;
}

const GAS_CLOUD_WISP_TINTS = [0xd9f99d, 0x84cc16, 0x22c55e] as const;

interface GasCloudSlot {
  obj: Phaser.GameObjects.Image;
  wisps: Phaser.GameObjects.Image[];
  active: boolean;
  x: number;
  y: number;
  radius: number;
  baseScale: number;
  wispBaseScale: number;
  seed: number;
  pulseMs: number;
  elapsedMs: number;
  durationMs: number;
  tickLeftMs: number;
  tickDamageMul: number;
}

// Bom Lửa (Lv1–7): bắn đạn nổ về phía kẻ địch; hỗ trợ Khí Ăn Mòn (vùng khí độc 3s DoT),
// Bom Nhiệt Hạch (hợp thành 1 bom lớn nhân (1 + 0,15×n) cả sát thương & phạm vi) và Pháo Hoa (tách 3 sau 0,2s).
export class FireBombSkill implements SkillBehavior {
  private readonly trailGraphics: Phaser.GameObjects.Graphics;
  private readonly bombs: BombSlot[] = [];
  private readonly clouds: GasCloudSlot[] = [];
  private readonly targets = createTargetBuffer();
  private readonly tmpHit = this.targets[0];
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawnTrails = false;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    this.trailGraphics = rt.scene.add.graphics().setDepth(4.1).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < cfg.POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_FIRE_BOMB_TEXTURE_KEY)
        .setDepth(5.1)
        .setBlendMode("ADD")
        .setVisible(false);
      this.bombs.push({
        obj,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        speed: 0,
        baseScale: 1,
        damageMul: 1,
        blastRadius: cfg.EXPLOSION_RADIUS_PX,
        hitRadius: cfg.HIT_RADIUS,
        elapsedMs: 0,
        canSplit: false,
        spawnGas: false,
        gasDurationMs: cfg.GAS_BASE_DURATION_MS,
        blastColor: cfg.BASE_COLOR,
        isThermonuclear: false
      });
    }

    for (let i = 0; i < cfg.CLOUD_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_GAS_CLOUD_TEXTURE_KEY)
        .setDepth(3)
        .setBlendMode("ADD")
        .setVisible(false);
      const wisps: Phaser.GameObjects.Image[] = [];
      for (let w = 0; w < GAS_CLOUD_WISP_TINTS.length; w++) {
        wisps.push(
          rt.scene.add
            .image(0, 0, SKILL_ZONE_WISP_KEY)
            .setDepth(3)
            .setBlendMode("ADD")
            .setTint(GAS_CLOUD_WISP_TINTS[w])
            .setVisible(false)
        );
      }
      this.clouds.push({
        obj,
        wisps,
        active: false,
        x: 0,
        y: 0,
        radius: cfg.EXPLOSION_RADIUS_PX,
        baseScale: 1,
        wispBaseScale: 1,
        seed: 0,
        pulseMs: 0,
        elapsedMs: 0,
        durationMs: cfg.GAS_BASE_DURATION_MS,
        tickLeftMs: cfg.GAS_TICK_MS,
        tickDamageMul: 1
      });
    }
  }

  reset(): void {
    for (const bomb of this.bombs) {
      bomb.active = false;
      bomb.obj.setVisible(false);
    }
    for (const cloud of this.clouds) {
      cloud.active = false;
      cloud.pulseMs = 0;
      cloud.obj.setVisible(false);
      for (const wisp of cloud.wisps) {
        wisp.setVisible(false);
      }
    }
    if (this.hasDrawnTrails) {
      this.trailGraphics.clear();
      this.hasDrawnTrails = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const speed = cfg.SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * stats.speedMul;
    const coneRad = Phaser.Math.DegToRad(cfg.TARGET_CONE_DEG);
    const halfConeRad = coneRad / 2;
    const count = collectNearestTargetsInCone(
      this.rt,
      pose.muzzleX,
      pose.muzzleY,
      this.targets,
      -Math.PI / 2,
      coneRad
    );
    const spawnGas = stats.attrs.has("corrosiveGas");
    const gasDurationMs = Math.max(200, cfg.GAS_BASE_DURATION_MS + stats.durationAddSec * 1000);

    if (stats.attrs.has("thermonuclear")) {
      const thermoMul = 1 + cfg.THERMONUCLEAR_PER_QTY * stats.quantity;
      const angle =
        count > 0
          ? Phaser.Math.Clamp(
              Math.atan2(this.targets[0].y - pose.muzzleY, this.targets[0].x - pose.muzzleX),
              -Math.PI / 2 - halfConeRad,
              -Math.PI / 2 + halfConeRad
            )
          : -Math.PI / 2;
      this.spawnBomb(
        pose.muzzleX,
        pose.muzzleY,
        angle,
        speed,
        stats.damageMultiplier * thermoMul,
        cfg.EXPLOSION_RADIUS_PX * stats.rangeMul * thermoMul,
        stats.sizeMul * thermoMul,
        false,
        spawnGas,
        gasDurationMs,
        SKILL_FIRE_BOMB_THERMO_KEY,
        cfg.THERMONUCLEAR_COLOR,
        true
      );
      this.rt.ctx.soundMgr.playSkillFireBombLaunch(true);
      return true;
    }

    const isFireworks = stats.attrs.has("fireworks");
    const blastRadius = cfg.EXPLOSION_RADIUS_PX * stats.rangeMul;
    const bombTexKey = isFireworks
      ? SKILL_FIRE_BOMB_FW_PINK_KEY
      : spawnGas
        ? SKILL_FIRE_BOMB_CORROSIVE_KEY
        : SKILL_FIRE_BOMB_TEXTURE_KEY;
    const bombBlastColor = isFireworks
      ? cfg.FIREWORKS_COLORS[0]
      : spawnGas
        ? cfg.CORROSIVE_COLOR
        : cfg.BASE_COLOR;

    for (let i = 0; i < stats.quantity; i++) {
      let angle: number;
      if (count > 0) {
        const tgt = this.targets[i % count];
        const dup = Math.floor(i / count);
        const spread = dup === 0 ? 0 : ((dup % 2 === 1 ? 1 : -1) * Math.ceil(dup / 2)) * 0.14;
        angle = Phaser.Math.Clamp(
          Math.atan2(tgt.y - pose.muzzleY, tgt.x - pose.muzzleX) + spread,
          -Math.PI / 2 - halfConeRad,
          -Math.PI / 2 + halfConeRad
        );
      } else {
        const ratio = stats.quantity > 1 ? i / (stats.quantity - 1) - 0.5 : 0;
        angle = -Math.PI / 2 + ratio * 0.36;
      }
      this.spawnBomb(
        pose.muzzleX,
        pose.muzzleY,
        angle,
        speed,
        stats.damageMultiplier,
        blastRadius,
        stats.sizeMul,
        isFireworks,
        spawnGas,
        gasDurationMs,
        bombTexKey,
        bombBlastColor,
        false
      );
    }

    this.rt.ctx.soundMgr.playSkillFireBombLaunch(false);
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    const dtSec = dtMs / 1000;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    let drawnTrails = false;
    if (this.hasDrawnTrails) this.trailGraphics.clear();

    for (const bomb of this.bombs) {
      if (!bomb.active) continue;

      bomb.elapsedMs += dtMs;
      bomb.x += bomb.vx * dtSec;
      bomb.y += bomb.vy * dtSec;

      if (bomb.x < -60 || bomb.x > w + 60 || bomb.y < -60 || bomb.y > h + 60) {
        bomb.active = false;
        bomb.obj.setVisible(false);
        continue;
      }

      if (bomb.canSplit && bomb.elapsedMs >= cfg.FIREWORKS_SPLIT_DELAY_MS) {
        const bx = bomb.x;
        const by = bomb.y;
        const baseAngle = bomb.angle;
        const speed = bomb.speed;
        const dmg = bomb.damageMul;
        const rad = bomb.blastRadius;
        const scale = bomb.baseScale;
        const spawnGas = bomb.spawnGas;
        const gasDur = bomb.gasDurationMs;
        bomb.active = false;
        bomb.obj.setVisible(false);

        this.rt.ctx.soundMgr.playSkillBlast("fireworks");
        this.rt.effects.spawnSkillBlast(bx, by, 40, cfg.FIREWORKS_SPLIT_RING_COLOR, 140, 28);
        const spreadRad = Phaser.Math.DegToRad(cfg.FIREWORKS_SPREAD_DEG);
        const subCount = cfg.FIREWORKS_SUB_COUNT;
        for (let s = 0; s < subCount; s++) {
          const offset = subCount > 1 ? (s / (subCount - 1) - 0.5) * spreadRad : 0;
          const subTexKey = FIREWORKS_TEXTURE_KEYS[s % FIREWORKS_TEXTURE_KEYS.length];
          const subColor = cfg.FIREWORKS_COLORS[s % cfg.FIREWORKS_COLORS.length];
          this.spawnBomb(
            bx,
            by,
            baseAngle + offset,
            speed,
            dmg,
            rad,
            scale,
            false,
            spawnGas,
            gasDur,
            subTexKey,
            subColor,
            false
          );
        }
        continue;
      }

      bomb.obj.setPosition(bomb.x, bomb.y);
      bomb.obj.rotation += 4.2 * dtSec;
      bomb.obj.setScale(bomb.baseScale * (1 + 0.06 * Math.sin(bomb.elapsedMs * 0.015)));

      const spd = Math.hypot(bomb.vx, bomb.vy) || 1;
      const tailLen = (bomb.isThermonuclear ? 38 : 26) * bomb.baseScale;
      const tx = bomb.x - (bomb.vx / spd) * tailLen;
      const ty = bomb.y - (bomb.vy / spd) * tailLen;
      this.trailGraphics.lineStyle(9 * bomb.baseScale, bomb.blastColor, 0.24);
      this.trailGraphics.lineBetween(bomb.x, bomb.y, tx, ty);
      this.trailGraphics.lineStyle(3.5 * bomb.baseScale, 0xffffff, 0.5);
      this.trailGraphics.lineBetween(bomb.x, bomb.y, (bomb.x + tx) * 0.5, (bomb.y + ty) * 0.5);
      drawnTrails = true;

      if (findFirstCircleHit(this.rt, bomb.x, bomb.y, bomb.hitRadius, this.tmpHit)) {
        const bx = bomb.x;
        const by = bomb.y;
        const blastRadius = bomb.blastRadius;
        const damageMul = bomb.damageMul;
        const spawnGas = bomb.spawnGas;
        const gasDur = bomb.gasDurationMs;
        const blastColor = bomb.blastColor;
        const isThermo = bomb.isThermonuclear;
        bomb.active = false;
        bomb.obj.setVisible(false);

        this.rt.ctx.soundMgr.playSkillBlast(isThermo ? "thermo" : "bomb");
        this.rt.effects.spawnSkillBlast(
          bx,
          by,
          blastRadius,
          blastColor,
          cfg.EXPLOSION_RING_MS,
          Math.min(120, blastRadius * 0.75)
        );
        if (isThermo) {
          this.rt.effects.spawnSkillBlast(
            bx,
            by,
            blastRadius * 0.5,
            cfg.THERMONUCLEAR_CORE_COLOR,
            Math.round(cfg.EXPLOSION_RING_MS * 0.8),
            0
          );
          this.rt.effects.spawnSkillBlast(
            bx,
            by,
            blastRadius * 0.26,
            0xfef08a,
            Math.round(cfg.EXPLOSION_RING_MS * 0.6),
            0
          );
          this.rt.effects.triggerShake(3.5, 150);
        }
        applyAoeDamage(this.rt, bx, by, blastRadius, damageMul);

        if (spawnGas) {
          this.spawnCloud(bx, by, blastRadius, gasDur, damageMul * cfg.GAS_DAMAGE_RATIO_PER_TICK);
        }
      }
    }

    this.hasDrawnTrails = drawnTrails;

    for (const cloud of this.clouds) {
      if (!cloud.active) continue;
      cloud.elapsedMs += dtMs;
      if (cloud.elapsedMs >= cloud.durationMs) {
        cloud.active = false;
        cloud.obj.setVisible(false);
        for (const wisp of cloud.wisps) {
          wisp.setVisible(false);
        }
        continue;
      }

      cloud.tickLeftMs -= dtMs;
      if (cloud.tickLeftMs <= 0) {
        cloud.tickLeftMs += cfg.GAS_TICK_MS;
        cloud.pulseMs = 180;
        applyAoeDamage(this.rt, cloud.x, cloud.y, cloud.radius, cloud.tickDamageMul);
      }
      if (cloud.pulseMs > 0) {
        cloud.pulseMs = Math.max(0, cloud.pulseMs - dtMs);
      }

      const leftMs = cloud.durationMs - cloud.elapsedMs;
      const fadeOut = leftMs < 400 ? Math.max(0, leftMs / 400) : 1;
      const tickFlash = cloud.pulseMs > 0 ? 0.22 * (cloud.pulseMs / 180) : 0;
      const shimmer = 0.64 + 0.14 * Math.sin(cloud.elapsedMs * 0.01 + cloud.seed) + tickFlash;
      cloud.obj.setAlpha(Math.min(1, shimmer * fadeOut));

      const t = cloud.elapsedMs * 0.001;
      for (let w = 0; w < cloud.wisps.length; w++) {
        const wisp = cloud.wisps[w];
        const orbitAngle = cloud.seed + w * 2.0944 + t * (0.42 + w * 0.15);
        const drift = cloud.radius * (0.2 + 0.08 * Math.sin(t * 1.3 + w * 1.9));
        wisp.setPosition(
          cloud.x + Math.cos(orbitAngle) * drift,
          cloud.y + Math.sin(orbitAngle) * drift
        );
        wisp.setRotation(orbitAngle * 0.6 + t * (w % 2 === 0 ? 0.3 : -0.28));
        const wispAlpha = (0.28 + 0.1 * Math.sin(t * 2.4 + w * 2.1) + tickFlash * 0.4) * fadeOut;
        wisp.setAlpha(Math.min(0.65, Math.max(0, wispAlpha)));
      }
    }
  }

  private spawnBomb(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damageMul: number,
    blastRadius: number,
    scale: number,
    canSplit: boolean,
    spawnGas: boolean,
    gasDurationMs: number,
    textureKey: string,
    blastColor: number,
    isThermonuclear: boolean
  ): void {
    let slot: BombSlot | undefined;
    for (const candidate of this.bombs) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angle = angle;
    slot.speed = speed;
    slot.baseScale = scale;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.damageMul = damageMul;
    slot.blastRadius = blastRadius;
    slot.hitRadius = cfg.HIT_RADIUS * scale;
    slot.elapsedMs = 0;
    slot.canSplit = canSplit;
    slot.spawnGas = spawnGas;
    slot.gasDurationMs = gasDurationMs;
    slot.blastColor = blastColor;
    slot.isThermonuclear = isThermonuclear;

    if (slot.obj.texture.key !== textureKey) slot.obj.setTexture(textureKey);
    slot.obj.clearTint();
    slot.obj.setPosition(x, y);
    slot.obj.setScale(scale);
    slot.obj.setRotation(angle + Math.PI / 2);
    slot.obj.setVisible(true);
  }

  private spawnCloud(
    x: number,
    y: number,
    radius: number,
    durationMs: number,
    tickDamageMul: number
  ): void {
    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    let slot: GasCloudSlot | undefined;
    let oldest = this.clouds[0];
    for (const candidate of this.clouds) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.baseScale = (radius * 2) / (cfg.CLOUD_TEXTURE_PX * 0.85);
    slot.wispBaseScale = (radius * 0.56) / 46;
    slot.seed = Math.random() * Math.PI * 2;
    slot.pulseMs = 0;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.tickLeftMs = cfg.GAS_TICK_MS;
    slot.tickDamageMul = tickDamageMul;

    slot.obj.setPosition(x, y);
    slot.obj.setScale(slot.baseScale);
    slot.obj.setAlpha(0.72);
    slot.obj.setVisible(true);

    for (let w = 0; w < slot.wisps.length; w++) {
      const wisp = slot.wisps[w];
      const orbitAngle = slot.seed + w * 2.0944;
      const drift = radius * 0.2;
      wisp.setPosition(x + Math.cos(orbitAngle) * drift, y + Math.sin(orbitAngle) * drift);
      wisp.setScale(slot.wispBaseScale);
      wisp.setRotation(orbitAngle * 0.6);
      wisp.setAlpha(0.32);
      wisp.setVisible(true);
    }
  }
}
