import type { SoundManager } from "../audio/sound";
import { GAME_CONFIG } from "../config";
import { STORAGE_KEYS, getString } from "../core/storage";
import type {
  DifficultyConfig,
  DifficultyId,
  LeaderboardEntry,
  ScreenState,
  ShipModel
} from "../types";
import { AchievementManager } from "./AchievementManager";
import { AchievementsPanel } from "./achievementsPanel";
import { getOptionalElement, requireElement } from "./dom";
import {
  addLeaderboardEntry,
  clearLeaderboardStorage,
  getTopScore,
  loadHighScore,
  loadLastPlayerName,
  loadLeaderboard,
  qualifiesForLeaderboard,
  renderLeaderboard,
  saveHighScore,
  saveLeaderboard
} from "./leaderboard";
import { ScreenRouter, type GameOverSummary } from "./screens";
import { ShipSelector } from "./shipSelector";

export type { GameOverSummary } from "./screens";

export class GameUI {
  private sound?: SoundManager;

  private readonly scoreDisplay = requireElement<HTMLElement>("scoreDisplay");
  private readonly highScoreDisplay = requireElement<HTMLElement>("highScoreDisplay");
  private readonly waveDisplay = requireElement<HTMLElement>("waveDisplay");
  private readonly hpBarFill = requireElement<HTMLElement>("hpBarFill");
  private readonly hpText = requireElement<HTMLElement>("hpText");

  private readonly difficultyButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("#difficultyGroup .btn-diff")
  );
  private selectedDifficultyId: DifficultyId = "normal";

  private readonly musicToast = getOptionalElement<HTMLElement>("musicToast");
  private musicToastTimer: number | null = null;

  private readonly sideShipName = getOptionalElement<HTMLElement>("sideShipName");
  private readonly sideDiffLabel = getOptionalElement<HTMLElement>("sideDiffLabel");
  private readonly sideWeaponStatus = getOptionalElement<HTMLElement>("sideWeaponStatus");
  private readonly sideShieldStatus = getOptionalElement<HTMLElement>("sideShieldStatus");
  private readonly sideTrackName = getOptionalElement<HTMLElement>("sideTrackName");

  readonly achievements: AchievementManager;
  private readonly achPanel: AchievementsPanel;
  private readonly shipSelector: ShipSelector;
  private readonly router: ScreenRouter;
  readonly shakeEnabled: boolean;

  constructor(sound?: SoundManager) {
    this.sound = sound;
    this.shakeEnabled = getString(STORAGE_KEYS.SHAKE) !== "off";
    this.achievements = new AchievementManager((a) => this.achPanel.queueToast(a));
    this.achPanel = new AchievementsPanel(this.achievements);
    this.router = new ScreenRouter(this.achievements);
    this.shipSelector = new ShipSelector(() => this.updateSideTelemetry());

    this.bindDifficultyButtons();
    this.bindModalButtons();
    this.bindUISoundEffects();
    this.updateSideTelemetry();
  }

  get startLeaderboardList(): HTMLOListElement | null {
    return this.router.startLeaderboardList;
  }

  get gameOverLeaderboardList(): HTMLOListElement | null {
    return this.router.gameOverLeaderboardList;
  }

  attachSound(sound: SoundManager): void {
    this.sound = sound;
  }

  private bindUISoundEffects(): void {
    const buttons = document.querySelectorAll<HTMLButtonElement>("button");
    for (const btn of buttons) {
      btn.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse" && !btn.disabled) {
          this.sound?.playUIHover();
        }
      });
      btn.addEventListener("click", () => {
        const isBack =
          btn.id.includes("Close") ||
          btn.id.includes("Back") ||
          btn.id.includes("mainMenu");
        if (isBack) {
          this.sound?.playUIBack();
        } else {
          this.sound?.playUIClick();
        }
      });
    }
  }

  private bindDifficultyButtons(): void {
    for (const btn of this.difficultyButtons) {
      btn.addEventListener("click", () => {
        const diffId = btn.dataset.difficulty as DifficultyId | undefined;
        if (!diffId || !GAME_CONFIG.DIFFICULTIES[diffId]) return;
        this.selectedDifficultyId = diffId;
        for (const item of this.difficultyButtons) {
          item.classList.toggle("active", item.dataset.difficulty === diffId);
        }
        this.updateSideTelemetry();
        btn.blur();
      });
    }
  }

  private bindModalButtons(): void {
    const leaderboardOpenBtn = getOptionalElement<HTMLButtonElement>("leaderboardOpenBtn");
    if (leaderboardOpenBtn && this.router.leaderboardScreen) {
      leaderboardOpenBtn.addEventListener("click", () => {
        renderLeaderboard(this.router.startLeaderboardList);
        this.router.startScreen.classList.remove("active");
        this.router.leaderboardScreen?.classList.add("active");
        leaderboardOpenBtn.blur();
      });
      getOptionalElement("leaderboardCloseBtn")?.addEventListener("click", () => {
        this.router.leaderboardScreen?.classList.remove("active");
        this.router.startScreen.classList.add("active");
      });
    }

    const guideOpenBtn = getOptionalElement<HTMLButtonElement>("guideOpenBtn");
    if (guideOpenBtn && this.router.guideScreen) {
      guideOpenBtn.addEventListener("click", () => {
        this.router.startScreen.classList.remove("active");
        this.router.guideScreen?.classList.add("active");
        guideOpenBtn.blur();
      });
      getOptionalElement("guideCloseBtn")?.addEventListener("click", () => {
        this.router.guideScreen?.classList.remove("active");
        this.router.startScreen.classList.add("active");
      });
    }

    const resetProgressBtn = getOptionalElement<HTMLButtonElement>("resetProgressBtn");
    if (resetProgressBtn) {
      resetProgressBtn.addEventListener("click", () => {
        if (window.confirm("Bạn có chắc muốn xóa toàn bộ kỷ lục và thành tựu?")) {
          this.resetProgress();
        }
        resetProgressBtn.blur();
      });
    }

    const keepProgressBtn = getOptionalElement<HTMLButtonElement>("keepProgressBtn");
    if (keepProgressBtn) {
      keepProgressBtn.addEventListener("click", () => {
        this.showScreen("start");
        keepProgressBtn.blur();
      });
    }

    const confirmResetBtn = getOptionalElement<HTMLButtonElement>("confirmResetBtn");
    if (confirmResetBtn) {
      confirmResetBtn.addEventListener("click", () => {
        this.resetProgress();
        this.showScreen("start");
        confirmResetBtn.blur();
      });
    }
  }

  getSelectedShip(): ShipModel {
    return this.shipSelector.getSelectedShip();
  }

  getSelectedDifficulty(): DifficultyConfig {
    return GAME_CONFIG.DIFFICULTIES[this.selectedDifficultyId] || GAME_CONFIG.DIFFICULTIES.normal;
  }

  updateSideTelemetry(weaponText = "LV 1", shieldText = "SẴN SÀNG", trackTitle?: string): void {
    if (this.sideShipName) this.sideShipName.textContent = this.getSelectedShip().name.toUpperCase();
    if (this.sideDiffLabel) this.sideDiffLabel.textContent = this.getSelectedDifficulty().label.toUpperCase();
    if (this.sideWeaponStatus) this.sideWeaponStatus.textContent = weaponText;
    if (this.sideShieldStatus) this.sideShieldStatus.textContent = shieldText;
    if (this.sideTrackName && trackTitle !== undefined) {
      this.sideTrackName.textContent = trackTitle || "CHỜ KHỞI HÀNH";
    }
  }

  shake(intensity = 6, durationMs = 300): void {
    const container = this.router.canvasContainer;
    if (!this.shakeEnabled || !container || !container.animate) return;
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

  resetProgress(): void {
    clearLeaderboardStorage();
    this.achievements.reset();
    this.achPanel.clearQueue();
    this.achPanel.updateButtonLabel();
    this.achPanel.render();
    renderLeaderboard(this.router.startLeaderboardList);
    this.highScoreDisplay.textContent = "0";
  }

  playIntroSplash(durationMs = 1800): void {
    this.router.playIntroSplash(durationMs);
  }

  loadHighScore(): number {
    return loadHighScore();
  }

  saveHighScore(score: number): void {
    saveHighScore(score);
  }

  loadLeaderboard(): LeaderboardEntry[] {
    return loadLeaderboard();
  }

  saveLeaderboard(entries: LeaderboardEntry[]): void {
    saveLeaderboard(entries);
  }

  getTopScore(): number {
    return getTopScore();
  }

  qualifiesForLeaderboard(score: number): boolean {
    return qualifiesForLeaderboard(score);
  }

  loadLastPlayerName(): string {
    return loadLastPlayerName();
  }

  addLeaderboardEntry(
    name: string,
    score: number,
    wave: number,
    difficultyLabel: string
  ): LeaderboardEntry[] {
    return addLeaderboardEntry(name, score, wave, difficultyLabel);
  }

  renderLeaderboard(listElement: HTMLOListElement | null): void {
    renderLeaderboard(listElement);
  }

  showNowPlaying(trackTitle: string, durationMs = 3000): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = trackTitle.toUpperCase();
    }
    if (!this.musicToast || !trackTitle) return;
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast.textContent = `🎵 Đang phát: ${trackTitle}`;
    this.musicToast.classList.add("show");
    this.musicToastTimer = window.setTimeout(() => {
      this.musicToast?.classList.remove("show");
      this.musicToastTimer = null;
    }, durationMs);
  }

  hideNowPlaying(): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = "CHỜ KHỞI HÀNH";
    }
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast?.classList.remove("show");
  }

  updateHUD(score: number, highScore: number, wave: number, hp: number, maxHp: number): void {
    this.scoreDisplay.textContent = String(score);
    this.highScoreDisplay.textContent = String(highScore);
    this.waveDisplay.textContent = String(wave);
    this.achievements.trackProgress(score, wave);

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

  showScreen(state: ScreenState, summary: GameOverSummary = {}): void {
    this.router.showScreen(state, summary);
  }
}
