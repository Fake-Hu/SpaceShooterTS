import { ACHIEVEMENTS } from "../data/achievements";
import type { ScreenState } from "../types";
import type { AchievementManager } from "./AchievementManager";
import { getOptionalElement, requireElement } from "./dom";

export class ScreenRouter {
  readonly introScreen = getOptionalElement<HTMLElement>("introScreen");
  readonly resetPromptScreen = getOptionalElement<HTMLElement>("resetPromptScreen");
  readonly resetPromptSummary = getOptionalElement<HTMLElement>("resetPromptSummary");
  readonly startScreen = requireElement<HTMLElement>("startScreen");
  readonly pauseScreen = requireElement<HTMLElement>("pauseScreen");
  readonly settingsScreen = getOptionalElement<HTMLElement>("settingsScreen");
  readonly devToolsScreen = getOptionalElement<HTMLElement>("devToolsScreen");
  readonly levelUpScreen = getOptionalElement<HTMLElement>("levelUpScreen");
  readonly gameOverScreen = requireElement<HTMLElement>("gameOverScreen");
  readonly victoryScreen = getOptionalElement<HTMLElement>("victoryScreen");
  readonly achScreen = requireElement<HTMLElement>("achievementsScreen");
  readonly guideScreen = getOptionalElement<HTMLElement>("guideScreen");

  readonly pauseMenuBtn = getOptionalElement<HTMLButtonElement>("pauseMenuBtn");
  readonly canvasContainer = document.querySelector<HTMLElement>(".canvas-container");

  private readonly achievements: AchievementManager;

  constructor(achievements: AchievementManager) {
    this.achievements = achievements;
  }

  playIntroSplash(durationMs = 1800): void {
    if (!this.introScreen) {
      this.showScreen(this.resetPromptScreen ? "resetPrompt" : "start", false);
      return;
    }
    this.canvasContainer?.classList.remove("is-in-match", "is-playing");
    if (this.pauseMenuBtn) this.pauseMenuBtn.style.display = "none";
    this.introScreen.classList.remove("fade-out");
    this.introScreen.classList.add("active");

    window.setTimeout(() => {
      this.introScreen?.classList.add("fade-out");
      this.showScreen(this.resetPromptScreen ? "resetPrompt" : "start", false);
      window.setTimeout(() => {
        this.introScreen?.classList.remove("active", "fade-out");
      }, 450);
    }, durationMs);
  }

  showScreen(state: ScreenState, inMatch?: boolean): void {
    this.resetPromptScreen?.classList.remove("active");
    this.startScreen.classList.remove("active");
    this.pauseScreen.classList.remove("active");
    this.settingsScreen?.classList.remove("active");
    this.devToolsScreen?.classList.remove("active");
    this.levelUpScreen?.classList.remove("active");
    this.gameOverScreen.classList.remove("active");
    this.victoryScreen?.classList.remove("active");
    this.achScreen.classList.remove("active");
    this.guideScreen?.classList.remove("active");

    const resolvedInMatch =
      state === "playing" ||
      state === "paused" ||
      state === "levelUp" ||
      state === "devTools" ||
      (state === "settings" && Boolean(inMatch));

    const showPauseBtn =
      state === "playing" ||
      state === "paused" ||
      state === "devTools" ||
      (state === "settings" && resolvedInMatch);

    if (this.pauseMenuBtn) {
      this.pauseMenuBtn.style.display = showPauseBtn ? "inline-flex" : "none";
    }
    if (this.canvasContainer) {
      this.canvasContainer.classList.toggle("is-in-match", resolvedInMatch);
      this.canvasContainer.classList.toggle("is-playing", state === "playing");
    }

    if (state === "resetPrompt") {
      if (this.resetPromptSummary) {
        const achCount = this.achievements.count();
        this.resetPromptSummary.textContent = `Thành tựu: ${achCount}/${ACHIEVEMENTS.length}`;
      }
      this.resetPromptScreen?.classList.add("active");
    } else if (state === "start") {
      this.startScreen.classList.add("active");
    } else if (state === "guide") {
      this.guideScreen?.classList.add("active");
    } else if (state === "achievements") {
      this.achScreen.classList.add("active");
    } else if (state === "paused") {
      this.pauseScreen.classList.add("active");
    } else if (state === "settings") {
      this.settingsScreen?.classList.add("active");
    } else if (state === "devTools") {
      this.devToolsScreen?.classList.add("active");
    } else if (state === "levelUp") {
      this.levelUpScreen?.classList.add("active");
    } else if (state === "gameover") {
      this.gameOverScreen.classList.add("active");
    } else if (state === "victory") {
      this.victoryScreen?.classList.add("active");
    }
  }
}
