// Các key HIGH_SCORE, LEADERBOARD, LAST_PLAYER_NAME, SHIP đã ngừng dùng từ GĐ0 (roguelite) nhưng
// GIỮ NGUYÊN tên và dữ liệu cũ trong localStorage. Không đổi tên, không xóa; có thể dùng lại sau.
export const STORAGE_KEYS = {
  HIGH_SCORE: "space_shooter_cntt_highscore",
  LEADERBOARD: "space_shooter_cntt_leaderboard_v2",
  LAST_PLAYER_NAME: "space_shooter_cntt_last_name",
  SOUND_MUTED: "space_shooter_cntt_muted",
  SOUND_VOLUME: "space_shooter_cntt_volume",
  MUSIC_VOLUME: "space_shooter_cntt_music_volume",
  SFX_VOLUME: "space_shooter_cntt_sfx_volume",
  SHIP: "space_shooter_cntt_ship",
  ACHIEVEMENTS: "space_shooter_cntt_achievements_v1",
  ACH_STATS: "space_shooter_cntt_stats_v1",
  SHAKE: "space_shooter_cntt_shake",
  BLOOM: "space_shooter_cntt_bloom",
  DEV_MODE: "space_shooter_cntt_dev_mode"
} as const;

export function getString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function getJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}
