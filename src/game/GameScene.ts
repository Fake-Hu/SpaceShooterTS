import Phaser from "phaser";
import type { SoundManager } from "../audio/sound";
import { GAME_CONFIG } from "../config";
import {
  STORAGE_KEYS,
  getStageRecord,
  getString,
  recordStageRun,
  setString
} from "../core/storage";
import {
  OVERLEVEL_PASSIVE_IDS,
  OVERLEVEL_PASSIVE_SPECS,
  PASSIVE_IDS,
  PASSIVE_SPECS
} from "../data/passives";
import { DEFAULT_SHIP_ID, isValidShipId } from "../data/ships";
import { SKILL_IDS, SKILL_SPECS } from "../data/skills";
import { DEFAULT_STAGE_ID, STAGES } from "../data/stages";
import type {
  GameMode,
  GameState,
  OwnedSkillSummary,
  RawStatField,
  RunSnapshot,
  ShipId,
  SkillId,
  StageId
} from "../types";
import type { GameUI } from "../ui/GameUI";
import { PhaserBackground } from "./PhaserBackground";
import {
  calculateDifficultyExpBonus,
  calculateEndlessCycle,
  calculateOverclockDamageBonus,
  calculateShieldLayerSpec,
  getMaxTotalLevel,
  isStageUnlocked
} from "./formulas";
import { BossSystem } from "./systems/BossSystem";
import { CardSystem } from "./systems/CardSystem";
import { CollisionSystem } from "./systems/CollisionSystem";
import { DamageSystem } from "./systems/DamageSystem";
import { EffectsSystem } from "./systems/EffectsSystem";
import { EnemySystem } from "./systems/EnemySystem";
import { ExpOrbSystem } from "./systems/ExpOrbSystem";
import {
  createInitialGameContext,
  type GameContext,
  type InputAction
} from "./systems/GameContext";
import { HudOverlay } from "./systems/HudOverlay";
import { LevelUpSystem } from "./systems/LevelUpSystem";
import {
  PlayerSystem,
  type PlayerHitCallbacks,
  type PlayerHitResult,
  type PlayerHitSource
} from "./systems/PlayerSystem";
import { PowerUpSystem } from "./systems/PowerUpSystem";
import { SkillSystem } from "./systems/SkillSystem";
import { SpawnSystem } from "./systems/SpawnSystem";
import {
  BITMAP_FONT_DAMAGE_KEY,
  BULLET_TEXTURE_KEY,
  FX_SHARD_TEXTURE_KEY,
  PLAYER_TEXTURE_KEY
} from "./textures";

export type { InputAction } from "./systems/GameContext";

export interface GameSceneDeps {
  sound: SoundManager;
  ui: GameUI;
  onStateChange?: (state: GameState) => void;
  onBootProgress?: (percent: number, label: string) => void;
  onBootReady?: () => void;
}

export class GameScene extends Phaser.Scene {
  private soundMgr!: SoundManager;
  private ui!: GameUI;
  private onStateChange?: (state: GameState) => void;
  private onBootProgress?: (percent: number, label: string) => void;
  private onBootReady?: () => void;
  private sceneReady = false;
  private ctx!: GameContext;

  private spaceBg!: PhaserBackground;
  private effects!: EffectsSystem;
  private hud!: HudOverlay;
  private playerSystem!: PlayerSystem;
  private enemySystem!: EnemySystem;
  private bossSystem!: BossSystem;
  private spawnSystem!: SpawnSystem;
  private collisionSystem!: CollisionSystem;
  private cardSystem!: CardSystem;
  private expOrbSystem!: ExpOrbSystem;
  private powerUpSystem!: PowerUpSystem;
  private levelUpSystem!: LevelUpSystem;
  private skillSystem!: SkillSystem;

  private enemyBullets!: Phaser.Physics.Arcade.Group;
  // Dùng lại cho mọi đòn đánh vào người chơi (overlap gọi mỗi frame khi đang chạm nhau, không tạo closure mới).
  private playerHitCallbacks!: PlayerHitCallbacks;
  // Hit-stop (Juice-1): khựng hình ảnh theo thời gian thật. Xem `startHitStop`.
  private hitStopActive = false;
  private hitStopUntil = 0;
  // Bloom neon (ParallelFilters trên camera chính, tắt được trong Cài đặt).
  private bloomEnabled =
    getString(STORAGE_KEYS.BLOOM) === null
      ? GAME_CONFIG.JUICE.BLOOM.ENABLED_DEFAULT
      : getString(STORAGE_KEYS.BLOOM) !== "off";
  private bloomFilter: Phaser.Filters.ParallelFilters | null = null;
  private devMode = getString(STORAGE_KEYS.DEV_MODE) === "on";
  private menuIdleMs = 0;

  constructor() {
    super({ key: "GameScene" });
  }

  setDependencies(deps: GameSceneDeps): void {
    this.soundMgr = deps.sound;
    this.ui = deps.ui;
    this.onStateChange = deps.onStateChange;
    this.onBootProgress = deps.onBootProgress;
    this.onBootReady = deps.onBootReady;
    this.ctx = createInitialGameContext(this.soundMgr, this.ui);
  }

  isReady(): boolean {
    return this.sceneReady;
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    if (!this.ctx) {
      this.ctx = createInitialGameContext(this.soundMgr, this.ui);
    }
    this.spaceBg = new PhaserBackground(this, W, H);
    this.enemyBullets = this.physics.add.group();

    this.effects = new EffectsSystem(this, this.ctx);
    this.hud = new HudOverlay(this, this.ctx);
    this.playerSystem = new PlayerSystem(this, this.ctx);
    this.playerHitCallbacks = {
      onExplosion: (x, y, color, count) => this.effects.spawnExplosion(x, y, color, count),
      onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
      onShake: (intensity, durationMs) => this.effects.triggerShake(intensity, durationMs),
      onPlayerDamaged: () => {
        const pf = GAME_CONFIG.JUICE.POST_FX;
        this.effects.triggerImpactVignette(
          pf.HIT_VIGNETTE_COLOR,
          pf.HIT_VIGNETTE_STRENGTH,
          pf.HIT_VIGNETTE_MS
        );
      },
      onGameOver: () => this.triggerGameOver()
    };
    this.enemySystem = new EnemySystem(this, this.ctx);
    this.cardSystem = new CardSystem(this.ctx);
    this.expOrbSystem = new ExpOrbSystem(this, this.ctx, {
      onCollect: (amount) => this.levelUpSystem.gainExp(amount),
      onPickup: () => this.playerSystem.triggerPickupPulse()
    });
    this.powerUpSystem = new PowerUpSystem(this, this.ctx, {
      onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
      onPickup: () => this.playerSystem.triggerPickupPulse(),
      onBuffStatsChanged: () => this.skillSystem.refresh()
    });
    this.levelUpSystem = new LevelUpSystem(this.ctx, this.cardSystem, {
      onOpen: () => this.pauseForLevelUp(),
      onClose: () => this.resumeFromLevelUp(),
      onSkillChanged: () => this.skillSystem.refresh()
    });
    this.bossSystem = new BossSystem(this, this.ctx, this.enemyBullets, {
      onInvalidateBossHp: () => this.hud.invalidateBossHp(),
      onShake: (intensity, durationMs) => this.effects.triggerShake(intensity, durationMs),
      onBossSpawned: (bossSprite) => this.collisionSystem.attachBoss(bossSprite),
      onEnragedSpark: (x, y) => this.effects.spawnEnragedBossSparks(x, y),
      onEnragedAsh: (x, y) => this.effects.spawnEnragedBossAsh(x, y)
    });
    this.spawnSystem = new SpawnSystem(this, this.ctx, this.enemySystem, this.bossSystem, {
      onVictory: () => this.triggerVictory()
    });
    // Nơi duy nhất người chơi gây sát thương lên quái/Boss (mọi kỹ năng GĐ5 cùng gọi vào đây).
    const damageSystem = new DamageSystem(this.ctx, this.enemySystem, {
      onHit: (x, y) => this.effects.spawnBulletHit(x, y),
      onFloatingText: (x, y, text, color) => this.effects.addFloatingText(x, y, text, color),
      onDamageNumber: (x, y, damage, isCrit, damageRatio) =>
        this.effects.addDamageNumber(x, y, damage, isCrit, damageRatio),
      onHitStop: (ms) => this.startHitStop(ms),
      onEnemyDeath: (tier, x, y, colorHex) => this.effects.spawnEnemyDeath(tier, x, y, colorHex),
      onEnemyKilled: (tier, x, y) => {
        this.expOrbSystem.spawnDrops(tier, x, y);
        this.powerUpSystem.maybeSpawnDrop(tier, x, y);
      },
      onBossDeath: (x, y) => {
        this.effects.spawnBossDeath(x, y);
        this.expOrbSystem.spawnDrops("boss", x, y);
        this.powerUpSystem.maybeSpawnDrop("boss", x, y);
      },
      onBossKilled: () => {
        this.collisionSystem.detachBoss();
        this.bossSystem.reset();
      }
    });
    this.skillSystem = new SkillSystem({
      scene: this,
      ctx: this.ctx,
      player: this.playerSystem,
      enemies: this.enemySystem,
      damage: damageSystem,
      effects: this.effects,
      onStatsRefreshNeeded: () => this.skillSystem.refresh()
    });
    this.collisionSystem = new CollisionSystem(
      this,
      this.ctx,
      {
        playerSprite: this.playerSystem.sprite,
        enemies: this.enemySystem.group,
        enemySystem: this.enemySystem,
        enemyBullets: this.enemyBullets
      },
      {
        onExplosion: (x, y, color, count) => this.effects.spawnExplosion(x, y, color, count),
        onEnemyDeath: (tier, x, y, colorHex) => this.effects.spawnEnemyDeath(tier, x, y, colorHex),
        onPlayerHit: (source) => this.handlePlayerHit(source)
      }
    );

    this.hud.syncDomHUD(true);
    // Nền camera đục (BG_COLOR) để FBO của filter Bloom không bị alpha=0 làm tối đen các hiệu ứng cộng sáng (ADD).
    this.cameras.main.setBackgroundColor(GAME_CONFIG.JUICE.BG_COLOR);
    this.setupBloom();
    this.onBootProgress?.(94, "ĐANG LÀM NÓNG ĐỒ HỌA...");
    this.enemySystem.prewarm(24);
    this.runWebglWarmup();
  }

  // Vẽ thử 1 frame các shader chính (Sprite, ADD, BitmapText, Graphics ADD, Particles) trong lúc màn tải đang che kín
  // để WebGL biên dịch sẵn shader trước khi người chơi vào trận.
  private runWebglWarmup(): void {
    const warmSpriteNormal = this.add.image(32, 32, PLAYER_TEXTURE_KEY).setAlpha(0.001).setDepth(1);
    const warmSpriteAdd = this.add
      .image(32, 32, BULLET_TEXTURE_KEY)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.001)
      .setDepth(1);
    const warmShard = this.add.image(32, 32, FX_SHARD_TEXTURE_KEY).setAlpha(0.001).setDepth(1);
    const warmBmp = this.add
      .bitmapText(32, 32, BITMAP_FONT_DAMAGE_KEY, "0", 16)
      .setAlpha(0.001)
      .setDepth(1);
    const warmGfx = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(1);
    warmGfx.fillStyle(0xffffff, 0.001);
    warmGfx.fillRect(16, 16, 4, 4);
    warmGfx.lineStyle(2, 0xffffff, 0.001);
    warmGfx.lineBetween(16, 16, 20, 20);
    this.effects.spawnBulletHit(32, 32);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        warmSpriteNormal.destroy();
        warmSpriteAdd.destroy();
        warmShard.destroy();
        warmBmp.destroy();
        warmGfx.destroy();
        this.effects.reset();
        this.sceneReady = true;
        this.onBootProgress?.(100, "SẴN SÀNG!");
        if (this.ctx.gameState === "start") {
          const track = this.soundMgr.startMenuMusic();
          this.ui.setSideTrackName(track.title);
        }
        this.onBootReady?.();
      });
    });
  }

  private setupBloom(): void {
    if (this.game.renderer.type !== Phaser.WEBGL) return;
    const bloom = GAME_CONFIG.JUICE.BLOOM;
    const pf = this.cameras.main.filters.internal.addParallelFilters();
    // Chỉ threshold 3 kênh RGB, giữ nguyên kênh alpha (= 0) để không tạo viền tối quanh vùng mờ.
    pf.top.addThreshold([bloom.THRESHOLD, bloom.THRESHOLD, bloom.THRESHOLD, 0], 1);
    pf.top.addBlur(
      bloom.BLUR_QUALITY,
      bloom.BLUR_RADIUS,
      bloom.BLUR_RADIUS,
      1,
      0xffffff,
      bloom.BLUR_STEPS
    );
    pf.blend.blendMode = Phaser.BlendModes.ADD;
    pf.blend.amount = bloom.BLEND_AMOUNT;
    pf.setActive(this.bloomEnabled);
    this.bloomFilter = pf;
  }

  // ===== Public API cho main.ts / UI =====
  getGameState(): GameState {
    return this.ctx?.gameState ?? "start";
  }

  isBloomEnabled(): boolean {
    return this.bloomEnabled;
  }

  setBloomEnabled(value: boolean): boolean {
    this.bloomEnabled = value;
    setString(STORAGE_KEYS.BLOOM, this.bloomEnabled ? "on" : "off");
    this.bloomFilter?.setActive(this.bloomEnabled);
    return this.bloomEnabled;
  }

  toggleBloom(): boolean {
    this.bloomEnabled = !this.bloomEnabled;
    setString(STORAGE_KEYS.BLOOM, this.bloomEnabled ? "on" : "off");
    this.bloomFilter?.setActive(this.bloomEnabled);
    return this.bloomEnabled;
  }

  isAdvancedFxEnabled(): boolean {
    return this.ctx?.advancedFxEnabled ?? getString(STORAGE_KEYS.ADVANCED_FX) !== "off";
  }

  setAdvancedFxEnabled(value: boolean): boolean {
    setString(STORAGE_KEYS.ADVANCED_FX, value ? "on" : "off");
    if (this.ctx) this.ctx.advancedFxEnabled = value;
    this.effects?.syncAdvancedFxSetting();
    return value;
  }

  toggleAdvancedFx(): boolean {
    return this.setAdvancedFxEnabled(!this.isAdvancedFxEnabled());
  }

  getSelectedShip(): ShipId {
    if (this.ctx) return this.ctx.selectedShip;
    const saved = getString(STORAGE_KEYS.SHIP);
    return isValidShipId(saved) ? saved : DEFAULT_SHIP_ID;
  }

  setSelectedShip(shipId: ShipId): ShipId {
    const next = isValidShipId(shipId) ? shipId : DEFAULT_SHIP_ID;
    setString(STORAGE_KEYS.SHIP, next);
    if (this.ctx) this.ctx.selectedShip = next;
    this.skillSystem?.refresh();
    return next;
  }

  getSelectedStage(): StageId {
    return this.ctx?.selectedStage ?? DEFAULT_STAGE_ID;
  }

  setSelectedStage(stageId: StageId): StageId {
    const next = stageId in STAGES ? stageId : DEFAULT_STAGE_ID;
    if (this.ctx) {
      this.ctx.selectedStage = next;
      if (this.ctx.gameState === "start") {
        this.spaceBg?.reset(next);
      }
    }
    return next;
  }

  resetMenuIdle(): void {
    this.menuIdleMs = 0;
  }

  getGameMode(): GameMode {
    return this.ctx?.gameMode ?? "normal";
  }

  setGameMode(mode: GameMode): GameMode {
    const stageId = this.getSelectedStage();
    const canEndless = getStageRecord(stageId).cleared || this.devMode;
    const next: GameMode = mode === "endless" && canEndless ? "endless" : "normal";
    if (this.ctx) this.ctx.gameMode = next;
    return next;
  }

  isDevMode(): boolean {
    return this.devMode;
  }

  setDevMode(value: boolean): boolean {
    this.devMode = value;
    setString(STORAGE_KEYS.DEV_MODE, this.devMode ? "on" : "off");
    if (!this.devMode && this.ctx) {
      this.ctx.devGodMode = false;
      this.ctx.devNoLevelUp = false;
    }
    return this.devMode;
  }

  toggleDevMode(): boolean {
    this.devMode = !this.devMode;
    setString(STORAGE_KEYS.DEV_MODE, this.devMode ? "on" : "off");
    if (!this.devMode && this.ctx) {
      this.ctx.devGodMode = false;
      this.ctx.devNoLevelUp = false;
    }
    return this.devMode;
  }

  toggleDevGodMode(): boolean {
    if (!this.devMode || !this.ctx) return false;
    this.ctx.devGodMode = !this.ctx.devGodMode;
    this.hud?.syncDomHUD(true);
    return this.ctx.devGodMode;
  }

  toggleDevNoLevelUp(): boolean {
    if (!this.devMode || !this.ctx) return false;
    this.ctx.devNoLevelUp = !this.ctx.devNoLevelUp;
    this.hud?.syncDomHUD(true);
    return this.ctx.devNoLevelUp;
  }

  devLevelUp(): number {
    if (!this.devMode || !this.ctx) return 0;
    const c = this.ctx;
    if (c.playerLevel >= getMaxTotalLevel()) return c.levelUpQueue;
    const need = Math.max(1, c.expToNext - c.playerExp);
    const effMul = 1 + c.stats.getEffectiveExpEfficiency(c.playerLevel);
    const diffMul = 1 + calculateDifficultyExpBonus(STAGES[c.selectedStage].difficulty);
    const rawBase = Math.ceil(need / Math.max(0.1, effMul * diffMul));
    this.levelUpSystem.gainExp(rawBase, true);
    this.hud.syncDomHUD(true);
    return c.levelUpQueue;
  }

  devGrantSkill(
    skillId: SkillId,
    level: number,
    chosenAttrs?: Record<number, string>,
    dualPicks?: Record<number, number>
  ): void {
    if (!this.devMode || !this.ctx) return;
    this.cardSystem.devSetSkillLevel(skillId, level, chosenAttrs, dualPicks);
    this.skillSystem.refresh();
  }

  devJumpToMinute(minutes: number): void {
    if (!this.devMode || !this.ctx) return;
    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
    this.collisionSystem.detachBoss();
    this.bossSystem.reset();
    this.spawnSystem.jumpToMinute(minutes);
    this.soundMgr.setBossMusic(false);
    this.hud.invalidateBossHp();
    this.hud.syncDomHUD(true);
  }

  devSpawnBoss(): boolean {
    if (!this.devMode || !this.ctx) return false;
    return this.spawnSystem.forceBossWave();
  }

  devAddRawStat(field: RawStatField, delta: number): void {
    if (!this.devMode || !this.ctx || !Number.isFinite(delta)) return;
    const c = this.ctx;
    const st = c.stats.stats;
    if (field === "sharedCdrRaw") {
      c.stats.sharedCdrRaw = Math.max(0, Number((c.stats.sharedCdrRaw + delta).toFixed(4)));
      this.skillSystem.refresh();
      return;
    }
    if (field === "maxHp") {
      const nextMax = Math.max(10, Math.round(st.maxHp + delta));
      const diff = nextMax - st.maxHp;
      st.maxHp = nextMax;
      c.playerMaxHp = nextMax;
      c.playerHp = Math.min(nextMax, Math.max(1, c.playerHp + Math.max(0, diff)));
      this.hud.syncDomHUD(true);
      return;
    }
    if (field === "baseAtk") {
      st.baseAtk = Math.max(1, Math.round(st.baseAtk + delta));
      return;
    }
    if (field === "critChance" || field === "dodgeChance") {
      st[field] = Math.max(0, Number((st[field] + delta).toFixed(4)));
      return;
    }
    if (field === "damageReduction" || field === "enemyHpReduction") {
      st[field] = Math.max(0, Number((st[field] + delta).toFixed(4)));
      return;
    }
    st[field] = Math.max(0, Number((st[field] + delta).toFixed(4)));
  }

  getRunSnapshot(): RunSnapshot {
    const c = this.ctx;
    const skills: OwnedSkillSummary[] = [];
    let totalSkillDamage = 0;
    for (const id of SKILL_IDS) {
      const owned = c.ownedSkills.get(id);
      if (!owned) continue;
      const spec = SKILL_SPECS[id];
      const resolved = this.skillSystem?.getResolvedStats(id);
      const chosenAttrNames: string[] = [];
      const dualPickLabels: string[] = [];

      for (const lv of spec.milestoneLevels) {
        const attrId = owned.chosenAttrs[lv];
        if (!attrId) continue;
        const found = spec.levels[lv]?.milestoneAttrs?.find((a) => a.id === attrId);
        if (found) chosenAttrNames.push(`Lv ${lv}: ${found.name}`);
      }

      for (let lv = 2; lv <= owned.level; lv++) {
        const dualIdx = owned.dualPicks[lv];
        if (dualIdx === undefined) continue;
        const opt = spec.levels[lv]?.dualOptions?.[dualIdx];
        if (opt) dualPickLabels.push(`Lv ${lv}: ${opt.name}`);
      }

      const totalDamage = c.skillDamageTotals.get(id) ?? 0;
      totalSkillDamage += totalDamage;
      const cooldownSec = resolved ? resolved.cooldownMs / 1000 : spec.baseCooldownSec;
      let utilityMeta: string | undefined;
      if (id === "overclock") {
        const ocCfg = GAME_CONFIG.SKILLS.OVERCLOCK;
        const bonusPct = Math.round(calculateOverclockDamageBonus(owned) * 100);
        const durSec = resolved
          ? Math.max(0.5, (ocCfg.BASE_DURATION_MS * resolved.durationMul) / 1000 + resolved.durationAddSec)
          : ocCfg.BASE_DURATION_MS / 1000;
        const extras: string[] = [];
        if (resolved?.attrs.has("algorithm")) extras.push("+15% CDR");
        if (resolved?.attrs.has("shortBurst")) extras.push("+40% Atk");
        const extraText = extras.length > 0 ? ` (${extras.join(", ")})` : "";
        utilityMeta = `+${bonusPct}% Tăng ST${extraText} • Thời lượng ${durSec.toFixed(1)}s • Hồi chiêu ${cooldownSec.toFixed(2)}s`;
      } else if (id === "shield") {
        const attrs = resolved?.attrs ?? new Set<string>();
        const { maxLayers, rechargeLayers } = calculateShieldLayerSpec(attrs);
        const extras: string[] = [];
        if (attrs.has("barrier")) extras.push("Rào Cản 4s");
        if (rechargeLayers > 1) extras.push(`Nạp +${rechargeLayers} lớp`);
        const extraText = extras.length > 0 ? ` • ${extras.join(", ")}` : "";
        utilityMeta = `Khiên ${c.shieldLayers}/${maxLayers}${extraText} • Hồi chiêu ${cooldownSec.toFixed(2)}s`;
      }

      skills.push({
        id,
        name: spec.name,
        level: owned.level,
        maxLevel: spec.maxLevel,
        damageMultiplier: resolved?.damageMultiplier ?? spec.baseDamageMul,
        quantity: resolved?.quantity ?? spec.baseQuantity,
        cooldownSec,
        totalDamage,
        utilityMeta,
        chosenAttrNames,
        dualPickLabels
      });
    }

    const passives: RunSnapshot["passives"] = [];
    for (const id of PASSIVE_IDS) {
      const level = c.ownedPassives.get(id);
      if (level && level > 0) {
        const spec = PASSIVE_SPECS[id];
        passives.push({
          id,
          name: spec.name,
          level,
          maxLevel: spec.maxLevel,
          desc: `${spec.desc} (Hiện tại: Lv ${level})`
        });
      }
    }

    const overlevelPassives: RunSnapshot["overlevelPassives"] = [];
    for (const id of OVERLEVEL_PASSIVE_IDS) {
      const level = c.ownedOverlevelPassives.get(id);
      if (level && level > 0) {
        const spec = OVERLEVEL_PASSIVE_SPECS[id];
        overlevelPassives.push({
          id,
          name: spec.name,
          level,
          maxLevel: spec.maxLevel,
          desc: `${spec.desc} (Hiện tại: Lv ${level})`
        });
      }
    }

    const bossesPassed = c.bossSprite ? c.bossCount - 1 : c.bossCount;
    const endlessCycle =
      c.gameMode === "endless" ? calculateEndlessCycle(bossesPassed) : 0;

    return {
      selectedShip: c.selectedShip,
      stageId: c.selectedStage,
      gameMode: c.gameMode,
      endlessCycle,
      runClockMs: c.runClockMs,
      runKills: c.runKills,
      bossCount: c.bossCount,
      playerLevel: c.playerLevel,
      levelUpQueue: c.levelUpQueue,
      playerHp: c.playerHp,
      playerMaxHp: c.playerMaxHp,
      stats: { ...c.stats.stats },
      effectiveExpEfficiency: c.stats.getEffectiveExpEfficiency(c.playerLevel),
      effectiveAtk: c.stats.getEffectiveAtk(),
      addedAtk: c.stats.getAddedAtk(),
      effectiveDamageBonus: c.stats.getEffectiveDamageBonus(),
      effectiveCritChance: c.stats.getEffectiveCritChance(),
      effectiveCritDamage: c.stats.getEffectiveCritDamage(),
      atkBoostRemainingSec: Math.max(0, (c.atkBoostUntil - c.simTime) / 1000),
      cdrBoostRemainingSec: Math.max(0, (c.cdrBoostUntil - c.simTime) / 1000),
      critBoostRemainingSec: Math.max(0, (c.critBoostUntil - c.simTime) / 1000),
      expBoostRemainingSec: Math.max(0, (c.expBoostUntil - c.simTime) / 1000),
      invincibleRemainingSec: Math.max(0, (c.powerupInvincibleUntil - c.simTime) / 1000),
      overclockRemainingSec: Math.max(0, (c.overclockUntil - c.simTime) / 1000),
      overclockDamageBonus: c.overclockDamageBonus,
      shieldLayers: c.shieldLayers,
      shieldMaxLayers: c.shieldMaxLayers,
      barrierRemainingSec: Math.max(0, (c.shieldBarrierUntil - c.simTime) / 1000),
      sharedCdrRaw: c.stats.sharedCdrRaw,
      effectiveSharedCdrRaw: c.stats.getEffectiveSharedCdrRaw(),
      devGodMode: c.devGodMode,
      devNoLevelUp: c.devNoLevelUp,
      totalSkillDamage,
      skills,
      passives,
      overlevelPassives
    };
  }

  setInputAction(action: InputAction, active: boolean): void {
    this.playerSystem?.setInputAction(action, active);
  }

  clearInputs(): void {
    this.playerSystem?.clearInputs();
  }

  isStageUnlocked(stageId: StageId = this.getSelectedStage()): boolean {
    return isStageUnlocked(stageId, getStageRecord("galaxy_sea").cleared, this.devMode);
  }

  startNewGame(stageId?: StageId, mode?: GameMode): void {
    const c = this.ctx;
    const targetStage = stageId && stageId in STAGES ? stageId : this.getSelectedStage();
    if (!this.isStageUnlocked(targetStage)) return;
    this.setSelectedStage(targetStage);
    if (mode) this.setGameMode(mode);
    else this.setGameMode(c.gameMode);

    this.clearInputs();
    this.soundMgr.ensureContext();

    this.clearEntities();
    this.menuIdleMs = 0;
    this.spaceBg.reset(targetStage);
    c.stats.reset();
    c.devGodMode = false;
    c.devNoLevelUp = false;
    c.runKills = 0;
    this.playerSystem.initRun();

    c.bossCount = 0;
    c.isBossWave = false;
    c.bossWaveIndex = 0;
    c.bossWarningUntil = 0;
    c.simTime = 0;
    c.runClockMs = 0;
    this.resetHitStop();

    this.physics.world.resume();
    this.tweens.resumeAll();
    this.setGameState("playing");
    this.skillSystem.refresh();

    this.ui.achievements.notify("run_start");
    this.hud.syncDomHUD(true);
    this.ui.showScreen("playing", true);

    const track = this.soundMgr.startRunMusic(GAME_CONFIG.MUSIC.RUN_TRACK_COUNT, false);
    if (track.title) {
      this.ui.showNowPlaying(track.title, GAME_CONFIG.MUSIC.NOW_PLAYING_DURATION_MS || 3000);
    }
  }

  pauseGame(): void {
    if (this.ctx.gameState !== "playing") return;
    this.clearInputs();
    this.setGameState("paused");
    this.resetHitStop();
    this.effects.resetCameraEffects();
    this.physics.world.pause();
    this.tweens.pauseAll();
    this.soundMgr.pauseMusic();
    this.ui.showPause(this.getRunSnapshot(), this.devMode);
  }

  resumeGame(fromDevTools = false): void {
    // Lúc đang chọn thẻ lên cấp hoặc đang mở Cài đặt / Công cụ Dev (trừ nút Tiếp tục trong Dev Tools), không resume trực tiếp.
    const activeScreen = this.ui.getActiveScreen();
    if (
      this.ctx.gameState !== "paused" ||
      this.levelUpSystem.isOpen() ||
      activeScreen === "settings" ||
      (activeScreen === "devTools" && !fromDevTools)
    ) {
      return;
    }
    this.clearInputs();
    this.setGameState("playing");
    this.physics.world.resume();
    this.tweens.resumeAll();
    this.soundMgr.resumeMusic();
    this.ui.showScreen("playing", true);
  }

  returnToMainMenu(): void {
    const c = this.ctx;
    this.clearInputs();
    this.setGameState("start");
    this.resetHitStop();
    this.effects.resetCameraEffects();
    this.physics.world.resume();
    this.tweens.resumeAll();
    const menuTrack = this.soundMgr.startMenuMusic();
    this.ui.hideNowPlaying(menuTrack.title);

    this.clearEntities();
    this.menuIdleMs = 0;
    this.spaceBg.reset(this.getSelectedStage());
    this.playerSystem.hide();

    c.playerHp = c.playerMaxHp;
    c.runClockMs = 0;
    c.runKills = 0;
    c.devGodMode = false;
    c.isBossWave = false;
    c.bossWaveIndex = 0;
    this.hud.syncDomHUD(true);
    this.ui.showScreen("start", false);
  }

  private setGameState(state: GameState): void {
    this.ctx.gameState = state;
    this.onStateChange?.(state);
  }

  // Dừng game để hiện màn chọn thẻ lên cấp (giống tạm dừng nhưng không mở màn tạm dừng, nhạc vẫn chạy).
  private pauseForLevelUp(): void {
    this.clearInputs();
    this.setGameState("paused");
    this.resetHitStop();
    this.effects.resetCameraEffects();
    this.physics.world.pause();
    this.tweens.pauseAll();
  }

  private resumeFromLevelUp(): void {
    this.clearInputs();
    this.setGameState("playing");
    this.physics.world.resume();
    this.tweens.resumeAll();
    this.ui.showScreen("playing", true);
  }

  private clearEntities(): void {
    this.playerSystem.reset();
    this.enemySystem.reset();
    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
    this.collisionSystem.detachBoss();
    this.bossSystem.reset();
    this.spawnSystem.reset();
    this.hud.reset();
    this.effects.reset();
    this.expOrbSystem.reset();
    this.powerUpSystem.reset();
    this.levelUpSystem.reset();
    this.cardSystem.reset();
    this.skillSystem.reset();
  }

  // ===== Main Phaser Update Loop =====
  update(_time: number, delta: number): void {
    const clampedDelta = Math.min(GAME_CONFIG.PHYSICS.MAX_DELTA_MS, delta);
    const dtFactor = clampedDelta / GAME_CONFIG.PHYSICS.FRAME_MS;

    const normX = this.playerSystem ? this.playerSystem.sprite.x / this.scale.width : 0.5;
    const normY = this.playerSystem ? this.playerSystem.sprite.y / this.scale.height : 0.5;
    this.spaceBg.update(dtFactor, this.ctx.gameState === "playing", normX, normY);

    if (this.ctx.gameState !== "playing") {
      if (this.ctx.gameState === "start" && this.ui.isMainMenuIdleReady()) {
        this.menuIdleMs += clampedDelta;
        this.ui.achievements.syncMenuIdle(this.menuIdleMs);
      }
      return;
    }

    this.ctx.simTime += clampedDelta;
    if (!this.ctx.isBossWave) {
      this.ctx.runClockMs += clampedDelta;
      this.ui.achievements.syncRunClock(this.ctx.runClockMs);
    }
    this.playerSystem.update(dtFactor);
    this.skillSystem.update(clampedDelta);
    this.spawnSystem.update();
    if ((this.ctx.gameState as GameState) !== "playing") {
      return;
    }
    this.enemySystem.update(this.playerSystem.sprite.x, this.playerSystem.sprite.y, clampedDelta);
    // Hit-stop: hết mốc thì chạy tiếp physics; trong lúc khựng Boss đứng yên (dtFactor = 0).
    let bossDtFactor = dtFactor;
    if (this.hitStopActive) {
      if (this.time.now >= this.hitStopUntil) {
        this.resetHitStop();
        this.physics.world.resume();
      } else {
        bossDtFactor = 0;
      }
    }
    this.bossSystem.update(bossDtFactor, this.playerSystem.sprite.x, this.playerSystem.sprite.y);
    this.expOrbSystem.update(this.playerSystem.sprite.x, this.playerSystem.sprite.y, clampedDelta);
    this.powerUpSystem.update(this.playerSystem.sprite.x, this.playerSystem.sprite.y, clampedDelta);
    this.effects.updateFloatingTexts(clampedDelta);
    this.effects.updateRealTime(clampedDelta);
    this.cleanupOffscreen();
    this.hud.updateCanvasOverlays();
    this.hud.syncDomHUD(false);
    // Cuối cùng: có lượt lên cấp chờ thì dừng game và mở màn chọn thẻ.
    this.levelUpSystem.update();
  }

  private handlePlayerHit(source: PlayerHitSource): PlayerHitResult {
    return this.playerSystem.handleHit(source, this.playerHitCallbacks);
  }

  // Hit-stop (Juice-1): khựng hình ảnh `ms` mili giây thời gian thật. Chỉ tạm dừng physics và di chuyển của Boss;
  // `simTime` vẫn chạy nên cooldown và nhịp sinh quái không lệch, tàu người chơi vẫn di chuyển được.
  private startHitStop(ms: number): void {
    if (ms <= 0 || this.ctx.gameState !== "playing") return;
    const until = this.time.now + ms;
    if (until > this.hitStopUntil) this.hitStopUntil = until;
    if (!this.hitStopActive) {
      this.hitStopActive = true;
      this.physics.world.pause();
    }
  }

  // Xóa trạng thái hit-stop mà không resume physics: nơi gọi tự pause/resume world (pause, resume, ván mới, về menu).
  private resetHitStop(): void {
    this.hitStopActive = false;
    this.hitStopUntil = 0;
  }

  private triggerGameOver(): void {
    const snapshot = this.getRunSnapshot();
    const stageOutcome = recordStageRun(snapshot.stageId, {
      cleared: false,
      runClockMs: snapshot.runClockMs,
      runKills: snapshot.runKills,
      playerLevel: snapshot.playerLevel,
      endlessCycle: snapshot.gameMode === "endless" ? snapshot.endlessCycle : 0
    });
    this.setGameState("gameover");
    this.clearInputs();
    this.effects.resetCameraEffects();
    this.powerUpSystem.reset();
    this.skillSystem.reset();
    this.playerSystem.hide();
    this.hud.reset();
    this.soundMgr.stopMusic();
    this.ui.hideNowPlaying();

    this.ui.achievements.flushSave();
    this.hud.syncDomHUD(true);
    this.ui.showGameOver(snapshot, stageOutcome);
  }

  private triggerVictory(): void {
    const snapshot = this.getRunSnapshot();
    const stageOutcome = recordStageRun(snapshot.stageId, {
      cleared: true,
      runClockMs: snapshot.runClockMs,
      runKills: snapshot.runKills,
      playerLevel: snapshot.playerLevel,
      endlessCycle: 0
    });
    this.setGameState("victory");
    this.clearInputs();
    this.resetHitStop();
    this.effects.resetCameraEffects();
    this.physics.world.resume();
    this.powerUpSystem.reset();
    this.skillSystem.reset();
    this.playerSystem.hide();
    this.hud.reset();
    this.soundMgr.stopMusic();
    this.ui.hideNowPlaying();

    this.ui.achievements.notify("victory");
    this.ui.achievements.flushSave();
    this.hud.syncDomHUD(true);
    this.ui.showVictory(snapshot, stageOutcome);
  }

  private cleanupOffscreen(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    for (const child of this.enemyBullets.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && (s.y > H + 24 || s.y < -24 || s.x < -24 || s.x > W + 24)) {
        s.disableBody(true, true);
      }
    }
  }
}
