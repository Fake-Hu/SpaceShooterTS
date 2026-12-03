import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { STAGES } from "../../data/stages";
import { calculateEndlessMultiplier, calculateEnemyHp } from "../formulas";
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
    const cfg = GAME_CONFIG.BOSS;
    c.bossCount += 1;
    const bossesPassed = c.bossCount - 1;
    const endlessMultiplier =
      c.gameMode === "endless" ? calculateEndlessMultiplier(bossesPassed, true) : 1;
    // Boss Wave (§6.2, §7): HP tính theo đồng hồ trận (runClockMs), ĐộKhóMàn, ĐộKhóBoss và Vô tận.
    const maxHp = calculateEnemyHp({
      shape: "circle",
      tier: "boss",
      minutesPlayed: c.runClockMs / GAME_CONFIG.ENEMY_HP.MS_PER_MINUTE,
      playerLevel: c.playerLevel,
      bossesPassed,
      stageDifficulty: STAGES[c.selectedStage].difficulty,
      bossWaveDifficulty: GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY,
      endlessMultiplier,
      hpReduction: c.stats.stats.enemyHpReduction
    });

    c.bossData = {
      bossIndex: c.bossCount,
      state: "entering",
      dirX: Math.random() < 0.5 ? -1 : 1,
      speedX: cfg.SPEED_X,
      targetY: cfg.TARGET_TOP_OFFSET + cfg.HEIGHT / 2,
      hoverPhase: 0,
      maxHp,
      hp: maxHp,
      lastShotTime: 0,
      shotCounter: 0,
      hitFlashUntil: 0,
      hitPunchStart: 0
    };
    this.callbacks.onInvalidateBossHp();

    c.bossSprite = this.scene.physics.add.sprite(
      this.scene.scale.width / 2,
      -cfg.HEIGHT / 2 - 16,
      "boss_normal"
    );
    c.bossSprite.setDepth(4);
    const body = c.bossSprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(cfg.WIDTH - 12, cfg.HEIGHT - 12);

    this.callbacks.onBossSpawned(c.bossSprite);

    c.bossWarningUntil = c.simTime + cfg.WARNING_DURATION_MS;
    this.callbacks.onShake(4, 500);
    c.soundMgr.playBossWarning();
    c.soundMgr.setBossMusic(true);
  }

  update(dtFactor: number, playerX: number, playerY: number): void {
    const c = this.ctx;
    const cfg = GAME_CONFIG.BOSS;
    this.spinActiveBullets(dtFactor);
    if (!c.bossSprite || !c.bossData) return;
    const b = c.bossData;

    if (b.state === "entering") {
      c.bossSprite.y += cfg.ENTER_SPEED_Y * dtFactor;
      if (c.bossSprite.y >= b.targetY) {
        c.bossSprite.y = b.targetY;
        b.state = "fighting";
        b.lastShotTime = c.simTime - 300;
      }
      return;
    }

    const enraged = b.hp <= b.maxHp * cfg.ENRAGED_HP_RATIO;
    const speedFactor = enraged ? cfg.ENRAGED_SPEED_MUL : 1;
    const halfW = cfg.WIDTH / 2;

    c.bossSprite.x += b.dirX * b.speedX * speedFactor * dtFactor;
    if (c.bossSprite.x <= 20 + halfW) {
      c.bossSprite.x = 20 + halfW;
      b.dirX = 1;
    } else if (c.bossSprite.x >= this.scene.scale.width - 20 - halfW) {
      c.bossSprite.x = this.scene.scale.width - 20 - halfW;
      b.dirX = -1;
    }

    b.hoverPhase += cfg.HOVER_SPEED * dtFactor;
    c.bossSprite.y = b.targetY + Math.sin(b.hoverPhase) * cfg.HOVER_AMPLITUDE;

    // Hit punch (Juice-1): phình nhẹ rồi thu về (bình phương, nhanh rồi chậm), cùng cách với quái.
    // Chỉ đổi scale khi giá trị thay đổi.
    let punch = 1;
    if (b.hitPunchStart > 0) {
      const t = (c.simTime - b.hitPunchStart) / GAME_CONFIG.JUICE.BOSS_HIT_PUNCH_MS;
      if (t >= 1) {
        b.hitPunchStart = 0;
      } else {
        const inv = 1 - t;
        punch = 1 + GAME_CONFIG.JUICE.BOSS_HIT_PUNCH_SCALE * inv * inv;
      }
    }
    if (c.bossSprite.scaleX !== punch) c.bossSprite.setScale(punch);

    const isFlashing = c.simTime < b.hitFlashUntil;
    // Nháy giữ đúng màu hiện tại (thường hoặc cuồng nộ) nên Boss không đổi màu đột ngột khi trúng đạn.
    const desiredKey = isFlashing
      ? enraged
        ? "boss_enraged_flash"
        : "boss_flash"
      : enraged
        ? "boss_enraged"
        : "boss_normal";
    if (c.bossSprite.texture.key !== desiredKey) {
      c.bossSprite.setTexture(desiredKey);
    }

    const shootInterval = enraged
      ? cfg.SHOOT_INTERVAL_MS * cfg.ENRAGED_SHOOT_INTERVAL_MUL
      : cfg.SHOOT_INTERVAL_MS;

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
    const cfg = GAME_CONFIG.BOSS;
    const cx = bossSprite.x;
    const muzzleY = bossSprite.y + cfg.HEIGHT / 2 - 6;
    const speed = cfg.BULLET_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE;

    const spawnBullet = (x: number, y: number, vx: number, vy: number, key: string, r: number) => {
      const eb = this.enemyBullets.get(x, y, key) as Phaser.Physics.Arcade.Sprite | null;
      if (!eb) return;
      eb.setTexture(key);
      eb.enableBody(true, x, y, true, true);
      eb.setScale(1);
      eb.setRotation(0);
      eb.setBlendMode(Phaser.BlendModes.NORMAL);
      eb.setDepth(cfg.BULLET_DEPTH);
      eb.setData("color", key === "ebullet_orange" ? "#f97316" : "#ff2e63");
      const body = eb.body as Phaser.Physics.Arcade.Body;
      body.setCircle(r, (eb.width - r * 2) / 2, (eb.height - r * 2) / 2);
      body.setVelocity(vx, vy);
    };

    if (enraged && shotIndex % 2 === 0) {
      for (const a of [-0.46, -0.23, 0, 0.23, 0.46]) {
        spawnBullet(
          cx,
          muzzleY,
          Math.sin(a) * speed,
          Math.cos(a) * speed,
          "ebullet_orange",
          cfg.BULLET_ORANGE_RADIUS
        );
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
          cfg.BULLET_PINK_RADIUS
        );
      }
    } else {
      // 32 là khoảng cách nòng pháo tới mép boss theo kích cỡ gốc (khớp hai khối pháo trong texture).
      const cannonInset = 32 * cfg.SCALE;
      const leftX = bossSprite.x - cfg.WIDTH / 2 + cannonInset;
      const rightX = bossSprite.x + cfg.WIDTH / 2 - cannonInset;
      spawnBullet(leftX, muzzleY - 6, 0, speed * 1.05, "ebullet_pink", cfg.BULLET_PINK_RADIUS);
      spawnBullet(rightX, muzzleY - 6, 0, speed * 1.05, "ebullet_pink", cfg.BULLET_PINK_RADIUS);
    }
  }

  private spinActiveBullets(dtFactor: number): void {
    const step =
      (GAME_CONFIG.BOSS.BULLET_ROTATE_SPEED * dtFactor * GAME_CONFIG.PHYSICS.FRAME_MS) / 1000;
    if (step <= 0) return;
    const children = this.enemyBullets.getChildren();
    for (let i = 0; i < children.length; i++) {
      const eb = children[i] as Phaser.Physics.Arcade.Sprite;
      if (eb.active) eb.rotation += step;
    }
  }
}
