import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { InputState } from "../../types";
import { calculateEnemyHitDamage } from "../formulas";
import { BULLET_TEXTURE_KEY, PLAYER_TEXTURE_KEY } from "../textures";
import type { GameContext, InputAction } from "./GameContext";

export interface PlayerHitCallbacks {
  onShake: (intensity: number, durationMs: number) => void;
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onGameOver: () => void;
}

// Nguồn một đòn đánh vào người chơi (§6.3).
export interface PlayerHitSource {
  damageMul: number;
  isBossWaveCollision: boolean;
}

// damaged: đã trừ HP (quái va chạm sẽ chết). dodged: né, không nhận sát thương (quái không chết), bất tử ngắn.
// ignored: đang bất tử (quái không chết).
export type PlayerHitResult = "damaged" | "dodged" | "ignored";

export class PlayerSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;

  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly bullets: Phaser.Physics.Arcade.Group;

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
      PLAYER_TEXTURE_KEY
    );
    this.sprite.setOrigin(0.5, 0.375);
    this.sprite.setDepth(5);
    const pBody = this.sprite.body as Phaser.Physics.Arcade.Body;
    pBody.setSize(GAME_CONFIG.PLAYER.WIDTH - 14, GAME_CONFIG.PLAYER.HEIGHT - 14);
    pBody.setOffset(7, 7);
    this.sprite.setVisible(false);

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
  }

  hide(): void {
    this.sprite.setVisible(false);
  }

  initRun(): void {
    const c = this.ctx;
    c.playerMaxHp = GAME_CONFIG.PLAYER.MAX_HP;
    c.playerHp = c.playerMaxHp;
    this.lastShotTime = 0;
    c.invincibleUntil = 0;

    const W = this.scene.scale.width;
    const H = this.scene.scale.height;
    this.sprite.setPosition(W / 2, H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40);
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
      const speed = GAME_CONFIG.PLAYER.SPEED;
      this.moveTo(
        this.sprite.x + moveX * speed * dtFactor,
        this.sprite.y + moveY * speed * dtFactor
      );
    }

    if (c.autoFire || input.shoot) {
      if (c.simTime - this.lastShotTime >= GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS) {
        this.fireBullet();
        this.lastShotTime = c.simTime;
        c.soundMgr.playShoot();
      }
    }

    const isBlinkHidden =
      c.simTime < c.invincibleUntil && Math.floor(c.simTime / 90) % 2 === 0;
    this.sprite.setVisible(!isBlinkHidden);
  }

  // Tạm thời (GĐ0): một viên đạn thẳng. GĐ5 thay bằng Đạn Năng Lượng trong SkillSystem.
  private fireBullet(): void {
    const x = this.sprite.x;
    const y = this.sprite.y - GAME_CONFIG.PLAYER.HEIGHT / 2 - 4;
    const speed = GAME_CONFIG.BULLET.SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE;

    const bullet = this.bullets.get(x, y, BULLET_TEXTURE_KEY) as Phaser.Physics.Arcade.Sprite | null;
    if (!bullet) return;
    bullet.setTexture(BULLET_TEXTURE_KEY);
    bullet.enableBody(true, x, y, true, true);
    bullet.setDepth(4);
    const body = bullet.body as Phaser.Physics.Arcade.Body;
    body.setSize(GAME_CONFIG.BULLET.WIDTH, GAME_CONFIG.BULLET.HEIGHT, true);
    body.setVelocity(0, -speed);
  }

  handleHit(source: PlayerHitSource, callbacks: PlayerHitCallbacks): PlayerHitResult {
    const c = this.ctx;
    if (c.simTime < c.invincibleUntil) return "ignored";

    if (c.stats.rollDodge(Math.random())) {
      // Né thành công: bất tử ngắn (nhấp nháy), đồng thời tránh tung né lại mỗi frame khi quái còn chồng lên tàu.
      c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.DODGE_INVINCIBLE_MS;
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, "NÉ", "#38bdf8");
      return "dodged";
    }

    // Boss đang ở trên sân thì chưa tính là đã qua: ĐộKhóTrongTrận chỉ tăng sau khi hạ Boss (khớp BossSystem.spawn).
    const bossesPassed = c.bossSprite ? c.bossCount - 1 : c.bossCount;
    const damage = calculateEnemyHitDamage(
      bossesPassed,
      source.damageMul,
      source.isBossWaveCollision,
      c.stats.stats.damageReduction,
      c.playerMaxHp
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
      c.soundMgr.playPlayerHit();
      callbacks.onFloatingText(this.sprite.x, this.sprite.y - 30, `-${damage} HP`, "#f87171");
    }
    return "damaged";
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
