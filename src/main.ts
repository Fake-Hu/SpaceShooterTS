import "./style.css";
import Phaser from "phaser";
import { SoundManager } from "./audio/sound";
import { GAME_CONFIG } from "./config";
import { BootScene } from "./game/BootScene";
import { GameScene } from "./game/GameScene";
import { setupFullscreen } from "./input/fullscreen";
import { setupKeyboardInput } from "./input/keyboard";
import { GameUI } from "./ui/GameUI";
import { setupMenuControls } from "./ui/controls";

const sound = new SoundManager();
const ui = new GameUI(sound);

const bootScene = new BootScene();
bootScene.setProgressHandler((p, label) => ui.updateBootProgress(p, label));
const gameScene = new GameScene();
gameScene.setDependencies({
  sound,
  ui,
  onBootProgress: (p, label) => ui.updateBootProgress(p, label),
  onBootReady: () => ui.finishBootLoading()
});

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "gameMount",
  backgroundColor: "#020109",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_CONFIG.CANVAS_WIDTH,
    height: GAME_CONFIG.CANVAS_HEIGHT
  },
  render: {
    antialias: true,
    powerPreference: "high-performance"
  },
  physics: {
    default: "arcade",
    arcade: {
      debug: false
    }
  },
  scene: [bootScene, gameScene]
});

let resizeRaf = 0;
function syncCanvasSize(): void {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    game.scale.refresh();
  });
}

const gameMount = document.getElementById("gameMount");
window.addEventListener("resize", syncCanvasSize);
if (typeof ResizeObserver !== "undefined" && gameMount) {
  new ResizeObserver(syncCanvasSize).observe(gameMount);
}

setupFullscreen();
const controls = setupMenuControls(sound, ui, gameScene);
setupKeyboardInput({
  gameScene,
  onToggleSound: controls.toggleSound,
  onPauseOrEscape: controls.handlePauseOrEscape
});

// Đăng ký Service Worker cho PWA (khi chạy qua HTTP/HTTPS)
if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

controls.syncSettingsUI();
ui.setSideTrackName(sound.getMenuTrack().title);
ui.showScreen("start", false);
