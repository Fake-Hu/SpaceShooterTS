import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { GameContext } from "./GameContext";

export interface BossCallbacks {
  onInvalidateBossHp: () => void;
  onShake: (intensity: number, durationMs: number) => void;
  onBossSpawned: (bossSprite: Phaser.Physics.Arcade.Sprite) => void;
}

export class BossSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly enemyBullets: Phaser.Physics.Arcade.Group;
  private readonly callbacks: BossCallbacks;

  constructor(
    scene: Phaser.Scene,
    ctx: GameContext,
    enemyBullets: Phaser.Physics.Arcade.Group,
    callbacks: BossCallbacks
  ) {
    this.scene = scene;
    this.ctx = ctx;
    this.enemyBullets = enemyBullets;
    this.callbacks = callbacks;
  }

  reset(): void {
    if (this.ctx.bossSprite) {
      this.ctx.bossSprite.destroy();
      this.ctx.bossSprite = null;
    }
    this.ctx.bossData = null;
  }

  spawn(): void {
    const c = this.ctx;
    c.bossCount += 1;
    const bossW = GAME_CONFIG.BOSS.WIDTH;
    const bossH = GAME_CONFIG.BOSS.HEIGHT;
    const rawHp =
      GAME_CONFIG.BOSS.BASE_HP + (c.bossCount - 1) * GAME_CONFIG.BOSS.HP_PER_APPEARANCE;
    const maxHp = Math.max(15, Math.round(rawHp * c.currentDifficulty.bossHpMul));

    c.bossData = {
      wave: c.wave,
      bossIndex: c.bossCount,
      state: "entering",
      dirX: Math.random() < 0.5 ? -1 : 1,
      speedX: GAME_CONFIG.BOSS.SPEED_X * c.currentDifficulty.enemySpeedMul,
      targetY: 120 + bossH / 2,
      hoverPhase: 0,
      maxHp,
      hp: maxHp,
      scoreValue: Math.round(GAME_CONFIG.BOSS.SCORE_REWARD * c.currentDifficulty.scoreMul),
      lastShotTime: 0,
      shotCounter: 0,
      hitFlashUntil: 0
    };
    this.callbacks.onInvalidateBossHp();

    c.bossSprite = this.scene.physics.add.sprite(
      this.scene.scale.width / 2,
      -bossH / 2 - 16,
      "boss_normal"
    );
    c.bossSprite.setDepth(4);
    const body = c.bossSprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(bossW - 12, bossH - 12);

    this.callbacks.onBossSpawned(c.bossSprite);

    c.bossWarningUntil = c.simTime + 2200;
    this.callbacks.onShake(4, 500);
    c.soundMgr.playBossWarning();
    c.soundMgr.setBossMusic(true);
  }

  update(dtFactor: number, playerX: number, playerY: number): void {
    const c = this.ctx;
    if (!c.bossSprite || !c.bossData) return;
    const b = c.bossData;

    if (b.state === "entering") {
      c.bossSprite.y += 2.2 * dtFactor;
      if (c.bossSprite.y >= b.targetY) {
        c.bossSprite.y = b.targetY;
        b.state = "fighting";
        b.lastShotTime = c.simTime - 300;
      }
      return;
    }

    const enraged = b.hp <= b.maxHp * 0.5;
    const speedFactor = enraged ? 1.25 : 1;
    const halfW = GAME_CONFIG.BOSS.WIDTH / 2;

    c.bossSprite.x += b.dirX * b.speedX * speedFactor * dtFactor;
    if (c.bossSprite.x <= 20 + halfW) {
      c.bossSprite.x = 20 + halfW;
      b.dirX = 1;
    } else if (c.bossSprite.x >= this.scene.scale.width - 20 - halfW) {
      c.bossSprite.x = this.scene.scale.width - 20 - halfW;
      b.dirX = -1;
    }

    b.hoverPhase += 0.05 * dtFactor;
    c.bossSprite.y = b.targetY + Math.sin(b.hoverPhase) * 12;

    const isFlashing = c.simTime < b.hitFlashUntil;
    const desiredKey = isFlashing ? "boss_flash" : enraged ? "boss_enraged" : "boss_normal";
    if (c.bossSprite.texture.key !== desiredKey) {
      c.bossSprite.setTexture(desiredKey);
    }

    const shootInterval = enraged
      ? GAME_CONFIG.BOSS.SHOOT_INTERVAL_MS * 0.75
      : GAME_CONFIG.BOSS.SHOOT_INTERVAL_MS;

    if (c.simTime - b.lastShotTime >= shootInterval) {
      this.firePattern(b.shotCounter + 1, enraged, playerX, playerY);
      b.shotCounter += 1;
      b.lastShotTime = c.simTime;
    }
  }

  private firePattern(
    shotIndex: number,
    enraged: boolean,
    playerX: number,
    playerY: number
  ): void {
    const bossSprite = this.ctx.bossSprite;
    if (!bossSprite) return;
    const cx = bossSprite.x;
    const muzzleY = bossSprite.y + GAME_CONFIG.BOSS.HEIGHT / 2 - 6;
    const speed = GAME_CONFIG.BOSS.BULLET_SPEED * 60;

    const spawnBullet = (x: number, y: number, vx: number, vy: number, key: string, r: number) => {
      const eb = this.enemyBullets.get(x, y, key) as Phaser.Physics.Arcade.Sprite | null;
      if (!eb) return;
      eb.setTexture(key);
      eb.enableBody(true, x, y, true, true);
      eb.setDepth(4);
      eb.setData("color", key === "ebullet_orange" ? "#f97316" : "#fb7185");
      const body = eb.body as Phaser.Physics.Arcade.Body;
      body.setCircle(r, (eb.width - r * 2) / 2, (eb.height - r * 2) / 2);
      body.setVelocity(vx, vy);
    };

    if (enraged && shotIndex % 2 === 0) {
      for (const a of [-0.46, -0.23, 0, 0.23, 0.46]) {
        spawnBullet(cx, muzzleY, Math.sin(a) * speed, Math.cos(a) * speed, "ebullet_orange", 9);
      }
      return;
    }

    if (shotIndex % 2 === 1) {
      const baseAngle = Phaser.Math.Angle.Between(cx, muzzleY, playerX, playerY);
      for (const offset of [-0.18, 0, 0.18]) {
        const angle = baseAngle + offset;
        spawnBullet(
          cx,
          muzzleY,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          "ebullet_pink",
          7
        );
      }
    } else {
      const leftX = bossSprite.x - GAME_CONFIG.BOSS.WIDTH / 2 + 32;
      const rightX = bossSprite.x + GAME_CONFIG.BOSS.WIDTH / 2 - 32;
      spawnBullet(leftX, muzzleY - 6, 0, speed * 1.05, "ebullet_pink", 7);
      spawnBullet(rightX, muzzleY - 6, 0, speed * 1.05, "ebullet_pink", 7);
    }
  }
}
