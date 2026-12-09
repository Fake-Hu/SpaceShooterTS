import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { EnemyTier } from "../../types";
import { calculateDamageNumberDuration, formatCompactNumber } from "../formulas";
import {
  FX_FIREBALL_TEXTURE_KEY,
  FX_RING_TEXTURE_KEY,
  FX_SCREEN_FLASH_TEXTURE_KEY,
  FX_SPARK_TEXTURE_KEY
} from "../textures";
import type { GameContext } from "./GameContext";

const ENEMY_TIERS: readonly EnemyTier[] = ["normal", "elite", "super", "boss"];
const MAX_PENDING_FIREBALLS = 16;

function colorToNumber(hex: string): number {
  return parseInt(hex.replace("#", ""), 16);
}

// Giảm tốc theo hàm mũ cho tàn lửa và tro xám (vận tốc nhân exp(-drag * giây)).
class DragProcessor extends Phaser.GameObjects.Particles.ParticleProcessor {
  private readonly drag: number;

  constructor(drag: number) {
    super(0, 0);
    this.drag = drag;
  }

  override update(
    particle: Phaser.GameObjects.Particles.Particle,
    _delta: number,
    step: number
  ): void {
    const k = Math.exp(-this.drag * step);
    particle.velocityX *= k;
    particle.velocityY *= k;
  }
}

// Cầu lửa / vòng sóng: Image cố định trong pool, cập nhật tay mỗi frame (không tween).
interface FxItem {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  elapsed: number;
  durationMs: number;
  fromScale: number;
  toScale: number;
  alpha: number;
}

// Hàng chờ cố định cho các cầu lửa nổ lệch thời điểm khi Boss chết (tránh tạo timer mới).
interface PendingFireball {
  active: boolean;
  delayLeftMs: number;
  x: number;
  y: number;
  sizePx: number;
  durationMs: number;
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
  // Tàn lửa theo bậc quái + tro xám Boss (giảm tốc bằng DragProcessor) + pool cầu lửa & sóng xung kích (Juice-1).
  private readonly sparkEmitters = new Map<
    EnemyTier,
    Phaser.GameObjects.Particles.ParticleEmitter
  >();
  private readonly ashEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly fireballPool: FxItem[] = [];
  private readonly ringPool: FxItem[] = [];
  private readonly pendingFireballs: PendingFireball[] = [];
  private readonly screenFlash: Phaser.GameObjects.Image;
  private screenFlashActive = false;
  private screenFlashElapsed = 0;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    // Pooled ParticleEmitter duy nhất cho va chạm người chơi / đạn địch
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

    // Hiệu ứng nổ & trúng đạn (Juice-1): tàn lửa, tro xám, pool cầu lửa/vòng sóng, hàng chờ nổ lệch, chớp trắng toàn màn.
    const death = GAME_CONFIG.JUICE.DEATH;
    for (const tier of ENEMY_TIERS) {
      const cfg = death.TIER[tier];
      if (cfg.SPARKS <= 0) continue;
      const emitter = scene.add
        .particles(0, 0, FX_SPARK_TEXTURE_KEY, {
          speed: { min: cfg.SPARK_SPEED_MIN, max: cfg.SPARK_SPEED_MAX },
          scale: { start: cfg.SPARK_SCALE, end: 0 },
          alpha: { start: 1, end: 0 },
          lifespan: cfg.SPARK_MS,
          rotate: {
            onEmit: (particle?: Phaser.GameObjects.Particles.Particle) =>
              particle
                ? Phaser.Math.RadToDeg(Math.atan2(particle.velocityY, particle.velocityX))
                : 0
          },
          tint: death.SPARK_COLORS,
          blendMode: "ADD",
          reserve: cfg.SPARKS * death.SPARK_RESERVE_BURSTS,
          emitting: false
        })
        .setDepth(13);
      if (cfg.SPARK_DRAG > 0) {
        emitter.addParticleProcessor(new DragProcessor(cfg.SPARK_DRAG));
      }
      this.sparkEmitters.set(tier, emitter);
    }

    const ash = death.ASH;
    this.ashEmitter = scene.add
      .particles(0, 0, "particle_dot", {
        speed: { min: ash.SPEED_MIN, max: ash.SPEED_MAX },
        scale: { start: ash.SCALE, end: 0 },
        alpha: { start: ash.ALPHA, end: 0 },
        lifespan: { min: ash.LIFE_MIN_MS, max: ash.LIFE_MAX_MS },
        tint: ash.COLOR,
        reserve: ash.RESERVE,
        emitting: false
      })
      .setDepth(10);
    if (ash.DRAG > 0) {
      this.ashEmitter.addParticleProcessor(new DragProcessor(ash.DRAG));
    }

    for (let i = 0; i < death.FIREBALL.POOL_SIZE; i++) {
      this.fireballPool.push(this.createFxItem(FX_FIREBALL_TEXTURE_KEY, 12));
    }
    for (let i = 0; i < death.SHOCKWAVE.POOL_SIZE; i++) {
      this.ringPool.push(this.createFxItem(FX_RING_TEXTURE_KEY, 11));
    }
    for (let i = 0; i < MAX_PENDING_FIREBALLS; i++) {
      this.pendingFireballs.push({
        active: false,
        delayLeftMs: 0,
        x: 0,
        y: 0,
        sizePx: 0,
        durationMs: 0
      });
    }

    const W = scene.scale.width;
    const H = scene.scale.height;
    const oversize = death.SCREEN_FLASH.OVERSIZE_PX;
    this.screenFlash = scene.add
      .image(W / 2, H / 2, FX_SCREEN_FLASH_TEXTURE_KEY)
      .setDisplaySize(W + oversize * 2, H + oversize * 2)
      .setScrollFactor(0)
      .setDepth(20)
      .setVisible(false);
  }

  private createFxItem(textureKey: string, depth: number): FxItem {
    const obj = this.scene.add
      .image(0, 0, textureKey)
      .setDepth(depth)
      .setBlendMode("ADD")
      .setVisible(false);
    return { obj, active: false, elapsed: 0, durationMs: 0, fromScale: 1, toScale: 1, alpha: 1 };
  }

  reset(): void {
    this.explosionEmitter.killAll();
    for (const emitter of this.sparkEmitters.values()) emitter.killAll();
    this.ashEmitter.killAll();
    for (const item of this.pendingFireballs) item.active = false;
    for (const item of this.fireballPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
    for (const item of this.ringPool) {
      item.active = false;
      item.obj.setVisible(false);
    }
    this.screenFlashActive = false;
    this.screenFlashElapsed = 0;
    this.screenFlash.setVisible(false);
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
    const colorNum = colorToNumber(colorHex);
    this.explosionEmitter.setParticleTint(colorNum);
    this.explosionEmitter.explode(count, x, y);
  }

  // Đạn trúng quái / Boss: một cầu lửa cam vàng nhỏ, không hạt.
  spawnBulletHit(x: number, y: number): void {
    const hit = GAME_CONFIG.JUICE.HIT_FIREBALL;
    if (hit.SIZE_PX <= 0 || hit.MS <= 0) return;
    this.startFireball(x, y, hit.SIZE_PX, hit.MS);
  }

  // Vòng nổ AoE dùng chung cho kỹ năng (tái sử dụng ringPool + fireballPool, không tạo đối tượng mới).
  spawnSkillBlast(
    x: number,
    y: number,
    radiusPx: number,
    colorNum: number,
    durationMs: number,
    fireballPx = 0
  ): void {
    const death = GAME_CONFIG.JUICE.DEATH;
    if (radiusPx > 0 && durationMs > 0) {
      // Vòng vẽ trong texture chiếm ~0,8126 đường kính texture nên chia theo hệ số này để khớp bán kính thật.
      const ringTo = (radiusPx * 2) / (death.SHOCKWAVE.TEXTURE_PX * 0.8126);
      this.startFx(
        this.ringPool,
        x,
        y,
        ringTo * death.SHOCKWAVE.START_RATIO,
        ringTo,
        0.85,
        colorNum,
        durationMs
      );
    }
    if (fireballPx > 0) {
      this.startFireball(x, y, fireballPx, Math.min(220, durationMs));
    }
  }

  // Quái chết (Juice-1): cầu lửa cam vàng + sóng xung kích mảnh + tàn lửa + rung, mức độ theo bậc quái.
  spawnEnemyDeath(tier: EnemyTier, x: number, y: number): void {
    this.spawnDeathExplosion(tier, x, y);
  }

  // Boss chết: nhiều cầu lửa nổ lệch nhau + 40 tia lửa + 40 hạt tro + sóng lớn + chớp trắng toàn màn hình + rung mạnh.
  spawnBossDeath(x: number, y: number): void {
    this.spawnDeathExplosion("boss", x, y);
    this.triggerScreenFlash();
  }

  private spawnDeathExplosion(tier: EnemyTier, x: number, y: number): void {
    const death = GAME_CONFIG.JUICE.DEATH;
    const cfg = death.TIER[tier];

    for (let i = 0; i < cfg.FIREBALLS; i++) {
      const sizePx =
        cfg.FIREBALL_MIN_PX + Math.random() * (cfg.FIREBALL_MAX_PX - cfg.FIREBALL_MIN_PX);
      const fx = i === 0 ? x : x + (Math.random() * 2 - 1) * cfg.FIREBALL_SPREAD_X;
      const fy = i === 0 ? y : y + (Math.random() * 2 - 1) * cfg.FIREBALL_SPREAD_Y;
      const delay = i === 0 || cfg.FIREBALL_DELAY_MS <= 0 ? 0 : Math.random() * cfg.FIREBALL_DELAY_MS;
      if (delay <= 0) {
        this.startFireball(fx, fy, sizePx, cfg.FIREBALL_MS);
      } else {
        this.queueFireball(delay, fx, fy, sizePx, cfg.FIREBALL_MS);
      }
    }

    const ringTo = (cfg.RING_RADIUS * 2) / death.SHOCKWAVE.TEXTURE_PX;
    this.startFx(
      this.ringPool,
      x,
      y,
      ringTo * death.SHOCKWAVE.START_RATIO,
      ringTo,
      cfg.RING_ALPHA,
      colorToNumber(death.SHOCKWAVE.COLOR),
      cfg.RING_MS
    );

    if (cfg.SPARKS > 0) {
      this.sparkEmitters.get(tier)?.explode(cfg.SPARKS, x, y);
    }
    if (cfg.ASH > 0) {
      this.ashEmitter.explode(cfg.ASH, x, y);
    }
    this.triggerShake(cfg.SHAKE_INTENSITY, cfg.SHAKE_MS);
  }

  private startFireball(x: number, y: number, sizePx: number, durationMs: number): void {
    const fb = GAME_CONFIG.JUICE.DEATH.FIREBALL;
    const toScale = sizePx / fb.TEXTURE_PX;
    this.startFx(
      this.fireballPool,
      x,
      y,
      toScale * fb.START_RATIO,
      toScale,
      1,
      0xffffff,
      durationMs
    );
  }

  private queueFireball(
    delayMs: number,
    x: number,
    y: number,
    sizePx: number,
    durationMs: number
  ): void {
    for (const slot of this.pendingFireballs) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.x = x;
        slot.y = y;
        slot.sizePx = sizePx;
        slot.durationMs = durationMs;
        return;
      }
    }
    // Dự phòng nếu hàng chờ đầy: nổ ngay thay vì rơi mất.
    this.startFireball(x, y, sizePx, durationMs);
  }

  private triggerScreenFlash(): void {
    const sf = GAME_CONFIG.JUICE.DEATH.SCREEN_FLASH;
    if (sf.ALPHA <= 0 || sf.MS <= 0) return;
    this.screenFlashActive = true;
    this.screenFlashElapsed = 0;
    this.screenFlash.setAlpha(sf.ALPHA);
    this.screenFlash.setVisible(true);
  }

  // Lấy slot trống (không có thì dùng lại slot cũ nhất) rồi bật hiệu ứng.
  private startFx(
    pool: FxItem[],
    x: number,
    y: number,
    fromScale: number,
    toScale: number,
    alpha: number,
    tint: number,
    durationMs: number
  ): void {
    if (pool.length === 0 || alpha <= 0 || durationMs <= 0) return;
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
    slot.durationMs = durationMs;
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
  private stepFx(pool: FxItem[], deltaMs: number): void {
    for (const item of pool) {
      if (!item.active) continue;
      item.elapsed += deltaMs;
      const t = item.durationMs > 0 ? item.elapsed / item.durationMs : 1;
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

  private stepPendingFireballs(deltaMs: number): void {
    for (const slot of this.pendingFireballs) {
      if (!slot.active) continue;
      slot.delayLeftMs -= deltaMs;
      if (slot.delayLeftMs <= 0) {
        slot.active = false;
        this.startFireball(slot.x, slot.y, slot.sizePx, slot.durationMs);
      }
    }
  }

  private stepScreenFlash(deltaMs: number): void {
    if (!this.screenFlashActive) return;
    const sf = GAME_CONFIG.JUICE.DEATH.SCREEN_FLASH;
    this.screenFlashElapsed += deltaMs;
    const t = sf.MS > 0 ? this.screenFlashElapsed / sf.MS : 1;
    if (t >= 1) {
      this.screenFlashActive = false;
      this.screenFlash.setVisible(false);
      return;
    }
    this.screenFlash.setAlpha(sf.ALPHA * (1 - t));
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
    this.stepPendingFireballs(deltaMs);
    this.stepFx(this.fireballPool, deltaMs);
    this.stepFx(this.ringPool, deltaMs);
    this.stepScreenFlash(deltaMs);
  }

  // Bật to rồi thu về (bình phương, nhanh rồi chậm), bay lên giảm tốc, chỉ mờ ở đoạn cuối.
  private stepDamageNumbers(deltaMs: number): void {
    const dn = GAME_CONFIG.DAMAGE_NUMBER;
    const durationMs = calculateDamageNumberDuration(dn.DURATION_MS, this.ctx.playerLevel);
    for (const item of this.damageNumberPool) {
      if (!item.active) continue;
      item.elapsed += deltaMs;
      const t = item.elapsed / durationMs;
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
