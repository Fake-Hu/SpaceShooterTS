import type { SoundManager } from "../audio/sound";
import type { GameScene } from "../game/GameScene";
import { getOptionalElement, requireElement } from "./dom";
import type { GameUI } from "./GameUI";

export interface MenuControlsHandle {
  syncSettingsUI: () => void;
  toggleAutoFire: () => void;
  toggleSound: () => void;
  togglePause: () => void;
}

export function setupMenuControls(
  sound: SoundManager,
  ui: GameUI,
  gameScene: GameScene
): MenuControlsHandle {
  const pauseMenuBtn = requireElement<HTMLButtonElement>("pauseMenuBtn");
  const openSettingsBtn = requireElement<HTMLButtonElement>("openSettingsBtn");
  const mainMenuFromPauseBtn = requireElement<HTMLButtonElement>("mainMenuFromPauseBtn");
  const mainMenuFromGameOverBtn = requireElement<HTMLButtonElement>("mainMenuFromGameOverBtn");
  const volumeSlider = getOptionalElement<HTMLInputElement>("volumeSlider");
  const volumeValueText = getOptionalElement<HTMLElement>("volumeValueText");
  const settingsMuteBtn = getOptionalElement<HTMLButtonElement>("settingsMuteBtn");
  const settingsAutoFireBtn = getOptionalElement<HTMLButtonElement>("settingsAutoFireBtn");
  const settingsBackBtn = requireElement<HTMLButtonElement>("settingsBackBtn");
  const saveScoreBtn = requireElement<HTMLButtonElement>("saveScoreBtn");
  const playerNameInput = requireElement<HTMLInputElement>("playerNameInput");

  let scoreSavedForCurrentRun = false;

  function syncSettingsUI(): void {
    const volPercent = sound.muted ? 0 : Math.round(sound.masterVolume * 100);
    if (volumeSlider) {
      volumeSlider.value = String(volPercent);
      volumeSlider.disabled = sound.muted;
    }
    if (volumeValueText) volumeValueText.textContent = `${volPercent}%`;
    if (settingsMuteBtn) {
      settingsMuteBtn.textContent = sound.muted ? "BẬT" : "TẮT";
      settingsMuteBtn.classList.toggle("active", sound.muted);
    }
    if (settingsAutoFireBtn) {
      const autoFire = gameScene.isAutoFire();
      settingsAutoFireBtn.textContent = autoFire ? "BẬT" : "TẮT";
      settingsAutoFireBtn.classList.toggle("active", autoFire);
    }
  }

  function toggleAutoFire(): void {
    gameScene.toggleAutoFire();
    syncSettingsUI();
  }

  function toggleSound(): void {
    sound.toggleMute();
    syncSettingsUI();
  }

  function togglePause(): void {
    const state = gameScene.getGameState();
    if (state === "playing") {
      gameScene.pauseGame();
    } else if (state === "paused") {
      gameScene.resumeGame();
    }
  }

  function startNewGame(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    scoreSavedForCurrentRun = false;
    gameScene.startNewGame();
  }

  function handleSaveLeaderboardScore(): void {
    if (scoreSavedForCurrentRun) return;
    scoreSavedForCurrentRun = true;

    const summary = gameScene.getRunSummary();
    ui.addLeaderboardEntry(
      playerNameInput.value,
      summary.score,
      summary.wave,
      summary.difficultyLabel
    );
    const topScore = ui.getTopScore();
    ui.updateHUD(summary.score, topScore, summary.wave, 0, summary.maxHp);
    ui.renderLeaderboard(ui.gameOverLeaderboardList);
    ui.renderLeaderboard(ui.startLeaderboardList);

    saveScoreBtn.disabled = true;
    saveScoreBtn.textContent = "ĐÃ LƯU";
  }

  pauseMenuBtn.addEventListener("click", () => {
    const state = gameScene.getGameState();
    if (state === "playing" || state === "paused") {
      togglePause();
    }
    pauseMenuBtn.blur();
  });
  openSettingsBtn.addEventListener("click", () => {
    syncSettingsUI();
    ui.showScreen("settings");
    openSettingsBtn.blur();
  });
  settingsBackBtn.addEventListener("click", () => {
    ui.showScreen("paused");
    settingsBackBtn.blur();
  });
  volumeSlider?.addEventListener("input", () => {
    if (sound.muted) {
      volumeSlider.value = "0";
      if (volumeValueText) volumeValueText.textContent = "0%";
      return;
    }
    const val = Number(volumeSlider.value) / 100;
    sound.setMasterVolume(val);
    if (volumeValueText) volumeValueText.textContent = `${Math.round(val * 100)}%`;
  });
  settingsMuteBtn?.addEventListener("click", () => {
    toggleSound();
    settingsMuteBtn.blur();
  });
  settingsAutoFireBtn?.addEventListener("click", () => {
    toggleAutoFire();
    settingsAutoFireBtn.blur();
  });
  mainMenuFromPauseBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  mainMenuFromGameOverBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  saveScoreBtn.addEventListener("click", handleSaveLeaderboardScore);
  playerNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveLeaderboardScore();
    }
  });

  document.getElementById("startBtn")?.addEventListener("click", startNewGame);
  document.getElementById("resumeBtn")?.addEventListener("click", togglePause);
  document.getElementById("restartBtn")?.addEventListener("click", startNewGame);

  return {
    syncSettingsUI,
    toggleAutoFire,
    toggleSound,
    togglePause
  };
}
