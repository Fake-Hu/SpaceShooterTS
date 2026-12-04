import { GAME_CONFIG } from "../config";
import type { StageId, StageSpec } from "../types";

export const DEFAULT_STAGE_ID: StageId = "galaxy_sea";

export const STAGE_IDS: readonly StageId[] = ["galaxy_sea", "drifting_starlight"];

export const STAGES: Record<StageId, StageSpec> = {
  galaxy_sea: {
    id: "galaxy_sea",
    name: "Màn 1: Biển Ngân Hà",
    subtitle: "Tinh vân khởi nguyên • Giới hạn 09:00",
    desc: "Độ khó ×1,0 • Boss xuất hiện mỗi 3 phút (03:00, 06:00, 09:00). Hạ Boss phút 9 để chiến thắng.",
    difficulty: 1,
    durationMs: GAME_CONFIG.SPAWN.STAGE_DURATION_MS,
    bossIntervalMs: GAME_CONFIG.SPAWN.BOSS_INTERVAL_MS
  },
  drifting_starlight: {
    id: "drifting_starlight",
    name: "Màn 2: Ánh Sao Trôi",
    subtitle: "Dải ngân hà dạt trôi • Giới hạn 12:00",
    desc: "Độ khó ×1,5 • Boss xuất hiện mỗi 4 phút (04:00, 08:00, 12:00). Hạ Boss phút 12 để chiến thắng.",
    difficulty: 1.5,
    durationMs: 720000,
    bossIntervalMs: 240000
  }
};
