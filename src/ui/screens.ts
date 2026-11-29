import { ACHIEVEMENTS } from "../data/achievements";
import type { ScreenState } from "../types";
import type { AchievementManager } from "./AchievementManager";
import { getOptionalElement, requireElement } from "./dom";
import { getTopScore, loadLastPlayerName, renderLeaderboard } from "./leaderboard";

export interface GameOverSummary {
  score?: number;
  wave?: number;
  difficultyLabel?: string;
  canSaveLeaderboard?: boolean;
}

export class ScreenRouter {
  readonly introScreen = getOptionalElement<HTMLElement>("introScreen");
  readonly resetPromptScreen = getOptionalElement<HTMLElement>("resetPromptScreen");
  readonly resetPromptSummary = getOptionalElement<HTMLElement>("resetPromptSummary");
  readonly startScreen = requireElement<HTMLElement>("startScreen");
  readonly pauseScreen = requireElement<HTMLElement>("pauseScreen");
  readonly settingsScreen = getOptionalElement<HTMLElement>("settingsScreen");
  readonly gameOverScreen = requireElement<HTMLElement>("gameOverScreen");
  readonly achScreen = requireElement<HTMLElement>("achievementsScreen");
  readonly leaderboardScreen = getOptionalElement<HTMLElement>("leaderboardScreen");
  readonly guideScreen = getOptionalElement<HTMLElement>("guideScreen");

  readonly pauseMenuBtn = getOptionalElement<HTMLButtonElement>("pauseMenuBtn");
  readonly canvasContainer = document.querySelector<HTMLElement>(".canvas-container");
  readonly startLeaderboardList = getOptionalElement<HTMLOListElement>("startLeaderboardList");
  readonly gameOverLeaderboardList = getOptionalElement<HTMLOListElement>("gameOverLeaderboardList");

  private readonly finalScoreText = requireElement<HTMLElement>("finalScoreText");
  private readonly finalWaveText = requireElement<HTMLElement>("finalWaveText");
  private readonly finalDifficultyText = requireElement<HTMLElement>("finalDifficultyText");
  private readonly nameEntryBox = requireElement<HTMLElement>("nameEntryBox");
  private readonly playerNameInput = requireElement<HTMLInputElement>("playerNameInput");
  private readonly saveScoreBtn = requireElement<HTMLButtonElement>("saveScoreBtn");

  private readonly achievements: AchievementManager;

  constructor(achievements: AchievementManager) {
    this.achievements = achievements;
  }

  playIntroSplash(durationMs = 1800): void {
    if (!this.introScreen) {
      this.showScreen(this.resetPromptScreen ? "resetPrompt" : "start");
      return;
    }
    renderLeaderboard(this.startLeaderboardList);
    if (this.pauseMenuBtn) this.pauseMenuBtn.style.display = "none";
    this.introScreen.classList.remove("fade-out");
    this.introScreen.classList.add("active");

    window.setTimeout(() => {
      this.introScreen?.classList.add("fade-out");
      this.showScreen(this.resetPromptScreen ? "resetPrompt" : "start");
      window.setTimeout(() => {
        this.introScreen?.classList.remove("active", "fade-out");
      }, 450);
    }, durationMs);
  }

  showScreen(state: ScreenState, summary: GameOverSummary = {}): void {
    this.resetPromptScreen?.classList.remove("active");
    this.startScreen.classList.remove("active");
    this.pauseScreen.classList.remove("active");
    this.settingsScreen?.classList.remove("active");
    this.gameOverScreen.classList.remove("active");
    this.achScreen.classList.remove("active");
    this.leaderboardScreen?.classList.remove("active");
    this.guideScreen?.classList.remove("active");

    const inGame = state === "playing" || state === "paused" || state === "settings";
    if (this.pauseMenuBtn) {
      this.pauseMenuBtn.style.display = inGame ? "inline-flex" : "none";
    }
    if (this.canvasContainer) {
      this.canvasContainer.classList.toggle("is-playing", state === "playing");
    }

    if (state === "resetPrompt") {
      if (this.resetPromptSummary) {
        const topScore = getTopScore();
        const achCount = this.achievements.count();
        this.resetPromptSummary.textContent = `Kỷ lục: ${topScore} điểm • Thành tựu: ${achCount}/${ACHIEVEMENTS.length}`;
      }
      this.resetPromptScreen?.classList.add("active");
    } else if (state === "start") {
      renderLeaderboard(this.startLeaderboardList);
      this.startScreen.classList.add("active");
    } else if (state === "paused") {
      this.pauseScreen.classList.add("active");
    } else if (state === "settings") {
      this.settingsScreen?.classList.add("active");
    } else if (state === "gameover") {
      const finalScore = summary.score ?? 0;
      const finalWave = summary.wave ?? 1;
      const diffLabel = summary.difficultyLabel ?? "Thường";

      this.finalScoreText.textContent = String(finalScore);
      this.finalWaveText.textContent = String(finalWave);
      this.finalDifficultyText.textContent = diffLabel;

      const canSave = Boolean(summary.canSaveLeaderboard);
      this.nameEntryBox.classList.toggle("visible", canSave);
      if (canSave) {
        this.playerNameInput.value = loadLastPlayerName();
        this.saveScoreBtn.disabled = false;
        this.saveScoreBtn.textContent = "LƯU ĐIỂM";
      }

      renderLeaderboard(this.gameOverLeaderboardList);
      this.gameOverScreen.classList.add("active");
    }
  }
}
