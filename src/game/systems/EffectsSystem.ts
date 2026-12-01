import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { formatCompactNumber } from "../formulas";
import type { GameContext } from "./GameContext";

interface FloatingTextItem {
  obj: Phaser.GameObjects.Text;
  active: boolean;
  elapsed: number;
  startY: number;
}

interface DamageNumberItem extends FloatingTextItem {
  // Cỡ chữ cuối cùng và cỡ lúc vừa bật ra (pop), đặt lại mỗi lần dùng slot.
  baseScale: number;
  peakScale: number;
}

export class EffectsSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly explosionEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly floatingTextPool: FloatingTextItem[] = [];
  private readonly damageNumberPool: DamageNumberItem[] = [];

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    // Pooled ParticleEmitter duy nhất
    this.explosionEmitter = scene.add
      .particles(0, 0, "particle_dot", {
        speed: { min: 95, max: 320 },
        scale: { start: 1.05, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 420,
        emitting: false
      })
      .setDepth(12);

    // Pooled Floating Text (tránh tạo/hủy Canvas Text & Tween mỗi lần hạ địch/nhặt buff)
    for (let i = 0; i < 16; i++) {
      const obj = scene.add
        .text(0, 0, "", {
          fontFamily: GAME_CONFIG.FONT.TEXT,
          fontSize: "18px",
          fontStyle: "bold",
          color: "#ffffff"
        })
        .setOrigin(0.5)
        .setDepth(15)
        .setVisible(false);
      this.floatingTextPool.push({ obj, active: false, elapsed: 0, startY: 0 });
    }

    // Pool số sát thương nhảy lên (tách riêng để không tranh slot với chữ nổi)
    const dn = GAME_CONFIG.DAMAGE_NUMBER;
    for (let i = 0; i < dn.POOL_SIZE; i++) {
      const obj = scene.add
        .text(0, 0, "", {
          fontFamily: GAME_CONFIG.FONT.NUMBER,
          fontSize: `${dn.FONT_PX}px`,
          fontStyle: "bold",
          color: dn.COLOR,
          stroke: "#020617",
          strokeThickness: dn.STROKE_PX
        })
        .setOrigin(0.5)
        .setDepth(16)
        .setVisible(false);
      this.damageNumberPool.push({ obj, active: false, elapsed: 0, startY: 0, baseScale: 1, peakScale: 1 });
    }
  }

  reset(): void {
    for (const item of this.floatingTextPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
    for (const item of this.damageNumberPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
  }

  spawnExplosion(x: number, y: number, colorHex: string, count = 12): void {
    const colorNum = parseInt(colorHex.replace("#", ""), 16);
    this.explosionEmitter.setParticleTint(colorNum);
    this.explosionEmitter.explode(count, x, y);
  }

  addFloatingText(x: number, y: number, text: string, color = "#ffffff"): void {
    if (this.floatingTextPool.length === 0) return;
    let slot = this.floatingTextPool.find((item) => !item.active);
    if (!slot) {
      slot = this.floatingTextPool.reduce((oldest, cur) =>
        cur.elapsed > oldest.elapsed ? cur : oldest
      );
    }
    slot.active = true;
    slot.elapsed = 0;
    slot.startY = y;
    slot.obj.setText(text);
    slot.obj.setColor(color);
    slot.obj.setPosition(x, y);
    slot.obj.setAlpha(1);
    slot.obj.setVisible(true);
  }

  // Số sát thương bật lên (pop), tối đa 4 ký tự (850, 4k, 8,5k, 12k). Chí mạng: màu vàng, to hơn, viền dày, bật mạnh hơn.
  addDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    const dn = GAME_CONFIG.DAMAGE_NUMBER;
    const pool = this.damageNumberPool;
    if (pool.length === 0) return;

    let slot: DamageNumberItem | undefined;
    let oldest = pool[0];
    for (const item of pool) {
      if (!item.active) {
        slot = item;
        break;
      }
      if (item.elapsed > oldest.elapsed) oldest = item;
    }
    slot ??= oldest;

    const startX = x + (Math.random() - 0.5) * (isCrit ? dn.CRIT_JITTER_X : dn.JITTER_X);
    const color = isCrit ? dn.CRIT_COLOR : dn.COLOR;
    const stroke = isCrit ? dn.CRIT_STROKE_PX : dn.STROKE_PX;
    slot.active = true;
    slot.elapsed = 0;
    slot.startY = y;
    slot.baseScale = isCrit ? dn.CRIT_SCALE : 1;
    slot.peakScale = slot.baseScale * (isCrit ? dn.CRIT_POP_SCALE : dn.POP_SCALE);
    slot.obj.setText(formatCompactNumber(damage));
    if (slot.obj.style.color !== color) slot.obj.setColor(color);
    if (slot.obj.style.strokeThickness !== stroke) slot.obj.setStroke("#020617", stroke);
    slot.obj.setScale(slot.peakScale);
    slot.obj.setPosition(startX, y);
    slot.obj.setAlpha(1);
    slot.obj.setVisible(true);
  }

  updateFloatingTexts(deltaMs: number): void {
    this.stepPool(this.floatingTextPool, deltaMs, 750, 60);
    this.stepDamageNumbers(deltaMs);
  }

  // Bật to rồi thu về (bình phương, nhanh rồi chậm), bay lên giảm tốc, chỉ mờ ở đoạn cuối.
  private stepDamageNumbers(deltaMs: number): void {
    const dn = GAME_CONFIG.DAMAGE_NUMBER;
    for (const item of this.damageNumberPool) {
      if (!item.active) continue;
      item.elapsed += deltaMs;
      const t = item.elapsed / dn.DURATION_MS;
      if (t >= 1) {
        item.active = false;
        item.obj.setVisible(false);
        continue;
      }
      const inv = 1 - t;
      item.obj.y = item.startY - dn.RISE_PX * (1 - inv * inv * inv);

      const popLeft = 1 - Math.min(1, item.elapsed / dn.POP_MS);
      item.obj.setScale(item.baseScale + (item.peakScale - item.baseScale) * popLeft * popLeft);

      item.obj.alpha = t < dn.FADE_START ? 1 : 1 - (t - dn.FADE_START) / (1 - dn.FADE_START);
    }
  }

  private stepPool(pool: FloatingTextItem[], deltaMs: number, duration: number, rise: number): void {
    for (const item of pool) {
      if (!item.active) continue;
      item.elapsed += deltaMs;
      const t = item.elapsed / duration;
      if (t >= 1) {
        item.active = false;
        item.obj.setVisible(false);
      } else {
        item.obj.y = item.startY - rise * t;
        item.obj.alpha = 1 - t;
      }
    }
  }

  triggerShake(intensity: number, durationMs: number): void {
    if (this.ctx.ui.shakeEnabled) {
      this.scene.cameras.main.shake(durationMs, intensity / 800);
    }
  }
}
