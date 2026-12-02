import type Phaser from "phaser";
import type { SoundManager } from "../../audio/sound";
import { GAME_CONFIG } from "../../config";
import type {
  EnemyPhase,
  EnemyShape,
  EnemyTier,
  GameState,
  OwnedSkillState,
  PendingCardMode,
  SkillId
} from "../../types";
import type { GameUI } from "../../ui/GameUI";
import { expToNextLevel } from "../formulas";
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
  // Tắt khi Format Wave hoặc Boss Wave bắt đầu (quái lẻ cũ / quái đội hình rời mép thì tái chế thay vì vòng lại).
  wrapEnabled: boolean;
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
  // Đồng hồ trận (ms): chạy khi đang chơi và KHÔNG ở trong Boss Wave (§7).
  runClockMs: number;
  isBossWave: boolean;
  bossWaveIndex: number;

  playerMaxHp: number;
  playerHp: number;
  // GĐ4 (§8, §9): EXP, cấp độ, kỹ năng đang có và hàng đợi chọn thẻ khi lên cấp.
  playerLevel: number;
  playerExp: number;
  expToNext: number;
  ownedSkills: Map<SkillId, OwnedSkillState>;
  levelUpQueue: number;
  pendingCardMode: PendingCardMode;

  autoFire: boolean;
  invincibleUntil: number;

  bossSprite: Phaser.Physics.Arcade.Sprite | null;
  bossData: BossData | null;
  bossCount: number;
  bossWarningUntil: number;
}

export function createInitialOwnedSkills(): Map<SkillId, OwnedSkillState> {
  return new Map<SkillId, OwnedSkillState>([
    ["energyBolt", { level: 1, chosenAttrs: {}, dualPicks: {} }]
  ]);
}

export function createInitialGameContext(soundMgr: SoundManager, ui: GameUI): GameContext {
  return {
    soundMgr,
    ui,
    stats: new StatsSystem(),
    gameState: "start",
    simTime: 0,
    runClockMs: 0,
    isBossWave: false,
    bossWaveIndex: 0,
    playerMaxHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerLevel: 1,
    playerExp: 0,
    expToNext: expToNextLevel(1),
    ownedSkills: createInitialOwnedSkills(),
    levelUpQueue: 0,
    pendingCardMode: "cards",
    autoFire: true,
    invincibleUntil: 0,
    bossSprite: null,
    bossData: null,
    bossCount: 0,
    bossWarningUntil: 0
  };
}
