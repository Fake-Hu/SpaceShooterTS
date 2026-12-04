import { STORAGE_KEYS, getJSON, remove, setJSON } from "../core/storage";
import { ACHIEVEMENTS } from "../data/achievements";
import type {
  Achievement,
  AchievementRunState,
  AchievementStats
} from "../types";

export type AchievementEvent =
  | "run_start"
  | "kill"
  | "boss_kill"
  | "powerup"
  | "dodge"
  | "milestone"
  | "hit"
  | "victory";

function createEmptyStats(): AchievementStats {
  return {
    kills: 0,
    bosses: 0,
    powerups: 0,
    games: 0,
    dodges: 0,
    milestones: 0,
    victories: 0
  };
}

function createEmptyRunState(): AchievementRunState {
  return {
    level: 1,
    runClockMs: 0,
    menuIdleMs: 0,
    hit: false,
    bossKilled: false,
    victory: false
  };
}

export class AchievementManager {
  private onUnlock: (achievement: Achievement) => void;
  private saveTimer: number | null = null;
  private lastClockSec = -1;
  private lastMenuIdleSec = -1;
  unlocked: Record<string, boolean>;
  stats: AchievementStats;
  run: AchievementRunState;

  constructor(onUnlock: (achievement: Achievement) => void) {
    this.onUnlock = onUnlock;
    this.unlocked = this.load<Record<string, boolean>>(STORAGE_KEYS.ACHIEVEMENTS, {});
    const saved = this.load<Partial<AchievementStats>>(STORAGE_KEYS.ACH_STATS, {});
    this.stats = {
      kills: saved.kills ?? 0,
      bosses: saved.bosses ?? 0,
      powerups: saved.powerups ?? 0,
      games: saved.games ?? 0,
      dodges: saved.dodges ?? 0,
      milestones: saved.milestones ?? 0,
      victories: saved.victories ?? 0
    };
    this.run = createEmptyRunState();
    window.addEventListener("pagehide", () => this.flushSave());
  }

  private load<T extends object>(key: string, fallback: T): T {
    const parsed = getJSON<unknown>(key, fallback);
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback;
  }

  save(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    setJSON(STORAGE_KEYS.ACHIEVEMENTS, this.unlocked);
    setJSON(STORAGE_KEYS.ACH_STATS, this.stats);
  }

  reset(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    remove(STORAGE_KEYS.ACHIEVEMENTS);
    remove(STORAGE_KEYS.ACH_STATS);
    this.unlocked = {};
    this.stats = createEmptyStats();
    this.run = createEmptyRunState();
    this.lastClockSec = -1;
    this.lastMenuIdleSec = -1;
  }

  private scheduleSave(): void {
    if (this.saveTimer !== null) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.save();
    }, 1500);
  }

  flushSave(): void {
    if (this.saveTimer !== null) {
      this.save();
    }
  }

  notify(event: AchievementEvent): void {
    if (event === "run_start") {
      this.stats.games += 1;
      this.run = createEmptyRunState();
      this.lastClockSec = -1;
      this.lastMenuIdleSec = -1;
    } else if (event === "kill") {
      this.stats.kills += 1;
    } else if (event === "boss_kill") {
      this.stats.bosses += 1;
      this.run.bossKilled = true;
    } else if (event === "powerup") {
      this.stats.powerups += 1;
    } else if (event === "dodge") {
      this.stats.dodges += 1;
    } else if (event === "milestone") {
      this.stats.milestones += 1;
    } else if (event === "hit") {
      this.run.hit = true;
    } else if (event === "victory") {
      this.stats.victories += 1;
      this.run.victory = true;
    }
    this.evaluate(true);
  }

  setRunLevel(level: number): void {
    if (level <= this.run.level) return;
    this.run.level = level;
    this.evaluate(false);
  }

  syncRunClock(runClockMs: number): void {
    const sec = Math.floor(runClockMs / 1000);
    if (sec === this.lastClockSec) return;
    this.lastClockSec = sec;
    this.run.runClockMs = runClockMs;
    this.evaluate(false);
  }

  syncMenuIdle(menuIdleMs: number): void {
    const sec = Math.floor(menuIdleMs / 1000);
    if (sec === this.lastMenuIdleSec) return;
    this.lastMenuIdleSec = sec;
    this.run.menuIdleMs = menuIdleMs;
    this.evaluate(false);
  }

  private evaluate(persist: boolean): void {
    let unlockedAny = false;
    for (const a of ACHIEVEMENTS) {
      if (this.unlocked[a.id]) continue;
      if (a.test(this.stats, this.run)) {
        this.unlocked[a.id] = true;
        unlockedAny = true;
        this.onUnlock(a);
      }
    }
    if (unlockedAny) {
      this.save();
    } else if (persist) {
      this.scheduleSave();
    }
  }

  count(): number {
    return ACHIEVEMENTS.filter((a) => this.unlocked[a.id]).length;
  }
}
