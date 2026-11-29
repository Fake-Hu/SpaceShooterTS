import { STORAGE_KEYS, getJSON, remove, setJSON } from "../core/storage";
import { ACHIEVEMENTS } from "../data/achievements";
import type {
  Achievement,
  AchievementRunState,
  AchievementStats,
  DifficultyId
} from "../types";

export type AchievementEvent = "run_start" | "kill" | "boss_kill" | "powerup" | "shield_block" | "hit";

export class AchievementManager {
  private onUnlock: (achievement: Achievement) => void;
  private saveTimer: number | null = null;
  unlocked: Record<string, boolean>;
  stats: AchievementStats;
  run: AchievementRunState;

  constructor(onUnlock: (achievement: Achievement) => void) {
    this.onUnlock = onUnlock;
    this.unlocked = this.load<Record<string, boolean>>(STORAGE_KEYS.ACHIEVEMENTS, {});
    this.stats = Object.assign(
      { kills: 0, bosses: 0, powerups: 0, blocks: 0, games: 0 },
      this.load<Partial<AchievementStats>>(STORAGE_KEYS.ACH_STATS, {})
    );
    this.run = { score: 0, wave: 1, hit: false, difficulty: "normal" };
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
    this.stats = { kills: 0, bosses: 0, powerups: 0, blocks: 0, games: 0 };
    this.run = { score: 0, wave: 1, hit: false, difficulty: "normal" };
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

  notify(event: AchievementEvent, data: { difficulty?: DifficultyId } = {}): void {
    if (event === "run_start") {
      this.stats.games += 1;
      this.run = { score: 0, wave: 1, hit: false, difficulty: data.difficulty || "normal" };
    } else if (event === "kill") {
      this.stats.kills += 1;
    } else if (event === "boss_kill") {
      this.stats.bosses += 1;
    } else if (event === "powerup") {
      this.stats.powerups += 1;
    } else if (event === "shield_block") {
      this.stats.blocks += 1;
    } else if (event === "hit") {
      this.run.hit = true;
    }
    this.evaluate(true);
  }

  trackProgress(score: number, wave: number): void {
    this.run.score = score;
    this.run.wave = wave;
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
