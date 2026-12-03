import { GAME_CONFIG } from "../config";
import type { StageId, StageSpec } from "../types";

export const DEFAULT_STAGE_ID: StageId = "galaxy_sea";

export const STAGES: Record<StageId, StageSpec> = {
  galaxy_sea: {
    id: "galaxy_sea",
    name: "Màn 1: Biển Ngân Hà",
    subtitle: "Tinh vân khởi nguyên • Giới hạn 09:00",
    desc: "Độ khó ×1,0 • Boss xuất hiện mỗi 3 phút (03:00, 06:00, 09:00).",
    difficulty: 1,
    durationMs: GAME_CONFIG.SPAWN.STAGE_DURATION_MS,
    bossIntervalMs: GAME_CONFIG.SPAWN.BOSS_INTERVAL_MS
  }
};
