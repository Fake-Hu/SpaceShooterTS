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
  const mainMenuFromVictoryBtn = getOptionalElement<HTMLButtonElement>("mainMenuFromVictoryBtn");
  const volumeSlider = getOptionalElement<HTMLInputElement>("volumeSlider");
  const volumeValueText = getOptionalElement<HTMLElement>("volumeValueText");
  const settingsMuteBtn = getOptionalElement<HTMLButtonElement>("settingsMuteBtn");
  const settingsAutoFireBtn = getOptionalElement<HTMLButtonElement>("settingsAutoFireBtn");
  const settingsBloomBtn = getOptionalElement<HTMLButtonElement>("settingsBloomBtn");
  const settingsBackBtn = requireElement<HTMLButtonElement>("settingsBackBtn");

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
    if (settingsBloomBtn) {
      const bloom = gameScene.isBloomEnabled();
      settingsBloomBtn.textContent = bloom ? "BẬT" : "TẮT";
      settingsBloomBtn.classList.toggle("active", bloom);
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
    gameScene.startNewGame();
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
  settingsBloomBtn?.addEventListener("click", () => {
    gameScene.toggleBloom();
    syncSettingsUI();
    settingsBloomBtn.blur();
  });
  mainMenuFromPauseBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  mainMenuFromGameOverBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  mainMenuFromVictoryBtn?.addEventListener("click", () => gameScene.returnToMainMenu());

  document.getElementById("startBtn")?.addEventListener("click", startNewGame);
  document.getElementById("resumeBtn")?.addEventListener("click", togglePause);
  document.getElementById("restartBtn")?.addEventListener("click", startNewGame);
  document.getElementById("victoryRestartBtn")?.addEventListener("click", startNewGame);

  window.addEventListener("keydown", (e) => {
    if (e.repeat || !ui.isLevelUpOpen()) return;
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      e.preventDefault();
      ui.triggerLevelUpHotkey(Number(e.key) - 1);
    }
  });

  return {
    syncSettingsUI,
    toggleAutoFire,
    toggleSound,
    togglePause
  };
}
