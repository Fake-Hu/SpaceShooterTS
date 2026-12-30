import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import { generateGameTexturesAsync } from "./textures";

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

// Vá lỗi chia 0.0 / 0.0 trong ApplyTint-glsl.js của Phaser 4.2.1 khi pixel có alpha = 0 (gây NaN -> nền đen ở ADD + Bloom).
const SAFE_APPLY_TINT_GLSL = [
  "vec4 applyTint(vec4 texture)",
  "{",
  "    if (texture.a <= 0.0) {",
  "        return vec4(0.0);",
  "    }",
  "    float tintMode = outTintEffect.a;",
  "    vec3 unpremultTexture = texture.rgb / texture.a;",
  "    float alpha = texture.a * outTint.a;",
  "    vec3 color = vec3(unpremultTexture);",
  "    if (tintMode == 0.0) {",
  "        color *= outTint.bgr;",
  "    }",
  "    else if (tintMode == 1.0) {",
  "        color = outTint.bgr;",
  "    }",
  "    else if (tintMode == 2.0) {",
  "        color += outTint.bgr;",
  "    }",
  "    else if (tintMode == 4.0) {",
  "        color = 1.0 - (1.0 - unpremultTexture) * (1.0 - outTint.bgr);",
  "    }",
  "    else if (tintMode == 5.0) {",
  "        color = vec3(",
  "            unpremultTexture.r < 0.5 ? 2.0 * outTint.b * unpremultTexture.r : 1.0 - 2.0 * (1.0 - outTint.b) * (1.0 - unpremultTexture.r),",
  "            unpremultTexture.g < 0.5 ? 2.0 * outTint.g * unpremultTexture.g : 1.0 - 2.0 * (1.0 - outTint.g) * (1.0 - unpremultTexture.g),",
  "            unpremultTexture.b < 0.5 ? 2.0 * outTint.r * unpremultTexture.b : 1.0 - 2.0 * (1.0 - outTint.r) * (1.0 - unpremultTexture.b)",
  "        );",
  "    }",
  "    else if (tintMode == 6.0) {",
  "        color = vec3(",
  "            outTint.b < 0.5 ? 2.0 * outTint.b * unpremultTexture.r : 1.0 - 2.0 * (1.0 - outTint.b) * (1.0 - unpremultTexture.r),",
  "            outTint.g < 0.5 ? 2.0 * outTint.g * unpremultTexture.g : 1.0 - 2.0 * (1.0 - outTint.g) * (1.0 - unpremultTexture.g),",
  "            outTint.r < 0.5 ? 2.0 * outTint.r * unpremultTexture.b : 1.0 - 2.0 * (1.0 - outTint.r) * (1.0 - unpremultTexture.b)",
  "        );",
  "    }",
  "    else if (tintMode == 7.0) {",
  "        color = (1.0 - color) * outTintEffect.bgr + outTint.bgr * color;",
  "    }",
  "    return vec4(color * alpha, alpha);",
  "}"
].join("\n");

function patchSafeApplyTint(scene: Phaser.Scene): void {
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const targetNodes = [
    "BatchHandlerQuad",
    "BatchHandlerQuadSingle",
    "BatchHandlerStrip",
    "BatchHandlerTileSprite"
  ];
  for (const nodeName of targetNodes) {
    const node = renderer.renderNodes.getNode(nodeName);
    if (!node || !("programManager" in node)) continue;
    const pm = (node as Phaser.Renderer.WebGL.RenderNodes.BatchHandler).programManager;
    const existing = pm?.getAddition("Tint");
    if (!existing) continue;
    pm.replaceAddition("Tint", {
      name: "Tint",
      additions: {
        fragmentHeader: SAFE_APPLY_TINT_GLSL,
        fragmentProcess: "fragColor = applyTint(fragColor);"
      },
      tags: ["TINT"],
      disable: Boolean(existing.disable)
    });
    pm.programs = {};
    pm.currentProgramKey = null;
  }
}

export class BootScene extends Phaser.Scene {
  private onProgress?: (percent: number, label: string) => void;

  constructor() {
    super({ key: "BootScene" });
  }

  setProgressHandler(handler: (percent: number, label: string) => void): void {
    this.onProgress = handler;
  }

  create(): void {
    this.onProgress?.(8, "ĐANG NẠP FONT...");
    patchSafeApplyTint(this);
    void loadGameFonts()
      .then(() => {
        this.onProgress?.(18, "ĐANG TẠO ĐỒ HỌA...");
        return generateGameTexturesAsync(this, (ratio) => {
          this.onProgress?.(18 + Math.round(ratio * 67), "ĐANG TẠO ĐỒ HỌA...");
        });
      })
      .then(() => {
        if (!this.scene.isActive("BootScene")) return;
        this.onProgress?.(88, "ĐANG KHỞI TẠO CHIẾN TRƯỜNG...");
        this.scene.start("GameScene");
      });
  }
}
