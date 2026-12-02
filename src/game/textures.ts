import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import { ENEMY_SHAPES, ENEMY_SPECS } from "../data/enemies";
import type { EnemyShape, ExpOrbSize } from "../types";
import { drawEnemyShape } from "./enemyShape";
import { drawShipShape } from "./shipShape";

export const PLAYER_TEXTURE_KEY = "ship_player";
export const BULLET_TEXTURE_KEY = "bullet_player";
// Hiệu ứng nổ, trúng đạn, tàu & đạn (Juice-1).
export const FX_FIREBALL_TEXTURE_KEY = "fx_fireball";
export const FX_RING_TEXTURE_KEY = "fx_ring";
export const FX_SCREEN_FLASH_TEXTURE_KEY = "fx_screen_flash";
export const FX_SPARK_TEXTURE_KEY = "fx_spark";
export const FX_THRUSTER_TEXTURE_KEY = "fx_thruster";
export const FX_MUZZLE_TEXTURE_KEY = "fx_muzzle";
export const FX_LOW_HP_TEXTURE_KEY = "fx_low_hp";

export function enemyTextureKey(shape: EnemyShape, hit = false): string {
  return hit ? `enemy_${shape}_hit` : `enemy_${shape}`;
}

// Bản cảnh báo telegraph (đổi màu + glow viền), nhấp nháy xen kẽ với bản thường.
export function enemyWarnTextureKey(shape: EnemyShape): string {
  return `enemy_${shape}_warn`;
}

// Hạt EXP 3 cỡ (GĐ4, §8.1): small = cyan, medium = thoi vàng neon, large = đa giác tím/đỏ.
export function expOrbTextureKey(size: ExpOrbSize): string {
  return `exp_orb_${size}`;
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
  // 1. Phi thuyền người chơi (giáp phân mảng Nova Drift + lõi trắng, lửa đẩy vẽ tách bằng sprite động)
  const player = GAME_CONFIG.PLAYER;
  const playerPad = player.TEXTURE_PAD;
  createCanvasTexture(
    scene,
    PLAYER_TEXTURE_KEY,
    player.WIDTH + playerPad * 2,
    player.HEIGHT + playerPad * 2,
    (ctx) => {
      ctx.translate(playerPad, playerPad);
      ctx.scale(player.SCALE, player.SCALE);
      drawShipShape(ctx, 0, 0, player.BASE_WIDTH, player.BASE_HEIGHT);
    }
  );

  // 2. Đạn người chơi (đầu năng lượng lõi trắng + hào quang cyan + đuôi vệt mờ dần phía sau)
  const b = GAME_CONFIG.BULLET;
  const bTexW = b.WIDTH + b.TEXTURE_PAD_X * 2;
  const bTexH = b.TEXTURE_PAD_TOP + b.HEIGHT + b.TRAIL_LEN;
  const bCx = bTexW / 2;
  const bTop = b.TEXTURE_PAD_TOP;
  createCanvasTexture(scene, BULLET_TEXTURE_KEY, bTexW, bTexH, (ctx) => {
    ctx.save();
    // Đuôi vệt mờ dần
    const tailGrad = ctx.createLinearGradient(bCx, bTop + b.HEIGHT * 0.4, bCx, bTexH);
    tailGrad.addColorStop(0, "rgba(56, 189, 248, 0.85)");
    tailGrad.addColorStop(0.45, "rgba(34, 211, 238, 0.35)");
    tailGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(bCx - b.WIDTH * 0.45, bTop + b.HEIGHT * 0.45);
    ctx.lineTo(bCx + b.WIDTH * 0.45, bTop + b.HEIGHT * 0.45);
    ctx.lineTo(bCx + 1.2, bTexH);
    ctx.lineTo(bCx - 1.2, bTexH);
    ctx.closePath();
    ctx.fill();

    // Đầu đạn mũi nhọn cyan có glow + lõi trắng rực (bắt Bloom)
    ctx.fillStyle = "#22d3ee";
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(bCx, bTop);
    ctx.lineTo(bCx + b.WIDTH / 2 + 1, bTop + b.HEIGHT * 0.52);
    ctx.lineTo(bCx + b.WIDTH * 0.32, bTop + b.HEIGHT);
    ctx.lineTo(bCx - b.WIDTH * 0.32, bTop + b.HEIGHT);
    ctx.lineTo(bCx - b.WIDTH / 2 - 1, bTop + b.HEIGHT * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(bCx, bTop + 2);
    ctx.lineTo(bCx + b.WIDTH * 0.3, bTop + b.HEIGHT * 0.52);
    ctx.lineTo(bCx, bTop + b.HEIGHT * 0.9);
    ctx.lineTo(bCx - b.WIDTH * 0.3, bTop + b.HEIGHT * 0.52);
    ctx.closePath();
    ctx.fill();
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

  // 5. Đạn địch (hào quang neon + vòng sáng + lõi trắng rực kiểu Nova Drift)
  const drawEnemyBullet = (key: string, color: string, radius: number) => {
    const size = radius * 2 + 16;
    const c = size / 2;
    createCanvasTexture(scene, key, size, size, (ctx) => {
      ctx.save();
      const halo = ctx.createRadialGradient(c, c, radius * 0.3, c, c, c);
      halo.addColorStop(0, color);
      halo.addColorStop(0.55, color + "88");
      halo.addColorStop(1, color + "00");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.arc(c, c, Math.max(3, radius * 0.52), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  };
  drawEnemyBullet("ebullet_pink", "#fb7185", 7);
  drawEnemyBullet("ebullet_orange", "#f97316", 9);

  // 6. Boss (giáp đa giác phân mảng phong cách Nova Drift: thân tối, khe năng lượng, pháo cánh và lõi trắng).
  // Bản nháy (flashStrength > 0) phủ trắng lên phần đã vẽ để chớp sáng rõ khi trúng đạn.
  const boss = GAME_CONFIG.BOSS;
  const bossW = boss.BASE_WIDTH;
  const bossH = boss.BASE_HEIGHT;
  const drawBoss = (key: string, outer: string, inner: string, core: string, flashStrength = 0) => {
    createCanvasTexture(scene, key, boss.WIDTH, boss.HEIGHT, (ctx) => {
      ctx.scale(boss.SCALE, boss.SCALE);
      const cx = bossW / 2;
      const cy = bossH / 2;

      const traceWing = (side: -1 | 1) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * 34, 18);
        ctx.lineTo(cx + side * (bossW / 2 - 2), 30);
        ctx.lineTo(cx + side * (bossW / 2 - 14), bossH - 18);
        ctx.lineTo(cx + side * 42, bossH - 10);
        ctx.lineTo(cx + side * 38, 36);
        ctx.closePath();
      };

      // Hai khối cánh ngoài
      for (const side of [-1, 1] as const) {
        traceWing(side);
        ctx.fillStyle = "#090617";
        ctx.fill();
        ctx.save();
        ctx.lineWidth = 2.6;
        ctx.lineJoin = "round";
        ctx.strokeStyle = outer;
        ctx.shadowColor = outer;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();

        // Khe sáng trong cánh
        ctx.strokeStyle = inner;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + side * 44, 34);
        ctx.lineTo(cx + side * (bossW / 2 - 18), 40);
        ctx.lineTo(cx + side * (bossW / 2 - 22), bossH - 24);
        ctx.stroke();
      }

      // Thân trung tâm tách khe
      ctx.beginPath();
      ctx.moveTo(cx - 34, 8);
      ctx.lineTo(cx + 34, 8);
      ctx.lineTo(cx + 42, bossH - 22);
      ctx.lineTo(cx, bossH - 2);
      ctx.lineTo(cx - 42, bossH - 22);
      ctx.closePath();
      const bodyGrad = ctx.createLinearGradient(0, 8, 0, bossH - 2);
      bodyGrad.addColorStop(0, "#170b33");
      bodyGrad.addColorStop(1, "#070312");
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      ctx.save();
      ctx.lineWidth = 2.8;
      ctx.lineJoin = "round";
      ctx.strokeStyle = inner;
      ctx.shadowColor = inner;
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.restore();

      // Hai nòng pháo khớp cannonInset = 32
      for (const px of [26, bossW - 38]) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(px, bossH - 30, 12, 24);
        ctx.strokeStyle = inner;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(px, bossH - 30, 12, 24);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px + 3, bossH - 10, 6, 4);
      }

      // Lò phản ứng trung tâm (hào quang + lõi trắng gắt)
      ctx.save();
      ctx.fillStyle = core;
      ctx.shadowColor = core;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 8, 0, Math.PI * 2);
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
  drawBoss("boss_normal", "#a855f7", "#d8b4fe", "#38bdf8");
  drawBoss("boss_enraged", "#ef4444", "#fca5a5", "#fde047");
  drawBoss("boss_flash", "#a855f7", "#d8b4fe", "#38bdf8", boss.HIT_FLASH_STRENGTH);
  drawBoss("boss_enraged_flash", "#ef4444", "#fca5a5", "#fde047", boss.HIT_FLASH_STRENGTH);

  // 7. Hạt nổ (tròn cho tro/nổ tàu + hình thoi nhọn cho tia lửa Nova Drift) & ngôi sao nền
  createCanvasTexture(scene, "particle_dot", 8, 8, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4, 4, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvasTexture(scene, FX_SPARK_TEXTURE_KEY, 24, 8, (ctx) => {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 2;
    ctx.beginPath();
    ctx.moveTo(22, 4);
    ctx.lineTo(10, 1.5);
    ctx.lineTo(2, 4);
    ctx.lineTo(10, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // 8. Hiệu ứng nổ & trúng đạn (Juice-1): cầu lửa cam vàng, vòng sóng xung kích trắng (tô bằng tint), chớp trắng phủ màn.
  const death = GAME_CONFIG.JUICE.DEATH;
  const fireballPx = death.FIREBALL.TEXTURE_PX;
  const fireballR = fireballPx / 2;
  createCanvasTexture(scene, FX_FIREBALL_TEXTURE_KEY, fireballPx, fireballPx, (ctx) => {
    const grad = ctx.createRadialGradient(fireballR, fireballR, 0, fireballR, fireballR, fireballR);
    grad.addColorStop(0, "rgba(255, 253, 224, 1)");
    grad.addColorStop(0.25, "rgba(253, 224, 71, 0.95)");
    grad.addColorStop(0.5, "rgba(249, 115, 22, 0.85)");
    grad.addColorStop(0.7, "rgba(234, 88, 12, 0.35)");
    grad.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fireballPx, fireballPx);
  });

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

  createCanvasTexture(scene, FX_SCREEN_FLASH_TEXTURE_KEY, 4, 4, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 4, 4);
  });

  // Lửa đẩy động phía sau tàu (J1c): lõi trắng -> cyan/xanh nhạt, đầu gắn vào đuôi tàu (origin y = 0).
  const thr = GAME_CONFIG.JUICE.THRUSTER;
  createCanvasTexture(scene, FX_THRUSTER_TEXTURE_KEY, thr.WIDTH_PX, thr.HEIGHT_PX, (ctx) => {
    const cx = thr.WIDTH_PX / 2;
    const outerGrad = ctx.createLinearGradient(cx, 0, cx, thr.HEIGHT_PX);
    outerGrad.addColorStop(0, "rgba(103, 232, 249, 0.95)");
    outerGrad.addColorStop(0.45, "rgba(56, 189, 248, 0.55)");
    outerGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(cx - thr.WIDTH_PX * 0.42, 0);
    ctx.lineTo(cx + thr.WIDTH_PX * 0.42, 0);
    ctx.lineTo(cx, thr.HEIGHT_PX);
    ctx.closePath();
    ctx.fill();

    const coreGrad = ctx.createLinearGradient(cx, 0, cx, thr.HEIGHT_PX * 0.68);
    coreGrad.addColorStop(0, "rgba(255, 255, 255, 1)");
    coreGrad.addColorStop(0.6, "rgba(224, 242, 254, 0.7)");
    coreGrad.addColorStop(1, "rgba(224, 242, 254, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(cx - thr.WIDTH_PX * 0.22, 0);
    ctx.lineTo(cx + thr.WIDTH_PX * 0.22, 0);
    ctx.lineTo(cx, thr.HEIGHT_PX * 0.68);
    ctx.closePath();
    ctx.fill();
  });

  // Ánh lóe nòng súng (J1c): chớp sao 4 cánh trắng -> cyan.
  const muzPx = GAME_CONFIG.JUICE.MUZZLE.SIZE_PX;
  const muzR = muzPx / 2;
  createCanvasTexture(scene, FX_MUZZLE_TEXTURE_KEY, muzPx, muzPx, (ctx) => {
    const glow = ctx.createRadialGradient(muzR, muzR, 0, muzR, muzR, muzR);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.35, "rgba(103, 232, 249, 0.85)");
    glow.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, muzPx, muzPx);

    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.beginPath();
    ctx.moveTo(muzR, 1);
    ctx.lineTo(muzR + 3, muzR - 3);
    ctx.lineTo(muzPx - 1, muzR);
    ctx.lineTo(muzR + 3, muzR + 3);
    ctx.lineTo(muzR, muzPx - 1);
    ctx.lineTo(muzR - 3, muzR + 3);
    ctx.lineTo(1, muzR);
    ctx.lineTo(muzR - 3, muzR - 3);
    ctx.closePath();
    ctx.fill();
  });

  // Viền đỏ cảnh báo khi HP thấp (J1c): trong suốt ở giữa, đỏ mờ ở bốn cạnh.
  const lowPx = GAME_CONFIG.JUICE.LOW_HP.VIGNETTE_TEX_PX;
  const lowHalf = lowPx / 2;
  createCanvasTexture(scene, FX_LOW_HP_TEXTURE_KEY, lowPx, lowPx, (ctx) => {
    const grad = ctx.createRadialGradient(lowHalf, lowHalf, lowHalf * 0.45, lowHalf, lowHalf, lowHalf * 1.15);
    grad.addColorStop(0, "rgba(220, 38, 38, 0)");
    grad.addColorStop(0.6, "rgba(220, 38, 38, 0.25)");
    grad.addColorStop(1, "rgba(220, 38, 38, 1)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, lowPx, lowPx);
  });

  createCanvasTexture(scene, "bg_star", 4, 4, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 4, 4);
  });

  // 9. Texture tinh vân phong cách Nova Drift (tím, hồng đậm, chàm sâu) cache sẵn trên GPU
  createCanvasTexture(scene, "bg_band_cloud", 220, 220, (ctx) => {
    const grad = ctx.createRadialGradient(110, 110, 12, 110, 110, 110);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 0.35)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 220, 220);
  });

  const nebulaPalettes: Array<[string, string]> = [
    ["147, 51, 234", "59, 7, 100"],
    ["219, 39, 119", "88, 28, 135"],
    ["79, 70, 229", "30, 27, 75"],
    ["14, 116, 144", "49, 46, 129"]
  ];
  nebulaPalettes.forEach(([c1, c2], idx) => {
    createCanvasTexture(scene, `bg_nebula_${idx}`, 256, 256, (ctx) => {
      const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
      grad.addColorStop(0, `rgba(${c1}, 1)`);
      grad.addColorStop(0.45, `rgba(${c2}, 0.55)`);
      grad.addColorStop(1, "rgba(2, 1, 9, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    });
  });

  // 10. 6 mẫu hành tinh tối ngược sáng (rim light) giống Nova Drift
  type PlanetSpec = { ringed: boolean; rim: string; glow: string; ring: string };

  const planetSpecs: PlanetSpec[] = [
    { ringed: true, rim: "#e879f9", glow: "#a855f7", ring: "rgba(217, 70, 239, 0.45)" },
    { ringed: true, rim: "#38bdf8", glow: "#0284c7", ring: "rgba(56, 189, 248, 0.38)" },
    { ringed: false, rim: "#c084fc", glow: "#7e22ce", ring: "" },
    { ringed: false, rim: "#2dd4bf", glow: "#0f766e", ring: "" },
    { ringed: false, rim: "#f472b6", glow: "#be185d", ring: "" },
    { ringed: false, rim: "#818cf8", glow: "#4338ca", ring: "" }
  ];

  planetSpecs.forEach((style, idx) => {
    const texSize = 200;
    const radius = 50;
    createCanvasTexture(scene, `bg_planet_${idx}`, texSize, texSize, (ctx) => {
      ctx.save();
      ctx.translate(texSize / 2, texSize / 2);

      if (style.ringed) {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.85, radius * 0.4, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      // Khối hành tinh tối đen + viền sáng trăng khuyết ở góc trên trái
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "#04020d";
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      const rimGrad = ctx.createRadialGradient(
        -radius * 0.45,
        -radius * 0.45,
        radius * 0.55,
        -radius * 0.1,
        -radius * 0.1,
        radius * 1.15
      );
      rimGrad.addColorStop(0, "rgba(4, 2, 13, 0)");
      rimGrad.addColorStop(0.72, style.glow + "55");
      rimGrad.addColorStop(0.95, style.rim);
      rimGrad.addColorStop(1, "#ffffff");
      ctx.fillStyle = rimGrad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      // Vòng sáng mỏng ngoài mép trăng khuyết
      ctx.save();
      ctx.strokeStyle = style.rim;
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, Math.PI * 0.9, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();

      if (style.ringed) {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.85, radius * 0.4, 0, 0, Math.PI);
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

  // 12. Hạt EXP phong cách Nova Drift (lõi trắng nóng + viền neon rực)
  // Small: chấm sáng cyan (#22d3ee)
  createCanvasTexture(scene, expOrbTextureKey("small"), 24, 24, (ctx) => {
    const c = 12;
    const halo = ctx.createRadialGradient(c, c, 1, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    halo.addColorStop(0.32, "rgba(34, 211, 238, 0.85)");
    halo.addColorStop(0.65, "rgba(34, 211, 238, 0.25)");
    halo.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 24, 24);

    ctx.save();
    ctx.strokeStyle = "#22d3ee";
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 5;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(c, c, 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(c, c, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Medium: thoi vàng neon (#facc15)
  createCanvasTexture(scene, expOrbTextureKey("medium"), 34, 34, (ctx) => {
    const c = 17;
    const r = 9.5;
    const halo = ctx.createRadialGradient(c, c, 1, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.8)");
    halo.addColorStop(0.4, "rgba(250, 204, 21, 0.55)");
    halo.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 34, 34);

    const traceDiamond = (radius: number) => {
      ctx.beginPath();
      ctx.moveTo(c, c - radius);
      ctx.lineTo(c + radius * 0.78, c);
      ctx.lineTo(c, c + radius);
      ctx.lineTo(c - radius * 0.78, c);
      ctx.closePath();
    };

    ctx.save();
    traceDiamond(r);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 6;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceDiamond(r * 0.48);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  });

  // Large: đa giác lục giác tím/đỏ (#c084fc / #fb7185)
  createCanvasTexture(scene, expOrbTextureKey("large"), 44, 44, (ctx) => {
    const c = 22;
    const r = 13;
    const halo = ctx.createRadialGradient(c, c, 2, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.75)");
    halo.addColorStop(0.4, "rgba(192, 132, 252, 0.55)");
    halo.addColorStop(0.7, "rgba(251, 113, 133, 0.25)");
    halo.addColorStop(1, "rgba(251, 113, 133, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 44, 44);

    const traceHex = (radius: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const px = c + Math.cos(angle) * radius;
        const py = c + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    ctx.save();
    traceHex(r);
    const fillGrad = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
    fillGrad.addColorStop(0, "rgba(192, 132, 252, 0.7)");
    fillGrad.addColorStop(1, "rgba(251, 113, 133, 0.7)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    const edgeGrad = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
    edgeGrad.addColorStop(0, "#c084fc");
    edgeGrad.addColorStop(1, "#fb7185");
    ctx.strokeStyle = edgeGrad;
    ctx.shadowColor = "#c084fc";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceHex(r * 0.45);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  });
}
