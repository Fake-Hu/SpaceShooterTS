import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { STAGES } from "../../data/stages";
import {
  getCachedStageBossWaves,
  getStageEnemyBags,
  getStageFormatWaves
} from "../../data/waves";
import type { BossWaveSpec, EnemyShape, EnemyTier, FormatWaveSpec } from "../../types";
import { calculateSpawnInterval, clamp, expandBagEntries, pickBagStage } from "../formulas";
import type { BossSystem } from "./BossSystem";
import type { EnemySystem } from "./EnemySystem";
import type { GameContext } from "./GameContext";

export interface SpawnCallbacks {
  onVictory: () => void;
}

interface BagEntry {
  shape: EnemyShape;
  tier: EnemyTier;
}

/**
 * Spawner 3 tầng theo đồng hồ trận (§7 ROGUELITE_PLAN):
 * - Tầng 1: Túi ngẫu nhiên (Enemy Bag) theo mốc phút.
 * - Tầng 2: Format Wave định kỳ (thả đội hình vượt giới hạn quái thường; quái wave giữ screen wrap, không biến mất khi ra rìa).
 * - Tầng 3: Boss Wave mỗi 3 phút (3p, 6p, 9p; dừng đồng hồ trận, thả Boss + cận vệ, thắng ở Boss phút 9 trong Thường; Vô tận lặp vô hạn).
 */
export class SpawnSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly enemySystem: EnemySystem;
  private readonly bossSystem: BossSystem;
  private readonly callbacks: SpawnCallbacks;

  // Tầng 1: Túi ngẫu nhiên
  private currentBagStageId: string | null = null;
  private bagQueue: BagEntry[] = [];
  private bagCursor = 0;
  private lastBagSpawnAt = -GAME_CONFIG.SPAWN.BAG_SPAWN_INTERVAL_MS;

  // Tầng 2: Format Wave
  private nextFormatWaveAt = GAME_CONFIG.SPAWN.FORMAT_WAVE_FIRST_AT_MS;
  private activeFormatWave: FormatWaveSpec | null = null;
  private formatSpawnIndex = 0;
  private nextFormatMemberAt = 0;
  private formatBaseX = 0;
  private formatBaseHoldY = 0;
  private formatMaxDy = 0;
  private lastFormatWaveIndex = -1;

  // Tầng 3: Boss Wave
  private activeBossWave: BossWaveSpec | null = null;
  private guardsRemaining = 0;
  private guardSpawnIndex = 0;
  private nextGuardSpawnAt = 0;

  constructor(
    scene: Phaser.Scene,
    ctx: GameContext,
    enemySystem: EnemySystem,
    bossSystem: BossSystem,
    callbacks: SpawnCallbacks
  ) {
    this.scene = scene;
    this.ctx = ctx;
    this.enemySystem = enemySystem;
    this.bossSystem = bossSystem;
    this.callbacks = callbacks;
  }

  reset(): void {
    this.currentBagStageId = null;
    this.bagQueue = [];
    this.bagCursor = 0;
    this.lastBagSpawnAt = -GAME_CONFIG.SPAWN.BAG_SPAWN_INTERVAL_MS;

    this.nextFormatWaveAt = GAME_CONFIG.SPAWN.FORMAT_WAVE_FIRST_AT_MS;
    this.activeFormatWave = null;
    this.formatSpawnIndex = 0;
    this.nextFormatMemberAt = 0;
    this.formatBaseX = 0;
    this.formatBaseHoldY = 0;
    this.formatMaxDy = 0;
    this.lastFormatWaveIndex = -1;

    this.activeBossWave = null;
    this.guardsRemaining = 0;
    this.guardSpawnIndex = 0;
    this.nextGuardSpawnAt = 0;
  }

  // Dev Mode (§11): nhảy tới phút N trên đồng hồ trận và đồng bộ túi quái / Boss Wave tương ứng.
  jumpToMinute(minutes: number): void {
    const c = this.ctx;
    const clampedMin = Math.max(0, Math.min(60, Number.isFinite(minutes) ? minutes : 0));
    const targetMs = Math.round(clampedMin * 60000);

    this.enemySystem.reset();
    c.isBossWave = false;
    this.activeBossWave = null;
    this.guardsRemaining = 0;
    this.guardSpawnIndex = 0;
    this.nextGuardSpawnAt = 0;

    this.activeFormatWave = null;
    this.formatSpawnIndex = 0;
    this.currentBagStageId = null;
    this.bagQueue = [];
    this.bagCursor = 0;

    c.runClockMs = targetMs;
    const stageBossWaves = getCachedStageBossWaves(c.selectedStage);
    const intervalMs = STAGES[c.selectedStage].bossIntervalMs;
    let passedBossWaves = 0;
    if (c.gameMode === "endless") {
      passedBossWaves = targetMs <= 0 ? 0 : Math.ceil(targetMs / intervalMs) - 1;
    } else {
      for (const spec of stageBossWaves) {
        if (spec.triggerAtMs < targetMs) passedBossWaves++;
      }
    }
    c.bossWaveIndex = passedBossWaves;
    c.bossCount = passedBossWaves;
    this.lastBagSpawnAt = targetMs - GAME_CONFIG.SPAWN.BAG_SPAWN_INTERVAL_MS;
    this.nextFormatWaveAt = targetMs + GAME_CONFIG.SPAWN.FORMAT_WAVE_COOLDOWN_MS;
  }

  // Dev Mode (§11): gọi Boss Wave tiếp theo ngay lập tức.
  forceBossWave(): boolean {
    const c = this.ctx;
    const stageBossWaves = getCachedStageBossWaves(c.selectedStage);
    if (c.isBossWave || stageBossWaves.length === 0) return false;
    const spec =
      c.gameMode === "endless"
        ? stageBossWaves[c.bossWaveIndex % stageBossWaves.length]
        : stageBossWaves[Math.min(c.bossWaveIndex, stageBossWaves.length - 1)];
    this.startBossWave(spec);
    return true;
  }

  update(): void {
    const c = this.ctx;

    if (c.isBossWave) {
      this.updateBossWave(c);
      return;
    }

    const stageBossWaves = getCachedStageBossWaves(c.selectedStage);
    if (c.gameMode === "endless") {
      if (stageBossWaves.length > 0) {
        const triggerAtMs = (c.bossWaveIndex + 1) * STAGES[c.selectedStage].bossIntervalMs;
        if (c.runClockMs >= triggerAtMs) {
          const spec = stageBossWaves[c.bossWaveIndex % stageBossWaves.length];
          this.startBossWave(spec);
          return;
        }
      }
    } else if (c.bossWaveIndex < stageBossWaves.length) {
      const nextBossWave = stageBossWaves[c.bossWaveIndex];
      if (c.runClockMs >= nextBossWave.triggerAtMs) {
        this.startBossWave(nextBossWave);
        return;
      }
    }

    if (this.activeFormatWave === null && c.runClockMs >= this.nextFormatWaveAt) {
      this.startFormatWave(c);
    }

    if (this.activeFormatWave !== null) {
      this.stepFormatWave(c);
      return;
    }

    this.updateBagSpawn(c);
  }

  private updateBagSpawn(c: GameContext): void {
    const active = this.enemySystem.activeCount();
    if (active >= GAME_CONFIG.SPAWN.MAX_LOOSE_ENEMIES) return;

    const interval = calculateSpawnInterval(active, GAME_CONFIG.SPAWN.BAG_SPAWN_TIERS);
    if (interval === null || c.runClockMs - this.lastBagSpawnAt < interval) return;

    const stage = pickBagStage(c.runClockMs, getStageEnemyBags(c.selectedStage));
    if (!stage) return;

    if (stage.id !== this.currentBagStageId || this.bagCursor >= this.bagQueue.length) {
      this.currentBagStageId = stage.id;
      this.bagQueue = expandBagEntries(stage.entries);
      this.shuffleInPlace(this.bagQueue);
      this.bagCursor = 0;
      if (this.bagQueue.length === 0) return;
    }

    const entry = this.bagQueue[this.bagCursor];
    if (this.enemySystem.spawnEnemy(entry.shape, entry.tier)) {
      this.bagCursor += 1;
      this.lastBagSpawnAt = c.runClockMs;
    }
  }

  private startFormatWave(c: GameContext): void {
    const formatWaves = getStageFormatWaves(c.selectedStage);
    if (formatWaves.length === 0) return;

    let idx = Math.floor(Math.random() * formatWaves.length);
    if (formatWaves.length > 1 && idx === this.lastFormatWaveIndex) {
      idx = (idx + 1 + Math.floor(Math.random() * (formatWaves.length - 1))) % formatWaves.length;
    }
    this.lastFormatWaveIndex = idx;
    const spec = formatWaves[idx];

    let minDx = 0;
    let maxDx = 0;
    let maxDy = 0;
    for (const offset of spec.offsets) {
      if (offset.dx < minDx) minDx = offset.dx;
      if (offset.dx > maxDx) maxDx = offset.dx;
      if (offset.dy > maxDy) maxDy = offset.dy;
    }

    const width = this.scene.scale.width;
    const halfW = GAME_CONFIG.ENEMY.SIZE[spec.shape].WIDTH / 2;
    const minBaseX = 24 + halfW - minDx;
    const maxBaseX = width - 24 - halfW - maxDx;
    this.formatBaseX =
      minBaseX >= maxBaseX ? width / 2 : minBaseX + Math.random() * (maxBaseX - minBaseX);

    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    this.formatBaseHoldY = (beh.HOLD_Y_MIN + beh.HOLD_Y_MAX) / 2;
    this.formatMaxDy = maxDy;
    this.activeFormatWave = spec;
    this.formatSpawnIndex = 0;
    this.nextFormatMemberAt = c.runClockMs;
  }

  private stepFormatWave(c: GameContext): void {
    const spec = this.activeFormatWave;
    if (!spec || c.runClockMs < this.nextFormatMemberAt) return;

    const offset = spec.offsets[this.formatSpawnIndex];
    const size = GAME_CONFIG.ENEMY.SIZE[spec.shape];
    const halfW = size.WIDTH / 2;
    const halfH = size.HEIGHT / 2;
    const x = clamp(this.formatBaseX + offset.dx, halfW + 16, this.scene.scale.width - halfW - 16);
    const rawY = -halfH + (offset.dy - this.formatMaxDy);
    const y = Math.max(-GAME_CONFIG.SPAWN.FORMAT_WAVE_MAX_OUT_OF_VIEW, Math.min(-halfH, rawY));
    const holdY = clamp(this.formatBaseHoldY + offset.dy, 70, 380);

    this.enemySystem.spawnEnemy(spec.shape, spec.tier, x, y, true, holdY);
    this.formatSpawnIndex += 1;

    if (this.formatSpawnIndex >= spec.offsets.length) {
      // Hồi chiêu Format Wave chỉ bắt đầu tính sau khi đã thả xong toàn bộ đội hình (§7).
      this.activeFormatWave = null;
      this.nextFormatWaveAt = c.runClockMs + GAME_CONFIG.SPAWN.FORMAT_WAVE_COOLDOWN_MS;
    } else {
      this.nextFormatMemberAt = c.runClockMs + GAME_CONFIG.SPAWN.FORMAT_WAVE_SPAWN_INTERVAL_MS;
    }
  }

  private startBossWave(spec: BossWaveSpec): void {
    const c = this.ctx;
    c.isBossWave = true;
    c.bossWaveIndex += 1;
    this.activeBossWave = spec;
    this.activeFormatWave = null;

    this.enemySystem.disableWrapForLooseEnemies();
    this.bossSystem.spawn();

    this.guardsRemaining = Math.min(GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT, spec.guardCount);
    this.guardSpawnIndex = 0;
    // Đồng hồ trận dừng trong Boss Wave nên nhịp thả cận vệ dùng simTime.
    this.nextGuardSpawnAt = c.simTime;
  }

  private updateBossWave(c: GameContext): void {
    if (this.guardsRemaining > 0 && c.simTime >= this.nextGuardSpawnAt && this.activeBossWave) {
      const shapes = this.activeBossWave.guardShapes;
      const shape = shapes[this.guardSpawnIndex % shapes.length];
      const size = GAME_CONFIG.ENEMY.SIZE[shape];
      const width = this.scene.scale.width;
      const margin = size.WIDTH / 2 + 28;
      const span = Math.max(1, width - margin * 2);
      const total = Math.min(GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT, this.activeBossWave.guardCount);
      const x = total > 1 ? margin + (span * this.guardSpawnIndex) / (total - 1) : width / 2;
      const y = -size.HEIGHT / 2;

      if (this.enemySystem.spawnEnemy(shape, this.activeBossWave.guardTier, x, y, true)) {
        this.guardsRemaining -= 1;
        this.guardSpawnIndex += 1;
        this.nextGuardSpawnAt = c.simTime + GAME_CONFIG.SPAWN.BOSS_GUARD_SPAWN_INTERVAL_MS;
      }
    }

    if (!c.bossSprite && this.guardsRemaining === 0 && !this.enemySystem.hasActiveEnemies()) {
      const clearedWave = this.activeBossWave;
      c.isBossWave = false;
      this.activeBossWave = null;

      const stageBossWaves = getCachedStageBossWaves(c.selectedStage);
      if (
        c.gameMode === "normal" &&
        (clearedWave?.isFinal || c.bossWaveIndex >= stageBossWaves.length)
      ) {
        this.callbacks.onVictory();
        return;
      }

      if (this.nextFormatWaveAt <= c.runClockMs) {
        this.nextFormatWaveAt = c.runClockMs + GAME_CONFIG.SPAWN.FORMAT_WAVE_COOLDOWN_MS;
      }
      this.lastBagSpawnAt = c.runClockMs;
    }
  }

  private shuffleInPlace<T>(items: T[]): void {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
  }
}
