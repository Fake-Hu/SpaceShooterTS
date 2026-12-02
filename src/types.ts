// Chỉ còn dùng cho AchievementRunState (thành tựu "hard_300"). Selector độ khó đã bỏ ở GĐ0.
type DifficultyId = "easy" | "normal" | "hard";

export interface MusicTrack {
  id: string;
  title: string;
  normalSrc: string;
  underscoreSrc: string;
}

// Hình dạng và bậc quái theo ROGUELITE_PLAN §6.
export type EnemyShape = "triangle" | "square" | "circle" | "paperPlane";
export type EnemyTier = "normal" | "elite" | "super" | "boss";

// Pha hành vi của quái (§6.1): enter = quái nhắm trượt xuống hàng chờ phía trên, hover = Tròn bay lảng vảng,
// hold = Máy bay giấy đứng yên, telegraph = khựng báo hiệu (chỉ quái nhắm), dive = lao xuống (Tam giác, Vuông đi
// xuống ngay từ lúc xuất hiện), chase = Máy bay giấy bám đuổi người chơi.
export type EnemyPhase = "enter" | "hover" | "hold" | "telegraph" | "dive" | "chase";

// Đầu vào công thức HP quái (§6.2). Tỉ lệ dùng phân số: 0.1 = 10%.
export interface EnemyHpInput {
  shape: EnemyShape;
  tier: EnemyTier;
  minutesPlayed: number;
  playerLevel: number;
  bossesPassed: number;
  hpReduction: number;
  // ĐộKhóMàn, mặc định 1.
  stageDifficulty?: number;
  // ĐộKhóBoss (chỉ trong Boss Wave), mặc định 1.
  bossWaveDifficulty?: number;
}

// Chỉ số của người chơi (§3). Tỉ lệ dùng phân số: 0.05 = 5%. Giá trị thô, trần áp dụng khi tính.
export interface PlayerStats {
  maxHp: number;
  baseAtk: number;
  // %tăng Atk
  atkBonus: number;
  // %tăng sát thương chung
  damageBonus: number;
  critChance: number;
  // 0.5 nghĩa là sát thương chí mạng = ×(1 + 0.5)
  critDamage: number;
  enemyHpReduction: number;
  expEfficiency: number;
  damageReduction: number;
  dodgeChance: number;
}

export type GameState = "start" | "playing" | "paused" | "gameover";
export type ScreenState =
  | "resetPrompt"
  | "start"
  | "playing"
  | "paused"
  | "levelUp"
  | "settings"
  | "gameover"
  | "victory";

// GĐ4 (ROGUELITE_PLAN §8, §9): Hạt EXP, cấp độ và khung thẻ kỹ năng.
export type ExpOrbSize = "small" | "medium" | "large";

export type SkillId =
  | "energyBolt"
  | "wingman"
  | "fireBomb"
  | "energyOrb"
  | "electricShock"
  | "sniperShot";

export type PendingCardMode = "cards" | "attributes" | "dual";

export interface SkillAttrOption {
  id: string;
  name: string;
  desc: string;
}

export interface SkillLevelChoice {
  kind: "upgrade" | "new" | "milestone" | "dualChoice";
  skillId: SkillId;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  nextLevel: number;
  isMilestone: boolean;
  dualOptions?: readonly SkillAttrOption[];
  attrChoices?: readonly SkillAttrOption[];
}

export interface OwnedSkillState {
  level: number;
  chosenAttrs: Record<number, string>;
  dualPicks: Record<number, number>;
}

// GĐ3 (ROGUELITE_PLAN §7): Spawner 3 tầng (Túi ngẫu nhiên, Format Wave, Boss Wave).
export interface EnemyBagEntry {
  shape: EnemyShape;
  tier: EnemyTier;
  count: number;
}

export interface EnemyBagStage {
  id: string;
  label: string;
  // Mốc đồng hồ trận (ms) bắt đầu áp dụng bộ quái này.
  fromMs: number;
  entries: readonly EnemyBagEntry[];
}

export type FormationKind = "line" | "vee" | "column" | "ring";

export interface FormationOffset {
  dx: number;
  dy: number;
}

export interface FormatWaveSpec {
  id: string;
  kind: FormationKind;
  shape: EnemyShape;
  tier: EnemyTier;
  count: number;
  spacingX: number;
  spacingY: number;
  offsets: readonly FormationOffset[];
}

export interface BossWaveSpec {
  bossIndex: number;
  triggerAtMs: number;
  guardCount: number;
  guardShapes: readonly EnemyShape[];
  guardTier: EnemyTier;
  bossWaveDifficulty: number;
  isFinal: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  shoot: boolean;
}

export interface AchievementStats {
  kills: number;
  bosses: number;
  powerups: number;
  blocks: number;
  games: number;
}

export interface AchievementRunState {
  score: number;
  wave: number;
  hit: boolean;
  difficulty: DifficultyId;
}

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  desc: string;
  test: (stats: AchievementStats, run: AchievementRunState) => boolean;
}
