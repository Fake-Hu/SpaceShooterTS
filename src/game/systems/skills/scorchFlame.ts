import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_FLAME_EMBER_KEY,
  SKILL_FLAME_MUZZLE_KEY,
  SKILL_FLAME_TONGUE_A_KEY,
  SKILL_FLAME_TONGUE_B_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import { getEnemyHitRadius, isBossFightable, isCircleHittingBoss } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type FlameVariant = "normal" | "blazing" | "gas" | "raging";
type FlamePalette = readonly [number, number, number, number];
type TongueKind = "core" | "body" | "ember";

const CORE_DRAG = 0.8;
const BODY_DRAG = 1.25;
const EMBER_DRAG = 0.95;

interface FlameTongueSlot {
  active: boolean;
  obj: Phaser.GameObjects.Image;
  kind: TongueKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  elapsedMs: number;
  lifeMs: number;
  fromScale: number;
  peakScale: number;
  endScale: number;
  rotSpeed: number;
  palette: FlamePalette;
}

interface PendingFlamePulse {
  active: boolean;
  delayLeftMs: number;
  damageMul: number;
  sizeMul: number;
  rangeMul: number;
  variant: FlameVariant;
}

function angleDiffRad(a: number, b: number): number {
  const twoPi = Math.PI * 2;
  let diff = (a - b) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  else if (diff < -Math.PI) diff += twoPi;
  return Math.abs(diff);
}

function lerpColor(c1: number, c2: number, t: number): number {
  const k = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return (r << 16) | (g << 8) | b;
}

// Lửa Thiêu (Lv1–7): luồng lưỡi lửa răng cưa sắc nét chồng lớp kiểu ảnh mẫu (tầm gốc 360 px),
// chuyển 4 tầng màu đặc: trắng nóng -> vàng đào -> cam cháy -> đỏ thẫm rách rời thành tàn lửa ở rìa/đuôi.
// Tách 4 sub-pool cố định depth/texture (3.72 -> 3.80, hệ NORMAL liền mạch ngay trước quái depth 4)
// để triệt tiêu hoàn toàn depth-sort, đổi texture và vỡ BlendMode batch trên điện thoại.
export class ScorchFlameSkill implements SkillBehavior {
  private readonly muzzleGlow: Phaser.GameObjects.Image;
  private readonly emberPool: FlameTongueSlot[] = [];
  private readonly bodyPoolA: FlameTongueSlot[] = [];
  private readonly bodyPoolB: FlameTongueSlot[] = [];
  private readonly corePool: FlameTongueSlot[] = [];
  private readonly pending: PendingFlamePulse[] = [];
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private activeTongues = 0;
  private muzzleFlashMs = 0;
  private lastSizeMul = 1;
  private lastVariant: FlameVariant = "normal";
  private shapeCursor = 0;
  private pulseCursor = 0;
  private emberSide: -1 | 1 = -1;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    this.muzzleGlow = rt.scene.add
      .image(0, 0, SKILL_FLAME_MUZZLE_KEY)
      .setDepth(4.14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    this.initSubPool(this.emberPool, cfg.EMBER_POOL_SIZE, SKILL_FLAME_EMBER_KEY, 3.72, "ember", cfg.BASE_COLORS);
    this.initSubPool(this.bodyPoolA, cfg.BODY_POOL_PER_SHAPE, SKILL_FLAME_TONGUE_A_KEY, 3.75, "body", cfg.BASE_COLORS);
    this.initSubPool(this.bodyPoolB, cfg.BODY_POOL_PER_SHAPE, SKILL_FLAME_TONGUE_B_KEY, 3.76, "body", cfg.BASE_COLORS);
    this.initSubPool(this.corePool, cfg.CORE_POOL_SIZE, SKILL_FLAME_TONGUE_A_KEY, 3.8, "core", cfg.BASE_COLORS);

    for (let i = 0; i < cfg.PENDING_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        damageMul: 1,
        sizeMul: 1,
        rangeMul: 1,
        variant: "normal"
      });
    }
  }

  private initSubPool(
    pool: FlameTongueSlot[],
    count: number,
    texKey: string,
    depth: number,
    kind: TongueKind,
    palette: FlamePalette
  ): void {
    const lifeMs = GAME_CONFIG.SKILLS.SCORCH_FLAME.TONGUE_LIFETIME_MS;
    for (let i = 0; i < count; i++) {
      const obj = this.rt.scene.add
        .image(0, 0, texKey)
        .setDepth(depth)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setVisible(false);
      pool.push({
        active: false,
        obj,
        kind,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        elapsedMs: 0,
        lifeMs,
        fromScale: 0.6,
        peakScale: 1.1,
        endScale: 0.6,
        rotSpeed: 0,
        palette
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
    this.activeTongues = 0;
    this.muzzleFlashMs = 0;
    this.shapeCursor = 0;
    this.pulseCursor = 0;
    this.emberSide = -1;
    this.muzzleGlow.setVisible(false);
    this.clearPool(this.emberPool);
    this.clearPool(this.bodyPoolA);
    this.clearPool(this.bodyPoolB);
    this.clearPool(this.corePool);
    for (const item of this.pending) {
      item.active = false;
    }
  }

  private clearPool(pool: FlameTongueSlot[]): void {
    for (const tongue of pool) {
      tongue.active = false;
      tongue.obj.setVisible(false);
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    const isBlazing = stats.attrs.has("blazingFlame");
    const isGas = stats.attrs.has("combustibleGas");
    const isRaging = stats.attrs.has("ragingFire");

    const variant: FlameVariant = isRaging
      ? "raging"
      : isGas
        ? "gas"
        : isBlazing
          ? "blazing"
          : "normal";

    for (let i = 0; i < stats.quantity; i++) {
      const stepMul = isBlazing ? 1 + cfg.BLAZING_STEP_PER_PULSE * i : 1;
      const pulseDmg = stats.damageMultiplier * stepMul;
      const pulseSize = stats.sizeMul * stepMul;
      if (i === 0) {
        this.emitPulse(pulseDmg, pulseSize, stats.rangeMul, variant);
      } else {
        this.queuePulse(i * cfg.PULSE_INTERVAL_MS, pulseDmg, pulseSize, stats.rangeMul, variant);
      }
    }
    return true;
  }

  update(dtMs: number): void {
    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      this.emitPulse(item.damageMul, item.sizeMul, item.rangeMul, item.variant);
    }

    if (this.activeTongues > 0) {
      const dtSec = dtMs / 1000;
      const kEmber = Math.exp(-EMBER_DRAG * dtSec);
      const kBody = Math.exp(-BODY_DRAG * dtSec);
      const kCore = Math.exp(-CORE_DRAG * dtSec);
      this.stepPool(this.emberPool, dtMs, dtSec, kEmber);
      this.stepPool(this.bodyPoolA, dtMs, dtSec, kBody);
      this.stepPool(this.bodyPoolB, dtMs, dtSec, kBody);
      this.stepPool(this.corePool, dtMs, dtSec, kCore);
    }

    if (this.muzzleFlashMs > 0) {
      this.muzzleFlashMs = Math.max(0, this.muzzleFlashMs - dtMs);
      const pose = this.rt.player.getShipPose(this.shipPose);
      const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
      const fade = this.muzzleFlashMs / 130;
      const glowScale = Math.min(1.65, 0.82 + this.lastSizeMul * 0.16);
      this.muzzleGlow
        .setPosition(pose.muzzleX, pose.muzzleY - 8)
        .setScale(glowScale)
        .setTint(this.getPalette(this.lastVariant, cfg)[1])
        .setAlpha(0.24 * fade)
        .setVisible(fade > 0.01);
    } else if (this.muzzleGlow.visible) {
      this.muzzleGlow.setVisible(false);
    }
  }

  private stepPool(pool: FlameTongueSlot[], dtMs: number, dtSec: number, dragKeep: number): void {
    for (const tongue of pool) {
      if (!tongue.active) continue;
      tongue.elapsedMs += dtMs;
      const t = tongue.elapsedMs / Math.max(1, tongue.lifeMs);
      if (t >= 1) {
        tongue.active = false;
        tongue.obj.setVisible(false);
        this.activeTongues = Math.max(0, this.activeTongues - 1);
        continue;
      }

      tongue.vx *= dragKeep;
      tongue.vy *= dragKeep;
      tongue.x += tongue.vx * dtSec;
      tongue.y += tongue.vy * dtSec;
      tongue.obj.setPosition(tongue.x, tongue.y);
      tongue.obj.rotation += tongue.rotSpeed * dtSec;

      const scale =
        t < 0.42
          ? tongue.fromScale + (tongue.peakScale - tongue.fromScale) * (t / 0.42)
          : tongue.peakScale + (tongue.endScale - tongue.peakScale) * ((t - 0.42) / 0.58);
      tongue.obj.setScale(scale);

      const p = tongue.palette;
      let color: number;
      let alpha: number;
      if (tongue.kind === "core") {
        // Lõi nòng trắng ấm đặc dịu mắt, chuyển nhanh sang vàng đào ở rìa sau.
        color = t < 0.55 ? p[0] : lerpColor(p[0], p[1], (t - 0.55) / 0.45);
        alpha = t < 0.68 ? 0.92 : Math.max(0, 0.92 * (1 - (t - 0.68) / 0.32));
      } else if (tongue.kind === "ember") {
        // Tàn lửa rìa và đuôi: cam cháy -> đỏ thẫm rách rời rõ nét.
        color =
          t < 0.35
            ? lerpColor(p[1], p[2], t / 0.35)
            : lerpColor(p[2], p[3], Math.min(1, (t - 0.35) / 0.4));
        alpha = t < 0.72 ? 0.76 : Math.max(0, 0.76 * (1 - (t - 0.72) / 0.28));
      } else {
        // Dải màu sắc nét 4 chặng: trắng ấm -> vàng đào -> cam cháy -> đỏ thẫm.
        if (t < 0.18) {
          color = p[0];
        } else if (t < 0.32) {
          color = lerpColor(p[0], p[1], (t - 0.18) / 0.14);
        } else if (t < 0.48) {
          color = p[1];
        } else if (t < 0.64) {
          color = lerpColor(p[1], p[2], (t - 0.48) / 0.16);
        } else if (t < 0.8) {
          color = lerpColor(p[2], p[3], (t - 0.64) / 0.16);
        } else {
          color = p[3];
        }
        alpha =
          t < 0.45
            ? 0.86
            : t < 0.78
              ? 0.86 - (0.22 * (t - 0.45)) / 0.33
              : Math.max(0, 0.64 * (1 - (t - 0.78) / 0.22));
      }

      tongue.obj.setTint(color);
      tongue.obj.setAlpha(alpha);
    }
  }

  private emitPulse(
    damageMul: number,
    sizeMul: number,
    rangeMul: number,
    variant: FlameVariant
  ): void {
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const isGas = variant === "gas";

    const range = Math.min(cfg.MAX_VISUAL_RANGE_PX, cfg.BASE_RANGE_PX * rangeMul * sizeMul);
    const coneDeg = Math.min(
      cfg.MAX_CONE_DEG,
      cfg.BASE_CONE_DEG * (1 + (sizeMul - 1) * 0.35) * (isGas ? cfg.GAS_WIDTH_MUL : 1)
    );
    const halfConeRad = Phaser.Math.DegToRad(coneDeg / 2);

    this.lastSizeMul = sizeMul;
    this.lastVariant = variant;
    this.muzzleFlashMs = 130;

    const palette = this.getPalette(variant, cfg);
    this.damageCone(pose.muzzleX, pose.muzzleY, -Math.PI / 2, halfConeRad, range, damageMul);

    const pulseIdx = this.pulseCursor++;
    const isRaging = variant === "raging";
    const visualScale = Math.max(0.76, Math.min(1.55, 0.68 + sizeMul * 0.22));
    this.spawnStream(
      pose.muzzleX,
      pose.muzzleY - 6,
      -Math.PI / 2,
      halfConeRad,
      range,
      isRaging ? 3 : 2,
      isRaging ? 2 : 1,
      isRaging || (pulseIdx & 1) === 0,
      visualScale,
      palette
    );

    if (isGas) {
      const offsetRad = Phaser.Math.DegToRad(cfg.GAS_SUB_ANGLE_OFFSET_DEG);
      const subRange = range * cfg.GAS_SUB_RANGE_RATIO;
      const subHalfCone = halfConeRad * cfg.GAS_SUB_WIDTH_RATIO;
      const subDmg = damageMul * cfg.GAS_SUB_DAMAGE_RATIO;
      this.damageCone(pose.muzzleX - 18, pose.muzzleY + 8, -Math.PI / 2 - offsetRad, subHalfCone, subRange, subDmg);
      this.damageCone(pose.muzzleX + 18, pose.muzzleY + 8, -Math.PI / 2 + offsetRad, subHalfCone, subRange, subDmg);
      const subEmber = (pulseIdx & 1) === 1 ? 1 : 0;
      const subCore = pulseIdx % 3 === 0;
      this.spawnStream(
        pose.muzzleX - 18,
        pose.muzzleY + 6,
        -Math.PI / 2 - offsetRad,
        subHalfCone,
        subRange,
        1,
        subEmber,
        subCore,
        visualScale * 0.68,
        palette
      );
      this.spawnStream(
        pose.muzzleX + 18,
        pose.muzzleY + 6,
        -Math.PI / 2 + offsetRad,
        subHalfCone,
        subRange,
        1,
        subEmber,
        subCore,
        visualScale * 0.68,
        palette
      );
    }

    this.rt.ctx.soundMgr.playSkillScorchFlame(variant);
  }

  private spawnStream(
    ox: number,
    oy: number,
    centerAngle: number,
    halfConeRad: number,
    range: number,
    bodyCount: number,
    emberCount: number,
    emitCore: boolean,
    scaleMul: number,
    palette: FlamePalette
  ): void {
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    const lifeSec = cfg.TONGUE_LIFETIME_MS / 1000;

    // 1. Cụm lõi trắng ấm ở ngay nòng phun (phát cách nhịp với thời lượng 135ms để sáng liền mạch không chồng thừa).
    if (emitCore) {
      this.spawnTongue(
        this.corePool,
        ox + (Math.random() - 0.5) * 6,
        oy + (Math.random() - 0.5) * 4,
        centerAngle + (Math.random() - 0.5) * 0.24,
        range * 0.18,
        135,
        0.68 * scaleMul,
        0.84 * scaleMul,
        0.5 * scaleMul,
        palette
      );
    }

    // 2. Các lưỡi lửa thân chính chia khoang góc đều (stratified cone) giúp luồng lửa dày, không hở mà giảm ~45% overdraw.
    const phaseShift = (this.shapeCursor & 1) === 0 ? -0.14 : 0.14;
    for (let i = 0; i < bodyCount; i++) {
      const useA = this.shapeCursor++ % 2 === 0;
      const binStart = -1 + (2 * i) / bodyCount;
      const binEnd = -1 + (2 * (i + 1)) / bodyCount;
      const norm =
        bodyCount === 1
          ? (Math.random() * 2 - 1) * 0.72
          : Phaser.Math.Clamp(
              binStart + (binEnd - binStart) * (0.2 + Math.random() * 0.6) + phaseShift / bodyCount,
              -1,
              1
            );
      const spread = norm * halfConeRad * 0.88;
      const speed = (range / lifeSec) * (0.96 + Math.random() * 0.38);
      this.spawnTongue(
        useA ? this.bodyPoolA : this.bodyPoolB,
        ox + norm * 5 * scaleMul + (Math.random() - 0.5) * 7 * scaleMul,
        oy + (Math.random() - 0.5) * 7,
        centerAngle + spread,
        speed,
        cfg.TONGUE_LIFETIME_MS * (0.86 + Math.random() * 0.26),
        0.48 * scaleMul,
        (0.79 + Math.random() * 0.18) * scaleMul,
        (0.4 + Math.random() * 0.16) * scaleMul,
        palette
      );
    }

    // 3. Các mảnh tàn lửa đỏ thẫm tách luân phiên hai bên rìa và đuôi.
    for (let i = 0; i < emberCount; i++) {
      const side = this.emberSide;
      this.emberSide = side === -1 ? 1 : -1;
      const spread = side * halfConeRad * (0.55 + Math.random() * 0.65);
      const speed = (range / lifeSec) * (0.85 + Math.random() * 0.5);
      this.spawnTongue(
        this.emberPool,
        ox + side * (6 + Math.random() * 12) * scaleMul,
        oy + (Math.random() - 0.5) * 8,
        centerAngle + spread,
        speed,
        cfg.TONGUE_LIFETIME_MS * (0.82 + Math.random() * 0.3),
        0.5 * scaleMul,
        (0.74 + Math.random() * 0.18) * scaleMul,
        0.24 * scaleMul,
        palette
      );
    }
  }

  private spawnTongue(
    pool: FlameTongueSlot[],
    x: number,
    y: number,
    angle: number,
    speed: number,
    lifeMs: number,
    fromScale: number,
    peakScale: number,
    endScale: number,
    palette: FlamePalette
  ): void {
    let slot: FlameTongueSlot | undefined;
    let oldest = pool[0];
    for (const candidate of pool) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    if (!slot.active) {
      this.activeTongues++;
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.elapsedMs = 0;
    slot.lifeMs = lifeMs;
    slot.fromScale = fromScale;
    slot.peakScale = peakScale;
    slot.endScale = endScale;
    slot.rotSpeed = (Math.random() - 0.5) * 1.1;
    slot.palette = palette;

    const kind = slot.kind;
    const startColor = kind === "ember" ? palette[1] : palette[0];
    slot.obj
      .setPosition(x, y)
      .setRotation(angle + Math.PI / 2 + (Math.random() - 0.5) * 0.26)
      .setFlipX(Math.random() < 0.5)
      .setScale(fromScale)
      .setTint(startColor)
      .setAlpha(kind === "core" ? 0.92 : kind === "ember" ? 0.76 : 0.86)
      .setVisible(true);
  }

  private damageCone(
    ox: number,
    oy: number,
    centerAngle: number,
    halfConeRad: number,
    range: number,
    damageMul: number
  ): void {
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const dx = enemy.x - ox;
      const dy = enemy.y - oy;
      const r = getEnemyHitRadius(enemy);
      const maxR = range + r;
      const distSq = dx * dx + dy * dy;
      if (distSq > maxR * maxR) continue;
      const dist = Math.sqrt(distSq);
      const angPad = dist > r ? Math.asin(Math.min(1, r / dist)) : Math.PI;
      if (angleDiffRad(Math.atan2(dy, dx), centerAngle) > halfConeRad + angPad) continue;
      this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, ox, oy, range)) {
        const dx = boss.x - ox;
        const dy = boss.y - oy;
        const dist = Math.hypot(dx, dy);
        const bossPadR = Math.max(GAME_CONFIG.BOSS.WIDTH, GAME_CONFIG.BOSS.HEIGHT) * 0.42;
        const angPad = dist > bossPadR ? Math.asin(Math.min(1, bossPadR / dist)) : Math.PI;
        if (angleDiffRad(Math.atan2(dy, dx), centerAngle) <= halfConeRad + angPad) {
          this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
        }
      }
    }
  }

  private getPalette(
    variant: FlameVariant,
    cfg: typeof GAME_CONFIG.SKILLS.SCORCH_FLAME
  ): FlamePalette {
    if (variant === "raging") return cfg.RAGING_COLORS;
    if (variant === "gas") return cfg.GAS_COLORS;
    if (variant === "blazing") return cfg.BLAZING_COLORS;
    return cfg.BASE_COLORS;
  }

  private queuePulse(
    delayMs: number,
    damageMul: number,
    sizeMul: number,
    rangeMul: number,
    variant: FlameVariant
  ): void {
    for (const slot of this.pending) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.damageMul = damageMul;
        slot.sizeMul = sizeMul;
        slot.rangeMul = rangeMul;
        slot.variant = variant;
        return;
      }
    }
  }
}
