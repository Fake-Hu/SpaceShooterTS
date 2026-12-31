import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import { calculateShieldLayerSpec, type ResolvedSkillStats } from "../../formulas";
import type { SkillBehavior, SkillRuntime } from "./types";

// Khiên (Lv1–5): tự nạp lớp khiên chặn 100% sát thương 1 đòn (gốc hồi chiêu 45s).
// Lv5: Rào Cản (khi vỡ nhận 4s bất tử, CD −10%), Tái Tạo (max +1, mỗi lần tái tạo +1, CD +35%),
// Đa Tầng (tối đa +2 lớp).
export class ShieldSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private initialized = false;
  private rechargeTimerMs = 0;
  private hasDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.graphics = rt.scene.add
      .graphics()
      .setDepth(7.2)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  fire(): boolean {
    return false;
  }

  reset(): void {
    const c = this.rt.ctx;
    this.initialized = false;
    this.rechargeTimerMs = 0;
    c.shieldLayers = 0;
    c.shieldMaxLayers = 0;
    c.shieldHasBarrier = false;
    c.shieldBarrierUntil = 0;
    this.clearVisual();
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    const c = this.rt.ctx;
    if (!stats) {
      this.initialized = false;
      this.rechargeTimerMs = 0;
      c.shieldLayers = 0;
      c.shieldMaxLayers = 0;
      c.shieldHasBarrier = false;
      this.clearVisual();
      return;
    }

    const { maxLayers } = calculateShieldLayerSpec(stats.attrs);
    c.shieldMaxLayers = maxLayers;
    c.shieldHasBarrier = stats.attrs.has("barrier");

    if (!this.initialized) {
      this.initialized = true;
      c.shieldLayers = maxLayers;
      this.rechargeTimerMs = 0;
      return;
    }

    if (c.shieldLayers > maxLayers) {
      c.shieldLayers = maxLayers;
    }
    if (c.shieldLayers < maxLayers) {
      if (this.rechargeTimerMs <= 0 || this.rechargeTimerMs > stats.cooldownMs) {
        this.rechargeTimerMs = stats.cooldownMs;
      }
    } else {
      this.rechargeTimerMs = 0;
    }
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const c = this.rt.ctx;
    if (!stats) {
      this.clearVisual();
      return;
    }

    const { maxLayers, rechargeLayers } = calculateShieldLayerSpec(stats.attrs);
    c.shieldMaxLayers = maxLayers;
    c.shieldHasBarrier = stats.attrs.has("barrier");

    const color = this.getColor(stats);
    if (c.shieldLayers < maxLayers) {
      if (this.rechargeTimerMs <= 0) {
        this.rechargeTimerMs = stats.cooldownMs;
      } else {
        this.rechargeTimerMs -= dtMs;
        if (this.rechargeTimerMs <= 0) {
          c.shieldLayers = Math.min(maxLayers, c.shieldLayers + rechargeLayers);
          this.rechargeTimerMs = c.shieldLayers < maxLayers ? stats.cooldownMs : 0;
          const px = this.rt.player.sprite.x;
          const py = this.rt.player.sprite.y;
          this.rt.effects.spawnSkillBlast(px, py, 56, color, 220);
          c.soundMgr.playSkillShield("gain");
        }
      }
    } else {
      this.rechargeTimerMs = 0;
    }

    if (c.shieldLayers <= 0 || c.gameState !== "playing") {
      this.clearVisual();
      return;
    }

    const px = this.rt.player.sprite.x;
    const py = this.rt.player.sprite.y;
    const baseR = Math.max(GAME_CONFIG.PLAYER.WIDTH, GAME_CONFIG.PLAYER.HEIGHT) * 0.58;
    const pulse = 1 + 0.03 * Math.sin(c.simTime * 0.007);
    const rot = c.simTime * 0.0009;

    const g = this.graphics;
    g.clear();
    this.hasDrawn = true;

    for (let layer = 0; layer < c.shieldLayers; layer++) {
      const r = (baseR + layer * 8) * pulse;
      const alpha = layer === 0 ? 0.72 : 0.52;
      g.lineStyle(layer === 0 ? 2.2 : 1.7, color, alpha);
      g.beginPath();
      const angleOffset = rot * (layer % 2 === 0 ? 1 : -1) + layer * 0.35;
      for (let v = 0; v < 6; v++) {
        const ang = angleOffset + (Math.PI / 3) * v;
        const vx = px + Math.cos(ang) * r;
        const vy = py + Math.sin(ang) * r;
        if (v === 0) g.moveTo(vx, vy);
        else g.lineTo(vx, vy);
      }
      g.closePath();
      g.strokePath();
    }
  }

  private getColor(stats: ResolvedSkillStats): number {
    const cfg = GAME_CONFIG.SKILLS.SHIELD;
    if (stats.attrs.has("barrier")) return cfg.BARRIER_COLOR;
    if (stats.attrs.has("regenerate")) return cfg.REGEN_COLOR;
    if (stats.attrs.has("multiLayer")) return cfg.MULTI_COLOR;
    return cfg.BASE_COLOR;
  }

  private clearVisual(): void {
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }
}
