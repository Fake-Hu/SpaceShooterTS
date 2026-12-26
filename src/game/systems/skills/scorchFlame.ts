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
  drag: number;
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

// Lửa Thiêu (Lv1–7): luồng lưỡi lửa răng cưa sắc nét chồng lớp kiểu ảnh mẫu (tầm gốc 400 px),
// chuyển 4 tầng màu đặc: trắng nóng -> vàng đào -> cam cháy -> đỏ thẫm rách rời thành tàn lửa ở rìa/đuôi.
// Đặt ở depth 3.1 -> 3.88 (dưới quái depth 4, tàu depth 5, HP depth 6, đạn Boss depth 14).
export class ScorchFlameSkill implements SkillBehavior {
  private readonly muzzleGlow: Phaser.GameObjects.Image;
  private readonly tongues: FlameTongueSlot[] = [];
  private readonly pending: PendingFlamePulse[] = [];
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private muzzleFlashMs = 0;
  private lastSizeMul = 1;
  private lastVariant: FlameVariant = "normal";
  private shapeCursor = 0;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    this.muzzleGlow = rt.scene.add
      .image(0, 0, SKILL_FLAME_MUZZLE_KEY)
      .setDepth(3.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    for (let i = 0; i < cfg.TONGUE_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_FLAME_TONGUE_A_KEY)
        .setDepth(3.5)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setVisible(false);
      this.tongues.push({
        active: false,
        obj,
        kind: "body",
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        elapsedMs: 0,
        lifeMs: cfg.TONGUE_LIFETIME_MS,
        fromScale: 0.6,
        peakScale: 1.1,
        endScale: 0.6,
        rotSpeed: 0,
        drag: 1.2,
        palette: cfg.BASE_COLORS
      });
    }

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

  isBusy(): boolean {
    for (const item of this.pending) {
      if (item.active) return true;
    }
    return false;
  }

  reset(): void {
    this.muzzleFlashMs = 0;
    this.shapeCursor = 0;
    this.muzzleGlow.setVisible(false);
    for (const tongue of this.tongues) {
      tongue.active = false;
      tongue.obj.setVisible(false);
    }
    for (const item of this.pending) {
      item.active = false;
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
    const dtSec = dtMs / 1000;

    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      this.emitPulse(item.damageMul, item.sizeMul, item.rangeMul, item.variant);
    }

    for (const tongue of this.tongues) {
      if (!tongue.active) continue;
      tongue.elapsedMs += dtMs;
      const t = tongue.elapsedMs / Math.max(1, tongue.lifeMs);
      if (t >= 1) {
        tongue.active = false;
        tongue.obj.setVisible(false);
        continue;
      }

      const k = Math.exp(-tongue.drag * dtSec);
      tongue.vx *= k;
      tongue.vy *= k;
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
        alpha = t < 0.68 ? 0.9 : Math.max(0, 0.9 * (1 - (t - 0.68) / 0.32));
        tongue.obj.setDepth(3.88 - t * 0.14);
      } else if (tongue.kind === "ember") {
        // Tàn lửa rìa và đuôi: cam cháy -> đỏ thẫm rách rời rõ nét.
        color = t < 0.35 ? lerpColor(p[1], p[2], t / 0.35) : lerpColor(p[2], p[3], Math.min(1, (t - 0.35) / 0.4));
        alpha = t < 0.72 ? 0.74 : Math.max(0, 0.74 * (1 - (t - 0.72) / 0.28));
        tongue.obj.setDepth(3.4 - t * 0.3);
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
            ? 0.84
            : t < 0.78
              ? 0.84 - (0.22 * (t - 0.45)) / 0.33
              : Math.max(0, 0.62 * (1 - (t - 0.78) / 0.22));
        tongue.obj.setDepth(3.78 - t * 0.68);
      }

      tongue.obj.setTint(color);
      tongue.obj.setAlpha(alpha);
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

    const visualScale = Math.max(0.76, Math.min(1.55, 0.68 + sizeMul * 0.22));
    this.spawnStream(
      pose.muzzleX,
      pose.muzzleY - 6,
      -Math.PI / 2,
      halfConeRad,
      range,
      variant === "raging" ? 4 : 3,
      2,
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
      this.spawnStream(
        pose.muzzleX - 18,
        pose.muzzleY + 6,
        -Math.PI / 2 - offsetRad,
        subHalfCone,
        subRange,
        2,
        1,
        visualScale * 0.68,
        palette
      );
      this.spawnStream(
        pose.muzzleX + 18,
        pose.muzzleY + 6,
        -Math.PI / 2 + offsetRad,
        subHalfCone,
        subRange,
        2,
        1,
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
    scaleMul: number,
    palette: FlamePalette
  ): void {
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    const lifeSec = cfg.TONGUE_LIFETIME_MS / 1000;

    // 1. Cụm lõi trắng ấm ở ngay nòng phun.
    this.spawnTongue(
      "core",
      SKILL_FLAME_TONGUE_A_KEY,
      ox + (Math.random() - 0.5) * 6,
      oy + (Math.random() - 0.5) * 4,
      centerAngle + (Math.random() - 0.5) * 0.25,
      range * 0.18,
      110,
      0.66 * scaleMul,
      0.8 * scaleMul,
      0.48 * scaleMul,
      0.8,
      palette
    );

    // 2. Các lưỡi lửa thân chính xếp lớp thoáng, chuyển màu sắc nét trắng ấm -> đào -> cam -> đỏ thẫm.
    for (let i = 0; i < bodyCount; i++) {
      const texKey =
        this.shapeCursor++ % 2 === 0 ? SKILL_FLAME_TONGUE_A_KEY : SKILL_FLAME_TONGUE_B_KEY;
      const spread = (Math.random() * 2 - 1) * halfConeRad * 0.86;
      const speed = (range / lifeSec) * (0.95 + Math.random() * 0.4);
      this.spawnTongue(
        "body",
        texKey,
        ox + (Math.random() - 0.5) * 14 * scaleMul,
        oy + (Math.random() - 0.5) * 8,
        centerAngle + spread,
        speed,
        cfg.TONGUE_LIFETIME_MS * (0.85 + Math.random() * 0.28),
        0.46 * scaleMul,
        (0.76 + Math.random() * 0.18) * scaleMul,
        (0.38 + Math.random() * 0.16) * scaleMul,
        1.25,
        palette
      );
    }

    // 3. Các mảnh tàn lửa đỏ thẫm tách ra hai bên rìa và đuôi giống ảnh mẫu.
    for (let i = 0; i < emberCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = side * halfConeRad * (0.55 + Math.random() * 0.65);
      const speed = (range / lifeSec) * (0.85 + Math.random() * 0.5);
      this.spawnTongue(
        "ember",
        SKILL_FLAME_EMBER_KEY,
        ox + side * (6 + Math.random() * 12) * scaleMul,
        oy + (Math.random() - 0.5) * 8,
        centerAngle + spread,
        speed,
        cfg.TONGUE_LIFETIME_MS * (0.82 + Math.random() * 0.3),
        0.5 * scaleMul,
        (0.72 + Math.random() * 0.18) * scaleMul,
        0.24 * scaleMul,
        0.95,
        palette
      );
    }
  }

  private spawnTongue(
    kind: TongueKind,
    texKey: string,
    x: number,
    y: number,
    angle: number,
    speed: number,
    lifeMs: number,
    fromScale: number,
    peakScale: number,
    endScale: number,
    drag: number,
    palette: FlamePalette
  ): void {
    let slot: FlameTongueSlot | undefined;
    let oldest = this.tongues[0];
    for (const candidate of this.tongues) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.kind = kind;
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
    slot.drag = drag;
    slot.palette = palette;

    const startColor = kind === "ember" ? palette[1] : palette[0];
    slot.obj
      .setTexture(texKey)
      .setPosition(x, y)
      .setRotation(angle + Math.PI / 2 + (Math.random() - 0.5) * 0.26)
      .setFlipX(Math.random() < 0.5)
      .setScale(fromScale)
      .setTint(startColor)
      .setAlpha(kind === "core" ? 0.9 : kind === "ember" ? 0.74 : 0.84)
      .setDepth(kind === "core" ? 3.88 : kind === "ember" ? 3.4 : 3.78)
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
