import type Phaser from "phaser";
import type { SoundManager } from "../../audio/sound";
import { GAME_CONFIG } from "../../config";
import type { EnemyPhase, EnemyShape, EnemyTier, GameState } from "../../types";
import type { GameUI } from "../../ui/GameUI";
import { StatsSystem } from "./StatsSystem";

export type InputAction = "left" | "right" | "up" | "down" | "shoot";

export interface EnemyData {
  shape: EnemyShape;
  tier: EnemyTier;
  hp: number;
  maxHp: number;
  // Thời điểm (simTime) hết nháy trắng khi trúng đạn; 0 nếu không nháy.
  hitFlashUntil: number;
  // Thời điểm (simTime) bắt đầu hiệu ứng phình nhẹ rồi thu về khi trúng đạn (hit punch); 0 nếu không đang phình.
  hitPunchStart: number;
  // HP đang hiển thị trên nhãn (dirty-check, tránh dựng lại text mỗi frame).
  shownHp: number;
  // Hành vi (GĐ2b, §6.1). phaseStart và mọi mốc thời gian dùng ctx.simTime.
  phase: EnemyPhase;
  phaseStart: number;
  // Thời lượng pha có giới hạn (hover, telegraph); 0 với pha khác.
  phaseMs: number;
  // Y dừng của hàng chờ (pha enter kết thúc khi quái xuống tới đây).
  holdY: number;
  // Số lần lao trật (mỗi lần vòng qua mép màn hình khi đang lao/bám đuổi), quy định hệ số tăng tốc.
  misses: number;
  // Hướng lao (vector đơn vị) của Tam giác, Tròn; Vuông dùng zigzagDir cho phần ngang.
  dirX: number;
  dirY: number;
  // Hướng bay (radian, 0 = sang phải, PI/2 = xuống) của Máy bay giấy.
  heading: number;
  zigzagDir: 1 | -1;
  nextZigzagAt: number;
  hoverDir: 1 | -1;
  // Đang hiển thị texture cảnh báo (nhấp nháy lúc telegraph); dirty-check để không setTexture mỗi frame.
  warnShown: boolean;
  // Trôi nhẹ về giữa khi vừa được đưa lên đỉnh trong vùng sát mép trái/phải.
  centerDrift: boolean;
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
  // Thời điểm (simTime) bắt đầu hiệu ứng phình nhẹ rồi thu về khi trúng đạn (Juice-1); 0 nếu không đang phình.
  hitPunchStart: number;
}

export interface GameContext {
  soundMgr: SoundManager;
  ui: GameUI;
  // Chỉ số thô của người chơi trong ván (reset ở GameScene.startNewGame).
  stats: StatsSystem;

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
    stats: new StatsSystem(),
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
