import type { SoundManager } from "../audio/sound";
import { GAME_CONFIG } from "../config";
import { STORAGE_KEYS, getString, remove, setString } from "../core/storage";
import { SHIPS } from "../data/ships";
import { STAGES } from "../data/stages";
import {
  cdrFromRaw,
  clamp,
  formatCompactNumber,
  formatPlayerLevel,
  formatRunClock
} from "../game/formulas";
import type { RunSnapshot, ScreenState, SkillAttrDetailLine, StageRecord } from "../types";
import { AchievementManager } from "./AchievementManager";
import { AchievementsPanel } from "./achievementsPanel";
import { ChangelogManager } from "./changelogPanel";
import { getOptionalElement, requireElement } from "./dom";
import { ScreenRouter } from "./screens";

export interface LevelUpCardView {
  title: string;
  badge: string;
  desc: string;
  isMilestone: boolean;
  isUpgrade?: boolean;
  isPassive?: boolean;
  isOverlevel?: boolean;
}

export interface ActiveBuffsView {
  atkSec: number;
  cdrSec: number;
  critSec: number;
  expSec: number;
  invSec: number;
  overclockSec: number;
  overclockBonusPct: number;
  barrierSec: number;
  shieldLayers: number;
  shieldMaxLayers: number;
  devGodMode: boolean;
  isEndless: boolean;
  endlessCycle: number;
}

export interface AttributeOptionView {
  name: string;
  desc: string;
  lines?: readonly SkillAttrDetailLine[];
}

interface StageRunOutcome {
  record: StageRecord;
  isNewBestTime: boolean;
  unlockedEndlessNow: boolean;
}

function formatPct(fraction: number): string {
  const pct = fraction * 100;
  const rounded = Math.round(pct * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1).replace(".", ",")}%`;
}

function formatModeLabel(gameMode: RunSnapshot["gameMode"], endlessCycle: number): string {
  if (gameMode !== "endless") return "Thường";
  return endlessCycle > 0 ? `Vô tận • Chu kỳ ${endlessCycle}` : "Vô tận";
}

export class GameUI {
  private sound?: SoundManager;

  private readonly hpBarFill = requireElement<HTMLElement>("hpBarFill");
  private readonly hpText = requireElement<HTMLElement>("hpText");
  private readonly runClockText = getOptionalElement<HTMLElement>("runClockText");
  private readonly levelText = getOptionalElement<HTMLElement>("levelText");
  private readonly expBarFill = getOptionalElement<HTMLElement>("expBarFill");
  private readonly buffHud = getOptionalElement<HTMLElement>("buffHud");

  private readonly levelUpTitle = getOptionalElement<HTMLElement>("levelUpTitle");
  private readonly levelUpSubtitle = getOptionalElement<HTMLElement>("levelUpSubtitle");
  private readonly levelUpCards = getOptionalElement<HTMLElement>("levelUpCards");
  private readonly attrSelectPanel = getOptionalElement<HTMLElement>("attrSelectPanel");
  private readonly attrTabs = getOptionalElement<HTMLElement>("attrTabs");
  private readonly attrDetailBox = getOptionalElement<HTMLElement>("attrDetailBox");
  private readonly attrConfirmBtn = getOptionalElement<HTMLButtonElement>("attrConfirmBtn");
  private onAttrConfirm: (() => void) | null = null;

  private readonly pauseTabStatsBtn = getOptionalElement<HTMLButtonElement>("pauseTabStatsBtn");
  private readonly pauseTabSkillsBtn = getOptionalElement<HTMLButtonElement>("pauseTabSkillsBtn");
  private readonly pauseStatsPanel = getOptionalElement<HTMLElement>("pauseStatsPanel");
  private readonly pauseSkillsPanel = getOptionalElement<HTMLElement>("pauseSkillsPanel");
  private readonly pauseActions = document.querySelector<HTMLElement>(".pause-actions");
  private readonly openDevToolsBtn = getOptionalElement<HTMLButtonElement>("openDevToolsBtn");
  private readonly gameOverSummaryBox = getOptionalElement<HTMLElement>("gameOverSummaryBox");
  private readonly victorySummaryBox = getOptionalElement<HTMLElement>("victorySummaryBox");

  private pauseTab: "stats" | "skills" = "stats";
  private showAddedAtk = false;
  private lastSnapshot: RunSnapshot | null = null;

  private readonly musicToast = getOptionalElement<HTMLElement>("musicToast");
  private musicToastTimer: number | null = null;
  private readonly loadingScreen = getOptionalElement<HTMLElement>("loadingScreen");
  private readonly loadingBarFill = getOptionalElement<HTMLElement>("loadingBarFill");
  private readonly loadingStatusText = getOptionalElement<HTMLElement>("loadingStatusText");
  private readonly loadingPercentText = getOptionalElement<HTMLElement>("loadingPercentText");
  private readonly matchLoadingOverlay = getOptionalElement<HTMLElement>("matchLoadingOverlay");
  private readonly matchLoadingText = getOptionalElement<HTMLElement>("matchLoadingText");
  private bootLoadingActive = true;
  private matchLoadingHideTimer: number | null = null;

  private readonly sideTrackName = getOptionalElement<HTMLElement>("sideTrackName");
  private readonly menuNowPlayingTitle = getOptionalElement<HTMLElement>("menuNowPlayingTitle");
  private onResetEverythingHandler: (() => void) | null = null;

  readonly achievements: AchievementManager;
  private readonly achPanel: AchievementsPanel;
  readonly changelog: ChangelogManager;
  private readonly router: ScreenRouter;
  private shakeEnabledState: boolean;

  constructor(sound?: SoundManager) {
    this.sound = sound;
    this.shakeEnabledState = getString(STORAGE_KEYS.SHAKE) !== "off";
    this.achievements = new AchievementManager((a) => this.achPanel.queueToast(a));
    this.achPanel = new AchievementsPanel(this.achievements);
    this.router = new ScreenRouter();
    this.changelog = new ChangelogManager((state, inMatch) => this.showScreen(state, inMatch));

    this.bindModalButtons();
    this.bindPauseTabs();
    this.bindUISoundEffects();
  }

  attachSound(sound: SoundManager): void {
    this.sound = sound;
  }

  bindDynamicButtonSound(btn: HTMLButtonElement, isBack = false): void {
    btn.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse" && !btn.disabled) {
        this.sound?.playUIHover();
      }
    });
    btn.addEventListener("click", () => {
      if (isBack) {
        this.sound?.playUIBack();
      } else {
        this.sound?.playUIClick();
      }
    });
  }

  private bindUISoundEffects(): void {
    const buttons = document.querySelectorAll<HTMLButtonElement>("button");
    for (const btn of buttons) {
      const isBack =
        btn.id.includes("Close") ||
        btn.id.includes("Back") ||
        btn.id.includes("mainMenu");
      this.bindDynamicButtonSound(btn, isBack);
    }
  }

  private bindPauseTabs(): void {
    const switchTab = (tab: "stats" | "skills"): void => {
      this.pauseTab = tab;
      const isStats = tab === "stats";
      this.pauseTabStatsBtn?.classList.toggle("is-active", isStats);
      this.pauseTabStatsBtn?.setAttribute("aria-selected", isStats ? "true" : "false");
      this.pauseTabSkillsBtn?.classList.toggle("is-active", !isStats);
      this.pauseTabSkillsBtn?.setAttribute("aria-selected", !isStats ? "true" : "false");
      if (this.pauseStatsPanel) this.pauseStatsPanel.hidden = !isStats;
      if (this.pauseSkillsPanel) this.pauseSkillsPanel.hidden = isStats;
    };

    this.pauseTabStatsBtn?.addEventListener("click", () => {
      switchTab("stats");
      this.pauseTabStatsBtn?.blur();
    });
    this.pauseTabSkillsBtn?.addEventListener("click", () => {
      switchTab("skills");
      this.pauseTabSkillsBtn?.blur();
    });
  }

  private bindModalButtons(): void {
    const guideOpenBtn = getOptionalElement<HTMLButtonElement>("guideOpenBtn");
    if (guideOpenBtn && this.router.guideScreen) {
      guideOpenBtn.addEventListener("click", () => {
        this.showScreen("guide", false);
        guideOpenBtn.blur();
      });
      getOptionalElement("guideCloseBtn")?.addEventListener("click", () => {
        this.showScreen("start", false);
      });
    }

    const resetProgressBtn = getOptionalElement<HTMLButtonElement>("resetProgressBtn");
    if (resetProgressBtn) {
      resetProgressBtn.addEventListener("click", () => {
        if (
          window.confirm(
            "Bạn có chắc muốn đặt lại toàn bộ tiến độ của trò chơi về mặc định (bao gồm cài đặt, màn chơi và thành tựu)?"
          )
        ) {
          this.resetAllProgress();
        }
        resetProgressBtn.blur();
      });
    }

    this.attrConfirmBtn?.addEventListener("click", () => {
      const handler = this.onAttrConfirm;
      this.onAttrConfirm = null;
      this.attrConfirmBtn?.blur();
      handler?.();
    });
  }

  get shakeEnabled(): boolean {
    return this.shakeEnabledState;
  }

  setShakeEnabled(value: boolean): boolean {
    this.shakeEnabledState = value;
    setString(STORAGE_KEYS.SHAKE, value ? "on" : "off");
    return this.shakeEnabledState;
  }

  toggleShake(): boolean {
    return this.setShakeEnabled(!this.shakeEnabledState);
  }

  shake(intensity = 6, durationMs = 300): void {
    const container = this.router.canvasContainer;
    if (!this.shakeEnabledState || !container || !container.animate) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const steps = 9;
    const frames: Keyframe[] = [];
    for (let i = 0; i < steps; i++) {
      const decay = 1 - i / steps;
      const dx = (Math.random() * 2 - 1) * intensity * decay;
      const dy = (Math.random() * 2 - 1) * intensity * decay;
      frames.push({ transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` });
    }
    frames.push({ transform: "translate(0px, 0px)" });
    container.animate(frames, { duration: durationMs, easing: "linear" });
  }

  setOnResetEverything(handler: (() => void) | null): void {
    this.onResetEverythingHandler = handler;
  }

  // Đặt lại toàn bộ tiến độ của game: cài đặt, tiến độ chơi, màn, thành tựu về mặc định
  resetAllProgress(): void {
    remove(STORAGE_KEYS.ACHIEVEMENTS);
    remove(STORAGE_KEYS.ACH_STATS);
    remove(STORAGE_KEYS.STAGE_RECORDS);
    remove(STORAGE_KEYS.SHIP);
    remove(STORAGE_KEYS.SOUND_MUTED);
    remove(STORAGE_KEYS.SOUND_VOLUME);
    remove(STORAGE_KEYS.MUSIC_VOLUME);
    remove(STORAGE_KEYS.SFX_VOLUME);
    remove(STORAGE_KEYS.SHAKE);
    remove(STORAGE_KEYS.BLOOM);
    remove(STORAGE_KEYS.ADVANCED_FX);
    remove(STORAGE_KEYS.DEV_MODE);
    remove(STORAGE_KEYS.MENU_MUSIC_ID);
    remove(STORAGE_KEYS.MENU_MUSIC_PINNED);
    remove(STORAGE_KEYS.MUSIC_PLAYBACK_MODE);
    remove(STORAGE_KEYS.CHANGELOG_SEEN_VERSION);

    this.shakeEnabledState = true;
    this.achievements.reset();
    this.achPanel.clearQueue();
    this.achPanel.updateButtonLabel();
    this.achPanel.render();

    this.onResetEverythingHandler?.();
    this.showToast("Đã đặt lại toàn bộ tiến độ về mặc định");
  }

  getActiveScreen(): ScreenState {
    return this.router.getActiveScreen();
  }

  isUpdatePopupOpen(): boolean {
    return this.changelog.isUpdatePopupOpen();
  }

  closeUpdatePopup(): void {
    this.changelog.closeUpdatePopup();
  }

  updateBootProgress(percent: number, label?: string): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.loadingBarFill) {
      this.loadingBarFill.style.width = `${clamped}%`;
    }
    if (this.loadingPercentText) {
      this.loadingPercentText.textContent = `${clamped}%`;
    }
    if (label && this.loadingStatusText) {
      this.loadingStatusText.textContent = label;
    }
  }

  finishBootLoading(): void {
    if (!this.bootLoadingActive) return;
    this.bootLoadingActive = false;
    this.updateBootProgress(100, "SẴN SÀNG!");
    if (this.loadingScreen) {
      this.loadingScreen.classList.add("is-hidden");
      window.setTimeout(() => {
        this.loadingScreen?.classList.remove("active", "is-hidden");
        if (this.loadingScreen) this.loadingScreen.hidden = true;
      }, 240);
    }
    this.changelog.checkAndShowUpdatePopup();
  }

  isBootLoading(): boolean {
    return this.bootLoadingActive;
  }

  showMatchLoading(label = "ĐANG XUẤT KÍCH..."): void {
    if (this.matchLoadingHideTimer !== null) {
      window.clearTimeout(this.matchLoadingHideTimer);
      this.matchLoadingHideTimer = null;
    }
    if (this.matchLoadingText) {
      this.matchLoadingText.textContent = label;
    }
    if (this.matchLoadingOverlay) {
      this.matchLoadingOverlay.classList.remove("is-fading");
      this.matchLoadingOverlay.hidden = false;
    }
  }

  hideMatchLoading(): void {
    if (!this.matchLoadingOverlay) return;
    this.matchLoadingOverlay.classList.add("is-fading");
    if (this.matchLoadingHideTimer !== null) {
      window.clearTimeout(this.matchLoadingHideTimer);
    }
    this.matchLoadingHideTimer = window.setTimeout(() => {
      if (this.matchLoadingOverlay) {
        this.matchLoadingOverlay.hidden = true;
        this.matchLoadingOverlay.classList.remove("is-fading");
      }
      this.matchLoadingHideTimer = null;
    }, 190);
  }

  isMainMenuIdleReady(): boolean {
    return (
      !this.bootLoadingActive &&
      this.router.getActiveScreen() === "start" &&
      !this.changelog.isUpdatePopupOpen()
    );
  }

  setSideTrackName(trackTitle: string): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = trackTitle ? trackTitle.toUpperCase() : "CHỜ KHỞI HÀNH";
    }
    if (this.menuNowPlayingTitle) {
      this.menuNowPlayingTitle.textContent = trackTitle ? trackTitle : "CHỜ KHỞI HÀNH";
    }
  }

  showToast(message: string, durationMs = 3000): void {
    if (!this.musicToast || !message) return;
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast.textContent = message;
    this.musicToast.classList.add("show");
    this.musicToastTimer = window.setTimeout(() => {
      this.musicToast?.classList.remove("show");
      this.musicToastTimer = null;
    }, durationMs);
  }

  showNowPlaying(trackTitle: string, durationMs = 3000): void {
    this.setSideTrackName(trackTitle);
    if (!trackTitle) return;
    this.showToast(`🎵 Đang phát: ${trackTitle}`, durationMs);
  }

  hideNowPlaying(nextLabel = "CHỜ KHỞI HÀNH"): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = nextLabel ? nextLabel.toUpperCase() : "CHỜ KHỞI HÀNH";
    }
    if (this.menuNowPlayingTitle) {
      this.menuNowPlayingTitle.textContent = nextLabel ? nextLabel : "CHỜ KHỞI HÀNH";
    }
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast?.classList.remove("show");
  }

  updateHUD(hp: number, maxHp: number): void {
    const percent = Math.max(0, (hp / maxHp) * 100);
    this.hpBarFill.style.width = `${percent}%`;
    this.hpText.textContent = `${hp}/${maxHp}`;

    if (percent > 60) {
      this.hpBarFill.style.background = "linear-gradient(90deg, #06b6d4, #22d3ee)";
    } else if (percent > 30) {
      this.hpBarFill.style.background = "linear-gradient(90deg, #eab308, #facc15)";
    } else {
      this.hpBarFill.style.background = "linear-gradient(90deg, #dc2626, #f87171)";
    }
  }

  updateRunClock(runClockMs: number): void {
    if (this.runClockText) {
      this.runClockText.textContent = formatRunClock(runClockMs);
    }
  }

  updateExpHUD(level: number, exp: number, expToNext: number, isMaxLevel: boolean): void {
    if (this.levelText) {
      this.levelText.textContent = formatPlayerLevel(level, isMaxLevel);
    }
    if (this.expBarFill) {
      const percent = isMaxLevel ? 100 : Math.min(100, Math.max(0, (exp / Math.max(1, expToNext)) * 100));
      this.expBarFill.style.width = `${percent}%`;
    }
  }

  updateBuffHUD(buffs: ActiveBuffsView): void {
    if (!this.buffHud) return;
    const {
      atkSec,
      cdrSec,
      critSec,
      expSec,
      invSec,
      overclockSec,
      overclockBonusPct,
      barrierSec,
      shieldLayers,
      shieldMaxLayers,
      devGodMode,
      isEndless,
      endlessCycle
    } = buffs;
    if (
      atkSec <= 0 &&
      cdrSec <= 0 &&
      critSec <= 0 &&
      expSec <= 0 &&
      invSec <= 0 &&
      overclockSec <= 0 &&
      barrierSec <= 0 &&
      shieldMaxLayers <= 0 &&
      !devGodMode &&
      !isEndless
    ) {
      this.buffHud.hidden = true;
      this.buffHud.replaceChildren();
      return;
    }
    const badges: HTMLSpanElement[] = [];
    const pushBadge = (cls: string, text: string): void => {
      const el = document.createElement("span");
      el.className = `buff-badge ${cls}`;
      el.textContent = text;
      badges.push(el);
    };
    if (isEndless) {
      pushBadge("is-endless", endlessCycle > 0 ? `VÔ TẬN • CHU KỲ ${endlessCycle}` : "VÔ TẬN");
    }
    if (shieldMaxLayers > 0) {
      pushBadge(
        shieldLayers > 0 ? "is-shield" : "is-shield is-empty",
        `KHIÊN ${shieldLayers}/${shieldMaxLayers}`
      );
    }
    if (barrierSec > 0) {
      pushBadge("is-barrier", `RÀO CẢN • ${barrierSec}s`);
    }
    if (overclockSec > 0) {
      pushBadge("is-overclock", `ÉP XUNG +${overclockBonusPct}% • ${overclockSec}s`);
    }
    if (atkSec > 0) {
      pushBadge("is-atk", `+50% ATK • ${atkSec}s`);
    }
    if (cdrSec > 0) {
      pushBadge("is-cdr", `-40% CD • ${cdrSec}s`);
    }
    if (critSec > 0) {
      pushBadge("is-crit", `+30% CRIT • ${critSec}s`);
    }
    if (expSec > 0) {
      pushBadge("is-exp", `+50% EXP • ${expSec}s`);
    }
    if (invSec > 0) {
      pushBadge("is-invincible", `BẤT TỬ • ${invSec}s`);
    }
    if (devGodMode) {
      pushBadge("is-god", "DEV GOD");
    }
    this.buffHud.replaceChildren(...badges);
    this.buffHud.hidden = false;
  }

  showPause(snapshot: RunSnapshot, devModeEnabled: boolean): void {
    this.showAddedAtk = false;
    this.renderPauseInspection(snapshot, devModeEnabled);
    this.showScreen("paused", true);
  }

  renderPauseInspection(snapshot: RunSnapshot, devModeEnabled: boolean): void {
    this.lastSnapshot = snapshot;
    if (this.openDevToolsBtn) {
      this.openDevToolsBtn.hidden = !devModeEnabled;
    }
    this.pauseActions?.classList.toggle("has-dev-tools", devModeEnabled);
    const isStats = this.pauseTab === "stats";
    this.pauseTabStatsBtn?.classList.toggle("is-active", isStats);
    this.pauseTabStatsBtn?.setAttribute("aria-selected", isStats ? "true" : "false");
    this.pauseTabSkillsBtn?.classList.toggle("is-active", !isStats);
    this.pauseTabSkillsBtn?.setAttribute("aria-selected", !isStats ? "true" : "false");
    if (this.pauseStatsPanel) this.pauseStatsPanel.hidden = !isStats;
    if (this.pauseSkillsPanel) this.pauseSkillsPanel.hidden = isStats;

    this.renderPauseStats(snapshot);
    this.renderPauseSkills(snapshot);
  }

  private renderPauseStats(snapshot: RunSnapshot): void {
    if (!this.pauseStatsPanel) return;
    const st = snapshot.stats;
    const nodes: HTMLElement[] = [];

    const addRow = (label: string, value: string): void => {
      const row = document.createElement("div");
      row.className = "pause-stat-row";
      const lbl = document.createElement("span");
      lbl.textContent = label;
      const val = document.createElement("span");
      val.className = "pause-stat-val";
      val.textContent = value;
      row.append(lbl, val);
      nodes.push(row);
    };

    addRow("HP", `${snapshot.playerHp}/${snapshot.playerMaxHp}`);

    // §3: bấm vào Atk để xem số Atk cộng thêm
    const atkBtn = document.createElement("button");
    atkBtn.type = "button";
    atkBtn.className = this.showAddedAtk
      ? "pause-stat-row pause-stat-atk-btn is-expanded"
      : "pause-stat-row pause-stat-atk-btn";
    const atkLabelWrap = document.createElement("span");
    const atkTitle = document.createElement("span");
    atkTitle.textContent = "Atk ";
    const atkHint = document.createElement("span");
    atkHint.className = "pause-stat-sub";
    atkHint.textContent = this.showAddedAtk ? "(Thu gọn)" : "(Bấm xem cộng thêm)";
    atkLabelWrap.append(atkTitle, atkHint);

    const atkVal = document.createElement("span");
    atkVal.className = "pause-stat-val";
    if (this.showAddedAtk) {
      const added = Math.round(snapshot.addedAtk);
      atkVal.textContent = `+${added} Atk cộng thêm (Gốc ${Math.round(st.baseAtk)} → ${Math.round(snapshot.effectiveAtk)})`;
    } else {
      atkVal.textContent = `${Math.round(snapshot.effectiveAtk)}`;
    }
    atkBtn.append(atkLabelWrap, atkVal);
    this.bindDynamicButtonSound(atkBtn);
    atkBtn.addEventListener("click", () => {
      this.showAddedAtk = !this.showAddedAtk;
      atkBtn.blur();
      if (this.lastSnapshot) this.renderPauseStats(this.lastSnapshot);
    });
    nodes.push(atkBtn);

    addRow("% tăng sát thương", `+${formatPct(snapshot.effectiveDamageBonus)}`);
    addRow("% chí mạng", formatPct(snapshot.effectiveCritChance));
    addRow("% sát thương chí mạng", `+${formatPct(snapshot.effectiveCritDamage)}`);
    addRow("% giảm HP kẻ địch", formatPct(clamp(st.enemyHpReduction, 0, GAME_CONFIG.ENEMY_HP.MAX_REDUCTION)));
    const expEffText =
      snapshot.playerLevel <= GAME_CONFIG.EXP.EARLY_LEVELS_MAX
        ? `+${formatPct(snapshot.effectiveExpEfficiency)} (gồm +${formatPct(GAME_CONFIG.EXP.EARLY_LEVELS_BONUS)} 2 Lv đầu)`
        : `+${formatPct(snapshot.effectiveExpEfficiency)}`;
    addRow("% hiệu suất EXP", expEffText);
    addRow("% giảm sát thương nhận", formatPct(clamp(st.damageReduction, 0, GAME_CONFIG.STATS.MAX_DAMAGE_REDUCTION)));
    addRow("% né", formatPct(clamp(st.dodgeChance, 0, GAME_CONFIG.STATS.MAX_DODGE_CHANCE)));

    addRow("Giảm hồi chiêu", formatPct(cdrFromRaw(snapshot.effectiveSharedCdrRaw)));
    addRow(
      "Màn chơi",
      `${STAGES[snapshot.stageId].name} (${formatModeLabel(snapshot.gameMode, snapshot.endlessCycle)})`
    );
    addRow("Chiến cơ", `${SHIPS[snapshot.selectedShip].name} • ${formatPlayerLevel(snapshot.playerLevel)}`);
    addRow("Đã hạ", `${snapshot.runKills} quái • ${snapshot.bossCount} Boss`);

    const activeBuffs: string[] = [];
    if (snapshot.atkBoostRemainingSec > 0) {
      activeBuffs.push(`+50% Atk (${Math.ceil(snapshot.atkBoostRemainingSec)}s)`);
    }
    if (snapshot.cdrBoostRemainingSec > 0) {
      activeBuffs.push(`-40% CD (${Math.ceil(snapshot.cdrBoostRemainingSec)}s)`);
    }
    if (snapshot.critBoostRemainingSec > 0) {
      activeBuffs.push(`+30% Crit / +60% ST (${Math.ceil(snapshot.critBoostRemainingSec)}s)`);
    }
    if (snapshot.expBoostRemainingSec > 0) {
      activeBuffs.push(`+50% EXP (${Math.ceil(snapshot.expBoostRemainingSec)}s)`);
    }
    if (snapshot.invincibleRemainingSec > 0) {
      activeBuffs.push(`Bất tử (${Math.ceil(snapshot.invincibleRemainingSec)}s)`);
    }
    if (snapshot.overclockRemainingSec > 0) {
      activeBuffs.push(
        `Ép Xung +${Math.round(snapshot.overclockDamageBonus * 100)}% (${Math.ceil(snapshot.overclockRemainingSec)}s)`
      );
    }
    if (snapshot.shieldMaxLayers > 0) {
      activeBuffs.push(`Khiên ${snapshot.shieldLayers}/${snapshot.shieldMaxLayers}`);
    }
    if (snapshot.barrierRemainingSec > 0) {
      activeBuffs.push(`Rào Cản (${Math.ceil(snapshot.barrierRemainingSec)}s)`);
    }
    if (snapshot.devGodMode) {
      activeBuffs.push("Dev God");
    }
    if (activeBuffs.length > 0) {
      addRow("Buff hiệu lực", activeBuffs.join(", "));
    }

    this.pauseStatsPanel.replaceChildren(...nodes);
  }

  private renderPauseSkills(snapshot: RunSnapshot): void {
    if (!this.pauseSkillsPanel) return;
    const hasSkills = snapshot.skills.length > 0;
    const hasPassives = snapshot.passives.length > 0;
    const hasOverlevel = snapshot.overlevelPassives.length > 0;
    if (!hasSkills && !hasPassives && !hasOverlevel) {
      const empty = document.createElement("div");
      empty.className = "pause-stat-row";
      empty.textContent = "Chưa có kỹ năng nào.";
      this.pauseSkillsPanel.replaceChildren(empty);
      return;
    }

    const totalDmg = snapshot.totalSkillDamage;
    const items: HTMLElement[] = [];
    for (const sk of snapshot.skills) {
      const box = document.createElement("div");
      box.className = "pause-skill-item";

      const head = document.createElement("div");
      head.className = "pause-skill-head";
      const nameEl = document.createElement("span");
      nameEl.textContent = sk.name;
      const lvEl = document.createElement("span");
      lvEl.className = "pause-skill-lv";
      lvEl.textContent = sk.level >= sk.maxLevel ? `LV ${sk.level} MAX` : `LV ${sk.level}/${sk.maxLevel}`;
      head.append(nameEl, lvEl);

      const meta = document.createElement("div");
      meta.className = "pause-skill-meta";
      if (sk.utilityMeta) {
        meta.textContent = sk.utilityMeta;
      } else {
        const cdLabel = sk.cooldownSec <= 0 ? "Liên tục" : `${sk.cooldownSec.toFixed(2)}s`;
        meta.textContent = `Sát thương ${Math.round(sk.damageMultiplier * 100)}% • Số lượng ${sk.quantity} • Hồi chiêu ${cdLabel}`;
      }

      const dmgEl = document.createElement("div");
      dmgEl.className = "pause-skill-dmg";
      if (sk.utilityMeta) {
        dmgEl.textContent = "Kỹ năng hỗ trợ";
      } else {
        const share = totalDmg > 0 ? sk.totalDamage / totalDmg : 0;
        dmgEl.textContent =
          totalDmg > 0
            ? `Tổng ST: ${formatCompactNumber(sk.totalDamage)} (${formatPct(share)})`
            : "Tổng ST: 0";
      }

      box.append(head, meta, dmgEl);

      const isShipSkill = sk.id === SHIPS[snapshot.selectedShip].skillId;
      if (isShipSkill || sk.chosenAttrNames.length > 0 || sk.dualPickLabels.length > 0) {
        const tags = document.createElement("div");
        tags.className = "pause-skill-tags";
        if (isShipSkill) {
          const tag = document.createElement("span");
          tag.className = "pause-tag";
          tag.textContent = `Chiến cơ ×${String(GAME_CONFIG.PLAYER.SHIP_SKILL_DAMAGE_FACTOR).replace(".", ",")} ST`;
          tags.appendChild(tag);
        }
        for (const attr of sk.chosenAttrNames) {
          const tag = document.createElement("span");
          tag.className = "pause-tag";
          tag.textContent = attr;
          tags.appendChild(tag);
        }
        for (const dual of sk.dualPickLabels) {
          const tag = document.createElement("span");
          tag.className = "pause-tag is-dual";
          tag.textContent = dual;
          tags.appendChild(tag);
        }
        box.appendChild(tags);
      }

      items.push(box);
    }

    for (const p of snapshot.passives) {
      const box = document.createElement("div");
      box.className = "pause-skill-item is-passive";

      const head = document.createElement("div");
      head.className = "pause-skill-head";
      const nameEl = document.createElement("span");
      nameEl.textContent = p.name;
      const lvEl = document.createElement("span");
      lvEl.className = "pause-skill-lv is-passive";
      lvEl.textContent = p.level >= p.maxLevel ? `LV ${p.level} MAX` : `LV ${p.level}/${p.maxLevel}`;
      head.append(nameEl, lvEl);

      const meta = document.createElement("div");
      meta.className = "pause-skill-meta";
      meta.textContent = p.desc;

      box.append(head, meta);
      items.push(box);
    }

    for (const op of snapshot.overlevelPassives) {
      const box = document.createElement("div");
      box.className = "pause-skill-item is-overlevel";

      const head = document.createElement("div");
      head.className = "pause-skill-head";
      const nameEl = document.createElement("span");
      nameEl.textContent = op.name;
      const lvEl = document.createElement("span");
      lvEl.className = "pause-skill-lv is-overlevel";
      lvEl.textContent = op.level >= op.maxLevel ? `LV ${op.level} MAX` : `LV ${op.level}/${op.maxLevel}`;
      head.append(nameEl, lvEl);

      const meta = document.createElement("div");
      meta.className = "pause-skill-meta";
      meta.textContent = op.desc;

      box.append(head, meta);
      items.push(box);
    }

    this.pauseSkillsPanel.replaceChildren(...items);
  }

  showLevelUpCards(
    title: string,
    subtitle: string,
    cards: LevelUpCardView[],
    onSelect: (index: number) => void
  ): void {
    this.onAttrConfirm = null;
    if (this.attrSelectPanel) {
      this.attrSelectPanel.hidden = true;
    }
    if (this.levelUpTitle) {
      this.levelUpTitle.textContent = title;
    }
    if (this.levelUpSubtitle) {
      this.levelUpSubtitle.textContent = subtitle;
    }
    if (this.levelUpCards) {
      this.levelUpCards.hidden = false;
      this.levelUpCards.replaceChildren();
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const btn = document.createElement("button");
        btn.type = "button";
        let cardClass = "skill-card";
        if (card.isMilestone) {
          cardClass = "skill-card is-milestone";
        } else if (card.isOverlevel) {
          cardClass = card.isUpgrade
            ? "skill-card is-overlevel is-upgrade"
            : "skill-card is-overlevel";
        } else if (card.isPassive) {
          cardClass = card.isUpgrade ? "skill-card is-passive is-upgrade" : "skill-card is-passive";
        } else if (card.isUpgrade) {
          cardClass = "skill-card is-upgrade";
        }
        btn.className = cardClass;

        const badgeEl = document.createElement("span");
        badgeEl.className = "skill-card-badge";
        badgeEl.textContent = card.badge;

        const keyEl = document.createElement("span");
        keyEl.className = "skill-card-key";
        keyEl.textContent = `[${i + 1}]`;

        const titleEl = document.createElement("span");
        titleEl.className = "skill-card-title";
        titleEl.textContent = card.title;

        const descEl = document.createElement("span");
        descEl.className = "skill-card-desc";
        descEl.textContent = card.desc;

        btn.append(badgeEl, keyEl, titleEl, descEl);
        this.bindDynamicButtonSound(btn);
        const cardIndex = i;
        btn.addEventListener("click", () => {
          btn.blur();
          onSelect(cardIndex);
        });
        this.levelUpCards.appendChild(btn);
      }
    }
    this.showScreen("levelUp", true);
  }

  showAttributeOptions(
    title: string,
    subtitle: string,
    options: readonly AttributeOptionView[],
    onConfirm: (index: number) => void
  ): void {
    if (!this.attrSelectPanel || !this.attrTabs || !this.attrDetailBox || options.length === 0) {
      this.showLevelUpCards(
        title,
        subtitle,
        options.map((opt) => ({
          title: opt.name,
          badge: "THUỘC TÍNH",
          desc: opt.desc,
          isMilestone: true
        })),
        onConfirm
      );
      return;
    }

    if (this.levelUpTitle) {
      this.levelUpTitle.textContent = title;
    }
    if (this.levelUpSubtitle) {
      this.levelUpSubtitle.textContent = subtitle;
    }
    if (this.levelUpCards) {
      this.levelUpCards.hidden = true;
      this.levelUpCards.replaceChildren();
    }
    this.attrSelectPanel.hidden = false;

    let selectedIndex = 0;
    const tabButtons: HTMLButtonElement[] = [];

    const renderDetail = (index: number): void => {
      selectedIndex = index;
      for (let i = 0; i < tabButtons.length; i++) {
        const active = i === index;
        tabButtons[i].classList.toggle("is-active", active);
        tabButtons[i].setAttribute("aria-selected", active ? "true" : "false");
      }

      const opt = options[index];
      const titleEl = document.createElement("div");
      titleEl.className = "attr-detail-title";
      titleEl.textContent = opt.name;

      const listEl = document.createElement("ul");
      listEl.className = "attr-detail-list";
      const lines = opt.lines && opt.lines.length > 0
        ? opt.lines
        : [{ tone: "mechanic" as const, text: opt.desc }];

      for (const line of lines) {
        const li = document.createElement("li");
        li.className = `attr-detail-line is-${line.tone}`;
        li.textContent = line.text;
        listEl.appendChild(li);
      }

      this.attrDetailBox?.replaceChildren(titleEl, listEl);
    };

    this.attrTabs.replaceChildren();
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const tabBtn = document.createElement("button");
      tabBtn.type = "button";
      tabBtn.className = "attr-tab";
      tabBtn.setAttribute("role", "tab");

      const keyEl = document.createElement("span");
      keyEl.className = "attr-tab-key";
      keyEl.textContent = `[${i + 1}]`;

      const nameEl = document.createElement("span");
      nameEl.className = "attr-tab-name";
      nameEl.textContent = opt.name;

      tabBtn.append(keyEl, nameEl);
      this.bindDynamicButtonSound(tabBtn);
      const tabIndex = i;
      tabBtn.addEventListener("click", () => {
        tabBtn.blur();
        renderDetail(tabIndex);
      });
      tabButtons.push(tabBtn);
      this.attrTabs.appendChild(tabBtn);
    }

    renderDetail(0);
    this.onAttrConfirm = () => onConfirm(selectedIndex);
    this.showScreen("levelUp", true);
  }

  isLevelUpOpen(): boolean {
    return this.router.levelUpScreen?.classList.contains("active") ?? false;
  }

  triggerLevelUpHotkey(index: number): void {
    if (!this.isLevelUpOpen()) return;
    if (this.attrSelectPanel && !this.attrSelectPanel.hidden) {
      const tabTarget = this.attrTabs?.children.item(index);
      if (tabTarget instanceof HTMLButtonElement && !tabTarget.disabled) {
        tabTarget.click();
      }
      return;
    }
    if (!this.levelUpCards) return;
    const target = this.levelUpCards.children.item(index);
    if (target instanceof HTMLButtonElement && !target.disabled) {
      target.click();
    }
  }

  private renderRunSummary(
    container: HTMLElement | null,
    snapshot: RunSnapshot,
    outcome?: StageRunOutcome
  ): void {
    if (!container) return;

    const summaryNodes: HTMLElement[] = [];

    if (outcome?.unlockedEndlessNow) {
      const banner = document.createElement("div");
      banner.className = "summary-record-banner";
      banner.textContent = "ĐÃ MỞ KHÓA CHẾ ĐỘ VÔ TẬN CHO MÀN NÀY!";
      summaryNodes.push(banner);
    } else if (outcome?.isNewBestTime) {
      const banner = document.createElement("div");
      banner.className = "summary-record-banner";
      banner.textContent = `KỶ LỤC THỜI GIAN MỚI: ${formatRunClock(outcome.record.bestTimeMs)}`;
      summaryNodes.push(banner);
    }

    const shipLine = document.createElement("div");
    shipLine.className = "summary-ship-line";
    const shipLeft = document.createElement("span");
    shipLeft.textContent = `${STAGES[snapshot.stageId].name} • ${formatModeLabel(snapshot.gameMode, snapshot.endlessCycle)}`;
    const shipRight = document.createElement("span");
    shipRight.textContent = `${SHIPS[snapshot.selectedShip].name} • ${formatPlayerLevel(snapshot.playerLevel)}`;
    shipLine.append(shipLeft, shipRight);
    summaryNodes.push(shipLine);

    const metrics = document.createElement("div");
    metrics.className = "summary-metrics";
    const metricItems: Array<[string, string]> = [
      ["THỜI GIAN SỐNG SÓT", formatRunClock(snapshot.runClockMs)],
      ["CẤP ĐỘ ĐẠT ĐƯỢC", formatPlayerLevel(snapshot.playerLevel)],
      ["KẺ ĐỊCH ĐÃ HẠ", `${snapshot.runKills}`],
      ["BOSS ĐÃ HẠ", `${snapshot.bossCount}`]
    ];
    for (const [label, value] of metricItems) {
      const card = document.createElement("div");
      card.className = "summary-metric";
      const l = document.createElement("span");
      l.textContent = label;
      const v = document.createElement("strong");
      v.textContent = value;
      card.append(l, v);
      metrics.appendChild(card);
    }
    summaryNodes.push(metrics);

    const totalDmg = snapshot.totalSkillDamage;
    const skillsTitle = document.createElement("div");
    skillsTitle.className = "summary-skills-title";
    skillsTitle.textContent = `KỸ NĂNG ĐÃ SỞ HỮU (${snapshot.skills.length}) • TỔNG ST ${formatCompactNumber(totalDmg)}`;
    summaryNodes.push(skillsTitle);

    const skillsList = document.createElement("div");
    skillsList.className = "summary-skills-list";
    const sortedSkills = [...snapshot.skills].sort((a, b) => b.totalDamage - a.totalDamage);
    for (const sk of sortedSkills) {
      const row = document.createElement("div");
      row.className = "summary-skill-row";

      const head = document.createElement("div");
      head.className = "summary-skill-head";
      const n = document.createElement("span");
      n.textContent = sk.name;
      const lv = document.createElement("span");
      lv.textContent = sk.level >= sk.maxLevel ? `LV ${sk.level} MAX` : `LV ${sk.level}/${sk.maxLevel}`;
      head.append(n, lv);
      row.appendChild(head);

      const share = totalDmg > 0 ? sk.totalDamage / totalDmg : 0;
      const dmgLine = document.createElement("div");
      dmgLine.className = "summary-skill-dmg";
      if (sk.utilityMeta) {
        dmgLine.textContent = "Hỗ trợ";
        row.appendChild(dmgLine);
      } else {
        dmgLine.textContent =
          totalDmg > 0
            ? `${formatCompactNumber(sk.totalDamage)} • ${formatPct(share)}`
            : "0";
        row.appendChild(dmgLine);

        const dmgBar = document.createElement("div");
        dmgBar.className = "summary-dmg-bar";
        const dmgFill = document.createElement("div");
        dmgFill.className = "summary-dmg-fill";
        dmgFill.style.width = `${Math.max(0, Math.min(100, share * 100)).toFixed(1)}%`;
        dmgBar.appendChild(dmgFill);
        row.appendChild(dmgBar);
      }

      if (sk.chosenAttrNames.length > 0 || sk.dualPickLabels.length > 0) {
        const tags = document.createElement("div");
        tags.className = "pause-skill-tags";
        for (const attr of sk.chosenAttrNames) {
          const tag = document.createElement("span");
          tag.className = "pause-tag";
          tag.textContent = attr;
          tags.appendChild(tag);
        }
        for (const dual of sk.dualPickLabels) {
          const tag = document.createElement("span");
          tag.className = "pause-tag is-dual";
          tag.textContent = dual;
          tags.appendChild(tag);
        }
        row.appendChild(tags);
      }

      skillsList.appendChild(row);
    }
    summaryNodes.push(skillsList);

    container.replaceChildren(...summaryNodes);
  }

  showGameOver(snapshot: RunSnapshot, outcome?: StageRunOutcome): void {
    this.renderRunSummary(this.gameOverSummaryBox, snapshot, outcome);
    this.showScreen("gameover", false);
  }

  showVictory(snapshot: RunSnapshot, outcome?: StageRunOutcome): void {
    this.renderRunSummary(this.victorySummaryBox, snapshot, outcome);
    this.showScreen("victory", false);
  }

  showScreen(state: ScreenState, inMatch?: boolean): void {
    this.router.showScreen(state, inMatch);
  }
}
