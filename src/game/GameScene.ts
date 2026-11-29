import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import type { SoundManager } from "../audio/sound";
import type { GameState } from "../types";
import type { GameUI } from "../ui/GameUI";
import { PhaserBackground } from "./PhaserBackground";
import { BossSystem } from "./systems/BossSystem";
import { CollisionSystem } from "./systems/CollisionSystem";
import { EffectsSystem } from "./systems/EffectsSystem";
import { EnemySystem } from "./systems/EnemySystem";
import {
  createInitialGameContext,
  type GameContext,
  type InputAction
} from "./systems/GameContext";
import { HudOverlay } from "./systems/HudOverlay";
import { PlayerSystem } from "./systems/PlayerSystem";
import { PowerUpSystem } from "./systems/PowerUpSystem";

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

  private spaceBg!: PhaserBackground;
  private effects!: EffectsSystem;
  private hud!: HudOverlay;
  private powerUpSystem!: PowerUpSystem;
  private playerSystem!: PlayerSystem;
  private enemySystem!: EnemySystem;
  private bossSystem!: BossSystem;
  private collisionSystem!: CollisionSystem;

  private enemyBullets!: Phaser.Physics.Arcade.Group;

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
    this.enemyBullets = this.physics.add.group();

    this.effects = new EffectsSystem(this, this.ctx);
    this.hud = new HudOverlay(this, this.ctx);
    this.playerSystem = new PlayerSystem(this, this.ctx);
    this.enemySystem = new EnemySystem(this, this.ctx);
    this.powerUpSystem = new PowerUpSystem(this, this.ctx, {
      onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
      onWeaponTextureUpdate: (level) => this.playerSystem.setWeaponTexture(level)
    });
    this.bossSystem = new BossSystem(this, this.ctx, this.enemyBullets, {
      onInvalidateBossHp: () => this.hud.invalidateBossHp(),
      onShake: (intensity, durationMs) => this.effects.triggerShake(intensity, durationMs),
      onBossSpawned: (bossSprite) => this.collisionSystem.attachBoss(bossSprite)
    });
    this.collisionSystem = new CollisionSystem(
      this,
      this.ctx,
      {
        playerSprite: this.playerSystem.sprite,
        playerBullets: this.playerSystem.bullets,
        enemies: this.enemySystem.group,
        enemyBullets: this.enemyBullets,
        powerUps: this.powerUpSystem.group
      },
      {
        onExplosion: (x, y, color, count) => this.effects.spawnExplosion(x, y, color, count),
        onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
        onShake: (intensity, durationMs) => this.effects.triggerShake(intensity, durationMs),
        onAddScore: (points) => this.addScore(points),
        onMaybeDropPowerUp: (x, y) => this.powerUpSystem.maybeDrop(x, y),
        onSpawnPowerUp: (x, y, type) => this.powerUpSystem.spawn(x, y, type),
        onCollectPowerUp: (item) => this.powerUpSystem.collect(item),
        onPlayerHit: () => this.handlePlayerHit(),
        onBossKilled: () => this.bossSystem.reset()
      }
    );

    this.ctx.highScore = this.ui.getTopScore();
    this.hud.syncDomHUD(true);
  }

  // ===== Public API cho main.ts / UI =====
  getGameState(): GameState {
    return this.ctx?.gameState ?? "start";
  }

  isAutoFire(): boolean {
    return this.ctx?.autoFire ?? true;
  }

  toggleAutoFire(): boolean {
    this.ctx.autoFire = !this.ctx.autoFire;
    return this.ctx.autoFire;
  }

  setInputAction(action: InputAction, active: boolean): void {
    this.playerSystem?.setInputAction(action, active);
  }

  clearInputs(): void {
    this.playerSystem?.clearInputs();
  }

  startNewGame(): void {
    const c = this.ctx;
    this.clearInputs();
    this.soundMgr.ensureContext();

    c.currentDifficulty = this.ui.getSelectedDifficulty();
    c.currentShip = this.ui.getSelectedShip();

    this.clearEntities();
    this.spaceBg.reset();
    this.playerSystem.initRun();

    c.bossCount = 0;
    c.nextBossWave = GAME_CONFIG.BOSS.EVERY_WAVES;
    c.bossWarningUntil = 0;
    c.score = 0;
    c.wave = 1;
    c.highScore = this.ui.getTopScore();
    c.simTime = 0;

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
    this.playerSystem.hide();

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

  private clearEntities(): void {
    this.playerSystem.reset();
    this.enemySystem.reset();
    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
    this.powerUpSystem.reset();
    this.collisionSystem.detachBoss();
    this.bossSystem.reset();
    this.hud.reset();
    this.effects.reset();
  }

  // ===== Main Phaser Update Loop =====
  update(_time: number, delta: number): void {
    const clampedDelta = Math.min(GAME_CONFIG.PHYSICS.MAX_DELTA_MS, delta);
    const dtFactor = clampedDelta / GAME_CONFIG.PHYSICS.FRAME_MS;

    this.spaceBg.update(dtFactor, this.ctx.gameState === "playing");

    if (this.ctx.gameState !== "playing") {
      return;
    }

    this.ctx.simTime += clampedDelta;
    this.playerSystem.update(dtFactor);
    this.enemySystem.update(dtFactor, () => this.bossSystem.spawn());
    this.powerUpSystem.update(dtFactor);
    this.bossSystem.update(dtFactor, this.playerSystem.sprite.x, this.playerSystem.sprite.y);
    this.effects.updateFloatingTexts(clampedDelta);
    this.cleanupOffscreen();
    this.hud.updateCanvasOverlays();
    this.hud.syncDomHUD(false);
  }

  private addScore(points: number): void {
    this.ctx.score += points;
    this.updateHighScoreIfNeeded();
  }

  private handlePlayerHit(): void {
    this.playerSystem.handleHit({
      onExplosion: (x, y, color, count) => this.effects.spawnExplosion(x, y, color, count),
      onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
      onShake: (intensity, durationMs) => this.effects.triggerShake(intensity, durationMs),
      onGameOver: () => this.triggerGameOver()
    });
  }

  private triggerGameOver(): void {
    const c = this.ctx;
    this.setGameState("gameover");
    this.clearInputs();
    this.playerSystem.hide();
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

  private updateHighScoreIfNeeded(): void {
    if (this.ctx.score > this.ctx.highScore) {
      this.ctx.highScore = this.ctx.score;
      this.ui.saveHighScore(this.ctx.highScore);
    }
  }

  private cleanupOffscreen(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.playerSystem.cleanupOffscreen(W, H);
    this.enemySystem.cleanupOffscreen(H);
    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && (s.y > H + 24 || s.y < -24 || s.x < -24 || s.x > W + 24)) {
        s.disableBody(true, true);
      }
    }
    this.powerUpSystem.cleanupOffscreen(H);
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
