import type { GameScene, InputAction } from "../game/GameScene";

// Hỗ trợ Unikey/EVKey khi gõ phím điều khiển WASD
export function resolveDirectionFromEvent(e: KeyboardEvent): InputAction | null {
  switch (e.code) {
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "Space":
      return "shoot";
  }

  const k = (e.key || "").toLowerCase();
  if (["a", "â", "ă", "á", "à", "ả", "ã", "ạ"].includes(k)) return "left";
  if (["d", "đ"].includes(k)) return "right";
  if (["w", "ư", "ứ", "ừ", "ử", "ữ", "ự"].includes(k)) return "up";
  if (["s"].includes(k)) return "down";
  if (k === " ") return "shoot";
  return null;
}

export interface KeyboardCallbacks {
  gameScene: GameScene;
  onToggleAutoFire: () => void;
  onToggleSound: () => void;
  onPauseOrEscape: (isEscape: boolean) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"));
}

export function setupKeyboardInput({
  gameScene,
  onToggleAutoFire,
  onToggleSound,
  onPauseOrEscape
}: KeyboardCallbacks): void {
  // Khóa chuột phải ngoài ô nhập liệu
  window.addEventListener("contextmenu", (e) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  });

  window.addEventListener(
    "keydown",
    (e) => {
      if (isEditableTarget(e.target)) return;

      const isEscape = e.code === "Escape";
      if (isEscape || e.code === "KeyP") {
        e.preventDefault();
        onPauseOrEscape(isEscape);
        return;
      }

      if (gameScene.getGameState() !== "playing") {
        return;
      }

      const action = resolveDirectionFromEvent(e);
      if (action) {
        e.preventDefault();
        gameScene.setInputAction(action, true);
      }

      if (e.code === "KeyF" || (e.key || "").toLowerCase() === "f") {
        onToggleAutoFire();
      }

      if (e.code === "KeyM" || (e.key || "").toLowerCase() === "m") {
        onToggleSound();
      }
    },
    { capture: true }
  );

  window.addEventListener(
    "keyup",
    (e) => {
      if (isEditableTarget(e.target)) return;

      const action = resolveDirectionFromEvent(e);
      if (action) {
        gameScene.setInputAction(action, false);
      }
    },
    { capture: true }
  );

  window.addEventListener("blur", () => {
    gameScene.clearInputs();
  });
}
