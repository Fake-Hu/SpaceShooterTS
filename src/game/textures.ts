import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import { ENEMY_SHAPES, ENEMY_SPECS } from "../data/enemies";
import { DEFAULT_SHIP_ID, SHIP_IDS } from "../data/ships";
import type { EnemyShape, EnemyTier, ExpOrbSize, PowerUpKind, ShipId } from "../types";
import { drawEnemyShape } from "./enemyShape";
import { drawShipShape } from "./shipShape";

export function playerTextureKey(shipId: ShipId = DEFAULT_SHIP_ID): string {
  return `ship_player_${shipId}`;
}
export const PLAYER_TEXTURE_KEY = playerTextureKey(DEFAULT_SHIP_ID);
export const BULLET_TEXTURE_KEY = "bullet_player";
export const BULLET_WOLFRAM_TEXTURE_KEY = "bullet_wolfram";
export const BULLET_SMG_TEXTURE_KEY = "bullet_smg";
export const BULLET_HOMING_TEXTURE_KEY = "bullet_homing";
export const BULLET_DETONATOR_TEXTURE_KEY = "bullet_detonator";
export const BULLET_SCATTER_TEXTURE_KEY = "bullet_scatter";
export const BULLET_RAPID_TEXTURE_KEY = "bullet_rapid";
// Hiệu ứng nổ, trúng đạn, tàu & đạn (Juice-1).
export const FX_FIREBALL_TEXTURE_KEY = "fx_fireball";
export const FX_RING_TEXTURE_KEY = "fx_ring";
export const FX_SCREEN_FLASH_TEXTURE_KEY = "fx_screen_flash";
export const FX_SPARK_TEXTURE_KEY = "fx_spark";
export const FX_SHARD_TEXTURE_KEY = "fx_shard";
export const FX_DISPLACEMENT_MAP_KEY = "fx_displacement_map";
export const FX_THRUSTER_TEXTURE_KEY = "fx_thruster";
export const FX_MUZZLE_TEXTURE_KEY = "fx_muzzle";
export const FX_LOW_HP_TEXTURE_KEY = "fx_low_hp";
// Texture kỹ năng (GĐ5).
export const SKILL_FIRE_BOMB_TEXTURE_KEY = "skill_fire_bomb";
export const SKILL_FIRE_BOMB_CORROSIVE_KEY = "skill_fire_bomb_corrosive";
export const SKILL_FIRE_BOMB_THERMO_KEY = "skill_fire_bomb_thermo";
export const SKILL_FIRE_BOMB_FW_PINK_KEY = "skill_fire_bomb_fw_pink";
export const SKILL_FIRE_BOMB_FW_GOLD_KEY = "skill_fire_bomb_fw_gold";
export const SKILL_FIRE_BOMB_FW_CYAN_KEY = "skill_fire_bomb_fw_cyan";
export const SKILL_GAS_CLOUD_TEXTURE_KEY = "skill_gas_cloud";
export const SKILL_WINGMAN_TEXTURE_KEY = "skill_wingman_drone";
export const SKILL_WINGMAN_LEGION_TEXTURE_KEY = "skill_wingman_drone_legion";
export const SKILL_WINGMAN_SWARM_TEXTURE_KEY = "skill_wingman_drone_swarm";
export const SKILL_WINGMAN_FUSION_TEXTURE_KEY = "skill_wingman_drone_fusion";
export const SKILL_WINGMAN_BULLET_TEXTURE_KEY = "skill_wingman_bullet";
export const SKILL_WINGMAN_BULLET_LEGION_KEY = "skill_wingman_bullet_legion";
export const SKILL_WINGMAN_BULLET_FUSION_KEY = "skill_wingman_bullet_fusion";
export const SKILL_ENERGY_ORB_TEXTURE_KEY = "skill_energy_orb";
export const SKILL_ENERGY_ORB_MAGNETIC_KEY = "skill_energy_orb_magnetic";
export const SKILL_ENERGY_ORB_FLARE_KEY = "skill_energy_orb_flare";
export const SKILL_ENERGY_ORB_CHARGED_KEY = "skill_energy_orb_charged";
export const SKILL_ARTILLERY_RETICLE_KEY = "skill_artillery_reticle";
export const SKILL_ARTILLERY_MISSILE_KEY = "skill_artillery_missile";
export const SKILL_ARTILLERY_NAPALM_KEY = "skill_artillery_napalm";
export const SKILL_ARTILLERY_FIRE_ZONE_KEY = "skill_artillery_fire_zone";
export const SKILL_ZONE_WISP_KEY = "skill_zone_wisp";
export const SKILL_FLASH_STAR_KEY = "skill_flash_star";
export const SKILL_FLASH_AURA_KEY = "skill_flash_aura";
export const SKILL_FLASH_SPLATTER_KEY = "skill_flash_splatter";
export const SKILL_CELESTIAL_METEOR_KEY = "skill_celestial_meteor";
export const SKILL_CELESTIAL_PETAL_KEY = "skill_celestial_petal";
export const SKILL_CELESTIAL_FLARE_KEY = "skill_celestial_flare";
export const SKILL_CELESTIAL_NEBULA_BURST_KEY = "skill_celestial_nebula_burst";
export const SKILL_CELESTIAL_FROST_BURST_KEY = "skill_celestial_frost_burst";
export const SKILL_CELESTIAL_PETAL_BURST_KEY = "skill_celestial_petal_burst";
export const SKILL_CELESTIAL_SPARK_KEY = "skill_celestial_spark";
export const SKILL_HEAT_WAVE_KEY = "skill_heat_wave";
export const SKILL_HEAT_WAVE_CREST_KEY = "skill_heat_wave_crest";
export const SKILL_HEAT_FROST_STRIP_KEY = "skill_heat_frost_strip";
export const SKILL_FLAME_TONGUE_A_KEY = "skill_flame_tongue_a";
export const SKILL_FLAME_TONGUE_B_KEY = "skill_flame_tongue_b";
export const SKILL_FLAME_EMBER_KEY = "skill_flame_ember";
export const SKILL_FLAME_MUZZLE_KEY = "skill_flame_muzzle";
export const SKILL_SATELLITE_ORB_KEY = "skill_satellite_orb";
export const SKILL_SATELLITE_ANTIGRAV_KEY = "skill_satellite_antigrav";
export const SKILL_SATELLITE_ROCK_KEY = "skill_satellite_rock";
export const SKILL_SATELLITE_NOVA_KEY = "skill_satellite_nova";
export const SKILL_EM_FIELD_RING_KEY = "skill_em_field_ring";
export const SKILL_EM_FIELD_SURGE_KEY = "skill_em_field_surge";
export const SKILL_EM_FIELD_EMP_KEY = "skill_em_field_emp";
export const SKILL_EM_FIELD_MONARCH_KEY = "skill_em_field_monarch";
export const SKILL_VOID_RIFT_KEY = "skill_void_rift";
export const SKILL_VOID_RIFT_COLLAPSE_KEY = "skill_void_rift_collapse";
export const SKILL_VOID_RIFT_DEVOUR_KEY = "skill_void_rift_devour";
export const SKILL_VOID_RIFT_FRACTURE_KEY = "skill_void_rift_fracture";

export function enemyTextureKey(shape: EnemyShape, tier: EnemyTier = "normal", hit = false): string {
  const tierSuffix = tier === "elite" ? "_elite" : tier === "super" ? "_super" : "";
  return hit ? `enemy_${shape}${tierSuffix}_hit` : `enemy_${shape}${tierSuffix}`;
}

// Bản cảnh báo telegraph (đổi màu + glow viền), nhấp nháy xen kẽ với bản thường.
export function enemyWarnTextureKey(shape: EnemyShape, tier: EnemyTier = "normal"): string {
  const tierSuffix = tier === "elite" ? "_elite" : tier === "super" ? "_super" : "";
  return `enemy_${shape}${tierSuffix}_warn`;
}

// Hạt EXP 3 cỡ (GĐ4, §8.1): small = cyan, medium = thoi vàng neon, large = đa giác tím/đỏ.
export function expOrbTextureKey(size: ExpOrbSize): string {
  return `exp_orb_${size}`;
}

export function powerUpTextureKey(kind: PowerUpKind): string {
  return `powerup_${kind}`;
}

const ENEMY_FILL = "rgba(2, 6, 23, 0.85)";

export const BITMAP_FONT_DAMAGE_KEY = "bmp_font_damage";
export const BITMAP_FONT_HP_KEY = "bmp_font_hp";

const BITMAP_FONT_CHARS = "0123456789.,kKMBT+- ";
const BITMAP_FONT_SUPERSAMPLE = 2;
const TEXTURE_SLICE_BUDGET_MS = 8;

type BitmapFontGlyph = Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & {
  xAdvance: number;
};

let textureBatchQueue: Array<() => void> | null = null;

function buildCanvasTexture(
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

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (textureBatchQueue) {
    textureBatchQueue.push(() => buildCanvasTexture(scene, key, width, height, draw));
    return;
  }
  buildCanvasTexture(scene, key, width, height, draw);
}

// Tạo BitmapFont động từ chính font CSS đã nạp để BitmapText vẽ số sát thương & HP quái không phải
// dựng lại Canvas 2D / upload texture lên GPU mỗi lần đổi số.
function createNumericBitmapFont(
  scene: Phaser.Scene,
  key: string,
  fontFamily: string,
  fontSizePx: number,
  strokeThickness: number
): void {
  if (scene.cache.bitmapFont.exists(key)) return;

  const scale = BITMAP_FONT_SUPERSAMPLE;
  const renderSize = Math.round(fontSizePx * scale);
  const strokeW = strokeThickness * scale;
  const pad = Math.ceil(strokeW) + 4;
  const gutter = 2;
  const fontCss = `bold ${renderSize}px ${fontFamily}`;

  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  if (!measureCtx) return;
  measureCtx.font = fontCss;

  const glyphMeta: Array<{ ch: string; code: number; advance: number; width: number }> = [];
  let totalWidth = 0;
  for (let i = 0; i < BITMAP_FONT_CHARS.length; i++) {
    const ch = BITMAP_FONT_CHARS[i];
    const measured = Math.ceil(measureCtx.measureText(ch).width);
    const advance = ch === " " ? Math.max(measured, Math.ceil(renderSize * 0.3)) : Math.max(1, measured);
    const width = advance + pad * 2;
    glyphMeta.push({ ch, code: ch.charCodeAt(0), advance, width });
    totalWidth += width + gutter;
  }

  const atlasW = Math.max(1, totalWidth);
  const atlasH = Math.ceil(renderSize * 1.45) + pad * 2;
  const tex = scene.textures.createCanvas(key, atlasW, atlasH);
  if (!tex) return;

  const ctx = tex.getContext();
  ctx.clearRect(0, 0, atlasW, atlasH);
  ctx.font = fontCss;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const chars: Record<number, BitmapFontGlyph> = {};
  const midY = atlasH / 2;
  let cursorX = 0;

  for (const g of glyphMeta) {
    if (g.ch !== " ") {
      if (strokeW > 0) {
        ctx.strokeStyle = "#020617";
        ctx.lineWidth = strokeW;
        ctx.strokeText(g.ch, cursorX + pad, midY);
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillText(g.ch, cursorX + pad, midY);
    }

    chars[g.code] = {
      x: cursorX,
      y: 0,
      width: g.width,
      height: atlasH,
      centerX: Math.floor(g.width / 2),
      centerY: Math.floor(atlasH / 2),
      xOffset: -pad,
      yOffset: 0,
      xAdvance: g.advance,
      data: {},
      kerning: {},
      u0: cursorX / atlasW,
      v0: 1,
      u1: (cursorX + g.width) / atlasW,
      v1: 0
    };
    cursorX += g.width + gutter;
  }

  tex.refresh();
  const data: Phaser.Types.GameObjects.BitmapText.BitmapFontData = {
    font: key,
    size: renderSize,
    lineHeight: atlasH,
    retroFont: false,
    chars
  };
  scene.cache.bitmapFont.add(key, { data, texture: key, frame: null, fromAtlas: false });
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

// Tạo toàn bộ texture theo từng lát ~8ms mỗi khung hình để không làm khựng main thread lúc mới vào game.
export async function generateGameTexturesAsync(
  scene: Phaser.Scene,
  onProgress?: (ratio: number) => void
): Promise<void> {
  const queue: Array<() => void> = [];
  textureBatchQueue = queue;
  try {
    generateGameTextures(scene);
    const dn = GAME_CONFIG.DAMAGE_NUMBER;
    queue.push(() =>
      createNumericBitmapFont(
        scene,
        BITMAP_FONT_DAMAGE_KEY,
        GAME_CONFIG.FONT.NUMBER,
        dn.FONT_PX,
        dn.STROKE_PX + 1
      )
    );
    queue.push(() =>
      createNumericBitmapFont(
        scene,
        BITMAP_FONT_HP_KEY,
        GAME_CONFIG.FONT.NUMBER_CONDENSED,
        GAME_CONFIG.ENEMY.HP_LABEL_FONT_PX,
        3
      )
    );
  } finally {
    textureBatchQueue = null;
  }

  let idx = 0;
  const total = queue.length;
  while (idx < total) {
    const sliceStart = performance.now();
    do {
      queue[idx++]();
    } while (idx < total && performance.now() - sliceStart < TEXTURE_SLICE_BUDGET_MS);
    if (idx < total) {
      onProgress?.(idx / total);
      await nextAnimationFrame();
    }
  }
  onProgress?.(1);
}

function generateGameTextures(scene: Phaser.Scene): void {
  // 1. 8 mẫu phi thuyền người chơi (giáp phân mảng Nova Drift + lõi trắng)
  const player = GAME_CONFIG.PLAYER;
  const playerPad = player.TEXTURE_PAD;
  for (const shipId of SHIP_IDS) {
    createCanvasTexture(
      scene,
      playerTextureKey(shipId),
      player.WIDTH + playerPad * 2,
      player.HEIGHT + playerPad * 2,
      (ctx) => {
        ctx.translate(playerPad, playerPad);
        ctx.scale(player.SCALE, player.SCALE);
        drawShipShape(ctx, 0, 0, player.BASE_WIDTH, player.BASE_HEIGHT, shipId);
      }
    );
  }

  // 2. Đạn người chơi (hào quang ADD rực sáng, cánh năng lượng, sợi lõi trắng nóng + đuôi plasma)
  const b = GAME_CONFIG.BULLET;
  const bTexW = b.WIDTH + b.TEXTURE_PAD_X * 2;
  const bTexH = b.TEXTURE_PAD_TOP + b.HEIGHT + b.TRAIL_LEN;
  const bCx = bTexW / 2;
  const bTop = b.TEXTURE_PAD_TOP;
  const drawBoltVariant = (
    key: string,
    headColor: string,
    tailRgb: string,
    style: "normal" | "rail" | "crescent" | "warhead" = "normal"
  ): void => {
    createCanvasTexture(scene, key, bTexW, bTexH, (ctx) => {
      ctx.save();
      // Hào quang rộng quanh đầu đạn để kích hoạt Bloom mượt mà
      const headCy = bTop + b.HEIGHT * 0.48;
      const aura = ctx.createRadialGradient(bCx, headCy, 1, bCx, headCy, b.WIDTH * 1.9);
      aura.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      aura.addColorStop(0.32, `rgba(${tailRgb}, 0.72)`);
      aura.addColorStop(0.68, `rgba(${tailRgb}, 0.22)`);
      aura.addColorStop(1, `rgba(${tailRgb}, 0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, bTexW, bTop + b.HEIGHT + 12);

      // Đuôi plasma hai lớp (ngoài mềm + lõi mảnh sáng)
      const tailGrad = ctx.createLinearGradient(bCx, headCy, bCx, bTexH);
      tailGrad.addColorStop(0, `rgba(${tailRgb}, 0.92)`);
      tailGrad.addColorStop(0.4, `rgba(${tailRgb}, 0.42)`);
      tailGrad.addColorStop(1, `rgba(${tailRgb}, 0)`);
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(bCx - b.WIDTH * 0.5, headCy);
      ctx.lineTo(bCx + b.WIDTH * 0.5, headCy);
      ctx.lineTo(bCx + 1.4, bTexH);
      ctx.lineTo(bCx - 1.4, bTexH);
      ctx.closePath();
      ctx.fill();

      const filamentGrad = ctx.createLinearGradient(bCx, headCy, bCx, bTexH * 0.88);
      filamentGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      filamentGrad.addColorStop(0.45, `rgba(${tailRgb}, 0.55)`);
      filamentGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = filamentGrad;
      ctx.beginPath();
      ctx.moveTo(bCx - 1.6, headCy);
      ctx.lineTo(bCx + 1.6, headCy);
      ctx.lineTo(bCx, bTexH * 0.88);
      ctx.closePath();
      ctx.fill();

      // Thân mũi nhọn neon + cánh phụ theo từng biến thể
      ctx.fillStyle = headColor;
      ctx.shadowColor = headColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(bCx, bTop - 1);
      ctx.lineTo(bCx + b.WIDTH * 0.68, bTop + b.HEIGHT * 0.52);
      ctx.lineTo(bCx + b.WIDTH * 0.3, bTop + b.HEIGHT);
      ctx.lineTo(bCx, bTop + b.HEIGHT * 0.82);
      ctx.lineTo(bCx - b.WIDTH * 0.3, bTop + b.HEIGHT);
      ctx.lineTo(bCx - b.WIDTH * 0.68, bTop + b.HEIGHT * 0.52);
      ctx.closePath();
      ctx.fill();

      if (style === "rail") {
        ctx.shadowBlur = 6;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bCx - b.WIDTH * 0.72, bTop + b.HEIGHT * 0.22);
        ctx.lineTo(bCx - b.WIDTH * 0.72, bTop + b.HEIGHT * 0.96);
        ctx.moveTo(bCx + b.WIDTH * 0.72, bTop + b.HEIGHT * 0.22);
        ctx.lineTo(bCx + b.WIDTH * 0.72, bTop + b.HEIGHT * 0.96);
        ctx.stroke();
      } else if (style === "crescent") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bCx - b.WIDTH * 0.85, bTop + b.HEIGHT * 0.75);
        ctx.quadraticCurveTo(bCx, bTop + b.HEIGHT * 0.12, bCx + b.WIDTH * 0.85, bTop + b.HEIGHT * 0.75);
        ctx.stroke();
      } else if (style === "warhead") {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bCx, bTop + b.HEIGHT * 0.52, b.WIDTH * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Lõi trắng rực sáng ở tâm mũi đạn
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 6;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(bCx, bTop + 2);
      ctx.lineTo(bCx + b.WIDTH * 0.34, bTop + b.HEIGHT * 0.5);
      ctx.lineTo(bCx, bTop + b.HEIGHT * 0.9);
      ctx.lineTo(bCx - b.WIDTH * 0.34, bTop + b.HEIGHT * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawBoltVariant(BULLET_TEXTURE_KEY, "#22d3ee", "34, 211, 238");
  drawBoltVariant(BULLET_WOLFRAM_TEXTURE_KEY, "#bae6fd", "186, 230, 253", "rail");
  drawBoltVariant(BULLET_SMG_TEXTURE_KEY, "#34d399", "52, 211, 153");
  drawBoltVariant(BULLET_HOMING_TEXTURE_KEY, "#e879f9", "232, 121, 249", "crescent");
  drawBoltVariant(BULLET_DETONATOR_TEXTURE_KEY, "#f97316", "249, 115, 22", "warhead");
  drawBoltVariant(BULLET_SCATTER_TEXTURE_KEY, "#facc15", "250, 204, 21");
  drawBoltVariant(BULLET_RAPID_TEXTURE_KEY, "#f43f5e", "244, 63, 94");

  // 3. Quái (4 hình neon x 3 bậc: normal, elite [tím #c084fc], super [đỏ #ef4444])
  const enemyPad = GAME_CONFIG.ENEMY.TEXTURE_PAD;
  const enemyTiers: EnemyTier[] = ["normal", "elite", "super"];
  const tierColorMap: Record<"elite" | "super", string> = {
    elite: "#c084fc", // Tím neon nhận diện Tinh Anh
    super: "#ef4444"  // Đỏ neon nhận diện Siêu Cấp
  };

  for (const shape of ENEMY_SHAPES) {
    const { WIDTH, HEIGHT } = GAME_CONFIG.ENEMY.SIZE[shape];
    const texW = WIDTH + enemyPad * 2;
    const texH = HEIGHT + enemyPad * 2;
    const labelOffsetY = GAME_CONFIG.ENEMY.HP_LABEL_OFFSET_Y[shape];

    for (const tier of enemyTiers) {
      const baseColor = ENEMY_SPECS[shape].color;
      const outlineColor =
        tier === "normal"
          ? undefined
          : tier === "elite"
            ? tierColorMap.elite
            : tierColorMap.super;
      const strokeBonus = tier === "super" ? 1.4 : tier === "elite" ? 0.8 : 0;

      createCanvasTexture(scene, enemyTextureKey(shape, tier), texW, texH, (ctx) => {
        drawEnemyShape(
          ctx,
          shape,
          WIDTH,
          HEIGHT,
          enemyPad,
          baseColor,
          ENEMY_FILL,
          labelOffsetY,
          0,
          undefined,
          strokeBonus,
          outlineColor
        );
      });
      createCanvasTexture(scene, enemyTextureKey(shape, tier, true), texW, texH, (ctx) => {
        drawEnemyShape(
          ctx,
          shape,
          WIDTH,
          HEIGHT,
          enemyPad,
          baseColor,
          ENEMY_FILL,
          labelOffsetY,
          GAME_CONFIG.ENEMY.HIT_FLASH_STRENGTH,
          undefined,
          strokeBonus,
          outlineColor
        );
      });
      createCanvasTexture(scene, enemyWarnTextureKey(shape, tier), texW, texH, (ctx) => {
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
          GAME_CONFIG.ENEMY.BEHAVIOR.TELEGRAPH_GLOW_BLUR,
          strokeBonus,
          outlineColor
        );
      });
    }
  }

  // 5. Đạn địch (tia sao 8 cánh + viền tối tương phản cao + viền neon rực + lõi trắng sáng để luôn nổi bật)
  const drawEnemyBullet = (key: string, color: string, outerGlow: string, radius: number) => {
    const size = radius * 2 + 44;
    const c = size / 2;
    const longSpike = radius * 2.15;
    const shortSpike = radius * 1.48;
    const innerHub = radius * 0.62;
    createCanvasTexture(scene, key, size, size, (ctx) => {
      ctx.save();
      // Hào quang rộng giúp tách nền
      const halo = ctx.createRadialGradient(c, c, radius * 0.25, c, c, c);
      halo.addColorStop(0, outerGlow + "cc");
      halo.addColorStop(0.42, outerGlow + "55");
      halo.addColorStop(1, outerGlow + "00");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      // 8 tia nhọn xen kẽ (4 dài + 4 phụ) có viền đen đậm để nổi bật trên mọi hiệu ứng kỹ năng
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI / 8) * i - Math.PI / 2;
        const r =
          i % 2 === 0
            ? i % 4 === 0
              ? longSpike
              : shortSpike
            : innerHub;
        const px = c + Math.cos(ang) * r;
        const py = c + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 4.6;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Vòng tròn thân đạn có viền tối + viền neon dày + vòng trắng + lõi trắng rực
      ctx.beginPath();
      ctx.arc(c, c, radius * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = "#020617";
      ctx.fill();
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 4.4;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c, c, Math.max(3.6, radius * 0.62), 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 4;
      ctx.fill();
      ctx.restore();
    });
  };
  drawEnemyBullet("ebullet_pink", "#ff2e63", "#fb7185", GAME_CONFIG.BOSS.BULLET_PINK_RADIUS);
  drawEnemyBullet("ebullet_orange", "#f97316", "#facc15", GAME_CONFIG.BOSS.BULLET_ORANGE_RADIUS);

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

  // Mảnh vỡ giáp hình học vector (Juice-3): lõi tối, viền trắng sáng để setParticleTint tô màu theo quái.
  const shardPx = GAME_CONFIG.JUICE.SHARDS.TEXTURE_PX;
  createCanvasTexture(scene, FX_SHARD_TEXTURE_KEY, shardPx, shardPx, (ctx) => {
    ctx.save();
    ctx.translate(shardPx / 2, shardPx / 2);
    ctx.beginPath();
    ctx.moveTo(shardPx * 0.42, -shardPx * 0.08);
    ctx.lineTo(-shardPx * 0.34, -shardPx * 0.36);
    ctx.lineTo(-shardPx * 0.14, shardPx * 0.38);
    ctx.closePath();
    ctx.fillStyle = "rgba(6, 4, 18, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(shardPx * 0.32, -shardPx * 0.06, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Bản đồ bẻ cong sóng xung kích hướng tâm cho FilterDisplacement (Juice-3).
  const dispPx = GAME_CONFIG.JUICE.POST_FX.DISPLACE_TEX_PX;
  createCanvasTexture(scene, FX_DISPLACEMENT_MAP_KEY, dispPx, dispPx, (ctx) => {
    const img = ctx.createImageData(dispPx, dispPx);
    const data = img.data;
    const half = dispPx / 2;
    for (let y = 0; y < dispPx; y++) {
      for (let x = 0; x < dispPx; x++) {
        const dx = (x + 0.5 - half) / half;
        const dy = (y + 0.5 - half) / half;
        const r = Math.hypot(dx, dy);
        let mag = 0;
        if (r > 0.15 && r < 0.92) {
          const t = (r - 0.15) / (0.92 - 0.15);
          mag = Math.sin(t * Math.PI * 2) * (1 - t * 0.35);
        }
        const invR = r > 0.0001 ? 1 / r : 0;
        const outR = Math.max(0, Math.min(255, Math.round(128 + dx * invR * mag * 127)));
        const outG = Math.max(0, Math.min(255, Math.round(128 + dy * invR * mag * 127)));
        const idx = (y * dispPx + x) * 4;
        data[idx] = outR;
        data[idx + 1] = outG;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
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

  // Vòng kép Nova Drift (hào quang ngoài mềm + lõi mảnh trắng rực); bán kính vẽ 0,8126 đường kính texture.
  const ringPx = death.SHOCKWAVE.TEXTURE_PX;
  createCanvasTexture(scene, FX_RING_TEXTURE_KEY, ringPx, ringPx, (ctx) => {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = ringPx * 0.0625;
    ctx.lineWidth = ringPx * 0.055;
    ctx.beginPath();
    ctx.arc(ringPx / 2, ringPx / 2, ringPx * 0.4063, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = ringPx * 0.024;
    ctx.beginPath();
    ctx.arc(ringPx / 2, ringPx / 2, ringPx * 0.4063, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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

  // 11b. Texture nền riêng cho Màn 2: Ánh Sao Trôi (tinh vân vàng-ngọc, dải ánh sao dạt chéo, sao lấp lánh, hành tinh nhật thực/băng)
  const s2NebulaPalettes: Array<[string, string]> = [
    ["245, 158, 11", "120, 53, 15"],
    ["20, 184, 166", "17, 94, 89"],
    ["56, 189, 248", "12, 74, 110"],
    ["99, 102, 241", "30, 58, 138"]
  ];
  s2NebulaPalettes.forEach(([c1, c2], idx) => {
    createCanvasTexture(scene, `bg_nebula_s2_${idx}`, 256, 256, (ctx) => {
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, `rgba(${c1}, 0.95)`);
      grad.addColorStop(0.42, `rgba(${c2}, 0.5)`);
      grad.addColorStop(1, "rgba(2, 6, 20, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    });
  });

  const s2PlanetSpecs: PlanetSpec[] = [
    { ringed: true, rim: "#fde68a", glow: "#f59e0b", ring: "rgba(251, 191, 36, 0.45)" },
    { ringed: true, rim: "#67e8f9", glow: "#0ea5e9", ring: "rgba(103, 232, 249, 0.4)" },
    { ringed: false, rim: "#5eead4", glow: "#0d9488", ring: "" },
    { ringed: false, rim: "#fbbf24", glow: "#b45309", ring: "" }
  ];
  s2PlanetSpecs.forEach((style, idx) => {
    const texSize = 200;
    const radius = 50;
    createCanvasTexture(scene, `bg_planet_s2_${idx}`, texSize, texSize, (ctx) => {
      ctx.save();
      ctx.translate(texSize / 2, texSize / 2);

      if (style.ringed) {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.9, radius * 0.34, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "#030712";
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      const rimGrad = ctx.createRadialGradient(
        radius * 0.42,
        -radius * 0.42,
        radius * 0.5,
        radius * 0.08,
        -radius * 0.08,
        radius * 1.15
      );
      rimGrad.addColorStop(0, "rgba(3, 7, 18, 0)");
      rimGrad.addColorStop(0.7, style.glow + "66");
      rimGrad.addColorStop(0.94, style.rim);
      rimGrad.addColorStop(1, "#ffffff");
      ctx.fillStyle = rimGrad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = style.rim;
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = 9;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, -Math.PI * 0.65, Math.PI * 0.12);
      ctx.stroke();
      ctx.restore();

      if (style.ringed) {
        ctx.strokeStyle = style.ring;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.9, radius * 0.34, 0, 0, Math.PI);
        ctx.stroke();
      }

      ctx.restore();
    });
  });

  createCanvasTexture(scene, "bg_starlight_streak", 160, 20, (ctx) => {
    const grad = ctx.createLinearGradient(0, 10, 160, 10);
    grad.addColorStop(0, "rgba(255, 255, 255, 0)");
    grad.addColorStop(0.45, "rgba(255, 255, 255, 0.7)");
    grad.addColorStop(0.8, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(80, 10, 76, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvasTexture(scene, "bg_starlight_mote", 16, 16, (ctx) => {
    const glow = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.35, "rgba(255, 255, 255, 0.45)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(9.5, 6.5);
    ctx.lineTo(14, 8);
    ctx.lineTo(9.5, 9.5);
    ctx.lineTo(8, 14);
    ctx.lineTo(6.5, 9.5);
    ctx.lineTo(2, 8);
    ctx.lineTo(6.5, 6.5);
    ctx.closePath();
    ctx.fill();
  });

  // 12. Hạt EXP dịu nhẹ (lõi và hào quang làm nhạt hơn ở Juice-2 để không chói bloom)
  // Small: chấm sáng cyan dịu (#22d3ee)
  createCanvasTexture(scene, expOrbTextureKey("small"), 24, 24, (ctx) => {
    const c = 12;
    const halo = ctx.createRadialGradient(c, c, 1, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.58)");
    halo.addColorStop(0.32, "rgba(34, 211, 238, 0.42)");
    halo.addColorStop(0.65, "rgba(34, 211, 238, 0.12)");
    halo.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 24, 24);

    ctx.save();
    ctx.strokeStyle = "rgba(34, 211, 238, 0.72)";
    ctx.shadowColor = "rgba(34, 211, 238, 0.55)";
    ctx.shadowBlur = 2;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(c, c, 4.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.arc(c, c, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Medium: thoi vàng dịu (#facc15)
  createCanvasTexture(scene, expOrbTextureKey("medium"), 34, 34, (ctx) => {
    const c = 17;
    const r = 9.5;
    const halo = ctx.createRadialGradient(c, c, 1, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.52)");
    halo.addColorStop(0.4, "rgba(250, 204, 21, 0.32)");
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
    ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
    ctx.fill();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
    ctx.shadowColor = "rgba(250, 204, 21, 0.55)";
    ctx.shadowBlur = 3;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceDiamond(r * 0.44);
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fill();
    ctx.restore();
  });

  // Large: đa giác lục giác tím/đỏ dịu (#c084fc / #fb7185)
  createCanvasTexture(scene, expOrbTextureKey("large"), 44, 44, (ctx) => {
    const c = 22;
    const r = 13;
    const halo = ctx.createRadialGradient(c, c, 2, c, c, c);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.5)");
    halo.addColorStop(0.4, "rgba(192, 132, 252, 0.32)");
    halo.addColorStop(0.7, "rgba(251, 113, 133, 0.14)");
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
    fillGrad.addColorStop(0, "rgba(192, 132, 252, 0.4)");
    fillGrad.addColorStop(1, "rgba(251, 113, 133, 0.4)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    const edgeGrad = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
    edgeGrad.addColorStop(0, "rgba(192, 132, 252, 0.78)");
    edgeGrad.addColorStop(1, "rgba(251, 113, 133, 0.78)");
    ctx.strokeStyle = edgeGrad;
    ctx.shadowColor = "rgba(192, 132, 252, 0.55)";
    ctx.shadowBlur = 3;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceHex(r * 0.42);
    ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
    ctx.fill();
    ctx.restore();
  });

  // 13. Texture kỹ năng (GĐ5): Bom Lửa sao plasma, Khí Ăn Mòn, Trợ Thủ + đạn, Hạt Năng Lượng tinh thể.
  const bombPx = GAME_CONFIG.SKILLS.FIRE_BOMB.TEXTURE_PX;
  const bombC = bombPx / 2;
  const drawFireBombVariant = (key: string, ringColor: string, haloRgb: string): void => {
    createCanvasTexture(scene, key, bombPx, bombPx, (ctx) => {
      ctx.save();
      const halo = ctx.createRadialGradient(bombC, bombC, 1, bombC, bombC, bombC);
      halo.addColorStop(0, "rgba(255, 255, 255, 1)");
      halo.addColorStop(0.28, `rgba(${haloRgb}, 0.92)`);
      halo.addColorStop(0.62, `rgba(${haloRgb}, 0.48)`);
      halo.addColorStop(1, `rgba(${haloRgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, bombPx, bombPx);

      // Vòng năng lượng ngoài + 4 tia sao xoay sắc nét
      ctx.strokeStyle = ringColor;
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bombC, bombC, bombC * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 6;
      const rOut = bombC * 0.68;
      const rIn = bombC * 0.24;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI / 4) * i;
        const r = i % 2 === 0 ? rOut : rIn;
        const px = bombC + Math.cos(ang) * r;
        const py = bombC + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawFireBombVariant(SKILL_FIRE_BOMB_TEXTURE_KEY, "#fb923c", "249, 115, 22");
  drawFireBombVariant(SKILL_FIRE_BOMB_CORROSIVE_KEY, "#a3e635", "132, 204, 22");
  drawFireBombVariant(SKILL_FIRE_BOMB_THERMO_KEY, "#67e8f9", "56, 189, 248");
  drawFireBombVariant(SKILL_FIRE_BOMB_FW_PINK_KEY, "#f472b6", "244, 114, 182");
  drawFireBombVariant(SKILL_FIRE_BOMB_FW_GOLD_KEY, "#fde047", "250, 204, 21");
  drawFireBombVariant(SKILL_FIRE_BOMB_FW_CYAN_KEY, "#38bdf8", "56, 189, 248");

  const gasPx = GAME_CONFIG.SKILLS.FIRE_BOMB.CLOUD_TEXTURE_PX;
  const gasC = gasPx / 2;
  createCanvasTexture(scene, SKILL_GAS_CLOUD_TEXTURE_KEY, gasPx, gasPx, (ctx) => {
    const cloud = ctx.createRadialGradient(gasC, gasC, gasC * 0.08, gasC, gasC, gasC);
    cloud.addColorStop(0, "rgba(163, 230, 53, 0.52)");
    cloud.addColorStop(0.5, "rgba(34, 197, 94, 0.3)");
    cloud.addColorStop(0.8, "rgba(22, 163, 74, 0.12)");
    cloud.addColorStop(1, "rgba(22, 163, 74, 0)");
    ctx.fillStyle = cloud;
    ctx.fillRect(0, 0, gasPx, gasPx);
  });

  const dronePx = GAME_CONFIG.SKILLS.WINGMAN.DRONE_TEX_PX;
  const droneC = dronePx / 2;
  const drawWingmanDrone = (key: string, edgeColor: string, bodyFill: string): void => {
    createCanvasTexture(scene, key, dronePx, dronePx, (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(droneC, 3);
      ctx.lineTo(dronePx - 4, dronePx - 6);
      ctx.lineTo(droneC, dronePx - 10);
      ctx.lineTo(4, dronePx - 6);
      ctx.closePath();
      ctx.fillStyle = bodyFill;
      ctx.fill();
      ctx.strokeStyle = edgeColor;
      ctx.shadowColor = edgeColor;
      ctx.shadowBlur = 6;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(droneC, droneC + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  };
  drawWingmanDrone(SKILL_WINGMAN_TEXTURE_KEY, "#34d399", "#082f49");
  drawWingmanDrone(SKILL_WINGMAN_LEGION_TEXTURE_KEY, "#38bdf8", "#0c1e3e");
  drawWingmanDrone(SKILL_WINGMAN_SWARM_TEXTURE_KEY, "#f43f5e", "#2d0718");
  drawWingmanDrone(SKILL_WINGMAN_FUSION_TEXTURE_KEY, "#facc15", "#291803");

  const wbW = GAME_CONFIG.SKILLS.WINGMAN.BULLET_TEX_W;
  const wbH = GAME_CONFIG.SKILLS.WINGMAN.BULLET_TEX_H;
  const wbC = wbW / 2;
  const drawWingmanBullet = (key: string, bodyColor: string, glowRgb: string): void => {
    createCanvasTexture(scene, key, wbW, wbH, (ctx) => {
      ctx.save();
      const aura = ctx.createRadialGradient(wbC, wbH * 0.42, 1, wbC, wbH * 0.42, wbW * 0.52);
      aura.addColorStop(0, "rgba(255, 255, 255, 0.78)");
      aura.addColorStop(0.45, `rgba(${glowRgb}, 0.55)`);
      aura.addColorStop(1, `rgba(${glowRgb}, 0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, wbW, wbH);

      const tailGrad = ctx.createLinearGradient(wbC, 4, wbC, wbH);
      tailGrad.addColorStop(0, bodyColor);
      tailGrad.addColorStop(0.55, `rgba(${glowRgb}, 0.65)`);
      tailGrad.addColorStop(1, `rgba(${glowRgb}, 0)`);
      ctx.fillStyle = tailGrad;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(wbC, 3);
      ctx.lineTo(wbC + wbW * 0.27, wbH * 0.42);
      ctx.lineTo(wbC + wbW * 0.09, wbH - 2);
      ctx.lineTo(wbC, wbH * 0.78);
      ctx.lineTo(wbC - wbW * 0.09, wbH - 2);
      ctx.lineTo(wbC - wbW * 0.27, wbH * 0.42);
      ctx.closePath();
      ctx.fill();

      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 5;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(wbC, 5);
      ctx.lineTo(wbC + wbW * 0.13, wbH * 0.42);
      ctx.lineTo(wbC, wbH * 0.76);
      ctx.lineTo(wbC - wbW * 0.13, wbH * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawWingmanBullet(SKILL_WINGMAN_BULLET_TEXTURE_KEY, "#34d399", "52, 211, 153");
  drawWingmanBullet(SKILL_WINGMAN_BULLET_LEGION_KEY, "#38bdf8", "56, 189, 248");
  drawWingmanBullet(SKILL_WINGMAN_BULLET_FUSION_KEY, "#facc15", "250, 204, 21");

  const orbPx = GAME_CONFIG.SKILLS.ENERGY_ORB.TEXTURE_PX;
  const orbC = orbPx / 2;
  const drawEnergyOrbVariant = (key: string, ringColor: string, haloRgb: string): void => {
    createCanvasTexture(scene, key, orbPx, orbPx, (ctx) => {
      ctx.save();
      const glow = ctx.createRadialGradient(orbC, orbC, 0, orbC, orbC, orbC);
      glow.addColorStop(0, "rgba(255, 255, 255, 1)");
      glow.addColorStop(0.28, `rgba(${haloRgb}, 0.92)`);
      glow.addColorStop(0.65, `rgba(${haloRgb}, 0.36)`);
      glow.addColorStop(1, `rgba(${haloRgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, orbPx, orbPx);

      // Vòng plasma rực + chớp sao 4 cánh trắng ở lõi
      ctx.strokeStyle = ringColor;
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = 7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(orbC, orbC, orbC * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 6;
      const rLong = orbC * 0.56;
      const rShort = orbC * 0.18;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI / 4) * i;
        const r = i % 2 === 0 ? rLong : rShort;
        const px = orbC + Math.cos(ang) * r;
        const py = orbC + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawEnergyOrbVariant(SKILL_ENERGY_ORB_TEXTURE_KEY, "#fde047", "250, 204, 21");
  drawEnergyOrbVariant(SKILL_ENERGY_ORB_MAGNETIC_KEY, "#e879f9", "192, 132, 252");
  drawEnergyOrbVariant(SKILL_ENERGY_ORB_FLARE_KEY, "#fb7185", "249, 115, 22");
  drawEnergyOrbVariant(SKILL_ENERGY_ORB_CHARGED_KEY, "#67e8f9", "56, 189, 248");

  // 13b. Texture cho Pháo Yểm Trợ & Ánh Chớp (GĐ7).
  const artCfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
  const retPx = artCfg.RETICLE_TEX_PX;
  const retC = retPx / 2;
  createCanvasTexture(scene, SKILL_ARTILLERY_RETICLE_KEY, retPx, retPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(retC, retC, 2, retC, retC, retC);
    glow.addColorStop(0, "rgba(251, 191, 36, 0.25)");
    glow.addColorStop(0.65, "rgba(249, 115, 22, 0.14)");
    glow.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, retPx, retPx);

    ctx.strokeStyle = "#fbbf24";
    ctx.shadowColor = "#f97316";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(retC, retC, retC * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(retC, retC, retC * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    const tickOuter = retC * 0.92;
    const tickInner = retC * 0.52;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(retC, retC - tickOuter);
    ctx.lineTo(retC, retC - tickInner);
    ctx.moveTo(retC, retC + tickInner);
    ctx.lineTo(retC, retC + tickOuter);
    ctx.moveTo(retC - tickOuter, retC);
    ctx.lineTo(retC - tickInner, retC);
    ctx.moveTo(retC + tickInner, retC);
    ctx.lineTo(retC + tickOuter, retC);
    ctx.stroke();
    ctx.restore();
  });

  const mW = artCfg.WARHEAD_TEX_W;
  const mH = artCfg.WARHEAD_TEX_H;
  const mCx = mW / 2;
  const drawArtilleryWarhead = (key: string, bodyColor: string, tailRgb: string): void => {
    createCanvasTexture(scene, key, mW, mH, (ctx) => {
      ctx.save();
      // Đuôi lửa hướng lên trên (y = 0 -> y = mH * 0.56), mũi tên lửa chúc thẳng xuống (y = mH - 3)
      const tailGrad = ctx.createLinearGradient(mCx, 0, mCx, mH * 0.62);
      tailGrad.addColorStop(0, `rgba(${tailRgb}, 0)`);
      tailGrad.addColorStop(0.45, `rgba(${tailRgb}, 0.55)`);
      tailGrad.addColorStop(1, "rgba(255, 255, 255, 0.96)");
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(mCx, 1);
      ctx.lineTo(mCx + mW * 0.28, mH * 0.6);
      ctx.lineTo(mCx - mW * 0.28, mH * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(mCx, mH - 3);
      ctx.lineTo(mCx + mW * 0.38, mH * 0.68);
      ctx.lineTo(mCx + mW * 0.24, mH * 0.45);
      ctx.lineTo(mCx - mW * 0.24, mH * 0.45);
      ctx.lineTo(mCx - mW * 0.38, mH * 0.68);
      ctx.closePath();
      ctx.fill();

      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 5;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(mCx, mH - 5);
      ctx.lineTo(mCx + mW * 0.16, mH * 0.72);
      ctx.lineTo(mCx, mH * 0.5);
      ctx.lineTo(mCx - mW * 0.16, mH * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawArtilleryWarhead(SKILL_ARTILLERY_MISSILE_KEY, "#fb923c", "249, 115, 22");
  drawArtilleryWarhead(SKILL_ARTILLERY_NAPALM_KEY, "#ef4444", "253, 224, 71");

  const fzPx = artCfg.FIRE_ZONE_TEX_PX;
  const fzC = fzPx / 2;
  createCanvasTexture(scene, SKILL_ARTILLERY_FIRE_ZONE_KEY, fzPx, fzPx, (ctx) => {
    const zone = ctx.createRadialGradient(fzC, fzC, fzC * 0.08, fzC, fzC, fzC);
    zone.addColorStop(0, "rgba(253, 224, 71, 0.48)");
    zone.addColorStop(0.5, "rgba(249, 115, 22, 0.3)");
    zone.addColorStop(0.8, "rgba(239, 68, 68, 0.12)");
    zone.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = zone;
    ctx.fillRect(0, 0, fzPx, fzPx);
  });

  // Đám khói/mây mềm chuyển động nhẹ bên trong vùng lửa / vùng khí độc (tô màu bằng setTint).
  const wispPx = 96;
  const wispC = wispPx / 2;
  createCanvasTexture(scene, SKILL_ZONE_WISP_KEY, wispPx, wispPx, (ctx) => {
    const puffs: ReadonlyArray<{ dx: number; dy: number; r: number; a: number }> = [
      { dx: 0, dy: 0, r: 24, a: 0.34 },
      { dx: -10, dy: -6, r: 19, a: 0.28 },
      { dx: 10, dy: -4, r: 18, a: 0.26 },
      { dx: -5, dy: 9, r: 18, a: 0.24 },
      { dx: 7, dy: 7, r: 16, a: 0.22 }
    ];
    for (const p of puffs) {
      const px = wispC + p.dx;
      const py = wispC + p.dy;
      const g = ctx.createRadialGradient(px, py, 0, px, py, p.r);
      g.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
      g.addColorStop(0.55, `rgba(255, 255, 255, ${(p.a * 0.45).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, wispPx, wispPx);
    }
  });

  const flashCfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
  const starPx = flashCfg.STAR_TEX_PX;
  const starC = starPx / 2;
  createCanvasTexture(scene, SKILL_FLASH_STAR_KEY, starPx, starPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(starC, starC, 0, starC, starC, starC);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.3, "rgba(186, 230, 253, 0.85)");
    glow.addColorStop(0.65, "rgba(254, 240, 138, 0.25)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, starPx, starPx);

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 7;
    const armLong = starC * 0.94;
    const armWaist = starC * 0.15;
    ctx.beginPath();
    ctx.moveTo(starC, starC - armLong);
    ctx.lineTo(starC + armWaist, starC - armWaist);
    ctx.lineTo(starC + armLong, starC);
    ctx.lineTo(starC + armWaist, starC + armWaist);
    ctx.lineTo(starC, starC + armLong);
    ctx.lineTo(starC - armWaist, starC + armWaist);
    ctx.lineTo(starC - armLong, starC);
    ctx.lineTo(starC - armWaist, starC - armWaist);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Vầng sáng mượt dọc theo tia Ánh Chớp, tỏa sáng ở tâm và mờ dần hoàn toàn về hai biên.
  const auraPx = flashCfg.AURA_TEX_PX;
  createCanvasTexture(scene, SKILL_FLASH_AURA_KEY, auraPx, auraPx, (ctx) => {
    ctx.save();
    const hGrad = ctx.createLinearGradient(0, 0, auraPx, 0);
    hGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    hGrad.addColorStop(0.1, "rgba(255, 255, 255, 0.025)");
    hGrad.addColorStop(0.22, "rgba(255, 255, 255, 0.08)");
    hGrad.addColorStop(0.34, "rgba(255, 255, 255, 0.22)");
    hGrad.addColorStop(0.42, "rgba(255, 255, 255, 0.46)");
    hGrad.addColorStop(0.47, "rgba(255, 255, 255, 0.78)");
    hGrad.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    hGrad.addColorStop(0.53, "rgba(255, 255, 255, 0.78)");
    hGrad.addColorStop(0.58, "rgba(255, 255, 255, 0.46)");
    hGrad.addColorStop(0.66, "rgba(255, 255, 255, 0.22)");
    hGrad.addColorStop(0.78, "rgba(255, 255, 255, 0.08)");
    hGrad.addColorStop(0.9, "rgba(255, 255, 255, 0.025)");
    hGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, auraPx, auraPx);

    ctx.globalCompositeOperation = "destination-in";
    const vGrad = ctx.createLinearGradient(0, 0, 0, auraPx);
    vGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    vGrad.addColorStop(0.06, "rgba(255, 255, 255, 1)");
    vGrad.addColorStop(0.94, "rgba(255, 255, 255, 1)");
    vGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, auraPx, auraPx);
    ctx.restore();
  });

  // Chùm tia lóe trắng bất quy tắc rải dọc đường quét Ánh Chớp.
  const splatPx = flashCfg.SPLATTER_TEX_PX;
  const splatC = splatPx / 2;
  createCanvasTexture(scene, SKILL_FLASH_SPLATTER_KEY, splatPx, splatPx, (ctx) => {
    ctx.save();
    const coreGlow = ctx.createRadialGradient(splatC, splatC, 0, splatC, splatC, splatC * 0.46);
    coreGlow.addColorStop(0, "rgba(255, 255, 255, 0.9)");
    coreGlow.addColorStop(0.45, "rgba(255, 255, 255, 0.25)");
    coreGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = coreGlow;
    ctx.fillRect(0, 0, splatPx, splatPx);

    const raySpecs = [
      { deg: -88, len: 0.94, w: 1.4 },
      { deg: -62, len: 0.56, w: 1.0 },
      { deg: -34, len: 0.78, w: 1.2 },
      { deg: -8, len: 0.46, w: 0.95 },
      { deg: 18, len: 0.86, w: 1.3 },
      { deg: 44, len: 0.6, w: 1.05 },
      { deg: 72, len: 0.9, w: 1.25 },
      { deg: 102, len: 0.5, w: 1.0 },
      { deg: 132, len: 0.8, w: 1.2 },
      { deg: 162, len: 0.44, w: 0.95 },
      { deg: 192, len: 0.84, w: 1.25 },
      { deg: 220, len: 0.54, w: 1.0 },
      { deg: 244, len: 0.72, w: 1.15 }
    ];

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 3;
    for (let i = 0; i < raySpecs.length; i++) {
      const rSpec = raySpecs[i];
      const rad = (rSpec.deg * Math.PI) / 180;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);
      const nx = -uy;
      const ny = ux;
      const maxR = splatC * rSpec.len;
      const midR = maxR * 0.46;
      const jitter = (i % 2 === 0 ? 1 : -1) * 1.4;

      ctx.beginPath();
      ctx.moveTo(splatC + nx * rSpec.w, splatC + ny * rSpec.w);
      ctx.lineTo(splatC + ux * midR + nx * (rSpec.w * 0.65 + jitter * 0.35), splatC + uy * midR + ny * (rSpec.w * 0.65 + jitter * 0.35));
      ctx.lineTo(splatC + ux * maxR, splatC + uy * maxR);
      ctx.lineTo(splatC + ux * midR - nx * (rSpec.w * 0.65 - jitter * 0.35), splatC + uy * midR - ny * (rSpec.w * 0.65 - jitter * 0.35));
      ctx.lineTo(splatC - nx * rSpec.w, splatC - ny * rSpec.w);
      ctx.closePath();
      ctx.fill();

      if (i % 2 === 0) {
        const dotR = maxR * (0.68 + (i % 3) * 0.1);
        const dx = splatC + ux * dotR + nx * jitter * 1.6;
        const dy = splatC + uy * dotR + ny * jitter * 1.6;
        ctx.fillRect(dx - 0.9, dy - 0.9, 1.8, 1.8);
      }
    }
    ctx.restore();
  });

  // 13c. Texture cho Thiên Thể, Sóng Nhiệt & Lửa Thiêu.
  const celCfg = GAME_CONFIG.SKILLS.CELESTIAL_BODY;
  const meteorW = celCfg.METEOR_TEX_W;
  const meteorH = celCfg.METEOR_TEX_H;
  const meteorCx = meteorW / 2;
  createCanvasTexture(scene, SKILL_CELESTIAL_METEOR_KEY, meteorW, meteorH, (ctx) => {
    ctx.save();
    // Vệt rơi thanh mảnh như giọt mưa phát sáng: đuôi dài mờ dần từ y=2 xuống đầu giọt y=85
    const tailGrad = ctx.createLinearGradient(meteorCx, 2, meteorCx, 85);
    tailGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    tailGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.36)");
    tailGrad.addColorStop(0.88, "rgba(255, 255, 255, 0.85)");
    tailGrad.addColorStop(1, "rgba(255, 255, 255, 0.94)");
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(meteorCx - 0.6, 2);
    ctx.lineTo(meteorCx + 0.6, 2);
    ctx.lineTo(meteorCx + 2.8, 84);
    ctx.arc(meteorCx, 85, 2.8, 0, Math.PI);
    ctx.lineTo(meteorCx - 0.6, 2);
    ctx.closePath();
    ctx.fill();

    // Lõi kim trắng sắc nét chạy dọc thân dưới vệt mưa
    const coreLineGrad = ctx.createLinearGradient(meteorCx, 28, meteorCx, 86);
    coreLineGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    coreLineGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.7)");
    coreLineGrad.addColorStop(1, "rgba(255, 255, 255, 1)");
    ctx.fillStyle = coreLineGrad;
    ctx.fillRect(meteorCx - 0.6, 28, 1.2, 58);

    // Hạt đầu giọt sáng ở y=85
    const headY = 85;
    const halo = ctx.createRadialGradient(meteorCx, headY, 0.5, meteorCx, headY, 6.2);
    halo.addColorStop(0, "rgba(255, 255, 255, 1)");
    halo.addColorStop(0.45, "rgba(255, 255, 255, 0.6)");
    halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(meteorCx, headY, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(meteorCx, headY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Cánh hoa sao/tinh thể lấy cảm hứng Cyrene HSR (hồng cánh hoa – tím oải hương – lam băng mềm).
  const petalPx = celCfg.PETAL_TEX_PX;
  const petalC = petalPx / 2;
  createCanvasTexture(scene, SKILL_CELESTIAL_PETAL_KEY, petalPx, petalPx, (ctx) => {
    ctx.save();
    const cy = petalPx * 0.56;
    const halo = ctx.createRadialGradient(petalC, cy, 1, petalC, cy, petalPx * 0.42);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    halo.addColorStop(0.35, "rgba(244, 114, 182, 0.52)");
    halo.addColorStop(0.7, "rgba(196, 181, 253, 0.28)");
    halo.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, petalPx, petalPx);

    // Đuôi ánh sáng mảnh kéo lên trên
    const ribbon = ctx.createLinearGradient(petalC, 2, petalC, cy + 4);
    ribbon.addColorStop(0, "rgba(125, 211, 252, 0)");
    ribbon.addColorStop(0.55, "rgba(196, 181, 253, 0.45)");
    ribbon.addColorStop(1, "rgba(255, 255, 255, 0.92)");
    ctx.fillStyle = ribbon;
    ctx.beginPath();
    ctx.moveTo(petalC, 2);
    ctx.lineTo(petalC + 4.5, cy);
    ctx.lineTo(petalC - 4.5, cy);
    ctx.closePath();
    ctx.fill();

    // 4 cánh pha lê/hoa mềm
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#f472b6";
    ctx.shadowBlur = 7;
    const rLong = petalPx * 0.34;
    const rWaist = petalPx * 0.09;
    ctx.beginPath();
    ctx.moveTo(petalC, cy - rLong);
    ctx.quadraticCurveTo(petalC + rWaist, cy - rWaist, petalC + rLong * 0.85, cy);
    ctx.quadraticCurveTo(petalC + rWaist, cy + rWaist, petalC, cy + rLong);
    ctx.quadraticCurveTo(petalC - rWaist, cy + rWaist, petalC - rLong * 0.85, cy);
    ctx.quadraticCurveTo(petalC - rWaist, cy - rWaist, petalC, cy - rLong);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Bộ hiệu ứng nổ thiên văn mềm mại cho Thiên Thể (0 vòng tròn cứng, 0 đa giác thô).
  const burstPx = celCfg.BURST_TEX_PX;
  const burstC = burstPx / 2;
  const softNoise = (seed: number, idx: number): number => {
    const raw = Math.sin(seed * 19.31 + idx * 73.17) * 43758.5453;
    return raw - Math.floor(raw);
  };

  // 1. Tia lóe tinh quang anamorphic siêu mịn (2 vệt ánh sáng thuôn dài giao nhau + tâm trắng tan mềm).
  createCanvasTexture(scene, SKILL_CELESTIAL_FLARE_KEY, burstPx, burstPx, (ctx) => {
    ctx.save();
    const drawRay = (angle: number, halfLen: number, halfW: number, alpha: number) => {
      ctx.save();
      ctx.translate(burstC, burstC);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
      grad.addColorStop(0, "rgba(255, 255, 255, 0)");
      grad.addColorStop(0.28, `rgba(255, 255, 255, ${(alpha * 0.28).toFixed(3)})`);
      grad.addColorStop(0.46, `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.54, `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(255, 255, 255, ${(alpha * 0.28).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfLen, halfW, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawRay(0, burstC * 0.96, 6.2, 0.92);
    drawRay(0, burstC * 0.72, 13, 0.34);
    drawRay(Math.PI / 2, burstC * 0.76, 4.6, 0.8);
    drawRay(Math.PI / 2, burstC * 0.56, 10, 0.24);
    drawRay(Math.PI / 4, burstC * 0.44, 2.2, 0.42);
    drawRay(-Math.PI / 4, burstC * 0.44, 2.2, 0.42);

    const core = ctx.createRadialGradient(burstC, burstC, 0, burstC, burstC, burstC * 0.28);
    core.addColorStop(0, "rgba(255, 255, 255, 1)");
    core.addColorStop(0.32, "rgba(255, 255, 255, 0.62)");
    core.addColorStop(0.72, "rgba(255, 255, 255, 0.14)");
    core.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, burstPx, burstPx);
    ctx.restore();
  });

  // 2. Vết loang tinh vân mềm bất đối xứng + bụi sao li ti.
  createCanvasTexture(scene, SKILL_CELESTIAL_NEBULA_BURST_KEY, burstPx, burstPx, (ctx) => {
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + (softNoise(1, i) - 0.5) * 0.4;
      const dist = burstC * (0.14 + softNoise(2, i) * 0.34);
      const cx = burstC + Math.cos(ang) * dist;
      const cy = burstC + Math.sin(ang) * dist;
      const r = burstC * (0.24 + softNoise(3, i) * 0.26);
      const alpha = 0.2 + softNoise(4, i) * 0.2;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(255, 255, 255, ${(alpha * 0.4).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, burstPx, burstPx);
    }

    // Các vệt sáng mềm loang hướng ra ngoài
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i + softNoise(5, i) * 0.35;
      ctx.save();
      ctx.translate(burstC, burstC);
      ctx.rotate(ang);
      const rx = burstC * (0.36 + softNoise(6, i) * 0.38);
      const ry = 8 + softNoise(7, i) * 10;
      const wg = ctx.createLinearGradient(0, 0, rx, 0);
      wg.addColorStop(0, "rgba(255, 255, 255, 0.34)");
      wg.addColorStop(0.55, "rgba(255, 255, 255, 0.14)");
      wg.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(rx * 0.5, 0, rx * 0.5, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bụi sao mịn li ti quanh tâm
    for (let i = 0; i < 16; i++) {
      const ang = softNoise(8, i) * Math.PI * 2;
      const dist = burstC * (0.22 + softNoise(9, i) * 0.62);
      const px = burstC + Math.cos(ang) * dist;
      const py = burstC + Math.sin(ang) * dist;
      const pr = 1.1 + softNoise(10, i) * 1.9;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + softNoise(11, i) * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // 3. Hoa sương băng mềm cho Tinh Thể (6 tia tuyết thanh mảnh tan mềm bằng gradient + sương lạnh).
  createCanvasTexture(scene, SKILL_CELESTIAL_FROST_BURST_KEY, burstPx, burstPx, (ctx) => {
    ctx.save();
    const mist = ctx.createRadialGradient(burstC, burstC, 0, burstC, burstC, burstC * 0.66);
    mist.addColorStop(0, "rgba(255, 255, 255, 0.52)");
    mist.addColorStop(0.42, "rgba(255, 255, 255, 0.2)");
    mist.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, burstPx, burstPx);

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(burstC, burstC);
      ctx.rotate((Math.PI / 3) * i);
      const len = burstC * 0.88;
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      g.addColorStop(0.58, "rgba(255, 255, 255, 0.55)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = g;
      ctx.lineCap = "round";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -len);
      ctx.stroke();

      // Các nhánh xương cá thanh mảnh giống bông tuyết tự nhiên
      ctx.lineWidth = 1.6;
      for (const frac of [0.36, 0.58, 0.76]) {
        const by = -len * frac;
        const bSpan = len * (0.24 - frac * 0.14);
        ctx.beginPath();
        ctx.moveTo(0, by);
        ctx.lineTo(-bSpan, by - bSpan * 0.62);
        ctx.moveTo(0, by);
        ctx.lineTo(bSpan, by - bSpan * 0.62);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  });

  // 4. Đóa hoa ánh sáng chuyển sắc trong mờ kiểu Cyrene HSR cho Mưa Kí Ức.
  createCanvasTexture(scene, SKILL_CELESTIAL_PETAL_BURST_KEY, burstPx, burstPx, (ctx) => {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(burstC, burstC);
      ctx.rotate((Math.PI / 3) * i);
      const pLen = burstC * (i % 2 === 0 ? 0.88 : 0.74);
      const pW = burstC * 0.28;
      const g = ctx.createLinearGradient(0, -2, 0, -pLen);
      g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      g.addColorStop(0.45, "rgba(255, 255, 255, 0.52)");
      g.addColorStop(0.84, "rgba(255, 255, 255, 0.16)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.bezierCurveTo(pW, -pLen * 0.3, pW * 0.72, -pLen * 0.78, 0, -pLen);
      ctx.bezierCurveTo(-pW * 0.72, -pLen * 0.78, -pW, -pLen * 0.3, 0, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(burstC, burstC, 0, burstC, burstC, burstC * 0.26);
    core.addColorStop(0, "rgba(255, 255, 255, 1)");
    core.addColorStop(0.48, "rgba(255, 255, 255, 0.45)");
    core.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, burstPx, burstPx);

    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + softNoise(15, i) * 0.25;
      const dist = burstC * (0.48 + softNoise(16, i) * 0.36);
      const sx = burstC + Math.cos(ang) * dist;
      const sy = burstC + Math.sin(ang) * dist;
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.arc(sx, sy, 1.3 + softNoise(17, i) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // 5. Hạt bụi sao 4 tia mịn có halo mềm.
  const spPx = celCfg.SPARK_TEX_PX;
  const spC = spPx / 2;
  createCanvasTexture(scene, SKILL_CELESTIAL_SPARK_KEY, spPx, spPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(spC, spC, 0, spC, spC, spC);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    glow.addColorStop(0.32, "rgba(255, 255, 255, 0.45)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, spPx, spPx);

    ctx.fillStyle = "#ffffff";
    const arm = spC * 0.88;
    const w = 1.6;
    ctx.beginPath();
    ctx.moveTo(spC, spC - arm);
    ctx.lineTo(spC + w, spC - w);
    ctx.lineTo(spC + arm, spC);
    ctx.lineTo(spC + w, spC + w);
    ctx.lineTo(spC, spC + arm);
    ctx.lineTo(spC - w, spC + w);
    ctx.lineTo(spC - arm, spC);
    ctx.lineTo(spC - w, spC - w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Sóng Nhiệt kiểu vệt cọ bọt trào (2 lớp độ phân giải cao 280x420, tơi xước ở biên và đuôi).
  const hwCfg = GAME_CONFIG.SKILLS.HEAT_WAVE;
  const hwW = hwCfg.WAVE_TEX_W;
  const hwH = hwCfg.WAVE_TEX_H;
  const waveNoise = (seed: number, idx: number): number => {
    const raw = Math.sin(seed * 12.9898 + idx * 78.233) * 43758.5453;
    return raw - Math.floor(raw);
  };
  const drawBrushPill = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    alpha: number
  ): void => {
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  createCanvasTexture(scene, SKILL_HEAT_WAVE_KEY, hwW, hwH, (ctx) => {
    ctx.save();
    // Lớp nền vệt cọ xước dài tỏa tơi ở hai rìa và đuôi sóng.
    for (let i = 0; i < 128; i++) {
      const n0 = waveNoise(1, i);
      const n1 = waveNoise(2, i);
      const n2 = waveNoise(3, i);
      const n3 = waveNoise(4, i);
      const u = n0 * 2 - 1;
      const edgeFade = Math.max(0.06, 1 - u * u * 0.94);
      const archY = hwH * (0.09 + 0.14 * u * u);
      const x = hwW * (0.5 + u * 0.45);
      const y = archY + n1 * (hwH * 0.72) * (0.42 + 0.58 * edgeFade);
      const depthRatio = Math.max(0, Math.min(1, (y - archY) / (hwH * 0.76)));
      const rx = 4.2 + n2 * 9.5 * (1 - depthRatio * 0.42);
      const ry = 22 + n3 * 44 * (0.65 + 0.45 * depthRatio);
      const alpha = (0.34 + n2 * 0.34) * (1 - depthRatio * 0.8) * edgeFade;
      if (alpha > 0.035) drawBrushPill(ctx, x, y, rx, ry, alpha);
    }

    // Lớp thân sóng đậm tạo khối vòm trào sắc nét ở 62% phần trên.
    for (let i = 0; i < 78; i++) {
      const n0 = waveNoise(11, i);
      const n1 = waveNoise(12, i);
      const n2 = waveNoise(13, i);
      const n3 = waveNoise(14, i);
      const u = (n0 * 2 - 1) * 0.88;
      const edgeFade = Math.max(0.14, 1 - u * u * 0.96);
      const archY = hwH * (0.08 + 0.13 * u * u);
      const x = hwW * (0.5 + u * 0.42);
      const y = archY + n1 * (hwH * 0.42) * edgeFade;
      const depthRatio = Math.max(0, Math.min(1, (y - archY) / (hwH * 0.46)));
      const rx = 5.5 + n2 * 11.5;
      const ry = 18 + n3 * 34;
      const alpha = (0.56 + n2 * 0.3) * (1 - depthRatio * 0.62) * edgeFade;
      if (alpha > 0.05) drawBrushPill(ctx, x, y, rx, ry, alpha);
    }

    ctx.globalCompositeOperation = "destination-in";
    const hMask = ctx.createLinearGradient(0, 0, hwW, 0);
    hMask.addColorStop(0, "rgba(255, 255, 255, 0)");
    hMask.addColorStop(0.1, "rgba(255, 255, 255, 0.88)");
    hMask.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    hMask.addColorStop(0.9, "rgba(255, 255, 255, 0.88)");
    hMask.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, hwW, hwH);

    const vMask = ctx.createLinearGradient(0, 0, 0, hwH);
    vMask.addColorStop(0, "rgba(255, 255, 255, 0)");
    vMask.addColorStop(0.05, "rgba(255, 255, 255, 1)");
    vMask.addColorStop(0.66, "rgba(255, 255, 255, 0.9)");
    vMask.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = vMask;
    ctx.fillRect(0, 0, hwW, hwH);
    ctx.restore();
  });

  // Lớp bọt/đỉnh sóng sáng và chấm tàn lửa tập trung phía mũi sóng (tô màu sáng hơn để tạo 2 tông).
  createCanvasTexture(scene, SKILL_HEAT_WAVE_CREST_KEY, hwW, hwH, (ctx) => {
    ctx.save();
    for (let i = 0; i < 86; i++) {
      const n0 = waveNoise(21, i);
      const n1 = waveNoise(22, i);
      const n2 = waveNoise(23, i);
      const n3 = waveNoise(24, i);
      const u = (n0 * 2 - 1) * 0.9;
      const edgeFade = Math.max(0.1, 1 - u * u * 1.04);
      const archY = hwH * (0.07 + 0.13 * u * u);
      const x = hwW * (0.5 + u * 0.43);
      const y = archY + n1 * (hwH * 0.36);
      const depthRatio = Math.max(0, Math.min(1, (y - archY) / (hwH * 0.4)));
      const rx = 2.8 + n2 * 7.2;
      const ry = 10 + n3 * 22;
      const alpha = (0.52 + n2 * 0.42) * (1 - depthRatio * 0.84) * edgeFade;
      if (alpha > 0.06) drawBrushPill(ctx, x, y, rx, ry, alpha);
    }

    for (let i = 0; i < 58; i++) {
      const n0 = waveNoise(31, i);
      const n1 = waveNoise(32, i);
      const n2 = waveNoise(33, i);
      const u = (n0 * 2 - 1) * 0.86;
      const archY = hwH * (0.07 + 0.13 * u * u);
      const x = hwW * (0.5 + u * 0.43);
      const y = archY + n1 * (hwH * 0.48);
      const r = 1.6 + n2 * 3.1;
      drawBrushPill(ctx, x, y, r, r * (1.3 + n2 * 1.6), 0.72 + n2 * 0.24);
    }

    ctx.globalCompositeOperation = "destination-in";
    const hMask = ctx.createLinearGradient(0, 0, hwW, 0);
    hMask.addColorStop(0, "rgba(255, 255, 255, 0)");
    hMask.addColorStop(0.12, "rgba(255, 255, 255, 1)");
    hMask.addColorStop(0.88, "rgba(255, 255, 255, 1)");
    hMask.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, hwW, hwH);
    ctx.restore();
  });

  // Dải khí lạnh Hàn Băng: sương băng vệt cọ nhẹ hơn + 14 bông tuyết 6 cánh sắc nét.
  const frW = hwCfg.FROST_TEX_W;
  const frH = hwCfg.FROST_TEX_H;
  createCanvasTexture(scene, SKILL_HEAT_FROST_STRIP_KEY, frW, frH, (ctx) => {
    ctx.save();
    for (let i = 0; i < 72; i++) {
      const n0 = waveNoise(41, i);
      const n1 = waveNoise(42, i);
      const n2 = waveNoise(43, i);
      const n3 = waveNoise(44, i);
      const u = (n0 * 2 - 1) * 0.88;
      const edgeFade = Math.max(0.08, 1 - u * u * 1.05);
      const x = frW * (0.5 + u * 0.44);
      const y = frH * (0.05 + n1 * 0.9);
      const rx = 5 + n2 * 12;
      const ry = 22 + n3 * 40;
      ctx.fillStyle = `rgba(125, 211, 252, ${((0.12 + n2 * 0.13) * edgeFade).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(224, 242, 254, 0.82)";
    ctx.lineWidth = 1.5;
    for (let s = 0; s < 14; s++) {
      const sx = frW * (0.18 + waveNoise(51, s) * 0.64);
      const sy = frH * (0.08 + waveNoise(52, s) * 0.84);
      const sr = 5.5 + waveNoise(53, s) * 5.8;
      ctx.beginPath();
      for (let arm = 0; arm < 3; arm++) {
        const ang = (Math.PI / 3) * arm;
        const dx = Math.cos(ang) * sr;
        const dy = Math.sin(ang) * sr;
        ctx.moveTo(sx - dx, sy - dy);
        ctx.lineTo(sx + dx, sy + dy);
      }
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "destination-in";
    const hMask = ctx.createLinearGradient(0, 0, frW, 0);
    hMask.addColorStop(0, "rgba(255, 255, 255, 0)");
    hMask.addColorStop(0.14, "rgba(255, 255, 255, 0.9)");
    hMask.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    hMask.addColorStop(0.86, "rgba(255, 255, 255, 0.9)");
    hMask.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, frW, frH);

    const vFade = ctx.createLinearGradient(0, 0, 0, frH);
    vFade.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    vFade.addColorStop(0.08, "rgba(255, 255, 255, 1)");
    vFade.addColorStop(0.92, "rgba(255, 255, 255, 1)");
    vFade.addColorStop(1, "rgba(255, 255, 255, 0.08)");
    ctx.fillStyle = vFade;
    ctx.fillRect(0, 0, frW, frH);
    ctx.restore();
  });

  // Lửa Thiêu kiểu ảnh mẫu: các lưỡi lửa sơn dầu sắc nét (màu trắng thuần để setTint flat-shaded ở NORMAL blend).
  const flCfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;

  // Lưỡi lửa A (72×108): bản rộng có răng cưa nhọn hướng lên (-Y), thân đặc chắc không nhòe.
  const taW = flCfg.TONGUE_A_TEX_W;
  const taH = flCfg.TONGUE_A_TEX_H;
  const taCx = taW * 0.5;
  createCanvasTexture(scene, SKILL_FLAME_TONGUE_A_KEY, taW, taH, (ctx) => {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(taCx, taH * 0.04);
    ctx.lineTo(taCx + taW * 0.14, taH * 0.28);
    ctx.lineTo(taCx + taW * 0.28, taH * 0.14);
    ctx.lineTo(taCx + taW * 0.34, taH * 0.44);
    ctx.lineTo(taCx + taW * 0.46, taH * 0.38);
    ctx.lineTo(taCx + taW * 0.42, taH * 0.68);
    ctx.lineTo(taCx + taW * 0.3, taH * 0.88);
    ctx.quadraticCurveTo(taCx, taH * 0.98, taCx - taW * 0.3, taH * 0.88);
    ctx.lineTo(taCx - taW * 0.44, taH * 0.66);
    ctx.lineTo(taCx - taW * 0.46, taH * 0.36);
    ctx.lineTo(taCx - taW * 0.3, taH * 0.46);
    ctx.lineTo(taCx - taW * 0.26, taH * 0.18);
    ctx.lineTo(taCx - taW * 0.12, taH * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Lưỡi lửa B (64×104): dáng thon uốn nhẹ bất đối xứng, tạo cạnh lửa xé tự nhiên.
  const tbW = flCfg.TONGUE_B_TEX_W;
  const tbH = flCfg.TONGUE_B_TEX_H;
  const tbCx = tbW * 0.5;
  createCanvasTexture(scene, SKILL_FLAME_TONGUE_B_KEY, tbW, tbH, (ctx) => {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(tbCx + tbW * 0.06, tbH * 0.04);
    ctx.lineTo(tbCx + tbW * 0.22, tbH * 0.32);
    ctx.lineTo(tbCx + tbW * 0.38, tbH * 0.22);
    ctx.lineTo(tbCx + tbW * 0.34, tbH * 0.5);
    ctx.lineTo(tbCx + tbW * 0.44, tbH * 0.66);
    ctx.lineTo(tbCx + tbW * 0.22, tbH * 0.9);
    ctx.lineTo(tbCx - tbW * 0.06, tbH * 0.94);
    ctx.lineTo(tbCx - tbW * 0.28, tbH * 0.84);
    ctx.lineTo(tbCx - tbW * 0.42, tbH * 0.54);
    ctx.lineTo(tbCx - tbW * 0.26, tbH * 0.42);
    ctx.lineTo(tbCx - tbW * 0.32, tbH * 0.2);
    ctx.lineTo(tbCx - tbW * 0.08, tbH * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Tàn lửa C (40×68): mảnh lửa rời hẹp sắc nhọn ở rìa và đuôi đỏ thẫm.
  const emW = flCfg.EMBER_TEX_W;
  const emH = flCfg.EMBER_TEX_H;
  const emCx = emW * 0.5;
  createCanvasTexture(scene, SKILL_FLAME_EMBER_KEY, emW, emH, (ctx) => {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(emCx, emH * 0.05);
    ctx.lineTo(emCx + emW * 0.26, emH * 0.36);
    ctx.lineTo(emCx + emW * 0.4, emH * 0.28);
    ctx.lineTo(emCx + emW * 0.32, emH * 0.68);
    ctx.lineTo(emCx + emW * 0.08, emH * 0.94);
    ctx.lineTo(emCx - emW * 0.16, emH * 0.86);
    ctx.lineTo(emCx - emW * 0.36, emH * 0.6);
    ctx.lineTo(emCx - emW * 0.28, emH * 0.3);
    ctx.lineTo(emCx - emW * 0.12, emH * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Vầng sáng ấm ở nòng phun Lửa Thiêu (ADD blend).
  const fmPx = flCfg.MUZZLE_GLOW_TEX_PX;
  const fmC = fmPx / 2;
  createCanvasTexture(scene, SKILL_FLAME_MUZZLE_KEY, fmPx, fmPx, (ctx) => {
    const grad = ctx.createRadialGradient(fmC, fmC, 2, fmC, fmC, fmC);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.28, "rgba(254, 243, 199, 0.6)");
    grad.addColorStop(0.62, "rgba(251, 146, 60, 0.22)");
    grad.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fmPx, fmPx);
  });

  // Vệ Tinh: quả cầu năng lượng trắng thường và 3 biến thể đồng bộ ngôn ngữ ánh sáng.
  const satCfg = GAME_CONFIG.SKILLS.SATELLITE;
  const satPx = satCfg.TEXTURE_PX;
  const satC = satPx / 2;

  // Vệ Tinh thường: quả cầu năng lượng trắng thuần, hào quang mịn, tâm trắng rực.
  createCanvasTexture(scene, SKILL_SATELLITE_ORB_KEY, satPx, satPx, (ctx) => {
    ctx.save();
    const halo = ctx.createRadialGradient(satC, satC, satC * 0.08, satC, satC, satC);
    halo.addColorStop(0, "rgba(255, 255, 255, 1)");
    halo.addColorStop(0.32, "rgba(255, 255, 255, 0.88)");
    halo.addColorStop(0.58, "rgba(241, 245, 249, 0.42)");
    halo.addColorStop(0.84, "rgba(226, 232, 240, 0.12)");
    halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, satPx, satPx);

    const bodyR = satC * 0.56;
    const bodyGrad = ctx.createRadialGradient(satC, satC, 1, satC, satC, bodyR);
    bodyGrad.addColorStop(0, "#ffffff");
    bodyGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.94)");
    bodyGrad.addColorStop(1, "rgba(248, 250, 252, 0.18)");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(satC, satC, bodyR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(satC, satC, bodyR * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 5;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(satC, satC, satC * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Phản Trọng Lực: quả cầu năng lượng trắng–xanh ngọc kèm 2 cung vòng xoáy đối xứng.
  createCanvasTexture(scene, SKILL_SATELLITE_ANTIGRAV_KEY, satPx, satPx, (ctx) => {
    ctx.save();
    const halo = ctx.createRadialGradient(satC, satC, satC * 0.08, satC, satC, satC);
    halo.addColorStop(0, "rgba(255, 255, 255, 1)");
    halo.addColorStop(0.32, "rgba(153, 246, 228, 0.84)");
    halo.addColorStop(0.6, "rgba(45, 212, 191, 0.34)");
    halo.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, satPx, satPx);

    const bodyR = satC * 0.54;
    const bodyGrad = ctx.createRadialGradient(satC, satC, 1, satC, satC, bodyR);
    bodyGrad.addColorStop(0, "#ffffff");
    bodyGrad.addColorStop(0.55, "rgba(153, 246, 228, 0.92)");
    bodyGrad.addColorStop(1, "rgba(45, 212, 191, 0.16)");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(satC, satC, bodyR, 0, Math.PI * 2);
    ctx.fill();

    // 2 cung vòng xoáy phản trọng lực sáng đối xứng
    const swirlR = satC * 0.78;
    ctx.strokeStyle = "#99f6e4";
    ctx.shadowColor = "#2dd4bf";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      const start = i * Math.PI - 0.55;
      ctx.beginPath();
      ctx.arc(satC, satC, swirlR, start, start + 1.65);
      ctx.stroke();

      const tipA = start + 1.65;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(satC + Math.cos(tipA) * swirlR, satC + Math.sin(tipA) * swirlR, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 5;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(satC, satC, satC * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Đá Vũ Trụ: khối năng lượng kết tinh đa giác rực sáng hổ phách–vàng trắng.
  const rockPx = satCfg.ROCK_TEXTURE_PX;
  const rockC = rockPx / 2;
  createCanvasTexture(scene, SKILL_SATELLITE_ROCK_KEY, rockPx, rockPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(rockC, rockC, 2, rockC, rockC, rockC);
    glow.addColorStop(0, "rgba(255, 251, 235, 0.96)");
    glow.addColorStop(0.45, "rgba(253, 224, 71, 0.58)");
    glow.addColorStop(0.76, "rgba(245, 158, 11, 0.22)");
    glow.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, rockPx, rockPx);

    ctx.translate(rockC, rockC);
    const traceCrystal = (scale: number): void => {
      ctx.beginPath();
      ctx.moveTo(0, -12 * scale);
      ctx.lineTo(10 * scale, -7 * scale);
      ctx.lineTo(12 * scale, 4 * scale);
      ctx.lineTo(5 * scale, 12 * scale);
      ctx.lineTo(-7 * scale, 10 * scale);
      ctx.lineTo(-12 * scale, 1 * scale);
      ctx.lineTo(-8 * scale, -9 * scale);
      ctx.closePath();
    };

    const crystalGrad = ctx.createRadialGradient(-1, -1, 1, 0, 0, 13);
    crystalGrad.addColorStop(0, "#fffbeb");
    crystalGrad.addColorStop(0.5, "#fde047");
    crystalGrad.addColorStop(1, "rgba(245, 158, 11, 0.88)");
    traceCrystal(1);
    ctx.fillStyle = crystalGrad;
    ctx.shadowColor = "#f59e0b";
    ctx.shadowBlur = 7;
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();

    traceCrystal(0.54);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.restore();
  });

  // Tân Tinh: quả cầu siêu tân tinh năng lượng trắng chói + nhật hoa + 8 tia lóe mềm.
  const novaPx = satCfg.NOVA_TEXTURE_PX;
  const novaC = novaPx / 2;
  createCanvasTexture(scene, SKILL_SATELLITE_NOVA_KEY, novaPx, novaPx, (ctx) => {
    ctx.save();
    const outer = ctx.createRadialGradient(novaC, novaC, novaC * 0.08, novaC, novaC, novaC);
    outer.addColorStop(0, "rgba(255, 255, 255, 1)");
    outer.addColorStop(0.32, "rgba(255, 255, 255, 0.94)");
    outer.addColorStop(0.48, "rgba(245, 208, 254, 0.78)");
    outer.addColorStop(0.68, "rgba(232, 121, 249, 0.36)");
    outer.addColorStop(0.88, "rgba(192, 132, 252, 0.12)");
    outer.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, novaPx, novaPx);

    // 8 tia lóe năng lượng mềm tỏa đều quanh tâm
    ctx.save();
    ctx.translate(novaC, novaC);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const rayLen = i % 2 === 0 ? novaC * 0.92 : novaC * 0.76;
      const rayW = i % 2 === 0 ? novaC * 0.1 : novaC * 0.07;
      ctx.save();
      ctx.rotate(ang);
      const rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
      rayGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      rayGrad.addColorStop(0.48, "rgba(245, 208, 254, 0.52)");
      rayGrad.addColorStop(1, "rgba(232, 121, 249, 0)");
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, -rayW);
      ctx.lineTo(rayLen, 0);
      ctx.lineTo(0, rayW);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Vòng hào quang nhật hoa sáng đồng tâm
    ctx.strokeStyle = "rgba(245, 208, 254, 0.88)";
    ctx.shadowColor = "#e879f9";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(novaC, novaC, novaC * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(novaC, novaC, novaC * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Tâm trắng rực chiếm lõi rộng
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(novaC, novaC, novaC * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Vùng Điện Từ: 4 biến thể có cấu trúc điện trường riêng (không nền, rìa có cực phóng điện & hình khối riêng).
  const emPx = GAME_CONFIG.SKILLS.EM_FIELD.TEXTURE_PX;
  const emC = emPx / 2;
  const drawEmField = (
    key: string,
    variant: "normal" | "surge" | "emp" | "monarch",
    rimHex: string,
    innerHex: string
  ): void => {
    createCanvasTexture(scene, key, emPx, emPx, (ctx) => {
      ctx.save();
      const rimR = emC * 0.89;

      const drawNodes = (count: number, radius: number, dotR: number, color: string): void => {
        ctx.save();
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count;
          const nx = emC + Math.cos(ang) * radius;
          const ny = emC + Math.sin(ang) * radius;
          ctx.fillStyle = color;
          ctx.shadowColor = rimHex;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(nx, ny, dotR, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(nx, ny, dotR * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      // Vòng ranh giới điện chính
      ctx.strokeStyle = rimHex;
      ctx.shadowColor = rimHex;
      ctx.shadowBlur = variant === "surge" ? 12 : 9;
      ctx.lineWidth = variant === "surge" ? 3.4 : 2.6;
      ctx.beginPath();
      ctx.arc(emC, emC, rimR, 0, Math.PI * 2);
      ctx.stroke();

      if (variant === "normal") {
        drawNodes(6, rimR, 3.2, rimHex);
      } else if (variant === "surge") {
        // Vòng đôi cao áp + 8 gai phóng corona ngắn quanh viền
        ctx.shadowBlur = 8;
        ctx.strokeStyle = innerHex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(emC, emC, emC * 0.81, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8;
          const r0 = rimR - 8;
          const r1 = rimR + 7;
          const midA = ang + 0.06 * (i % 2 === 0 ? 1 : -1);
          ctx.beginPath();
          ctx.moveTo(emC + Math.cos(ang) * r0, emC + Math.sin(ang) * r0);
          ctx.lineTo(emC + Math.cos(midA) * rimR, emC + Math.sin(midA) * rimR);
          ctx.lineTo(emC + Math.cos(ang) * r1, emC + Math.sin(ang) * r1);
          ctx.stroke();
        }
        drawNodes(8, rimR, 3.8, rimHex);
      } else if (variant === "emp") {
        // 2 vòng xung đồng tâm mảnh + 4 cung ngoặc tụ điện đối xứng
        ctx.shadowBlur = 3;
        ctx.strokeStyle = innerHex;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(emC, emC, emC * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(emC, emC, emC * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowColor = rimHex;
        ctx.shadowBlur = 8;
        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 3.2;
        for (let i = 0; i < 4; i++) {
          const start = (Math.PI / 2) * i - 0.34;
          const end = start + 0.68;
          ctx.beginPath();
          ctx.arc(emC, emC, rimR - 5, start, end);
          ctx.stroke();
        }
        drawNodes(4, rimR, 3.5, rimHex);
      } else {
        // Nhà Vua: khung bát giác điện + 8 đỉnh vương miện mờ + 8 cực phát sáng
        ctx.shadowBlur = 6;
        ctx.strokeStyle = innerHex;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8;
          const vx = emC + Math.cos(ang) * (emC * 0.83);
          const vy = emC + Math.sin(ang) * (emC * 0.83);
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + Math.PI / 8;
          const vx = emC + Math.cos(ang) * (emC * 0.78);
          const vy = emC + Math.sin(ang) * (emC * 0.78);
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        drawNodes(8, rimR, 4, rimHex);
      }
      ctx.restore();
    });
  };
  drawEmField(SKILL_EM_FIELD_RING_KEY, "normal", "#38bdf8", "rgba(186, 230, 253, 0.72)");
  drawEmField(SKILL_EM_FIELD_SURGE_KEY, "surge", "#c084fc", "rgba(245, 208, 254, 0.85)");
  drawEmField(SKILL_EM_FIELD_EMP_KEY, "emp", "#22d3ee", "rgba(165, 243, 252, 0.8)");
  drawEmField(SKILL_EM_FIELD_MONARCH_KEY, "monarch", "#facc15", "rgba(254, 249, 195, 0.85)");

  // Hố Không Gian: 4 biến thể xoáy hố đen neon (thường, sụp đổ, nuốt chửng, nứt vỡ).
  const vrPx = GAME_CONFIG.SKILLS.VOID_RIFT.TEXTURE_PX;
  const vrC = vrPx / 2;
  const drawVoidRift = (
    key: string,
    variant: "normal" | "collapse" | "devour" | "fracture",
    outerRgba: string,
    midHex: string,
    rimHex: string
  ): void => {
    createCanvasTexture(scene, key, vrPx, vrPx, (ctx) => {
      ctx.save();
      const outerGrad = ctx.createRadialGradient(vrC, vrC, vrC * 0.14, vrC, vrC, vrC * 0.96);
      outerGrad.addColorStop(0, "rgba(2, 1, 9, 0.96)");
      outerGrad.addColorStop(0.28, "rgba(15, 6, 30, 0.88)");
      outerGrad.addColorStop(0.46, midHex);
      outerGrad.addColorStop(0.72, outerRgba);
      outerGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = outerGrad;
      ctx.fillRect(0, 0, vrPx, vrPx);

      // Các cung xoắn ốc bồi tụ quanh chân trời sự kiện
      const armCount = variant === "fracture" ? 5 : 4;
      for (let i = 0; i < armCount; i++) {
        const baseA = (Math.PI * 2 * i) / armCount;
        ctx.strokeStyle = rimHex;
        ctx.shadowColor = rimHex;
        ctx.shadowBlur = 10;
        ctx.lineWidth = variant === "fracture" ? 3.2 : 2.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const t = s / 18;
          const r = vrC * (0.28 + t * 0.56);
          const ang = baseA + t * 1.65;
          const px = vrC + Math.cos(ang) * r;
          const py = vrC + Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Chi tiết riêng theo biến thể
      ctx.shadowColor = rimHex;
      ctx.shadowBlur = 8;
      if (variant === "fracture") {
        ctx.strokeStyle = "#fef9c3";
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI * 2 * k) / 6 + 0.25;
          ctx.beginPath();
          ctx.moveTo(vrC + Math.cos(ang) * vrC * 0.22, vrC + Math.sin(ang) * vrC * 0.22);
          ctx.lineTo(vrC + Math.cos(ang + 0.14) * vrC * 0.52, vrC + Math.sin(ang + 0.14) * vrC * 0.52);
          ctx.lineTo(vrC + Math.cos(ang - 0.08) * vrC * 0.84, vrC + Math.sin(ang - 0.08) * vrC * 0.84);
          ctx.stroke();
        }
      } else if (variant === "devour") {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI * 2 * k) / 6;
          ctx.beginPath();
          ctx.arc(vrC, vrC, vrC * 0.66, ang, ang + 0.48);
          ctx.stroke();
        }
      } else if (variant === "collapse") {
        ctx.strokeStyle = "rgba(254, 202, 202, 0.9)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(vrC, vrC, vrC * 0.38, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Lõi sự kiện sắc nét ở tâm
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(2, 1, 9, 0.96)";
      ctx.beginPath();
      ctx.arc(vrC, vrC, vrC * 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rimHex;
      ctx.shadowColor = rimHex;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(vrC, vrC, vrC * 0.27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  };
  drawVoidRift(SKILL_VOID_RIFT_KEY, "normal", "rgba(168, 85, 247, 0.26)", "rgba(192, 132, 252, 0.56)", "#c084fc");
  drawVoidRift(SKILL_VOID_RIFT_COLLAPSE_KEY, "collapse", "rgba(244, 63, 94, 0.28)", "rgba(251, 113, 133, 0.6)", "#fb7185");
  drawVoidRift(SKILL_VOID_RIFT_DEVOUR_KEY, "devour", "rgba(56, 189, 248, 0.26)", "rgba(125, 211, 252, 0.58)", "#38bdf8");
  drawVoidRift(SKILL_VOID_RIFT_FRACTURE_KEY, "fracture", "rgba(250, 204, 21, 0.28)", "rgba(253, 224, 71, 0.62)", "#facc15");

  // 14. 3 vật phẩm Power-up mới (GĐ6, §8.3): Hồi máu, Tăng tấn công, Bất tử
  const puPx = GAME_CONFIG.POWERUPS.TEXTURE_PX;
  const puC = puPx / 2;
  const traceHex = (ctx: CanvasRenderingContext2D, radius: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 2;
      const px = puC + Math.cos(ang) * radius;
      const py = puC + Math.sin(ang) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Hồi máu (xanh ngọc + chữ thập trắng)
  createCanvasTexture(scene, powerUpTextureKey("heal"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(74, 222, 128, 0.5)");
    glow.addColorStop(0.65, "rgba(34, 197, 94, 0.2)");
    glow.addColorStop(1, "rgba(34, 197, 94, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(5, 46, 22, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "#4ade80";
    ctx.shadowColor = "#4ade80";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowBlur = 4;
    ctx.shadowColor = "#ffffff";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(puC - 2.4, puC - 8, 4.8, 16);
    ctx.fillRect(puC - 8, puC - 2.4, 16, 4.8);
    ctx.restore();
  });

  // Tăng tấn công (cam vàng + mũi tên đôi hướng lên)
  createCanvasTexture(scene, powerUpTextureKey("atkBoost"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(251, 146, 60, 0.55)");
    glow.addColorStop(0.65, "rgba(249, 115, 22, 0.2)");
    glow.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(45, 16, 4, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "#fb923c";
    ctx.shadowColor = "#f97316";
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowBlur = 4;
    ctx.shadowColor = "#fde047";
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(puC - 6.5, puC + 1);
    ctx.lineTo(puC, puC - 6.5);
    ctx.lineTo(puC + 6.5, puC + 1);
    ctx.moveTo(puC - 5.5, puC + 7);
    ctx.lineTo(puC, puC + 0.5);
    ctx.lineTo(puC + 5.5, puC + 7);
    ctx.stroke();
    ctx.restore();
  });

  // Bất tử (xanh dương/tím + khiên sáng trắng)
  createCanvasTexture(scene, powerUpTextureKey("invincible"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.55)");
    glow.addColorStop(0.65, "rgba(192, 132, 252, 0.22)");
    glow.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 4;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(puC, puC - 8);
    ctx.lineTo(puC + 6.8, puC - 4.5);
    ctx.lineTo(puC + 5.5, puC + 3);
    ctx.lineTo(puC, puC + 8.5);
    ctx.lineTo(puC - 5.5, puC + 3);
    ctx.lineTo(puC - 6.8, puC - 4.5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  });

  // Giảm hồi chiêu (cyan + tia chớp trắng)
  createCanvasTexture(scene, powerUpTextureKey("cdrBoost"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(34, 211, 238, 0.55)");
    glow.addColorStop(0.65, "rgba(6, 182, 212, 0.2)");
    glow.addColorStop(1, "rgba(6, 182, 212, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(8, 30, 44, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#22d3ee";
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 4;
    ctx.fillStyle = "#ecfeff";
    ctx.beginPath();
    ctx.moveTo(puC + 2, puC - 8.5);
    ctx.lineTo(puC - 5.5, puC + 0.8);
    ctx.lineTo(puC - 0.5, puC + 0.8);
    ctx.lineTo(puC - 2.2, puC + 8.5);
    ctx.lineTo(puC + 5.8, puC - 1.2);
    ctx.lineTo(puC + 0.6, puC - 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Chí mạng (đỏ hồng + sao 4 cánh vàng sáng)
  createCanvasTexture(scene, powerUpTextureKey("critBoost"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(244, 63, 94, 0.55)");
    glow.addColorStop(0.65, "rgba(225, 29, 72, 0.22)");
    glow.addColorStop(1, "rgba(225, 29, 72, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(48, 8, 22, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#f43f5e";
    ctx.shadowColor = "#f43f5e";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 4;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(puC, puC - 9);
    ctx.lineTo(puC + 2.6, puC - 2.6);
    ctx.lineTo(puC + 9, puC);
    ctx.lineTo(puC + 2.6, puC + 2.6);
    ctx.lineTo(puC, puC + 9);
    ctx.lineTo(puC - 2.6, puC + 2.6);
    ctx.lineTo(puC - 9, puC);
    ctx.lineTo(puC - 2.6, puC - 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Tăng hiệu suất EXP (tím neon + thoi EXP đôi)
  createCanvasTexture(scene, powerUpTextureKey("expBoost"), puPx, puPx, (ctx) => {
    ctx.save();
    const glow = ctx.createRadialGradient(puC, puC, 2, puC, puC, puC);
    glow.addColorStop(0, "rgba(192, 132, 252, 0.55)");
    glow.addColorStop(0.65, "rgba(168, 85, 247, 0.22)");
    glow.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, puPx, puPx);

    traceHex(ctx, puC * 0.62);
    ctx.fillStyle = "rgba(32, 10, 52, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#c084fc";
    ctx.shadowColor = "#c084fc";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowColor = "#f5d0fe";
    ctx.shadowBlur = 4;
    ctx.strokeStyle = "#f5d0fe";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(puC, puC - 8.5);
    ctx.lineTo(puC + 6.5, puC);
    ctx.lineTo(puC, puC + 8.5);
    ctx.lineTo(puC - 6.5, puC);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#f5d0fe";
    ctx.beginPath();
    ctx.moveTo(puC, puC - 4);
    ctx.lineTo(puC + 3, puC);
    ctx.lineTo(puC, puC + 4);
    ctx.lineTo(puC - 3, puC);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}
