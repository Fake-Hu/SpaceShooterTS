import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SHAPES, ENEMY_SPECS } from "../../data/enemies";
import type { EnemyShape, EnemyTier } from "../../types";
import { formatCompactNumber } from "../formulas";
import { debrisTextureKey, FX_FLASH_TEXTURE_KEY, FX_RING_TEXTURE_KEY } from "../textures";
import type { GameContext } from "./GameContext";

type DeathTierConfig = (typeof GAME_CONFIG.JUICE.DEATH.TIER)[EnemyTier];

function colorToNumber(hex: string): number {
  return parseInt(hex.replace("#", ""), 16);
}

// Vòng sóng / chớp trắng khi quái chết: Image cố định trong pool, cập nhật tay mỗi frame (không tween).
interface FxItem {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  elapsed: number;
  fromScale: number;
  toScale: number;
  alpha: number;
}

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
  // Mảnh vỡ khi quái chết: mỗi hình quái một emitter pooled (Juice-1).
  private readonly debrisEmitters = new Map<
    EnemyShape,
    Phaser.GameObjects.Particles.ParticleEmitter
  >();
  private readonly ringPool: FxItem[] = [];
  private readonly flashPool: FxItem[] = [];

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

    // Hiệu ứng khi quái chết (Juice-1): 4 emitter mảnh vỡ (tint đặt trước mỗi lần nổ), pool vòng sóng và chớp.
    const death = GAME_CONFIG.JUICE.DEATH;
    for (const shape of ENEMY_SHAPES) {
      const emitter = scene.add
        .particles(0, 0, debrisTextureKey(shape), {
          speed: { min: death.DEBRIS.SPEED_MIN, max: death.DEBRIS.SPEED_MAX },
          rotate: { min: 0, max: 360 },
          scale: { start: death.DEBRIS.SCALE_START, end: 0 },
          alpha: { start: 1, end: 0 },
          lifespan: { min: death.DEBRIS.LIFESPAN_MIN_MS, max: death.DEBRIS.LIFESPAN_MAX_MS },
          reserve: death.DEBRIS.RESERVE,
          emitting: false
        })
        .setDepth(12);
      this.debrisEmitters.set(shape, emitter);
    }
    for (let i = 0; i < death.SHOCKWAVE.POOL_SIZE; i++) {
      this.ringPool.push(this.createFxItem(FX_RING_TEXTURE_KEY, 11));
    }
    for (let i = 0; i < death.FLASH.POOL_SIZE; i++) {
      this.flashPool.push(this.createFxItem(FX_FLASH_TEXTURE_KEY, 13));
    }
  }

  private createFxItem(textureKey: string, depth: number): FxItem {
    const obj = this.scene.add
      .image(0, 0, textureKey)
      .setDepth(depth)
      .setBlendMode("ADD")
      .setVisible(false);
    return { obj, active: false, elapsed: 0, fromScale: 1, toScale: 1, alpha: 1 };
  }

  reset(): void {
    for (const emitter of this.debrisEmitters.values()) emitter.killAll();
    for (const item of this.ringPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
    for (const item of this.flashPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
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

  // Quái chết (Juice-1): mảnh vỡ đúng hình quái + vòng sóng + chớp trắng + rung, mức độ theo bậc quái.
  spawnEnemyDeath(shape: EnemyShape, tier: EnemyTier, x: number, y: number): void {
    const cfg = GAME_CONFIG.JUICE.DEATH.TIER[tier];
    const color = colorToNumber(ENEMY_SPECS[shape].color);
    this.burstDebris(shape, color, cfg.DEBRIS, x, y);
    this.startRingAndFlash(x, y, color, cfg);
    this.triggerShake(cfg.SHAKE_INTENSITY, cfg.SHAKE_MS);
  }

  // Boss chết: mảnh vỡ của cả 4 hình quái (mỗi hình dùng màu riêng), vòng sóng lớn, chớp lớn, rung mạnh.
  spawnBossDeath(x: number, y: number): void {
    const death = GAME_CONFIG.JUICE.DEATH;
    const cfg = death.TIER.boss;
    for (const shape of ENEMY_SHAPES) {
      this.burstDebris(shape, colorToNumber(ENEMY_SPECS[shape].color), cfg.DEBRIS, x, y);
    }
    this.startRingAndFlash(x, y, colorToNumber(death.BOSS_RING_COLOR), cfg);
    this.triggerShake(cfg.SHAKE_INTENSITY, cfg.SHAKE_MS);
  }

  private burstDebris(shape: EnemyShape, color: number, count: number, x: number, y: number): void {
    const emitter = this.debrisEmitters.get(shape);
    if (!emitter || count <= 0) return;
    emitter.setParticleTint(color);
    emitter.explode(count, x, y);
  }

  private startRingAndFlash(x: number, y: number, ringColor: number, cfg: DeathTierConfig): void {
    const death = GAME_CONFIG.JUICE.DEATH;
    const ringTo = (cfg.RING_RADIUS * 2) / death.SHOCKWAVE.TEXTURE_PX;
    this.startFx(this.ringPool, x, y, ringTo * death.SHOCKWAVE.START_RATIO, ringTo, cfg.RING_ALPHA, ringColor);
    const flashTo = (death.FLASH.BASE_SIZE_PX * cfg.FLASH_SCALE) / death.FLASH.TEXTURE_PX;
    this.startFx(this.flashPool, x, y, flashTo * death.FLASH.START_RATIO, flashTo, cfg.FLASH_ALPHA, 0xffffff);
  }

  // Lấy slot trống (không có thì dùng lại slot cũ nhất) rồi bật hiệu ứng.
  private startFx(
    pool: FxItem[],
    x: number,
    y: number,
    fromScale: number,
    toScale: number,
    alpha: number,
    tint: number
  ): void {
    if (pool.length === 0 || alpha <= 0) return;
    let slot: FxItem | undefined;
    let oldest = pool[0];
    for (const item of pool) {
      if (!item.active) {
        slot = item;
        break;
      }
      if (item.elapsed > oldest.elapsed) oldest = item;
    }
    slot ??= oldest;

    slot.active = true;
    slot.elapsed = 0;
    slot.fromScale = fromScale;
    slot.toScale = toScale;
    slot.alpha = alpha;
    slot.obj.setTint(tint);
    slot.obj.setPosition(x, y);
    slot.obj.setScale(fromScale);
    slot.obj.setAlpha(alpha);
    slot.obj.setVisible(true);
  }

  // Nở nhanh rồi chậm (bậc ba), mờ dần tuyến tính. Chỉ gọi setScale/setAlpha cho slot đang hoạt động.
  private stepFx(pool: FxItem[], deltaMs: number, durationMs: number): void {
    for (const item of pool) {
      if (!item.active) continue;
      item.elapsed += deltaMs;
      const t = durationMs > 0 ? item.elapsed / durationMs : 1;
      if (t >= 1) {
        item.active = false;
        item.obj.setVisible(false);
        continue;
      }
      const inv = 1 - t;
      item.obj.setScale(item.fromScale + (item.toScale - item.fromScale) * (1 - inv * inv * inv));
      item.obj.setAlpha(item.alpha * inv);
    }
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
  // `damageRatio` = sát thương / Atk thực tế: chọn mốc cỡ số (DAMAGE_NUMBER.TIERS), đòn càng mạnh số càng to và đậm.
  addDamageNumber(
    x: number,
    y: number,
    damage: number,
    isCrit: boolean,
    damageRatio: number
  ): void {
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

    let tier = dn.TIERS[0];
    for (const candidate of dn.TIERS) {
      if (damageRatio > candidate.MIN_RATIO) tier = candidate;
    }

    const startX = x + (Math.random() - 0.5) * (isCrit ? dn.CRIT_JITTER_X : dn.JITTER_X);
    const color = isCrit ? dn.CRIT_COLOR : dn.COLOR;
    const stroke = (isCrit ? dn.CRIT_STROKE_PX : dn.STROKE_PX) + tier.STROKE_BONUS;
    slot.active = true;
    slot.elapsed = 0;
    slot.startY = y;
    slot.baseScale = tier.SCALE * (isCrit ? dn.CRIT_SCALE : 1);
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
    const death = GAME_CONFIG.JUICE.DEATH;
    this.stepFx(this.ringPool, deltaMs, death.SHOCKWAVE.MS);
    this.stepFx(this.flashPool, deltaMs, death.FLASH.MS);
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
    if (intensity > 0 && durationMs > 0 && this.ctx.ui.shakeEnabled) {
      this.scene.cameras.main.shake(durationMs, intensity / 800);
    }
  }
}
