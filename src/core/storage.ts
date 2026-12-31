import type { StageId, StageRecord } from "../types";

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
  ADVANCED_FX: "space_shooter_cntt_advanced_fx",
  DEV_MODE: "space_shooter_cntt_dev_mode",
  STAGE_RECORDS: "space_shooter_cntt_stage_records_v1",
  MENU_MUSIC_ID: "space_shooter_cntt_menu_music_id",
  MENU_MUSIC_PINNED: "space_shooter_cntt_menu_music_pinned",
  MUSIC_PLAYBACK_MODE: "space_shooter_cntt_music_playback_mode",
  CHANGELOG_SEEN_VERSION: "space_shooter_cntt_changelog_seen_version"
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

function emptyStageRecord(): StageRecord {
  return {
    cleared: false,
    bestTimeMs: 0,
    bestKills: 0,
    bestLevel: 0,
    bestEndlessCycle: 0
  };
}

export function getStageRecord(stageId: StageId): StageRecord {
  const all = getJSON<Record<string, Partial<StageRecord>>>(STORAGE_KEYS.STAGE_RECORDS, {});
  const saved = all && typeof all === "object" ? all[stageId] : undefined;
  if (!saved || typeof saved !== "object") return emptyStageRecord();
  return {
    cleared: Boolean(saved.cleared),
    bestTimeMs: typeof saved.bestTimeMs === "number" && saved.bestTimeMs > 0 ? saved.bestTimeMs : 0,
    bestKills: typeof saved.bestKills === "number" && saved.bestKills > 0 ? saved.bestKills : 0,
    bestLevel: typeof saved.bestLevel === "number" && saved.bestLevel > 0 ? saved.bestLevel : 0,
    bestEndlessCycle:
      typeof saved.bestEndlessCycle === "number" && saved.bestEndlessCycle > 0
        ? saved.bestEndlessCycle
        : 0
  };
}

export function recordStageRun(
  stageId: StageId,
  run: {
    cleared: boolean;
    runClockMs: number;
    runKills: number;
    playerLevel: number;
    endlessCycle: number;
  }
): { record: StageRecord; isNewBestTime: boolean; unlockedEndlessNow: boolean } {
  const all = getJSON<Record<string, Partial<StageRecord>>>(STORAGE_KEYS.STAGE_RECORDS, {});
  const prev = getStageRecord(stageId);
  const next: StageRecord = {
    cleared: prev.cleared || run.cleared,
    bestTimeMs: Math.max(prev.bestTimeMs, Math.max(0, Math.round(run.runClockMs))),
    bestKills: Math.max(prev.bestKills, Math.max(0, Math.floor(run.runKills))),
    bestLevel: Math.max(prev.bestLevel, Math.max(1, Math.floor(run.playerLevel))),
    bestEndlessCycle: Math.max(prev.bestEndlessCycle, Math.max(0, Math.floor(run.endlessCycle)))
  };
  const safeAll = all && typeof all === "object" ? { ...all } : {};
  safeAll[stageId] = next;
  setJSON(STORAGE_KEYS.STAGE_RECORDS, safeAll);
  return {
    record: next,
    isNewBestTime: next.bestTimeMs > prev.bestTimeMs,
    unlockedEndlessNow: !prev.cleared && next.cleared
  };
}
