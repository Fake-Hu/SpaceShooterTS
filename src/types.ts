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
export type ScreenState = "resetPrompt" | "start" | "playing" | "paused" | "settings" | "gameover";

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
