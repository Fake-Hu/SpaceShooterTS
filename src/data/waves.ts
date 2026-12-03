import { GAME_CONFIG } from "../config";
import { getFormationOffsets } from "../game/formulas";
import type { BossWaveSpec, EnemyBagStage, FormatWaveSpec } from "../types";

// GĐ3 (ROGUELITE_PLAN §7): Tầng 1 — Túi ngẫu nhiên theo mốc đồng hồ trận.
// Bộ 1 (0–2p) giữ đúng số liệu của chủ dự án (Tròn ×3, Tam giác ×2, Vuông ×1); các Bộ sau đề xuất tạm để cân bằng dần.
export const ENEMY_BAGS: readonly EnemyBagStage[] = [
  {
    id: "bag_stage_1",
    label: "0–2 phút",
    fromMs: 0,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 2 },
      { shape: "square", tier: "normal", count: 1 }
    ]
  },
  {
    id: "bag_stage_2",
    label: "2–4 phút",
    fromMs: 120000,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 }
    ]
  },
  {
    id: "bag_stage_3",
    label: "4–7 phút",
    fromMs: 240000,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "triangle", tier: "elite", count: 1 }
    ]
  },
  {
    id: "bag_stage_4",
    label: "7–10 phút",
    fromMs: 420000,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "paperPlane", tier: "elite", count: 1 },
      { shape: "square", tier: "elite", count: 1 },
      { shape: "triangle", tier: "super", count: 1 }
    ]
  }
];

function makeFormatWave(
  id: string,
  kind: FormatWaveSpec["kind"],
  shape: FormatWaveSpec["shape"],
  tier: FormatWaveSpec["tier"],
  count: number,
  spacingX: number,
  spacingY: number
): FormatWaveSpec {
  return {
    id,
    kind,
    shape,
    tier,
    count,
    spacingX,
    spacingY,
    offsets: getFormationOffsets(kind, count, spacingX, spacingY)
  };
}

// GĐ3 (§7): Tầng 2 — Format Wave (4 đội hình định kỳ: hàng ngang, chữ V, cột dọc, vòng tròn).
export const FORMAT_WAVES: readonly FormatWaveSpec[] = [
  makeFormatWave("format_line", "line", "triangle", "normal", 6, 96, 0),
  makeFormatWave("format_vee", "vee", "paperPlane", "normal", 5, 88, 56),
  makeFormatWave("format_column", "column", "square", "normal", 5, 0, 96),
  makeFormatWave("format_ring", "ring", "circle", "normal", 6, 140, 140)
];

// GĐ3 (§7): Tầng 3 — Boss Wave ở mốc 4p, 7p, 10p; hạ Boss 10p và hết cận vệ -> Chiến thắng.
const [boss1Ms, boss2Ms, boss3Ms] = GAME_CONFIG.SPAWN.BOSS_WAVE_TIMES_MS;

export const BOSS_WAVES: readonly BossWaveSpec[] = [
  {
    bossIndex: 1,
    triggerAtMs: boss1Ms,
    guardCount: GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT,
    guardShapes: ["triangle", "square"],
    guardTier: "normal",
    bossWaveDifficulty: GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY,
    isFinal: false
  },
  {
    bossIndex: 2,
    triggerAtMs: boss2Ms,
    guardCount: GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT,
    guardShapes: ["circle", "triangle"],
    guardTier: "normal",
    bossWaveDifficulty: GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY,
    // Tạm thời đặt đánh xong Boss 7p là chiến thắng theo yêu cầu
    isFinal: true
  },
  {
    bossIndex: 3,
    triggerAtMs: boss3Ms,
    guardCount: GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT,
    guardShapes: ["paperPlane", "circle"],
    guardTier: "normal",
    bossWaveDifficulty: GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY,
    isFinal: true
  }
];
