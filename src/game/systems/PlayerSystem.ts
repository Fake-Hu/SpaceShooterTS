import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { InputState } from "../../types";
import { calculatePlayerMaxHp } from "../formulas";
import { shipTextureKey } from "../textures";
import type { GameContext, InputAction } from "./GameContext";

export interface PlayerHitCallbacks {
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onShake: (intensity: number, durationMs: number) => void;
  onGameOver: () => void;
}

export class PlayerSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;

  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly bullets: Phaser.Physics.Arcade.Group;
  private readonly shieldGraphic: Phaser.GameObjects.Graphics;
  private shieldWasVisible = false;

  private playerSpeed = GAME_CONFIG.PLAYER.SPEED;
  private shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS;
  private lastShotTime = 0;

  private readonly activeActions = new Set<InputAction>();
  private isPointerDown = false;
  // Kéo tương đối: chỉ di chuyển theo độ lệch của ngón tay/chuột, không "dịch chuyển tức thời" khi chạm.
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    const W = scene.scale.width;
    const H = scene.scale.height;

    this.bullets = scene.physics.add.group();

    this.sprite = scene.physics.add.sprite(
      W / 2,
      H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40,
      shipTextureKey(ctx.currentShip.id, 1)
    );
    this.sprite.setOrigin(0.5, 0.375);
    this.sprite.setDepth(5);
    const pBody = this.sprite.body as Phaser.Physics.Arcade.Body;
    pBody.setSize(GAME_CONFIG.PLAYER.WIDTH - 14, GAME_CONFIG.PLAYER.HEIGHT - 14);
    pBody.setOffset(7, 7);
    this.sprite.setVisible(false);

    // Vẽ vòng tròn khiên 1 lần tại local origin 0,0
    const shieldRadius =
      Math.max(GAME_CONFIG.PLAYER.WIDTH, GAME_CONFIG.PLAYER.HEIGHT) *
      GAME_CONFIG.PLAYER.SHIELD_RADIUS_MUL;
    this.shieldGraphic = scene.add.graphics().setDepth(6).setVisible(false);
    this.shieldGraphic.fillStyle(0x22d3ee, 0.14);
    this.shieldGraphic.lineStyle(3, 0x22d3ee, 1);
    this.shieldGraphic.fillCircle(0, 0, shieldRadius);
    this.shieldGraphic.strokeCircle(0, 0, shieldRadius);

    scene.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.ctx.gameState !== "playing") return;
      this.ctx.soundMgr.ensureContext();
      // Chỉ theo dõi một con trỏ; chạm thêm ngón thứ hai không làm tàu nhảy.
      if (this.dragPointerId !== null) return;
      this.dragPointerId = pointer.id;
      this.isPointerDown = true;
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
      if (dx !== 0 || dy !== 0) this.moveTo(this.sprite.x + dx, this.sprite.y + dy);
    });
    scene.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.dragPointerId) return;
      this.dragPointerId = null;
      this.isPointerDown = false;
    });
  }

  setInputAction(action: InputAction, active: boolean): void {
    if (active) this.activeActions.add(action);
    else this.activeActions.delete(action);
  }

  clearInputs(): void {
    this.activeActions.clear();
    this.isPointerDown = false;
    this.dragPointerId = null;
  }

  reset(): void {
    for (const child of this.bullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
    this.shieldGraphic.setVisible(false);
    this.shieldWasVisible = false;
  }

  hide(): void {
    this.sprite.setVisible(false);
    this.shieldGraphic.setVisible(false);
    this.shieldWasVisible = false;
  }

  initRun(): void {
    const c = this.ctx;
    this.playerSpeed = GAME_CONFIG.PLAYER.SPEED * c.currentShip.speedMul;
    this.shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS * c.currentShip.cooldownMul;
    c.playerMaxHp = calculatePlayerMaxHp(c.currentDifficulty, c.currentShip);
    c.playerHp = c.playerMaxHp;

    c.weaponLevel = 1;
    c.weaponBoostUntil = 0;
    c.shieldUntil = 0;
    this.lastShotTime = 0;
    c.invincibleUntil = 0;

    const W = this.scene.scale.width;
    const H = this.scene.scale.height;
    this.sprite.setTexture(shipTextureKey(c.currentShip.id, 1));
    this.sprite.setPosition(W / 2, H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40);
    this.sprite.setVisible(true);
    (this.sprite.body as Phaser.Physics.Arcade.Body).enable = true;
  }

  setWeaponTexture(level: number): void {
    this.sprite.setTexture(shipTextureKey(this.ctx.currentShip.id, level));
  }

  moveTo(x: number, y: number): void {
    const hw = GAME_CONFIG.PLAYER.WIDTH / 2;
    const hh = GAME_CONFIG.PLAYER.HEIGHT / 2;
    const cx = Phaser.Math.Clamp(x, 12 + hw, this.scene.scale.width - 12 - hw);
    const cy = Phaser.Math.Clamp(y, 18 + hh, this.scene.scale.height - 16 - hh);
    this.sprite.setPosition(cx, cy);
  }

  private getInputState(): InputState {
    return {
      left: this.activeActions.has("left"),
      right: this.activeActions.has("right"),
      up: this.activeActions.has("up"),
      down: this.activeActions.has("down"),
      shoot: this.activeActions.has("shoot") || this.isPointerDown
    };
  }

  update(dtFactor: number): void {
    const c = this.ctx;
    if (c.weaponLevel > 1 && c.simTime >= c.weaponBoostUntil) {
      c.weaponLevel = 1;
      this.setWeaponTexture(1);
    }

    const input = this.getInputState();
    let moveX = 0;
    let moveY = 0;
    if (input.left) moveX -= 1;
    if (input.right) moveX += 1;
    if (input.up) moveY -= 1;
    if (input.down) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const invSqrt2 = 0.7071;
      moveX *= invSqrt2;
      moveY *= invSqrt2;
    }

    if (moveX !== 0 || moveY !== 0) {
      this.moveTo(
        this.sprite.x + moveX * this.playerSpeed * dtFactor,
        this.sprite.y + moveY * this.playerSpeed * dtFactor
      );
    }

    if (c.autoFire || input.shoot) {
      if (c.simTime - this.lastShotTime >= this.shootCooldown) {
        this.fireBullets();
        this.lastShotTime = c.simTime;
        c.soundMgr.playShoot(c.weaponLevel);
      }
    }

    const isBlinkHidden =
      c.simTime < c.invincibleUntil && Math.floor(c.simTime / 90) % 2 === 0;
    this.sprite.setVisible(!isBlinkHidden);

    const hasShield = c.simTime < c.shieldUntil && !isBlinkHidden;
    const shieldVisible =
      hasShield &&
      (c.shieldUntil - c.simTime > GAME_CONFIG.PLAYER.SHIELD_BLINK_THRESHOLD_MS ||
        Math.floor(c.simTime / 110) % 2 === 0);

    if (shieldVisible) {
      this.shieldGraphic.setPosition(this.sprite.x, this.sprite.y);
      if (!this.shieldWasVisible) {
        this.shieldGraphic.setVisible(true);
        this.shieldWasVisible = true;
      }
    } else if (this.shieldWasVisible) {
      this.shieldGraphic.setVisible(false);
      this.shieldWasVisible = false;
    }
  }

  private fireBullets(): void {
    const cx = this.sprite.x;
    const topY = this.sprite.y - GAME_CONFIG.PLAYER.HEIGHT / 2 - 4;
    const fpsScale = GAME_CONFIG.PHYSICS.FPS_SCALE;
    const speed = GAME_CONFIG.BULLET.SPEED * fpsScale;

    const spawn = (x: number, y: number, vx: number, vy: number, key: string) => {
      const bullet = this.bullets.get(x, y, key) as Phaser.Physics.Arcade.Sprite | null;
      if (!bullet) return;
      bullet.setTexture(key);
      bullet.enableBody(true, x, y, true, true);
      bullet.setDepth(4);
      const body = bullet.body as Phaser.Physics.Arcade.Body;
      body.setSize(GAME_CONFIG.BULLET.WIDTH, GAME_CONFIG.BULLET.HEIGHT, true);
      body.setVelocity(vx, vy);
    };

    if (this.ctx.weaponLevel === 1) {
      spawn(cx, topY, 0, -speed, "bullet_lv1");
    } else if (this.ctx.weaponLevel === 2) {
      spawn(cx - 16, topY + 6, 0, -speed, "bullet_lv2");
      spawn(cx + 16, topY + 6, 0, -speed, "bullet_lv2");
    } else {
      spawn(cx, topY, 0, -speed, "bullet_lv3");
      spawn(cx - 15, topY + 8, -2.5 * fpsScale, -speed * 0.96, "bullet_lv3");
      spawn(cx + 15, topY + 8, 2.5 * fpsScale, -speed * 0.96, "bullet_lv3");
    }
  }

  handleHit(callbacks: PlayerHitCallbacks): void {
    const c = this.ctx;
    if (c.simTime < c.invincibleUntil) return;

    if (c.simTime < c.shieldUntil) {
      c.shieldUntil = 0;
      c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.SHIELD_BLOCK_INVINCIBLE_MS;
      c.ui.achievements.notify("shield_block");
      callbacks.onShake(3, 160);
      c.soundMgr.playPlayerHit();
      callbacks.onExplosion(this.sprite.x, this.sprite.y, "#22d3ee", 14);
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "CHẮN ĐÒN!", "#22d3ee");
      return;
    }

    c.playerHp = Math.max(0, c.playerHp - 1);
    c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.INVINCIBLE_MS;
    c.ui.achievements.notify("hit");
    callbacks.onShake(c.playerHp <= 0 ? 12 : 7, c.playerHp <= 0 ? 600 : 320);

    if (c.playerHp <= 0) {
      c.soundMgr.playExplosion(true);
      c.soundMgr.playGameOver();
      callbacks.onExplosion(this.sprite.x, this.sprite.y, "#38bdf8", 22);
      callbacks.onGameOver();
    } else {
      c.soundMgr.playPlayerHit();
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "-1 MÁU", "#f87171");
    }
  }

  cleanupOffscreen(width: number, height: number): void {
    for (const child of this.bullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && (s.y < -20 || s.y > height + 20 || s.x < -20 || s.x > width + 20)) {
        s.disableBody(true, true);
      }
    }
  }
}
