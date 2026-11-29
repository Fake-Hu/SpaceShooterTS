import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import type { SoundManager } from "../audio/sound";
import type {
  EnemyType,
  GameState,
  InputState,
  PowerUpType
} from "../types";
import type { GameUI } from "../ui/GameUI";
import { PhaserBackground } from "./PhaserBackground";
import { shipTextureKey } from "./textures";
import { EffectsSystem } from "./systems/EffectsSystem";
import {
  createInitialGameContext,
  type EnemyData,
  type GameContext,
  type InputAction,
  type PowerUpData
} from "./systems/GameContext";
import { HudOverlay } from "./systems/HudOverlay";

export type { InputAction } from "./systems/GameContext";

export interface GameSceneDeps {
  sound: SoundManager;
  ui: GameUI;
  onStateChange?: (state: GameState) => void;
}

export class GameScene extends Phaser.Scene {
  private soundMgr!: SoundManager;
  private ui!: GameUI;
  private onStateChange?: (state: GameState) => void;
  private ctx!: GameContext;
  private effects!: EffectsSystem;
  private hud!: HudOverlay;

  private spaceBg!: PhaserBackground;

  // Player state
  private playerSprite!: Phaser.Physics.Arcade.Sprite;
  private shieldGraphic!: Phaser.GameObjects.Graphics;
  private shieldWasVisible = false;
  private playerSpeed = GAME_CONFIG.PLAYER.SPEED;
  private shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS;
  private autoFire = true;
  private lastShotTime = 0;

  // Pooled Groups
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private powerUps!: Phaser.Physics.Arcade.Group;

  private lastEnemySpawnTime = 0;

  // Input state
  private activeActions = new Set<InputAction>();
  private isPointerDown = false;

  constructor() {
    super({ key: "GameScene" });
  }

  setDependencies(deps: GameSceneDeps): void {
    this.soundMgr = deps.sound;
    this.ui = deps.ui;
    this.onStateChange = deps.onStateChange;
    this.ctx = createInitialGameContext(this.soundMgr, this.ui);
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    if (!this.ctx) {
      this.ctx = createInitialGameContext(this.soundMgr, this.ui);
    }
    this.spaceBg = new PhaserBackground(this, W, H);

    // Pooled Arcade Groups
    this.playerBullets = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.enemyBullets = this.physics.add.group();
    this.powerUps = this.physics.add.group();

    this.effects = new EffectsSystem(this, this.ctx);
    this.hud = new HudOverlay(this, this.ctx);

    // Player
    this.playerSprite = this.physics.add.sprite(
      W / 2,
      H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40,
      shipTextureKey(this.ctx.currentShip.id, 1)
    );
    this.playerSprite.setOrigin(0.5, 0.375);
    this.playerSprite.setDepth(5);
    const pBody = this.playerSprite.body as Phaser.Physics.Arcade.Body;
    pBody.setSize(GAME_CONFIG.PLAYER.WIDTH - 14, GAME_CONFIG.PLAYER.HEIGHT - 14);
    pBody.setOffset(7, 7);
    this.playerSprite.setVisible(false);

    // Shield graphic (vẽ vòng tròn 1 lần tại local origin 0,0, chỉ di chuyển vị trí)
    const shieldRadius = Math.max(GAME_CONFIG.PLAYER.WIDTH, GAME_CONFIG.PLAYER.HEIGHT) * 0.68;
    this.shieldGraphic = this.add.graphics().setDepth(6).setVisible(false);
    this.shieldGraphic.fillStyle(0x22d3ee, 0.14);
    this.shieldGraphic.lineStyle(3, 0x22d3ee, 1);
    this.shieldGraphic.fillCircle(0, 0, shieldRadius);
    this.shieldGraphic.strokeCircle(0, 0, shieldRadius);

    // Physics overlaps
    this.physics.add.overlap(
      this.playerBullets,
      this.enemies,
      this.onBulletHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSprite,
      this.enemies,
      this.onPlayerHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSprite,
      this.enemyBullets,
      this.onPlayerHitEnemyBullet as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSprite,
      this.powerUps,
      this.onPlayerCollectPowerUp as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    // Pointer input
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.ctx.gameState !== "playing") return;
      this.soundMgr.ensureContext();
      this.isPointerDown = true;
      this.movePlayerTo(pointer.x, pointer.y);
    });
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.ctx.gameState !== "playing" || !this.isPointerDown) return;
      this.movePlayerTo(pointer.x, pointer.y);
    });
    this.input.on("pointerup", () => {
      this.isPointerDown = false;
    });

    this.ctx.highScore = this.ui.getTopScore();
    this.hud.syncDomHUD(true);
  }

  // ===== Public API cho main.ts / UI =====
  getGameState(): GameState {
    return this.ctx?.gameState ?? "start";
  }

  isAutoFire(): boolean {
    return this.autoFire;
  }

  toggleAutoFire(): boolean {
    this.autoFire = !this.autoFire;
    return this.autoFire;
  }

  setInputAction(action: InputAction, active: boolean): void {
    if (active) this.activeActions.add(action);
    else this.activeActions.delete(action);
  }

  clearInputs(): void {
    this.activeActions.clear();
    this.isPointerDown = false;
  }

  startNewGame(): void {
    const c = this.ctx;
    this.clearInputs();
    this.soundMgr.ensureContext();

    c.currentDifficulty = this.ui.getSelectedDifficulty();
    c.currentShip = this.ui.getSelectedShip();

    this.playerSpeed = GAME_CONFIG.PLAYER.SPEED * c.currentShip.speedMul;
    this.shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS * c.currentShip.cooldownMul;
    c.playerMaxHp = Math.max(1, c.currentDifficulty.playerMaxHp + c.currentShip.hpBonus);
    c.playerHp = c.playerMaxHp;

    c.weaponLevel = 1;
    c.weaponBoostUntil = 0;
    c.shieldUntil = 0;
    this.lastShotTime = 0;
    c.invincibleUntil = 0;

    this.clearEntities();
    this.spaceBg.reset();

    const W = this.scale.width;
    const H = this.scale.height;
    this.playerSprite.setTexture(shipTextureKey(c.currentShip.id, 1));
    this.playerSprite.setPosition(W / 2, H - GAME_CONFIG.PLAYER.HEIGHT / 2 - 40);
    this.playerSprite.setVisible(true);
    (this.playerSprite.body as Phaser.Physics.Arcade.Body).enable = true;

    c.bossCount = 0;
    c.nextBossWave = GAME_CONFIG.BOSS.EVERY_WAVES;
    c.bossWarningUntil = 0;
    c.score = 0;
    c.wave = 1;
    c.highScore = this.ui.getTopScore();
    c.simTime = 0;
    this.lastEnemySpawnTime = 0;

    this.physics.world.resume();
    this.tweens.resumeAll();
    this.setGameState("playing");

    this.ui.achievements.notify("run_start", { difficulty: c.currentDifficulty.id });
    this.hud.syncDomHUD(true);
    this.ui.showScreen("playing");

    const track = this.soundMgr.startMusic(false);
    this.ui.updateSideTelemetry("LV 1", "CHỜ", track?.title);
    this.hud.setSideTelemetryCache("LV 1", "CHỜ");
    if (track?.title) {
      this.ui.showNowPlaying(track.title, GAME_CONFIG.MUSIC.NOW_PLAYING_DURATION_MS || 3000);
    }
  }

  pauseGame(): void {
    if (this.ctx.gameState !== "playing") return;
    this.clearInputs();
    this.setGameState("paused");
    this.physics.world.pause();
    this.tweens.pauseAll();
    this.soundMgr.pauseMusic();
    this.ui.showScreen("paused");
  }

  resumeGame(): void {
    if (this.ctx.gameState !== "paused") return;
    this.clearInputs();
    this.setGameState("playing");
    this.physics.world.resume();
    this.tweens.resumeAll();
    this.soundMgr.resumeMusic();
    this.ui.showScreen("playing");
  }

  returnToMainMenu(): void {
    const c = this.ctx;
    this.clearInputs();
    this.setGameState("start");
    this.physics.world.resume();
    this.tweens.resumeAll();
    this.soundMgr.stopMusic();
    this.ui.hideNowPlaying();
    this.ui.updateSideTelemetry("LV 1", "SẴN SÀNG", "CHỜ KHỞI HÀNH");

    this.clearEntities();
    this.playerSprite.setVisible(false);

    c.highScore = this.ui.getTopScore();
    c.score = 0;
    c.wave = 1;
    c.playerHp = c.playerMaxHp;
    this.hud.syncDomHUD(true);
    this.ui.showScreen("start");
  }

  private setGameState(state: GameState): void {
    this.ctx.gameState = state;
    this.onStateChange?.(state);
  }

  private disableGroupChildren(group: Phaser.Physics.Arcade.Group): void {
    for (const child of group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
  }

  private clearEntities(): void {
    this.disableGroupChildren(this.playerBullets);
    this.disableGroupChildren(this.enemies);
    this.disableGroupChildren(this.enemyBullets);
    this.disableGroupChildren(this.powerUps);

    if (this.ctx.bossSprite) {
      this.ctx.bossSprite.destroy();
      this.ctx.bossSprite = null;
    }
    this.ctx.bossData = null;

    this.shieldGraphic.setVisible(false);
    this.shieldWasVisible = false;

    this.hud.reset();
    this.effects.reset();
  }

  // ===== Main Phaser Update Loop =====
  update(_time: number, delta: number): void {
    const clampedDelta = Math.min(50, delta);
    const dtFactor = clampedDelta / 16.67;

    this.spaceBg.update(dtFactor, this.ctx.gameState === "playing");

    if (this.ctx.gameState !== "playing") {
      return;
    }

    this.ctx.simTime += clampedDelta;
    this.updatePlayer(dtFactor);
    this.updateWavesAndSpawns(dtFactor);
    this.updateBoss(dtFactor);
    this.effects.updateFloatingTexts(clampedDelta);
    this.cleanupOffscreen();
    this.hud.updateCanvasOverlays();
    this.hud.syncDomHUD(false);
  }

  private movePlayerTo(x: number, y: number): void {
    const hw = GAME_CONFIG.PLAYER.WIDTH / 2;
    const hh = GAME_CONFIG.PLAYER.HEIGHT / 2;
    const cx = Phaser.Math.Clamp(x, 12 + hw, this.scale.width - 12 - hw);
    const cy = Phaser.Math.Clamp(y, 18 + hh, this.scale.height - 16 - hh);
    this.playerSprite.setPosition(cx, cy);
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

  private updatePlayer(dtFactor: number): void {
    const c = this.ctx;
    if (c.weaponLevel > 1 && c.simTime >= c.weaponBoostUntil) {
      c.weaponLevel = 1;
      this.playerSprite.setTexture(shipTextureKey(c.currentShip.id, 1));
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
      this.movePlayerTo(
        this.playerSprite.x + moveX * this.playerSpeed * dtFactor,
        this.playerSprite.y + moveY * this.playerSpeed * dtFactor
      );
    }

    if (this.autoFire || input.shoot) {
      if (c.simTime - this.lastShotTime >= this.shootCooldown) {
        this.firePlayerBullets();
        this.lastShotTime = c.simTime;
        this.soundMgr.playShoot(c.weaponLevel);
      }
    }

    const isBlinkHidden =
      c.simTime < c.invincibleUntil && Math.floor(c.simTime / 90) % 2 === 0;
    this.playerSprite.setVisible(!isBlinkHidden);

    const hasShield = c.simTime < c.shieldUntil && !isBlinkHidden;
    const shieldVisible =
      hasShield &&
      (c.shieldUntil - c.simTime > 2000 || Math.floor(c.simTime / 110) % 2 === 0);

    if (shieldVisible) {
      this.shieldGraphic.setPosition(this.playerSprite.x, this.playerSprite.y);
      if (!this.shieldWasVisible) {
        this.shieldGraphic.setVisible(true);
        this.shieldWasVisible = true;
      }
    } else if (this.shieldWasVisible) {
      this.shieldGraphic.setVisible(false);
      this.shieldWasVisible = false;
    }
  }

  private firePlayerBullets(): void {
    const cx = this.playerSprite.x;
    const topY = this.playerSprite.y - GAME_CONFIG.PLAYER.HEIGHT / 2 - 4;
    const speed = GAME_CONFIG.BULLET.SPEED * 60;

    const spawn = (x: number, y: number, vx: number, vy: number, key: string) => {
      const bullet = this.playerBullets.get(x, y, key) as Phaser.Physics.Arcade.Sprite | null;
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
      spawn(cx - 15, topY + 8, -2.5 * 60, -speed * 0.96, "bullet_lv3");
      spawn(cx + 15, topY + 8, 2.5 * 60, -speed * 0.96, "bullet_lv3");
    }
  }

  private updateWavesAndSpawns(dtFactor: number): void {
    const c = this.ctx;
    c.wave = Math.floor(c.score / 100) + 1;

    if (c.wave >= c.nextBossWave && !c.bossSprite) {
      this.spawnBoss();
    }

    if (!c.bossSprite) {
      const baseInterval = Math.max(
        GAME_CONFIG.ENEMY.MIN_SPAWN_MS,
        GAME_CONFIG.ENEMY.BASE_SPAWN_MS - (c.wave - 1) * 85
      );
      const spawnInterval = baseInterval * c.currentDifficulty.spawnRateMul;

      if (c.simTime - this.lastEnemySpawnTime >= spawnInterval) {
        const zigzagChance = Math.min(0.45, 0.12 + (c.wave - 1) * 0.05);
        const type: EnemyType = Math.random() < zigzagChance ? "zigzag" : "basic";
        this.spawnEnemy(type);
        this.lastEnemySpawnTime = c.simTime;
      }
    }

    for (const child of this.enemies.getChildren()) {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const data = enemy.getData("enemy") as EnemyData | undefined;
      if (!data || data.type !== "zigzag") continue;

      data.angle += 0.06 * dtFactor;
      const halfW = enemy.width / 2;
      enemy.x = Phaser.Math.Clamp(
        data.baseX + Math.sin(data.angle) * 68,
        12 + halfW,
        this.scale.width - 12 - halfW
      );
    }

    for (const child of this.powerUps.getChildren()) {
      const item = child as Phaser.Physics.Arcade.Sprite;
      if (!item.active) continue;
      const data = item.getData("powerup") as PowerUpData | undefined;
      if (!data) continue;
      data.pulse += 0.1 * dtFactor;
      item.setScale(1 + Math.sin(data.pulse) * 0.08);
    }
  }

  private spawnEnemy(type: EnemyType): void {
    const c = this.ctx;
    const w = type === "zigzag" ? 58 : 52;
    const h = type === "zigzag" ? 56 : 50;
    const x = 20 + w / 2 + Math.random() * (this.scale.width - w - 40);
    const y = -h / 2;

    const waveBonus = Math.min(3.2, (c.wave - 1) * 0.28);
    const speedY = ((type === "zigzag" ? 3.8 : 4.4) + waveBonus) * c.currentDifficulty.enemySpeedMul;
    const baseHp = type === "zigzag" ? 2 : 1;
    const hp = Math.max(1, Math.round(baseHp * c.currentDifficulty.enemyHpMul));
    const baseScore = type === "zigzag" ? 20 : GAME_CONFIG.ENEMY.SCORE_PER_KILL;
    const scoreValue = Math.max(5, Math.round(baseScore * c.currentDifficulty.scoreMul));

    const texKey = type === "zigzag" ? "enemy_zigzag" : "enemy_basic";
    const enemy = this.enemies.get(x, y, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return;

    enemy.setTexture(texKey);
    enemy.enableBody(true, x, y, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(w - 6, h - 6, true);
    body.setVelocity(0, speedY * 60);

    const data: EnemyData = {
      type,
      hp,
      maxHp: hp,
      speedY,
      scoreValue,
      baseX: x,
      angle: Math.random() * Math.PI * 2
    };
    enemy.setData("enemy", data);
  }

  private spawnBoss(): void {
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
    this.hud.invalidateBossHp();

    c.bossSprite = this.physics.add.sprite(
      this.scale.width / 2,
      -bossH / 2 - 16,
      "boss_normal"
    );
    c.bossSprite.setDepth(4);
    const body = c.bossSprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(bossW - 12, bossH - 12);

    this.physics.add.overlap(
      c.bossSprite,
      this.playerBullets,
      this.onBulletHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSprite,
      c.bossSprite,
      this.onPlayerHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    c.bossWarningUntil = c.simTime + 2200;
    this.effects.triggerShake(4, 500);
    this.soundMgr.playBossWarning();
    this.soundMgr.setBossMusic(true);
  }

  private updateBoss(dtFactor: number): void {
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
    } else if (c.bossSprite.x >= this.scale.width - 20 - halfW) {
      c.bossSprite.x = this.scale.width - 20 - halfW;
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
      this.fireBossPattern(b.shotCounter + 1, enraged);
      b.shotCounter += 1;
      b.lastShotTime = c.simTime;
    }
  }

  private fireBossPattern(shotIndex: number, enraged: boolean): void {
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
      const baseAngle = Phaser.Math.Angle.Between(
        cx,
        muzzleY,
        this.playerSprite.x,
        this.playerSprite.y
      );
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

  // ===== Va chạm (Arcade Physics Callbacks) =====
  private onBulletHitEnemy(
    bulletObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    enemyObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active || !enemy.active) return;

    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;

    const bx = bullet.x;
    const by = bullet.y;
    bullet.disableBody(true, true);
    data.hp -= 1;

    if (data.hp <= 0) {
      const ex = enemy.x;
      const ey = enemy.y;
      enemy.disableBody(true, true);

      this.ui.achievements.notify("kill");
      this.ctx.score += data.scoreValue;
      this.updateHighScoreIfNeeded();

      const color = data.type === "zigzag" ? "#c084fc" : "#f97316";
      this.effects.spawnExplosion(ex, ey, color, 12);
      this.soundMgr.playExplosion(false);
      this.effects.addFloatingText(ex, ey - 8, `+${data.scoreValue}`, "#fde047");
      this.maybeDropPowerUp(ex, ey);
    } else {
      enemy.setTexture(data.type === "zigzag" ? "enemy_zigzag_hit" : "enemy_basic_hit");
      this.effects.spawnExplosion(bx, by, "#fde047", 4);
      this.soundMgr.playHit();
    }
  }

  private onBulletHitBoss(
    bossObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    bulletObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const c = this.ctx;
    const boss = bossObj as Phaser.Physics.Arcade.Sprite;
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    if (
      boss !== c.bossSprite ||
      !bullet.active ||
      !boss.active ||
      !c.bossData ||
      c.bossData.state !== "fighting"
    ) {
      return;
    }

    const btx = bullet.x;
    const bty = bullet.y;
    bullet.disableBody(true, true);
    c.bossData.hp -= 1;
    c.bossData.hitFlashUntil = c.simTime + 70;

    if (c.bossData.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;
      const reward = c.bossData.scoreValue;

      boss.destroy();
      c.bossSprite = null;
      c.bossData = null;

      this.ui.achievements.notify("boss_kill");
      this.effects.triggerShake(9, 500);
      c.score += reward;
      this.updateHighScoreIfNeeded();
      c.nextBossWave += GAME_CONFIG.BOSS.EVERY_WAVES;

      this.effects.spawnExplosion(bx, by, "#f97316", 28);
      this.effects.spawnExplosion(bx, by, "#fde047", 18);
      this.soundMgr.playExplosion(true);
      this.effects.addFloatingText(bx, by, `BOSS +${reward}`, "#facc15");

      this.spawnPowerUp(bx - 24, by, "heal");
      this.spawnPowerUp(bx + 24, by, Math.random() < 0.5 ? "weapon" : "shield");
      this.soundMgr.setBossMusic(false);
    } else {
      this.effects.spawnExplosion(btx, bty, "#fde047", 3);
      this.soundMgr.playHit();
    }
  }

  private onPlayerHitEnemy(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    enemyObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || this.ctx.gameState !== "playing") return;
    const ex = enemy.x;
    const ey = enemy.y;
    enemy.disableBody(true, true);
    this.effects.spawnExplosion(ex, ey, "#ef4444", 12);
    this.handlePlayerHit();
  }

  private onPlayerHitEnemyBullet(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    ebObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const eb = ebObj as Phaser.Physics.Arcade.Sprite;
    if (!eb.active || this.ctx.gameState !== "playing") return;
    const color = (eb.getData("color") as string) || "#fb7185";
    const bx = eb.x;
    const by = eb.y;
    eb.disableBody(true, true);
    this.effects.spawnExplosion(bx, by, color, 6);
    this.handlePlayerHit();
  }

  private onPlayerHitBoss(): void {
    if (this.ctx.gameState !== "playing" || !this.ctx.bossSprite) return;
    this.handlePlayerHit();
  }

  private onPlayerCollectPowerUp(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    itemObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const c = this.ctx;
    const item = itemObj as Phaser.Physics.Arcade.Sprite;
    if (!item.active || c.gameState !== "playing") return;
    const data = item.getData("powerup") as PowerUpData | undefined;
    if (!data) return;

    const ix = item.x;
    const iy = item.y;
    item.disableBody(true, true);

    this.soundMgr.playPowerUp(data.type);
    this.ui.achievements.notify("powerup");

    if (data.type === "heal") {
      const before = c.playerHp;
      c.playerHp = Math.min(c.playerMaxHp, c.playerHp + 1);
      this.effects.addFloatingText(ix, iy, c.playerHp > before ? "+1 MÁU" : "ĐẦY MÁU", "#4ade80");
    } else if (data.type === "weapon") {
      c.weaponLevel = Math.min(3, c.weaponLevel + 1);
      c.weaponBoostUntil = c.simTime + GAME_CONFIG.POWERUP.WEAPON_DURATION_MS;
      this.playerSprite.setTexture(shipTextureKey(c.currentShip.id, c.weaponLevel));
      this.effects.addFloatingText(ix, iy, `ĐẠN ${c.weaponLevel} TIA`, "#facc15");
    } else if (data.type === "shield") {
      c.shieldUntil = c.simTime + GAME_CONFIG.POWERUP.SHIELD_DURATION_MS;
      this.effects.addFloatingText(ix, iy, "KHIÊN BẢO VỆ", "#22d3ee");
    }
  }

  private handlePlayerHit(): void {
    const c = this.ctx;
    if (c.simTime < c.invincibleUntil) return;

    if (c.simTime < c.shieldUntil) {
      c.shieldUntil = 0;
      c.invincibleUntil = c.simTime + 650;
      this.ui.achievements.notify("shield_block");
      this.effects.triggerShake(3, 160);
      this.soundMgr.playPlayerHit();
      this.effects.spawnExplosion(this.playerSprite.x, this.playerSprite.y, "#22d3ee", 14);
      this.effects.addFloatingText(this.playerSprite.x, this.playerSprite.y - 30, "CHẮN ĐÒN!", "#22d3ee");
      return;
    }

    c.playerHp = Math.max(0, c.playerHp - 1);
    c.invincibleUntil = c.simTime + GAME_CONFIG.PLAYER.INVINCIBLE_MS;
    this.ui.achievements.notify("hit");
    this.effects.triggerShake(c.playerHp <= 0 ? 12 : 7, c.playerHp <= 0 ? 600 : 320);

    if (c.playerHp <= 0) {
      this.soundMgr.playExplosion(true);
      this.soundMgr.playGameOver();
      this.effects.spawnExplosion(this.playerSprite.x, this.playerSprite.y, "#38bdf8", 22);
      this.triggerGameOver();
    } else {
      this.soundMgr.playPlayerHit();
      this.effects.addFloatingText(this.playerSprite.x, this.playerSprite.y - 30, "-1 MÁU", "#f87171");
    }
  }

  private triggerGameOver(): void {
    const c = this.ctx;
    this.setGameState("gameover");
    this.clearInputs();
    this.playerSprite.setVisible(false);
    this.shieldGraphic.setVisible(false);
    this.shieldWasVisible = false;
    this.soundMgr.stopMusic();
    this.ui.hideNowPlaying();
    this.ui.updateSideTelemetry("NGỪNG HOẠT ĐỘNG", "HỎNG", "CHỜ KHỞI HÀNH");

    this.updateHighScoreIfNeeded();
    this.ui.achievements.flushSave();
    this.hud.syncDomHUD(true);
    this.ui.showScreen("gameover", {
      score: c.score,
      wave: c.wave,
      difficultyLabel: c.currentDifficulty.label,
      canSaveLeaderboard: this.ui.qualifiesForLeaderboard(c.score)
    });
  }

  // ===== Helpers: Spawn, Cleanup =====
  private maybeDropPowerUp(x: number, y: number): void {
    if (Math.random() > GAME_CONFIG.POWERUP.DROP_CHANCE) return;
    const roll = Math.random();
    let type: PowerUpType = "weapon";
    if (this.ctx.playerHp < this.ctx.playerMaxHp) {
      if (roll < 0.34) type = "heal";
      else if (roll < 0.67) type = "weapon";
      else type = "shield";
    } else {
      if (roll < 0.1) type = "heal";
      else if (roll < 0.55) type = "weapon";
      else type = "shield";
    }
    this.spawnPowerUp(x, y, type);
  }

  private spawnPowerUp(x: number, y: number, type: PowerUpType): void {
    const half = GAME_CONFIG.POWERUP.SIZE / 2;
    const clampedX = Phaser.Math.Clamp(x, 14 + half, this.scale.width - 14 - half);
    const key = `powerup_${type}`;
    const item = this.powerUps.get(clampedX, y, key) as Phaser.Physics.Arcade.Sprite | null;
    if (!item) return;

    item.setTexture(key);
    item.setScale(1);
    item.enableBody(true, clampedX, y, true, true);
    item.setDepth(4);
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setSize(GAME_CONFIG.POWERUP.SIZE, GAME_CONFIG.POWERUP.SIZE, true);
    body.setVelocity(0, GAME_CONFIG.POWERUP.SPEED_Y * 60);
    item.setData("powerup", { type, pulse: 0 } satisfies PowerUpData);
  }

  private updateHighScoreIfNeeded(): void {
    if (this.ctx.score > this.ctx.highScore) {
      this.ctx.highScore = this.ctx.score;
      this.ui.saveHighScore(this.ctx.highScore);
    }
  }

  private cleanupOffscreen(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    for (const child of this.playerBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && (s.y < -20 || s.y > H + 20 || s.x < -20 || s.x > W + 20)) {
        s.disableBody(true, true);
      }
    }
    for (const child of this.enemies.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.y > H + 40) {
        s.disableBody(true, true);
      }
    }
    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && (s.y > H + 24 || s.y < -24 || s.x < -24 || s.x > W + 24)) {
        s.disableBody(true, true);
      }
    }
    for (const child of this.powerUps.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.y > H + 30) {
        s.disableBody(true, true);
      }
    }
  }

  getRunSummary(): { score: number; wave: number; difficultyLabel: string; maxHp: number } {
    return {
      score: this.ctx.score,
      wave: this.ctx.wave,
      difficultyLabel: this.ctx.currentDifficulty.label,
      maxHp: this.ctx.playerMaxHp
    };
  }
}
