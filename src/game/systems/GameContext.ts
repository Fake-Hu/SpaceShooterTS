import type Phaser from "phaser";
import type { SoundManager } from "../../audio/sound";
import { GAME_CONFIG } from "../../config";
import { SHIP_MODELS } from "../../data/ships";
import type {
  DifficultyConfig,
  EnemyType,
  GameState,
  PowerUpType,
  ShipModel
} from "../../types";
import type { GameUI } from "../../ui/GameUI";

export const GAME_CANVAS_FONT = "Orbitron, Rajdhani, 'Segoe UI', sans-serif";

export type InputAction = "left" | "right" | "up" | "down" | "shoot";

export interface EnemyData {
  type: EnemyType;
  hp: number;
  maxHp: number;
  speedY: number;
  scoreValue: number;
  baseX: number;
  angle: number;
}

export interface BossData {
  wave: number;
  bossIndex: number;
  state: "entering" | "fighting";
  dirX: number;
  speedX: number;
  targetY: number;
  hoverPhase: number;
  maxHp: number;
  hp: number;
  scoreValue: number;
  lastShotTime: number;
  shotCounter: number;
  hitFlashUntil: number;
}

export interface PowerUpData {
  type: PowerUpType;
  pulse: number;
}

export interface GameContext {
  soundMgr: SoundManager;
  ui: GameUI;

  gameState: GameState;
  simTime: number;
  currentDifficulty: DifficultyConfig;
  currentShip: ShipModel;

  score: number;
  highScore: number;
  wave: number;

  playerMaxHp: number;
  playerHp: number;
  autoFire: boolean;
  weaponLevel: number;
  weaponBoostUntil: number;
  shieldUntil: number;
  invincibleUntil: number;

  bossSprite: Phaser.Physics.Arcade.Sprite | null;
  bossData: BossData | null;
  bossCount: number;
  nextBossWave: number;
  bossWarningUntil: number;
}

export function createInitialGameContext(soundMgr: SoundManager, ui: GameUI): GameContext {
  return {
    soundMgr,
    ui,
    gameState: "start",
    simTime: 0,
    currentDifficulty: GAME_CONFIG.DIFFICULTIES.normal,
    currentShip: SHIP_MODELS.phantom,
    score: 0,
    highScore: 0,
    wave: 1,
    playerMaxHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerHp: GAME_CONFIG.PLAYER.MAX_HP,
    autoFire: true,
    weaponLevel: 1,
    weaponBoostUntil: 0,
    shieldUntil: 0,
    invincibleUntil: 0,
    bossSprite: null,
    bossData: null,
    bossCount: 0,
    nextBossWave: GAME_CONFIG.BOSS.EVERY_WAVES,
    bossWarningUntil: 0
  };
}
