import type { SoundManager } from "../../audio/sound";
import { GAME_CONFIG } from "../../config";
import { STORAGE_KEYS, getString } from "../../core/storage";
import { DEFAULT_SHIP_ID, SHIPS, isValidShipId } from "../../data/ships";
import { DEFAULT_STAGE_ID } from "../../data/stages";
import type {
  EnemyPhase,
  EnemyShape,
  EnemyTier,
  GameMode,
  GameState,
  OwnedSkillState,
  PassiveSkillId,
  PendingCardMode,
  ShipId,
  SkillId,
  StageId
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
  // Khống chế (Bất động & Làm chậm theo simTime; Boss không đi qua EnemySystem nên miễn nhiễm mặc định).
  immobilizeUntil: number;
  slowUntil: number;
  slowMultiplier: number;
  appliedSpeedFactor: number;
  ccTint: number;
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

  selectedShip: ShipId;
  selectedStage: StageId;
  gameMode: GameMode;
  gameState: GameState;
  simTime: number;
  // Đồng hồ trận (ms): chạy khi đang chơi và KHÔNG ở trong Boss Wave (§7).
  runClockMs: number;
  runKills: number;
  isBossWave: boolean;
  bossWaveIndex: number;

  playerMaxHp: number;
  playerHp: number;
  // GĐ4 (§8, §9): EXP, cấp độ, kỹ năng đang có và hàng đợi chọn thẻ khi lên cấp.
  playerLevel: number;
  playerExp: number;
  expToNext: number;
  ownedSkills: Map<SkillId, OwnedSkillState>;
  ownedPassives: Map<PassiveSkillId, number>;
  levelUpQueue: number;
  pendingCardMode: PendingCardMode;

  autoFire: boolean;
  invincibleUntil: number;
  // GĐ6 (§8.3, §11): thời hạn buff Power-up theo simTime & cờ bất tử Dev Mode.
  atkBoostUntil: number;
  powerupInvincibleUntil: number;
  devGodMode: boolean;
  devNoLevelUp: boolean;

  bossSprite: Phaser.Physics.Arcade.Sprite | null;
  bossData: BossData | null;
  bossCount: number;
  bossWarningUntil: number;
}

function loadSavedShip(): ShipId {
  const saved = getString(STORAGE_KEYS.SHIP);
  return isValidShipId(saved) ? saved : DEFAULT_SHIP_ID;
}

function createInitialOwnedSkills(shipId: ShipId): Map<SkillId, OwnedSkillState> {
  return new Map<SkillId, OwnedSkillState>([
    [
      SHIPS[shipId].skillId,
      {
        level: GAME_CONFIG.PLAYER.SHIP_START_SKILL_LEVEL,
        chosenAttrs: {},
        dualPicks: {}
      }
    ]
  ]);
}

export function createInitialGameContext(soundMgr: SoundManager, ui: GameUI): GameContext {
  const selectedShip = loadSavedShip();
  return {
    soundMgr,
    ui,
    stats: new StatsSystem(),
    selectedShip,
    selectedStage: DEFAULT_STAGE_ID,
    gameMode: "normal",
    gameState: "start",
    simTime: 0,
    runClockMs: 0,
    runKills: 0,
    isBossWave: false,
    bossWaveIndex: 0,
    playerMaxHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerHp: GAME_CONFIG.PLAYER.MAX_HP,
    playerLevel: 1,
    playerExp: 0,
    expToNext: expToNextLevel(1),
    ownedSkills: createInitialOwnedSkills(selectedShip),
    ownedPassives: new Map<PassiveSkillId, number>(),
    levelUpQueue: 0,
    pendingCardMode: "cards",
    autoFire: true,
    invincibleUntil: 0,
    atkBoostUntil: 0,
    powerupInvincibleUntil: 0,
    devGodMode: false,
    devNoLevelUp: false,
    bossSprite: null,
    bossData: null,
    bossCount: 0,
    bossWarningUntil: 0
  };
}
