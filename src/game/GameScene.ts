import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import type { SoundManager } from "../audio/sound";
import type { GameState } from "../types";
import type { GameUI } from "../ui/GameUI";
import { PhaserBackground } from "./PhaserBackground";
import { BossSystem } from "./systems/BossSystem";
import { EffectsSystem } from "./systems/EffectsSystem";
import { EnemySystem } from "./systems/EnemySystem";
import {
  createInitialGameContext,
  type EnemyData,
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
  private effects!: EffectsSystem;
  private hud!: HudOverlay;
  private powerUpSystem!: PowerUpSystem;
  private playerSystem!: PlayerSystem;
  private enemySystem!: EnemySystem;
  private bossSystem!: BossSystem;

  private spaceBg!: PhaserBackground;

  // Pooled Enemy Bullets Group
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
      onBossSpawned: (bossSprite) => this.attachBossColliders(bossSprite)
    });

    // Physics overlaps
    this.physics.add.overlap(
      this.playerSystem.bullets,
      this.enemySystem.group,
      this.onBulletHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSystem.sprite,
      this.enemySystem.group,
      this.onPlayerHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSystem.sprite,
      this.enemyBullets,
      this.onPlayerHitEnemyBullet as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSystem.sprite,
      this.powerUpSystem.group,
      this.onPlayerCollectPowerUp as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    this.ctx.highScore = this.ui.getTopScore();
    this.hud.syncDomHUD(true);
  }

  private attachBossColliders(bossSprite: Phaser.Physics.Arcade.Sprite): void {
    this.physics.add.overlap(
      bossSprite,
      this.playerSystem.bullets,
      this.onBulletHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    this.physics.add.overlap(
      this.playerSystem.sprite,
      bossSprite,
      this.onPlayerHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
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

  private disableGroupChildren(group: Phaser.Physics.Arcade.Group): void {
    for (const child of group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
  }

  private clearEntities(): void {
    this.playerSystem.reset();
    this.enemySystem.reset();
    this.disableGroupChildren(this.enemyBullets);
    this.powerUpSystem.reset();
    this.bossSystem.reset();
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
    this.playerSystem.update(dtFactor);
    this.enemySystem.update(dtFactor, () => this.bossSystem.spawn());
    this.powerUpSystem.update(dtFactor);
    this.bossSystem.update(dtFactor, this.playerSystem.sprite.x, this.playerSystem.sprite.y);
    this.effects.updateFloatingTexts(clampedDelta);
    this.cleanupOffscreen();
    this.hud.updateCanvasOverlays();
    this.hud.syncDomHUD(false);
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
      this.powerUpSystem.maybeDrop(ex, ey);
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

      this.bossSystem.reset();

      this.ui.achievements.notify("boss_kill");
      this.effects.triggerShake(9, 500);
      c.score += reward;
      this.updateHighScoreIfNeeded();
      c.nextBossWave += GAME_CONFIG.BOSS.EVERY_WAVES;

      this.effects.spawnExplosion(bx, by, "#f97316", 28);
      this.effects.spawnExplosion(bx, by, "#fde047", 18);
      this.soundMgr.playExplosion(true);
      this.effects.addFloatingText(bx, by, `BOSS +${reward}`, "#facc15");

      this.powerUpSystem.spawn(bx - 24, by, "heal");
      this.powerUpSystem.spawn(bx + 24, by, Math.random() < 0.5 ? "weapon" : "shield");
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
    this.powerUpSystem.collect(itemObj as Phaser.Physics.Arcade.Sprite);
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

  // ===== Helpers: Cleanup =====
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
