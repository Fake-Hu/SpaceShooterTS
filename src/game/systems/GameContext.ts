import type Phaser from "phaser";
import type { SoundManager } from "../../audio/sound";
import { GAME_CONFIG } from "../../config";
import type { EnemyType, GameState } from "../../types";
import type { GameUI } from "../../ui/GameUI";

export const GAME_CANVAS_FONT = "Orbitron, Rajdhani, 'Segoe UI', sans-serif";

export type InputAction = "left" | "right" | "up" | "down" | "shoot";

export interface EnemyData {
  type: EnemyType;
  hp: number;
  maxHp: number;
  speedY: number;
  baseX: number;
  angle: number;
}

interface BossData {
  bossIndex: number;
  state: "entering" | "fighting";
  dirX: number;
  speedX: number;
  targetY: number;
  hoverPhase: number;
  maxHp: number;
  hp: number;
  lastShotTime: number;
  shotCounter: number;
  hitFlashUntil: number;
}

export interface GameContext {
  soundMgr: SoundManager;
  ui: GameUI;

  gameState: GameState;
  simTime: number;

  playerMaxHp: number;
  playerHp: number;
  autoFire: boolean;
  invincibleUntil: number;

  bossSprite: Phaser.Physics.Arcade.Sprite | null;
  bossData: BossData | null;
  bossCount: number;
  // Tạm thời (GĐ0): mốc simTime để Boss xuất hiện lần kế tiếp. GĐ3 thay bằng Boss Wave.
  nextBossAt: number;
  bossWarningUntil: number;
}

export function createInitialGameContext(soundMgr: SoundManager, ui: GameUI): GameContext {
  return {
    soundMgr,
    ui,
    gameState: "start",
    simTime: 0,
    playerMaxHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerHp: GAME_CONFIG.PLAYER.MAX_HP,
    autoFire: true,
    invincibleUntil: 0,
    bossSprite: null,
    bossData: null,
    bossCount: 0,
    nextBossAt: GAME_CONFIG.BOSS.TEMP_FIRST_AT_MS,
    bossWarningUntil: 0
  };
}
