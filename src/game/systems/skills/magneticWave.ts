import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import { isBossFightable, isCircleHittingBoss, isCircleHittingEnemy } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type MagneticWaveVariant = "normal" | "frost" | "bloom" | "polarity";

interface WaveRingSlot {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  elapsedMs: number;
  durationMs: number;
  variant: MagneticWaveVariant;
}

// Sóng Từ Trường (Lv1–7): vụ nổ sóng từ trường quanh tàu (gốc 420%, bán kính 165px, hồi chiêu 5,5s).
// Lv7: Vụ Nổ Băng (đóng băng 1,5s), Bung Toả (3 lần liên tiếp, tuyến tính ×1 → ×1,5 → ×2),
// Trái Cực (đẩy lùi kẻ địch trúng vụ nổ, ST −20%). Boss miễn nhiễm CC.
export class MagneticWaveSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly rings: WaveRingSlot[] = [];
  private hasDrawn = false;

  private bloomPending = 0;
  private bloomIndex = 0;
  private bloomTimerMs = 0;

  constructor(private readonly rt: SkillRuntime) {
    this.graphics = rt.scene.add
      .graphics()
      .setDepth(4.2)
      .setBlendMode(Phaser.BlendModes.ADD);
    const poolSize = GAME_CONFIG.SKILLS.MAGNETIC_WAVE.POOL_SIZE;
    for (let i = 0; i < poolSize; i++) {
      this.rings.push({
        active: false,
        x: 0,
        y: 0,
        radius: 0,
        elapsedMs: 0,
        durationMs: 340,
        variant: "normal"
      });
    }
  }

  isBusy(): boolean {
    return this.bloomPending > 0;
  }

  reset(): void {
    this.bloomPending = 0;
    this.bloomIndex = 0;
    this.bloomTimerMs = 0;
    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i].active = false;
    }
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.MAGNETIC_WAVE;
    const isBloom = stats.attrs.has("bloom");
    const variant = this.getVariant(stats);
    const cx = this.rt.player.sprite.x;
    const cy = this.rt.player.sprite.y;
    const radius = cfg.BASE_RADIUS_PX * stats.sizeMul;

    this.triggerBlast(cx, cy, radius, stats.damageMultiplier, variant);
    if (isBloom) {
      this.bloomPending = Math.max(0, cfg.BLOOM_BURSTS - 1);
      this.bloomIndex = 1;
      this.bloomTimerMs = cfg.BLOOM_INTERVAL_MS;
    } else {
      this.bloomPending = 0;
      this.bloomIndex = 0;
      this.bloomTimerMs = 0;
    }
    return true;
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.MAGNETIC_WAVE;

    if (this.bloomPending > 0 && stats) {
      this.bloomTimerMs -= dtMs;
      if (this.bloomTimerMs <= 0) {
        const factor = 1 + cfg.BLOOM_STEP_BONUS * this.bloomIndex;
        const cx = this.rt.player.sprite.x;
        const cy = this.rt.player.sprite.y;
        this.triggerBlast(
          cx,
          cy,
          cfg.BASE_RADIUS_PX * stats.sizeMul * factor,
          stats.damageMultiplier * factor,
          "bloom"
        );
        this.bloomPending--;
        this.bloomIndex++;
        this.bloomTimerMs = this.bloomPending > 0 ? cfg.BLOOM_INTERVAL_MS : 0;
      }
    } else if (this.bloomPending > 0 && !stats) {
      this.bloomPending = 0;
    }

    let anyActive = false;
    for (let i = 0; i < this.rings.length; i++) {
      if (this.rings[i].active) {
        anyActive = true;
        break;
      }
    }
    if (!anyActive) {
      if (this.hasDrawn) {
        this.graphics.clear();
        this.hasDrawn = false;
      }
      return;
    }

    const g = this.graphics;
    g.clear();
    this.hasDrawn = true;

    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      if (!ring.active) continue;
      ring.elapsedMs += dtMs;
      const t = ring.elapsedMs / ring.durationMs;
      if (t >= 1) {
        ring.active = false;
        continue;
      }

      const ease = 1 - (1 - t) * (1 - t);
      const fade = 1 - t;
      const currentR = ring.radius * (0.18 + 0.82 * ease);
      const color = this.getColor(ring.variant);

      // Đĩa sóng mờ nhẹ + viền ngoài + viền lõi sáng
      g.fillStyle(color, 0.14 * fade);
      g.fillCircle(ring.x, ring.y, currentR);

      g.lineStyle(5 * fade + 1.5, color, 0.85 * fade);
      g.strokeCircle(ring.x, ring.y, currentR);

      g.lineStyle(2.2 * fade + 0.8, cfg.CORE_COLOR, 0.92 * fade);
      g.strokeCircle(ring.x, ring.y, currentR * 0.93);

      if (ring.variant === "frost") {
        // 6 tinh thể lục giác băng quanh viền vụ nổ
        const spokeR = currentR * 0.96;
        g.lineStyle(2.2 * fade + 0.6, cfg.CORE_COLOR, 0.88 * fade);
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + t * 0.4;
          const x0 = ring.x + Math.cos(ang) * (currentR * 0.55);
          const y0 = ring.y + Math.sin(ang) * (currentR * 0.55);
          const x1 = ring.x + Math.cos(ang) * spokeR;
          const y1 = ring.y + Math.sin(ang) * spokeR;
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x1, y1);
          g.strokePath();
        }
      } else if (ring.variant === "polarity") {
        // 8 cung đẩy hướng tâm hồng-đỏ
        g.lineStyle(3.2 * fade + 1, color, 0.9 * fade);
        for (let k = 0; k < 8; k++) {
          const ang = (Math.PI * 2 * k) / 8;
          g.beginPath();
          g.arc(ring.x, ring.y, currentR * 0.8, ang - 0.18, ang + 0.18);
          g.strokePath();
        }
      } else if (ring.variant === "bloom") {
        g.lineStyle(2.6 * fade + 1, cfg.BLOOM_COLOR, 0.72 * fade);
        g.strokeCircle(ring.x, ring.y, currentR * 0.68);
      }
    }
  }

  private getVariant(stats: ResolvedSkillStats): MagneticWaveVariant {
    if (stats.attrs.has("frostBlast")) return "frost";
    if (stats.attrs.has("bloom")) return "bloom";
    if (stats.attrs.has("oppositePolarity")) return "polarity";
    return "normal";
  }

  private getColor(variant: MagneticWaveVariant): number {
    const cfg = GAME_CONFIG.SKILLS.MAGNETIC_WAVE;
    if (variant === "frost") return cfg.FROST_COLOR;
    if (variant === "bloom") return cfg.BLOOM_COLOR;
    if (variant === "polarity") return cfg.POLARITY_COLOR;
    return cfg.BASE_COLOR;
  }

  private spawnRing(
    x: number,
    y: number,
    radius: number,
    variant: MagneticWaveVariant
  ): void {
    const cfg = GAME_CONFIG.SKILLS.MAGNETIC_WAVE;
    let slot: WaveRingSlot | undefined;
    let oldest = this.rings[0];
    for (let i = 0; i < this.rings.length; i++) {
      const item = this.rings[i];
      if (!item.active) {
        slot = item;
        break;
      }
      if (item.elapsedMs > oldest.elapsedMs) oldest = item;
    }
    slot ??= oldest;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.elapsedMs = 0;
    slot.durationMs = cfg.RING_DURATION_MS;
    slot.variant = variant;
  }

  private triggerBlast(
    cx: number,
    cy: number,
    radius: number,
    damageMul: number,
    variant: MagneticWaveVariant
  ): void {
    const cfg = GAME_CONFIG.SKILLS.MAGNETIC_WAVE;
    const color = this.getColor(variant);
    this.spawnRing(cx, cy, radius, variant);
    this.rt.effects.spawnSkillBlast(cx, cy, radius * 0.72, color, 220);
    this.rt.ctx.soundMgr.playSkillMagneticWave(variant);

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, cx, cy, radius)) continue;

      const killed = this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);
      if (!killed && enemy.active) {
        if (variant === "frost") {
          this.rt.enemies.applyImmobilize(enemy, cfg.FROST_FREEZE_MS);
        } else if (variant === "polarity") {
          this.rt.enemies.applyKnockback(
            enemy,
            cx,
            cy,
            cfg.POLARITY_KNOCKBACK_PX,
            cfg.POLARITY_KNOCKBACK_MS
          );
        }
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, cx, cy, radius)) {
        this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
      }
    }
  }
}
