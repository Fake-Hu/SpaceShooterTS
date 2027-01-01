import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { SHIPS } from "../../data/ships";
import { calculateEnemyHitDamage } from "../formulas";
import {
  FX_MUZZLE_TEXTURE_KEY,
  FX_THRUSTER_TEXTURE_KEY,
  PLAYER_TEXTURE_KEY,
  playerTextureKey
} from "../textures";
import type { GameContext, InputAction } from "./GameContext";

export interface ShipPose {
  x: number;
  y: number;
  muzzleX: number;
  muzzleY: number;
  tiltRad: number;
}

export interface PlayerHitCallbacks {
  onShake: (intensity: number, durationMs: number) => void;
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onPlayerDamaged?: () => void;
  onGameOver: () => void;
}

// Nguồn một đòn đánh vào người chơi (§6.3).
export interface PlayerHitSource {
  damageMul: number;
  isBossWaveCollision: boolean;
  baseDamage?: number;
}

// damaged: đã trừ HP (quái va chạm sẽ chết). blocked: Khiên chặn đòn (quái va chạm vẫn chết như khi mất HP).
// dodged: né, không nhận sát thương (quái không chết), bất tử ngắn. ignored: đang bất tử (quái không chết).
export type PlayerHitResult = "damaged" | "blocked" | "dodged" | "ignored";

export class PlayerSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;

  readonly sprite: Phaser.Physics.Arcade.Sprite;
  private readonly thruster: Phaser.GameObjects.Image;
  private readonly muzzle: Phaser.GameObjects.Image;
  private readonly shieldRing: Phaser.GameObjects.Graphics;
  private readonly exhaustEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  private nextExhaustAt = 0;
  private muzzleUntil = 0;
  private hitFlashUntil = 0;
  private isHitFlashing = false;
  private tiltRad = 0;
  // Micro-pulse khi nhặt hạt EXP (§8.1): mốc simTime bắt đầu, -1 nếu không đang phình.
  private pulseStartMs = -1;
  private dragDeltaX = 0;
  private dragDeltaY = 0;

  private readonly activeActions = new Set<InputAction>();
  // Kéo tương đối: chỉ di chuyển theo độ lệch của ngón tay/chuột, không "dịch chuyển tức thời" khi chạm.
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    const W = scene.scale.width;
    const H = scene.scale.height;

    this.thruster = scene.add
      .image(0, 0, FX_THRUSTER_TEXTURE_KEY)
      .setOrigin(0.5, 0)
      .setBlendMode("ADD")
      .setDepth(4.15)
      .setVisible(false);

    this.sprite = scene.physics.add.sprite(
      W / 2,
      H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40,
      PLAYER_TEXTURE_KEY
    );
    this.sprite.setDepth(5);
    const pBody = this.sprite.body as Phaser.Physics.Arcade.Body;
    pBody.setSize(GAME_CONFIG.PLAYER.WIDTH - 14, GAME_CONFIG.PLAYER.HEIGHT - 14, true);
    this.sprite.setVisible(false);

    this.muzzle = scene.add
      .image(0, 0, FX_MUZZLE_TEXTURE_KEY)
      .setOrigin(0.5)
      .setBlendMode("ADD")
      .setDepth(6)
      .setVisible(false);

    const shieldRadius = Math.max(GAME_CONFIG.PLAYER.WIDTH, GAME_CONFIG.PLAYER.HEIGHT) * 0.62;
    this.shieldRing = scene.add
      .graphics()
      .setDepth(7)
      .setBlendMode("ADD")
      .setVisible(false);
    this.shieldRing.lineStyle(2.4, 0x38bdf8, 0.85);
    this.shieldRing.strokeCircle(0, 0, shieldRadius);
    this.shieldRing.lineStyle(1.4, 0xe879f9, 0.55);
    this.shieldRing.strokeCircle(0, 0, shieldRadius - 5);

    const trailCfg = GAME_CONFIG.JUICE.PLAYER_TRAIL;
    this.exhaustEmitter = scene.add
      .particles(0, 0, "particle_dot", {
        speed: { min: trailCfg.EXHAUST_SPEED_MIN, max: trailCfg.EXHAUST_SPEED_MAX },
        angle: { min: 76, max: 104 },
        scale: { start: 0.72, end: 0 },
        alpha: { start: 0.7, end: 0 },
        lifespan: trailCfg.EXHAUST_LIFE_MS,
        blendMode: "ADD",
        reserve: trailCfg.EXHAUST_RESERVE,
        emitting: false
      })
      .setDepth(3.55);

    scene.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.ctx.gameState !== "playing") return;
      this.ctx.soundMgr.ensureContext();
      // Chỉ theo dõi một con trỏ; chạm thêm ngón thứ hai không làm tàu nhảy.
      if (this.dragPointerId !== null) return;
      this.dragPointerId = pointer.id;
      this.lastPointerX = pointer.x;
      this.lastPointerY = pointer.y;
    });
    scene.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.ctx.gameState !== "playing") return;
      if (this.dragPointerId === null || pointer.id !== this.dragPointerId) return;
      const dx = pointer.x - this.lastPointerX;
      const dy = pointer.y - this.lastPointerY;
      this.lastPointerX = pointer.x;
      this.lastPointerY = pointer.y;
      if (dx !== 0 || dy !== 0) {
        this.dragDeltaX += dx;
        this.dragDeltaY += dy;
        this.moveTo(this.sprite.x + dx, this.sprite.y + dy);
      }
    });
    scene.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.dragPointerId) return;
      this.dragPointerId = null;
    });
  }

  setInputAction(action: InputAction, active: boolean): void {
    if (active) this.activeActions.add(action);
    else this.activeActions.delete(action);
  }

  clearInputs(): void {
    this.activeActions.clear();
    this.dragPointerId = null;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
  }

  reset(): void {
    this.muzzleUntil = 0;
    this.hitFlashUntil = 0;
    this.nextExhaustAt = 0;
    this.tiltRad = 0;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    if (this.isHitFlashing) {
      this.isHitFlashing = false;
      this.sprite.clearTint();
    }
    this.pulseStartMs = -1;
    this.sprite.setScale(1);
    this.sprite.setRotation(0);
    this.thruster.setVisible(false);
    this.muzzle.setVisible(false);
    this.shieldRing.setVisible(false);
    this.exhaustEmitter.killAll();
  }

  hide(): void {
    this.sprite.setVisible(false);
    this.thruster.setVisible(false);
    this.muzzle.setVisible(false);
    this.shieldRing.setVisible(false);
    this.exhaustEmitter.killAll();
  }

  // Nhặt hạt EXP: tàu phình nhẹ rồi thu về (PLAYER.MICRO_PULSE_*), cùng cách với hit punch của quái.
  triggerPickupPulse(): void {
    this.pulseStartMs = this.ctx.simTime;
  }

  // Vị trí tâm tàu và đầu nòng (theo góc nghiêng hiện tại), ghi vào `out` để không cấp phát trong update.
  getShipPose(out: ShipPose): ShipPose {
    const muz = GAME_CONFIG.JUICE.MUZZLE;
    const sin = Math.sin(this.tiltRad);
    const cos = Math.cos(this.tiltRad);
    out.x = this.sprite.x;
    out.y = this.sprite.y;
    out.muzzleX = this.sprite.x - muz.OFFSET_Y * sin;
    out.muzzleY = this.sprite.y + muz.OFFSET_Y * cos;
    out.tiltRad = this.tiltRad;
    return out;
  }

  triggerMuzzleFlash(): void {
    const muz = GAME_CONFIG.JUICE.MUZZLE;
    if (muz.MS > 0) {
      this.muzzleUntil = this.ctx.simTime + muz.MS;
    }
  }

  initRun(): void {
    const c = this.ctx;
    const ship = SHIPS[c.selectedShip];
    c.playerMaxHp = GAME_CONFIG.PLAYER.MAX_HP;
    c.playerHp = c.playerMaxHp;
    this.muzzleUntil = 0;
    this.hitFlashUntil = 0;
    this.tiltRad = 0;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    c.invincibleUntil = 0;
    c.powerupInvincibleUntil = 0;
    c.atkBoostUntil = 0;
    c.overclockUntil = 0;
    c.overclockDamageBonus = 0;
    c.overclockAtkActive = false;
    c.overclockCdrActive = false;
    c.shieldLayers = 0;
    c.shieldMaxLayers = 0;
    c.shieldHasBarrier = false;
    c.shieldBarrierUntil = 0;

    const W = this.scene.scale.width;
    const H = this.scene.scale.height;
    const texKey = playerTextureKey(c.selectedShip);
    this.sprite.setTexture(texKey);
    this.thruster.setTint(ship.accentHex);
    this.muzzle.setTint(ship.accentHex);
    this.exhaustEmitter.setParticleTint(ship.accentHex);
    this.exhaustEmitter.killAll();
    this.nextExhaustAt = 0;
    this.sprite.setPosition(W / 2, H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40);
    this.pulseStartMs = -1;
    this.sprite.setScale(1);
    this.sprite.setRotation(0);
    if (this.isHitFlashing) {
      this.isHitFlashing = false;
      this.sprite.clearTint();
    }
    this.shieldRing.setVisible(false);
    this.sprite.setVisible(true);
    (this.sprite.body as Phaser.Physics.Arcade.Body).enable = true;
  }

  moveTo(x: number, y: number): void {
    const hw = GAME_CONFIG.PLAYER.WIDTH / 2;
    const hh = GAME_CONFIG.PLAYER.HEIGHT / 2;
    const cx = Phaser.Math.Clamp(x, 12 + hw, this.scene.scale.width - 12 - hw);
    const cy = Phaser.Math.Clamp(y, 18 + hh, this.scene.scale.height - 16 - hh);
    this.sprite.setPosition(cx, cy);
  }

  update(dtFactor: number): void {
    const c = this.ctx;

    let moveX = 0;
    let moveY = 0;
    if (this.activeActions.has("left")) moveX -= 1;
    if (this.activeActions.has("right")) moveX += 1;
    if (this.activeActions.has("up")) moveY -= 1;
    if (this.activeActions.has("down")) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const invSqrt2 = 0.7071;
      moveX *= invSqrt2;
      moveY *= invSqrt2;
    }

    if (moveX !== 0 || moveY !== 0) {
      const speed = GAME_CONFIG.PLAYER.SPEED;
      this.moveTo(
        this.sprite.x + moveX * speed * dtFactor,
        this.sprite.y + moveY * speed * dtFactor
      );
    }

    // Tàu nghiêng mượt theo hướng di chuyển (bàn phím hoặc kéo tay)
    const tiltCfg = GAME_CONFIG.JUICE.SHIP_TILT;
    let horizRatio = moveX;
    if (horizRatio === 0 && this.dragDeltaX !== 0) {
      horizRatio = Phaser.Math.Clamp(this.dragDeltaX / (tiltCfg.DRAG_REF_PX * dtFactor), -1, 1);
    }
    const targetTilt = horizRatio * Phaser.Math.DegToRad(tiltCfg.MAX_DEG);
    const dtSec = (dtFactor * GAME_CONFIG.PHYSICS.FRAME_MS) / 1000;
    const tiltBlend = 1 - Math.exp(-tiltCfg.SMOOTH_RATE * dtSec);
    this.tiltRad += (targetTilt - this.tiltRad) * tiltBlend;
    this.sprite.setRotation(this.tiltRad);

    // Micro-pulse: phình nhẹ rồi thu về (bình phương, nhanh rồi chậm). Chỉ đổi scale khi giá trị thay đổi.
    let pulse = 1;
    if (this.pulseStartMs >= 0) {
      const t = (c.simTime - this.pulseStartMs) / GAME_CONFIG.PLAYER.MICRO_PULSE_MS;
      if (t >= 1) {
        this.pulseStartMs = -1;
      } else {
        const inv = 1 - t;
        pulse = 1 + GAME_CONFIG.PLAYER.MICRO_PULSE_SCALE * inv * inv;
      }
    }
    if (this.sprite.scaleX !== pulse) this.sprite.setScale(pulse);

    const isBlinkHidden =
      c.simTime < c.invincibleUntil && Math.floor(c.simTime / 90) % 2 === 0;
    this.sprite.setVisible(!isBlinkHidden);

    const flashCfg = GAME_CONFIG.JUICE.PLAYER_HIT_FLASH;
    const flashing = flashCfg.MS > 0 && c.simTime < this.hitFlashUntil;
    if (flashing !== this.isHitFlashing) {
      this.isHitFlashing = flashing;
      if (flashing) {
        this.sprite.setTint(flashCfg.COLOR).setTintMode(Phaser.TintModes.ADD);
      } else {
        this.sprite.clearTint();
      }
    }

    const sin = Math.sin(this.tiltRad);
    const cos = Math.cos(this.tiltRad);
    const thr = GAME_CONFIG.JUICE.THRUSTER;
    const goingForward = moveY < 0 || this.dragDeltaY < -1.5;
    const goingBackward = moveY > 0 || this.dragDeltaY > 1.5;
    const thrScaleY = goingForward
      ? thr.FORWARD_SCALE_Y
      : goingBackward
        ? thr.BACKWARD_SCALE_Y
        : thr.BASE_SCALE_Y;
    const flicker = 1 + Math.sin(c.simTime * thr.FLICKER_SPEED) * thr.FLICKER_AMP;
    const thrX = this.sprite.x - thr.OFFSET_Y * sin;
    const thrY = this.sprite.y + thr.OFFSET_Y * cos;
    this.thruster
      .setPosition(thrX, thrY)
      .setRotation(this.tiltRad)
      .setScale(0.9 + 0.1 * flicker, thrScaleY * flicker)
      .setAlpha(thr.ALPHA)
      .setVisible(!isBlinkHidden);

    const trailCfg = GAME_CONFIG.JUICE.PLAYER_TRAIL;
    const exhaustGap = c.advancedFxEnabled
      ? trailCfg.EXHAUST_INTERVAL_MS
      : trailCfg.EXHAUST_INTERVAL_MS * 2;
    if (!isBlinkHidden && c.simTime >= this.nextExhaustAt) {
      this.nextExhaustAt = c.simTime + exhaustGap;
      this.exhaustEmitter.explode(1, thrX, thrY + 6);
    }

    const muz = GAME_CONFIG.JUICE.MUZZLE;
    if (muz.MS > 0 && c.simTime < this.muzzleUntil && !isBlinkHidden) {
      const leftRatio = (this.muzzleUntil - c.simTime) / muz.MS;
      this.muzzle
        .setPosition(this.sprite.x - muz.OFFSET_Y * sin, this.sprite.y + muz.OFFSET_Y * cos)
        .setRotation(this.tiltRad)
        .setScale(0.55 + 0.55 * leftRatio)
        .setAlpha(muz.ALPHA * leftRatio)
        .setVisible(true);
    } else if (this.muzzle.visible) {
      this.muzzle.setVisible(false);
    }

    const shieldActive =
      c.devGodMode ||
      c.simTime < c.powerupInvincibleUntil ||
      c.simTime < c.shieldBarrierUntil;
    if (shieldActive) {
      const shieldPulse = 1 + 0.045 * Math.sin(c.simTime * 0.008);
      const shieldAlpha = 0.65 + 0.25 * Math.sin(c.simTime * 0.011);
      this.shieldRing
        .setPosition(this.sprite.x, this.sprite.y)
        .setScale(shieldPulse)
        .setAlpha(shieldAlpha)
        .setVisible(true);
    } else if (this.shieldRing.visible) {
      this.shieldRing.setVisible(false);
    }

    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
  }

  handleHit(source: PlayerHitSource, callbacks: PlayerHitCallbacks): PlayerHitResult {
    const c = this.ctx;
    if (
      c.devGodMode ||
      c.simTime < c.powerupInvincibleUntil ||
      c.simTime < c.shieldBarrierUntil ||
      c.simTime < c.invincibleUntil
    ) {
      return "ignored";
    }

    if (c.stats.rollDodge(Math.random())) {
      // Né thành công: bất tử ngắn (nhấp nháy), đồng thời tránh tung né lại mỗi frame khi quái còn chồng lên tàu.
      c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.DODGE_INVINCIBLE_MS;
      c.ui.achievements.notify("dodge");
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "NÉ", "#38bdf8");
      return "dodged";
    }

    // Khiên chặn 100% sát thương 1 đòn (sau khi xét Né). Quái va chạm bị chặn vẫn chết như khi mất HP.
    if (c.shieldLayers > 0) {
      const shCfg = GAME_CONFIG.SKILLS.SHIELD;
      c.shieldLayers -= 1;
      if (c.shieldHasBarrier) {
        c.shieldBarrierUntil = Math.max(c.shieldBarrierUntil, c.simTime + shCfg.BARRIER_INVINCIBLE_MS);
        c.soundMgr.playSkillShield("barrier");
        callbacks.onShake(4, 180);
        callbacks.onExplosion(this.sprite.x, this.sprite.y, "#fef08a", 14);
        callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "RÀO CẢN 4s", "#fef08a");
      } else {
        c.invincibleUntil = Math.max(c.invincibleUntil, c.simTime + shCfg.BREAK_INVINCIBLE_MS);
        c.soundMgr.playSkillShield("break");
        callbacks.onShake(4, 180);
        callbacks.onExplosion(this.sprite.x, this.sprite.y, "#38bdf8", 12);
        callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "CHẶN", "#38bdf8");
      }
      return "blocked";
    }

    // Boss đang ở trên sân thì chưa tính là đã qua: ĐộKhóTrongTrận chỉ tăng sau khi hạ Boss (khớp BossSystem.spawn).
    const bossesPassed = c.bossSprite ? c.bossCount - 1 : c.bossCount;
    const damage = calculateEnemyHitDamage(
      bossesPassed,
      source.damageMul,
      source.isBossWaveCollision,
      c.stats.stats.damageReduction,
      c.playerMaxHp,
      source.baseDamage,
      c.runClockMs
    );
    c.playerHp = Math.max(0, c.playerHp - damage);
    c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.INVINCIBLE_MS;
    c.ui.achievements.notify("hit");
    callbacks.onShake(c.playerHp <= 0 ? 12 : 7, c.playerHp <= 0 ? 600 : 320);

    if (c.playerHp <= 0) {
      c.soundMgr.playExplosion(true);
      c.soundMgr.playGameOver();
      callbacks.onExplosion(this.sprite.x, this.sprite.y, "#38bdf8", 22);
      callbacks.onGameOver();
    } else {
      this.hitFlashUntil = c.simTime + GAME_CONFIG.JUICE.PLAYER_HIT_FLASH.MS;
      c.soundMgr.playPlayerHit();
      callbacks.onPlayerDamaged?.();
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, `-${damage} HP`, "#f87171");
    }
    return "damaged";
  }
}
