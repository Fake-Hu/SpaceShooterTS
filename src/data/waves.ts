import { GAME_CONFIG } from "../config";
import { getFormationOffsets } from "../game/formulas";
import type { BossWaveSpec, EnemyBagStage, FormatWaveSpec, StageId } from "../types";
import { STAGES } from "./stages";

// GĐ3 (ROGUELITE_PLAN §7): Tầng 1 — Túi ngẫu nhiên theo mốc đồng hồ trận.
export const ENEMY_BAGS: readonly EnemyBagStage[] = [
  {
    id: "bag_stage_1",
    label: "0–2 phút",
    fromMs: 0,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "square", tier: "normal", count: 1 }
    ]
  },
  {
    id: "bag_stage_2",
    label: "2–3 phút",
    fromMs: 120000,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 4 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 }
    ]
  },
  {
    id: "bag_stage_3",
    label: "3–6 phút",
    fromMs: 180000,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 4 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "triangle", tier: "elite", count: 1 }
    ]
  },
  {
    id: "bag_stage_4",
    label: "6–9 phút",
    fromMs: 360000,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 4 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "paperPlane", tier: "elite", count: 1 },
      { shape: "square", tier: "elite", count: 1 },
      { shape: "triangle", tier: "super", count: 1 }
    ]
  },
  {
    id: "bag_stage_5",
    label: "9–12 phút",
    fromMs: 540000,
    entries: [
      { shape: "circle", tier: "normal", count: 4 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "square", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 2 },
      { shape: "triangle", tier: "elite", count: 1 },
      { shape: "square", tier: "elite", count: 1 },
      { shape: "paperPlane", tier: "elite", count: 1 },
      { shape: "triangle", tier: "super", count: 1 },
      { shape: "circle", tier: "super", count: 1 }
    ]
  }
];

export const ENEMY_BAGS_STAGE_2: readonly EnemyBagStage[] = [
  {
    id: "stage2_bag_1",
    label: "0–2 phút",
    fromMs: 0,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 4 },
      { shape: "paperPlane", tier: "normal", count: 1 }
    ]
  },
  {
    id: "stage2_bag_2",
    label: "2–4 phút",
    fromMs: 120000,
    entries: [
      { shape: "circle", tier: "normal", count: 5 },
      { shape: "triangle", tier: "normal", count: 4 },
      { shape: "paperPlane", tier: "normal", count: 3 },
      { shape: "circle", tier: "elite", count: 1 }
    ]
  },
  {
    id: "stage2_bag_3",
    label: "4–6 phút",
    fromMs: 240000,
    entries: [
      { shape: "circle", tier: "normal", count: 4 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "paperPlane", tier: "normal", count: 3 },
      { shape: "rectangle", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "triangle", tier: "elite", count: 1 }
    ]
  },
  {
    id: "stage2_bag_4",
    label: "6–8 phút",
    fromMs: 360000,
    entries: [
      { shape: "circle", tier: "normal", count: 4 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "paperPlane", tier: "normal", count: 3 },
      { shape: "rectangle", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 1 },
      { shape: "paperPlane", tier: "elite", count: 1 },
      { shape: "rectangle", tier: "elite", count: 1 },
      { shape: "triangle", tier: "super", count: 1 }
    ]
  },
  {
    id: "stage2_bag_5",
    label: "8–10 phút",
    fromMs: 480000,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 3 },
      { shape: "paperPlane", tier: "normal", count: 3 },
      { shape: "rectangle", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 2 },
      { shape: "paperPlane", tier: "elite", count: 1 },
      { shape: "rectangle", tier: "elite", count: 1 },
      { shape: "circle", tier: "super", count: 1 },
      { shape: "triangle", tier: "super", count: 1 }
    ]
  },
  {
    id: "stage2_bag_6",
    label: "10–12 phút",
    fromMs: 600000,
    entries: [
      { shape: "circle", tier: "normal", count: 3 },
      { shape: "triangle", tier: "normal", count: 2 },
      { shape: "paperPlane", tier: "normal", count: 3 },
      { shape: "rectangle", tier: "normal", count: 2 },
      { shape: "circle", tier: "elite", count: 2 },
      { shape: "triangle", tier: "elite", count: 1 },
      { shape: "paperPlane", tier: "elite", count: 2 },
      { shape: "rectangle", tier: "elite", count: 1 },
      { shape: "circle", tier: "super", count: 1 },
      { shape: "triangle", tier: "super", count: 1 },
      { shape: "rectangle", tier: "super", count: 1 }
    ]
  }
];

const STAGE_ENEMY_BAGS: Record<StageId, readonly EnemyBagStage[]> = {
  galaxy_sea: ENEMY_BAGS,
  drifting_starlight: ENEMY_BAGS_STAGE_2
};

export function getStageEnemyBags(stageId: StageId): readonly EnemyBagStage[] {
  return STAGE_ENEMY_BAGS[stageId];
}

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
const FORMAT_WAVES: readonly FormatWaveSpec[] = [
  makeFormatWave("format_line", "line", "triangle", "normal", 6, 96, 0),
  makeFormatWave("format_vee", "vee", "paperPlane", "normal", 5, 88, 56),
  makeFormatWave("format_column", "column", "square", "normal", 5, 0, 96),
  makeFormatWave("format_ring", "ring", "circle", "normal", 6, 140, 140)
];

// Màn 2 không có hình vuông (thay cột dọc bằng tam giác, không thả hình chữ nhật trước phút 4).
const FORMAT_WAVES_STAGE_2: readonly FormatWaveSpec[] = [
  makeFormatWave("s2_format_line", "line", "triangle", "normal", 6, 96, 0),
  makeFormatWave("s2_format_vee", "vee", "paperPlane", "normal", 5, 88, 56),
  makeFormatWave("s2_format_column", "column", "triangle", "normal", 5, 0, 96),
  makeFormatWave("s2_format_ring", "ring", "circle", "normal", 6, 140, 140)
];

const STAGE_FORMAT_WAVES: Record<StageId, readonly FormatWaveSpec[]> = {
  galaxy_sea: FORMAT_WAVES,
  drifting_starlight: FORMAT_WAVES_STAGE_2
};

export function getStageFormatWaves(stageId: StageId): readonly FormatWaveSpec[] {
  return STAGE_FORMAT_WAVES[stageId];
}

// GĐ3 (§7): Tầng 3 — Boss Wave theo từng màn (Màn 1: 3p/6p/9p; Màn 2: 4p/8p/12p).
const GUARD_ROTATIONS: readonly (readonly [FormatWaveSpec["shape"], FormatWaveSpec["shape"]])[] = [
  ["triangle", "square"],
  ["circle", "triangle"],
  ["paperPlane", "circle"]
];

const STAGE_2_GUARD_ROTATIONS: readonly (readonly [
  FormatWaveSpec["shape"],
  FormatWaveSpec["shape"]
])[] = [
  ["triangle", "rectangle"],
  ["circle", "rectangle"],
  ["paperPlane", "rectangle"]
];

export function getStageBossWaves(stageId: StageId): readonly BossWaveSpec[] {
  const stage = STAGES[stageId];
  const interval = Math.max(60000, stage.bossIntervalMs);
  const count = Math.max(1, Math.round(stage.durationMs / interval));
  const rotations = stageId === "drifting_starlight" ? STAGE_2_GUARD_ROTATIONS : GUARD_ROTATIONS;
  const waves: BossWaveSpec[] = [];
  for (let i = 0; i < count; i++) {
    waves.push({
      bossIndex: i + 1,
      triggerAtMs: (i + 1) * interval,
      guardCount: GAME_CONFIG.SPAWN.BOSS_GUARD_COUNT,
      guardShapes: rotations[i % rotations.length],
      guardTier: "elite",
      bossWaveDifficulty: GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY,
      isFinal: i === count - 1
    });
  }
  return waves;
}

const STAGE_BOSS_WAVES_CACHE: Record<StageId, readonly BossWaveSpec[]> = {
  galaxy_sea: getStageBossWaves("galaxy_sea"),
  drifting_starlight: getStageBossWaves("drifting_starlight")
};

export function getCachedStageBossWaves(stageId: StageId): readonly BossWaveSpec[] {
  return STAGE_BOSS_WAVES_CACHE[stageId];
}
