// Chỉ còn dùng cho AchievementRunState (thành tựu "hard_300"). Selector độ khó đã bỏ ở GĐ0.
type DifficultyId = "easy" | "normal" | "hard";

export interface MusicTrack {
  id: string;
  title: string;
  normalSrc: string;
  underscoreSrc: string;
}

export type EnemyType = "basic" | "zigzag";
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
