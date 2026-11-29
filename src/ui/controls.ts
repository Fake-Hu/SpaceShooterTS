import type { SoundManager } from "../audio/sound";
import type { GameScene } from "../game/GameScene";
import type { GameUI } from "../ui";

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
  const pauseMenuBtn = document.getElementById("pauseMenuBtn") as HTMLButtonElement;
  const openSettingsBtn = document.getElementById("openSettingsBtn") as HTMLButtonElement;
  const mainMenuFromPauseBtn = document.getElementById("mainMenuFromPauseBtn") as HTMLButtonElement;
  const mainMenuFromGameOverBtn = document.getElementById("mainMenuFromGameOverBtn") as HTMLButtonElement;
  const volumeSlider = document.getElementById("volumeSlider") as HTMLInputElement | null;
  const volumeValueText = document.getElementById("volumeValueText") as HTMLElement | null;
  const settingsMuteBtn = document.getElementById("settingsMuteBtn") as HTMLButtonElement | null;
  const settingsAutoFireBtn = document.getElementById("settingsAutoFireBtn") as HTMLButtonElement | null;
  const settingsBackBtn = document.getElementById("settingsBackBtn") as HTMLButtonElement;
  const saveScoreBtn = document.getElementById("saveScoreBtn") as HTMLButtonElement;
  const playerNameInput = document.getElementById("playerNameInput") as HTMLInputElement;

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
