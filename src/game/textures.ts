import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import { ENEMY_SHAPES, ENEMY_SPECS } from "../data/enemies";
import type { EnemyShape } from "../types";
import { drawDebrisShape, drawEnemyShape } from "./enemyShape";
import { drawShipShape } from "./shipShape";

export const PLAYER_TEXTURE_KEY = "ship_player";
export const BULLET_TEXTURE_KEY = "bullet_player";
// Hiệu ứng khi quái chết (Juice-1): vòng sóng xung kích và chớp trắng.
export const FX_RING_TEXTURE_KEY = "fx_ring";
export const FX_FLASH_TEXTURE_KEY = "fx_flash";

export function enemyTextureKey(shape: EnemyShape, hit = false): string {
  return hit ? `enemy_${shape}_hit` : `enemy_${shape}`;
}

// Mảnh vỡ khi quái chết: hình quái thu nhỏ, mỗi hình một texture.
export function debrisTextureKey(shape: EnemyShape): string {
  return `debris_${shape}`;
}

// Bản cảnh báo telegraph (đổi màu + glow viền), nhấp nháy xen kẽ với bản thường.
export function enemyWarnTextureKey(shape: EnemyShape): string {
  return `enemy_${shape}_warn`;
}

const ENEMY_FILL = "rgba(2, 6, 23, 0.85)";

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  draw(ctx);
  tex.refresh();
}

export function generateGameTextures(scene: Phaser.Scene): void {
  // 1. Phi thuyền người chơi (một mẫu duy nhất; hệ thống chọn tàu sẽ thêm lại sau cùng)
  const player = GAME_CONFIG.PLAYER;
  createCanvasTexture(
    scene,
    PLAYER_TEXTURE_KEY,
    player.WIDTH,
    player.HEIGHT + Math.round(22 * player.SCALE),
    (ctx) => {
      // Các số đo trong drawShipShape tính theo kích cỡ gốc, nên scale cả canvas thay vì chỉ đổi w/h.
      ctx.scale(player.SCALE, player.SCALE);
      drawShipShape(ctx, 0, 0, player.BASE_WIDTH, player.BASE_HEIGHT, 16);
    }
  );

  // 2. Đạn người chơi
  const bw = GAME_CONFIG.BULLET.WIDTH;
  const bh = GAME_CONFIG.BULLET.HEIGHT;
  createCanvasTexture(scene, BULLET_TEXTURE_KEY, bw + 6, bh + 6, (ctx) => {
    ctx.save();
    ctx.fillStyle = "#38bdf8";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 5;
    ctx.fillRect(3, 3, bw, bh);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(4, 5, bw - 2, bh - 4);
    ctx.restore();
  });

  // 3. Quái (4 hình neon; mỗi hình có bản bình thường, bản nháy trắng khi trúng đạn và bản cảnh báo telegraph)
  const enemyPad = GAME_CONFIG.ENEMY.TEXTURE_PAD;
  for (const shape of ENEMY_SHAPES) {
    const { WIDTH, HEIGHT } = GAME_CONFIG.ENEMY.SIZE[shape];
    const texW = WIDTH + enemyPad * 2;
    const texH = HEIGHT + enemyPad * 2;
    const labelOffsetY = GAME_CONFIG.ENEMY.HP_LABEL_OFFSET_Y[shape];
    createCanvasTexture(scene, enemyTextureKey(shape), texW, texH, (ctx) => {
      drawEnemyShape(ctx, shape, WIDTH, HEIGHT, enemyPad, ENEMY_SPECS[shape].color, ENEMY_FILL, labelOffsetY);
    });
    createCanvasTexture(scene, enemyTextureKey(shape, true), texW, texH, (ctx) => {
      drawEnemyShape(
        ctx,
        shape,
        WIDTH,
        HEIGHT,
        enemyPad,
        ENEMY_SPECS[shape].color,
        ENEMY_FILL,
        labelOffsetY,
        GAME_CONFIG.ENEMY.HIT_FLASH_STRENGTH
      );
    });
    createCanvasTexture(scene, enemyWarnTextureKey(shape), texW, texH, (ctx) => {
      drawEnemyShape(
        ctx,
        shape,
        WIDTH,
        HEIGHT,
        enemyPad,
        GAME_CONFIG.ENEMY.BEHAVIOR.TELEGRAPH_COLOR,
        ENEMY_FILL,
        labelOffsetY,
        0,
        GAME_CONFIG.ENEMY.BEHAVIOR.TELEGRAPH_GLOW_BLUR
      );
    });
  }

  // 5. Đạn địch
  const drawEnemyBullet = (key: string, color: string, radius: number) => {
    const size = radius * 2 + 10;
    const c = size / 2;
    createCanvasTexture(scene, key, size, size, (ctx) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff1f2";
      ctx.beginPath();
      ctx.arc(c, c, Math.max(2.5, radius * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  };
  drawEnemyBullet("ebullet_pink", "#fb7185", 7);
  drawEnemyBullet("ebullet_orange", "#f97316", 9);

  // 6. Boss (thường, cuồng nộ và hai bản nháy tương ứng). Các số đo bên dưới tính theo kích cỡ gốc nên scale cả canvas.
  // Bản nháy (flashStrength > 0) vẽ y như bản gốc rồi phủ lớp trắng mờ chỉ lên phần đã vẽ, nên không trắng xóa.
  const boss = GAME_CONFIG.BOSS;
  const bossW = boss.BASE_WIDTH;
  const bossH = boss.BASE_HEIGHT;
  const drawBoss = (key: string, outer: string, inner: string, core: string, flashStrength = 0) => {
    createCanvasTexture(scene, key, boss.WIDTH, boss.HEIGHT, (ctx) => {
      ctx.scale(boss.SCALE, boss.SCALE);
      const cx = bossW / 2;
      const cy = bossH / 2;

      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(bossW, 26);
      ctx.lineTo(bossW - 20, bossH - 18);
      ctx.lineTo(cx, bossH);
      ctx.lineTo(20, bossH - 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.moveTo(cx - 38, 9);
      ctx.lineTo(cx + 38, 9);
      ctx.lineTo(cx + 50, bossH - 24);
      ctx.lineTo(cx, bossH - 3);
      ctx.lineTo(cx - 50, bossH - 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(26, bossH - 28, 12, 24);
      ctx.fillRect(bossW - 38, bossH - 28, 12, 24);

      ctx.save();
      ctx.fillStyle = core;
      ctx.shadowColor = core;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (flashStrength > 0) {
        // source-atop: chỉ tô lên pixel đã có, không tràn ra nền trong suốt quanh Boss.
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = `rgba(255, 255, 255, ${flashStrength})`;
        ctx.fillRect(0, 0, boss.WIDTH, boss.HEIGHT);
        ctx.restore();
      }
    });
  };
  drawBoss("boss_normal", "#7e22ce", "#a855f7", "#38bdf8");
  drawBoss("boss_enraged", "#991b1b", "#ef4444", "#fde047");
  drawBoss("boss_flash", "#7e22ce", "#a855f7", "#38bdf8", boss.HIT_FLASH_STRENGTH);
  drawBoss("boss_enraged_flash", "#991b1b", "#ef4444", "#fde047", boss.HIT_FLASH_STRENGTH);

  // 7. Hạt nổ & ngôi sao nền
  createCanvasTexture(scene, "particle_dot", 8, 8, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4, 4, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // 8. Hiệu ứng khi quái chết (Juice-1): mảnh vỡ 4 hình, vòng sóng, chớp trắng (tất cả màu trắng, tô bằng tint).
  const death = GAME_CONFIG.JUICE.DEATH;
  for (const shape of ENEMY_SHAPES) {
    createCanvasTexture(
      scene,
      debrisTextureKey(shape),
      death.DEBRIS.TEXTURE_PX,
      death.DEBRIS.TEXTURE_PX,
      (ctx) => drawDebrisShape(ctx, shape, death.DEBRIS.TEXTURE_PX, death.DEBRIS.SHAPE_PX)
    );
  }

  // Vòng mảnh có glow; bán kính vẽ 0,8125 nửa texture để glow không bị cắt ở mép.
  const ringPx = death.SHOCKWAVE.TEXTURE_PX;
  createCanvasTexture(scene, FX_RING_TEXTURE_KEY, ringPx, ringPx, (ctx) => {
    ctx.strokeStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = ringPx * 0.0625;
    ctx.lineWidth = ringPx * 0.04;
    ctx.beginPath();
    ctx.arc(ringPx / 2, ringPx / 2, ringPx * 0.4063, 0, Math.PI * 2);
    ctx.stroke();
  });

  const flashPx = death.FLASH.TEXTURE_PX;
  createCanvasTexture(scene, FX_FLASH_TEXTURE_KEY, flashPx, flashPx, (ctx) => {
    const grad = ctx.createRadialGradient(flashPx / 2, flashPx / 2, 0, flashPx / 2, flashPx / 2, flashPx / 2);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.35, "rgba(255, 255, 255, 0.55)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, flashPx, flashPx);
  });

  createCanvasTexture(scene, "bg_star", 4, 4, (ctx) => {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 0, 4, 4);
  });

  // 9. Texture tinh vân cache sẵn trên GPU (không vẽ gradient mỗi frame)
  createCanvasTexture(scene, "bg_band_cloud", 220, 220, (ctx) => {
    const grad = ctx.createRadialGradient(110, 110, 12, 110, 110, 110);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 0.35)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 220, 220);
  });

  const nebulaPalettes: Array<[string, string]> = [
    ["56, 189, 248", "99, 102, 241"],
    ["168, 85, 247", "59, 130, 246"],
    ["20, 184, 166", "129, 140, 248"],
    ["236, 72, 153", "99, 102, 241"]
  ];
  nebulaPalettes.forEach(([c1, c2], idx) => {
    createCanvasTexture(scene, `bg_nebula_${idx}`, 256, 256, (ctx) => {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, `rgba(${c1}, 1)`);
      grad.addColorStop(0.5, `rgba(${c2}, 0.55)`);
      grad.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    });
  });

  // 10. 6 mẫu hành tinh cache sẵn
  type PlanetSpec =
    | { kind: "ringed"; base: string; shade: string; rim: string; ring: string }
    | { kind: "gas" | "warm"; base: string; shade: string; rim: string; band: string }
    | { kind: "rocky"; base: string; shade: string; rim: string; crater: string };

  const planetSpecs: PlanetSpec[] = [
    { kind: "ringed", base: "#38bdf8", shade: "#0c4a6e", rim: "#7dd3fc", ring: "rgba(186, 230, 253, 0.45)" },
    { kind: "ringed", base: "#f472b6", shade: "#831843", rim: "#fbcfe8", ring: "rgba(251, 207, 232, 0.38)" },
    { kind: "gas", base: "#c084fc", shade: "#4c1d95", rim: "#e9d5ff", band: "rgba(243, 232, 255, 0.22)" },
    { kind: "gas", base: "#2dd4bf", shade: "#134e4a", rim: "#99f6e4", band: "rgba(204, 251, 241, 0.2)" },
    { kind: "rocky", base: "#94a3b8", shade: "#1e293b", rim: "#cbd5e1", crater: "rgba(15, 23, 42, 0.32)" },
    { kind: "warm", base: "#fb923c", shade: "#7c2d12", rim: "#fed7aa", band: "rgba(254, 215, 170, 0.2)" }
  ];

  planetSpecs.forEach((style, idx) => {
    const texSize = 200;
    const radius = 50;
    createCanvasTexture(scene, `bg_planet_${idx}`, texSize, texSize, (ctx) => {
      ctx.save();
      ctx.translate(texSize / 2, texSize / 2);

      if (style.kind === "ringed") {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.85, radius * 0.42, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      const sphereGrad = ctx.createRadialGradient(
        -radius * 0.32,
        -radius * 0.32,
        radius * 0.1,
        0,
        0,
        radius * 1.15
      );
      sphereGrad.addColorStop(0, style.rim);
      sphereGrad.addColorStop(0.42, style.base);
      sphereGrad.addColorStop(1, style.shade);
      ctx.fillStyle = sphereGrad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      if (style.kind === "gas" || style.kind === "warm") {
        ctx.fillStyle = style.band;
        ctx.fillRect(-radius, -radius * 0.42, radius * 2, radius * 0.18);
        ctx.fillRect(-radius, radius * 0.08, radius * 2, radius * 0.14);
      } else if (style.kind === "rocky") {
        ctx.fillStyle = style.crater;
        ctx.beginPath();
        ctx.arc(-radius * 0.25, -radius * 0.15, radius * 0.16, 0, Math.PI * 2);
        ctx.arc(radius * 0.28, radius * 0.22, radius * 0.22, 0, Math.PI * 2);
        ctx.arc(radius * 0.1, -radius * 0.38, radius * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (style.kind === "ringed") {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.85, radius * 0.42, 0, 0, Math.PI);
        ctx.stroke();
      }

      ctx.restore();
    });
  });

  // 11. Vệt sao băng cache sẵn
  createCanvasTexture(scene, "bg_shooting_star", 96, 6, (ctx) => {
    const grad = ctx.createLinearGradient(96, 3, 0, 3);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.35, "rgba(56, 189, 248, 0.65)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 2, 96, 2);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(94, 3, 1.5, 0, Math.PI * 2);
    ctx.fill();
  });
}
