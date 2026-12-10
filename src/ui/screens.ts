import type { ScreenState } from "../types";
import { getOptionalElement, requireElement } from "./dom";

export class ScreenRouter {
  readonly introScreen = getOptionalElement<HTMLElement>("introScreen");
  readonly startScreen = requireElement<HTMLElement>("startScreen");
  readonly stageSelectScreen = getOptionalElement<HTMLElement>("stageSelectScreen");
  readonly pauseScreen = requireElement<HTMLElement>("pauseScreen");
  readonly settingsScreen = getOptionalElement<HTMLElement>("settingsScreen");
  readonly devToolsScreen = getOptionalElement<HTMLElement>("devToolsScreen");
  readonly levelUpScreen = getOptionalElement<HTMLElement>("levelUpScreen");
  readonly gameOverScreen = requireElement<HTMLElement>("gameOverScreen");
  readonly victoryScreen = getOptionalElement<HTMLElement>("victoryScreen");
  readonly achScreen = requireElement<HTMLElement>("achievementsScreen");
  readonly guideScreen = getOptionalElement<HTMLElement>("guideScreen");
  readonly creditsScreen = getOptionalElement<HTMLElement>("creditsScreen");
  readonly musicScreen = getOptionalElement<HTMLElement>("musicScreen");
  readonly shipListScreen = getOptionalElement<HTMLElement>("shipListScreen");
  readonly changelogScreen = getOptionalElement<HTMLElement>("changelogScreen");

  readonly pauseMenuBtn = getOptionalElement<HTMLButtonElement>("pauseMenuBtn");
  readonly canvasContainer = document.querySelector<HTMLElement>(".canvas-container");
  private activeScreen: ScreenState = "intro";

  constructor() {}

  getActiveScreen(): ScreenState {
    return this.activeScreen;
  }

  playIntroSplash(durationMs = 1800, onDone?: () => void): void {
    if (!this.introScreen) {
      this.showScreen("start", false);
      onDone?.();
      return;
    }
    this.canvasContainer?.classList.remove("is-in-match", "is-playing");
    if (this.pauseMenuBtn) this.pauseMenuBtn.style.display = "none";
    this.introScreen.classList.remove("fade-out");
    this.introScreen.classList.add("active");
    this.activeScreen = "intro";

    window.setTimeout(() => {
      this.introScreen?.classList.add("fade-out");
      this.showScreen("start", false);
      onDone?.();
      window.setTimeout(() => {
        this.introScreen?.classList.remove("active", "fade-out");
      }, 450);
    }, durationMs);
  }

  isIntroActive(): boolean {
    return this.introScreen?.classList.contains("active") ?? false;
  }

  showScreen(state: ScreenState, inMatch?: boolean): void {
    this.activeScreen = state;
    this.startScreen.classList.remove("active");
    this.stageSelectScreen?.classList.remove("active");
    this.pauseScreen.classList.remove("active");
    this.settingsScreen?.classList.remove("active");
    this.devToolsScreen?.classList.remove("active");
    this.levelUpScreen?.classList.remove("active");
    this.gameOverScreen.classList.remove("active");
    this.victoryScreen?.classList.remove("active");
    this.achScreen.classList.remove("active");
    this.guideScreen?.classList.remove("active");
    this.creditsScreen?.classList.remove("active");
    this.musicScreen?.classList.remove("active");
    this.shipListScreen?.classList.remove("active");
    this.changelogScreen?.classList.remove("active");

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

    if (state === "start") {
      this.startScreen.classList.add("active");
    } else if (state === "stageSelect") {
      this.stageSelectScreen?.classList.add("active");
    } else if (state === "guide") {
      this.guideScreen?.classList.add("active");
    } else if (state === "credits") {
      this.creditsScreen?.classList.add("active");
    } else if (state === "music") {
      this.musicScreen?.classList.add("active");
    } else if (state === "shipList") {
      this.shipListScreen?.classList.add("active");
    } else if (state === "changelog") {
      this.changelogScreen?.classList.add("active");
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
