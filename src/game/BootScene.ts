import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import { generateGameTextures } from "./textures";

// Chờ nạp xong mọi font face đã khai báo trong style.css trước khi tạo scene (Phaser Text không tự vẽ lại khi font về muộn).
// Nạp trực tiếp từng FontFace nên không phụ thuộc vào việc trình duyệt ghép weight/unicode-range.
// Lỗi nạp hoặc quá thời gian thì vẫn tiếp tục, chữ sẽ rơi về font dự phòng.
function loadGameFonts(): Promise<void> {
  if (!("fonts" in document)) return Promise.resolve();
  const loads = Promise.all(
    Array.from(document.fonts, (face) => face.load().catch(() => undefined))
  ).then(() => undefined);
  const timeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, GAME_CONFIG.FONT.LOAD_TIMEOUT_MS);
  });
  return Promise.race([loads, timeout]);
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  create(): void {
    void loadGameFonts().then(() => {
      generateGameTextures(this);
      this.scene.start("GameScene");
    });
  }
}
