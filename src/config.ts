import type { DevSkillGrant, EnemyShape, EnemyTier, ExpOrbSize, MusicTrack } from "./types";

// Hệ số phóng kích cỡ hình ảnh (chủ dự án chốt 2026-12-01): quái x1,6, người chơi x1,15, Boss x1,3 so với kích cỡ gốc.
// Đổi số ở đây là đủ: kích cỡ sprite, hitbox và texture đều theo.
const PLAYER_SCALE = 1.15;
const ENEMY_SCALE = 1.6;
const BOSS_SCALE = 1.3;
// Sốc Điện gấp đôi độ dài (260 -> 520 px); Bầy Đàn của Trợ Thủ dùng chung bán kính này.
const ELECTRIC_SHOCK_BASE_LENGTH_PX = 520;

function scaledEnemySize(width: number, height: number): { WIDTH: number; HEIGHT: number } {
  return { WIDTH: Math.round(width * ENEMY_SCALE), HEIGHT: Math.round(height * ENEMY_SCALE) };
}

export const GAME_CONFIG = {
  CANVAS_WIDTH: 720,
  CANVAS_HEIGHT: 1280,
  // GĐ4 (§2 mục 8, §8.2): cấp tối đa 100, vượt cấp (Overlevel) tối đa +25 (tổng 125).
  MAX_LEVEL: 100,
  OVERLEVEL_MAX: 25,
  // GĐ5 (test nhanh mốc kỹ năng): để mảng rỗng `[]` khi chơi thường.
  // Ví dụ test: [{ id: "energyBolt", level: 9, chosenAttrs: { 5: "wolfram", 9: "detonator" }, dualPicks: { 6: 0, 7: 1 } }]
  DEV_GRANT_SKILLS: [] as readonly DevSkillGrant[],

  PHYSICS: {
    MAX_DELTA_MS: 50,
    FRAME_MS: 16.67,
    FPS_SCALE: 60
  },

  RENDER: {
    // Mở khóa Multi-Texture Batching trên iOS/Android ở ngưỡng tối thiểu chuẩn WebGL1 (8 texture/batch) thay vì bị khóa 1.
    MOBILE_MAX_TEXTURES: 8
  },

  PLAYER: {
    // Kích cỡ gốc 64x70 (các số đo trong shipShape.ts tính theo kích cỡ này), nhân với PLAYER_SCALE.
    SCALE: PLAYER_SCALE,
    BASE_WIDTH: 64,
    BASE_HEIGHT: 70,
    WIDTH: Math.round(64 * PLAYER_SCALE),
    HEIGHT: Math.round(70 * PLAYER_SCALE),
    // Lề texture để chừa chỗ cho glow viền neon của tàu.
    TEXTURE_PAD: 10,
    SPEED: 7.5,
    MAX_HP: 100,
    INVINCIBLE_MS: 1200,
    // Né thành công (GĐ2): dùng chung `invincibleUntil` (nhấp nháy như khi bị đánh) nhưng ngắn hơn INVINCIBLE_MS.
    DODGE_INVINCIBLE_MS: 600,
    // GĐ4 (§8.1): bán kính nhặt hạt EXP quanh tâm tàu và nháy phình nhẹ (micro-pulse) khi nhặt.
    EXP_PICKUP_RADIUS: 48,
    MICRO_PULSE_SCALE: 0.08,
    MICRO_PULSE_MS: 120,
    // Mỗi chiến cơ khởi đầu ở cấp 2 của kỹ năng tương ứng và nhân ×1.1 sát thương kỹ năng đó.
    SHIP_START_SKILL_LEVEL: 2,
    SHIP_SKILL_DAMAGE_FACTOR: 1.1
  },

  BULLET: {
    WIDTH: 9,
    HEIGHT: 26,
    // Phần mở rộng texture đạn để chứa hào quang rực và đuôi vệt mờ phía sau (Đạn Năng Lượng).
    TEXTURE_PAD_X: 16,
    TEXTURE_PAD_TOP: 14,
    TRAIL_LEN: 38,
    SPEED: 15.4
  },

  // GĐ5: thông số hình ảnh, pool và hành vi của 6 kỹ năng (cân bằng khớp HP quái hiện tại).
  SKILLS: {
    ENERGY_BOLT: {
      POOL_SIZE: 200,
      HIT_RADIUS: 12,
      PARALLEL_SPACING_PX: 14,
      SCATTER_CONE_DEG: 85,
      HOMING_TURN_RATE_RAD: 5.5,
      DETONATOR_AOE_RADIUS_PX: 85,
      DETONATOR_RING_MS: 220,
      DETONATOR_RING_COLOR: 0xf97316,
      DETONATOR_CORE_RING_COLOR: 0xfde047,
      HOMING_COLOR: 0xe879f9,
      WOLFRAM_COLOR: 0xbae6fd,
      WOLFRAM_PIERCE_RING_PX: 24,
      WOLFRAM_PIERCE_RING_MS: 110
    },
    WINGMAN: {
      POOL_MAX_DRONES: 8,
      BULLET_POOL_SIZE: 128,
      DRONE_TEX_PX: 32,
      BULLET_TEX_W: 32,
      BULLET_TEX_H: 44,
      BULLET_HIT_RADIUS: 12,
      BULLET_SPEED: 18.2,
      ORBIT_RADIUS_PX: 64,
      ORBIT_ANGULAR_SPEED: 1.6,
      CHAIN_INTERVAL_MS: 100,
      LEGION_COOLDOWN_REDUCTION_PER_QTY_SEC: 0.04,
      SWARM_DASH_SPEED: 18,
      SWARM_RETURN_SPEED: 14,
      SWARM_HIT_RADIUS: 18,
      SWARM_RANGE_PX: ELECTRIC_SHOCK_BASE_LENGTH_PX,
      SWARM_SLASH_RING_PX: 34,
      SWARM_SLASH_RING_MS: 140,
      FUSION_BASE_SHOTS: 1,
      FUSION_SHOTS_PER_WINGMAN: 8,
      FUSION_CONE_DEG: 85,
      FUSION_SCALE: 1.45,
      LEGION_COLOR: 0x38bdf8,
      SWARM_COLOR: 0xe879f9,
      FUSION_COLOR: 0xfacc15
    },
    FIRE_BOMB: {
      POOL_SIZE: 36,
      CLOUD_POOL_SIZE: 18,
      TEXTURE_PX: 50,
      CLOUD_TEXTURE_PX: 128,
      HIT_RADIUS: 17,
      SPEED: 11.4,
      TARGET_CONE_DEG: 85,
      EXPLOSION_RADIUS_PX: 110,
      EXPLOSION_RING_MS: 280,
      BASE_COLOR: 0xf97316,
      EXPLOSION_RING_COLOR: 0xf97316,
      CORROSIVE_COLOR: 0x84cc16,
      THERMONUCLEAR_COLOR: 0x38bdf8,
      THERMONUCLEAR_CORE_COLOR: 0xe879f9,
      FIREWORKS_COLORS: [0xf472b6, 0xfacc15, 0x38bdf8] as readonly number[],
      FIREWORKS_SPLIT_RING_COLOR: 0xfde047,
      GAS_BASE_DURATION_MS: 3000,
      GAS_TICK_MS: 500,
      GAS_DAMAGE_RATIO_PER_TICK: 0.45,
      THERMONUCLEAR_PER_QTY: 0.25,
      FIREWORKS_SPLIT_DELAY_MS: 200,
      FIREWORKS_SPREAD_DEG: 40,
      FIREWORKS_SUB_COUNT: 3
    },
    ENERGY_ORB: {
      POOL_SIZE: 72,
      TEXTURE_PX: 42,
      HIT_RADIUS: 12,
      BASE_DURATION_MS: 750,
      FADE_OUT_MS: 100,
      CHAIN_INTERVAL_MS: 100,
      SPEED: 8.8,
      CONE_DEG: 55,
      FLARE_CONE_DEG: 85,
      RETURN_SPEED: 14,
      RETURN_CAPTURE_RADIUS_PX: 24,
      FLARE_RADIUS_PX: 80,
      FLARE_DAMAGE_MUL: 2,
      FLARE_RING_MS: 240,
      BASE_COLOR: 0xfacc15,
      MAGNETIC_COLOR: 0xc084fc,
      MAGNETIC_RETURN_COLOR: 0xe879f9,
      FLARE_ORB_COLOR: 0xf97316,
      FLARE_COLOR: 0xfb7185,
      CHARGED_ORB_COLOR: 0x38bdf8,
      CHARGED_TICK_MS: 400,
      CHARGED_ZAP_INTERVAL_MS: 500,
      CHARGED_ZAP_RANGE_PX: 143,
      CHARGED_ZAP_BOLT_POOL_SIZE: 48,
      CHARGED_ZAP_BOLT_DURATION_MS: 150,
      CHARGED_ZAP_BOLT_COLOR: 0x38bdf8
    },
    ELECTRIC_SHOCK: {
      BOLT_POOL_SIZE: 64,
      BASE_LENGTH_PX: ELECTRIC_SHOCK_BASE_LENGTH_PX,
      BASE_HALF_WIDTH_PX: 14,
      BOLT_DURATION_MS: 180,
      EXTEND_DURATION_MS: 200,
      FADE_DURATION_MS: 110,
      HIGH_VOLTAGE_PROC_CHANCE: 0.5,
      HIGH_VOLTAGE_DAMAGE_MUL: 2,
      CONE_FALLBACK_DEG: 50,
      INDUCTION_CHAIN_MIN: 1,
      INDUCTION_CHAIN_MAX: 3,
      INDUCTION_CHAIN_RANGE_PX: 220,
      INDUCTION_COLOR: 0x2dd4bf,
      INDUCTION_CHAIN_COLOR: 0x67e8f9,
      INDUCTION_SPARK_RING_PX: 22,
      SUPERCONDUCTOR_HIT_RING_PX: 30,
      SUPERCONDUCTOR_CHAIN_INTERVAL_MS: 100,
      SUPERCONDUCTOR_BEAM_LENGTH_PX: 1600,
      SUPERCONDUCTOR_WIDTH_PX: 5.5,
      SUPERCONDUCTOR_JITTER_PX: 32,
      HIGH_VOLTAGE_COLOR: 0xfacc15,
      COLOR: 0x38bdf8,
      SUPERCONDUCTOR_COLOR: 0xc084fc
    },
    SNIPER_SHOT: {
      BEAM_POOL_SIZE: 32,
      BEAM_DURATION_MS: 150,
      BEAM_WIDTH_PX: 5,
      BEAM_COLOR: 0xfde047,
      STARDUST_MIN_BURSTS: 1,
      STARDUST_MAX_BURSTS: 3,
      STARDUST_BURST_INTERVAL_MS: 100,
      STARDUST_COLORS: [0x67e8f9, 0xe879f9] as readonly number[],
      CARPET_RADIUS_PX: 95,
      CARPET_CONE_DEG: 85,
      CARPET_MIN_RANGE_PX: 180,
      CARPET_MAX_RANGE_PX: 860,
      CARPET_SHOT_INTERVAL_MS: 100,
      CARPET_COLOR: 0xfbbf24,
      CARPET_RING_COLOR: 0xfef08a,
      EXCAVATE_BASE_RADIUS_MUL: 2.5,
      EXCAVATE_RADIUS_PER_QTY: 0.2,
      EXCAVATE_CORE_RATIO: 0.45,
      EXCAVATE_OUTER_DAMAGE_RATIO: 0.5,
      EXCAVATE_RING_MS: 320,
      EXCAVATE_COLOR: 0xf97316,
      EXCAVATE_CORE_RING_COLOR: 0xfde047
    },
    ARTILLERY_SUPPORT: {
      POOL_SIZE: 36,
      RETICLE_POOL_SIZE: 24,
      FIRE_ZONE_POOL_SIZE: 18,
      PENDING_CHAIN_POOL_SIZE: 32,
      WARHEAD_TEX_W: 28,
      WARHEAD_TEX_H: 64,
      RETICLE_TEX_PX: 96,
      FIRE_ZONE_TEX_PX: 128,
      // Phạm vi nổ cơ bản giảm từ 176px -> 140px.
      EXPLOSION_RADIUS_PX: 140,
      LOCK_DELAY_MS: 500,
      DROP_TRAVEL_MS: 180,
      INSTANT_DROP_TRAVEL_MS: 85,
      DROP_START_OFFSET_Y: 360,
      CHAIN_INTERVAL_MS: 100,
      FIRE_ZONE_DURATION_MS: 3000,
      FIRE_ZONE_TICK_MS: 500,
      // 25% sát thương Pháo Yểm Trợ mỗi giây -> 12,5% mỗi nhịp 0,5s.
      FIRE_ZONE_DAMAGE_RATIO_PER_TICK: 0.125,
      NAPALM_DAMAGE_PER_QTY: 0.5,
      BASE_COLOR: 0xf97316,
      LOCK_COLOR: 0xfbbf24,
      RAPID_COLOR: 0x38bdf8,
      RAIN_COLOR: 0xfb923c,
      NAPALM_COLOR: 0xef4444,
      NAPALM_CORE_COLOR: 0xfde047
    },
    FLASH_SHOCK: {
      BEAM_POOL_SIZE: 24,
      STAR_POOL_SIZE: 96,
      PENDING_CHAIN_POOL_SIZE: 24,
      STAR_TEX_PX: 56,
      SPLATTER_TEX_PX: 72,
      AURA_TEX_PX: 256,
      BASE_WIDTH_PX: 310,
      SWEEP_DURATION_MS: 400,
      RAY_CORE_HALF_WIDTH_PX: 3.4,
      STAR_STEP_PX: 115,
      HORIZON_CENTER_RATIO: 0.2,
      HORIZON_CENTER_DAMAGE_MUL: 9,
      OBLITERATE_CHAIN_INTERVAL_MS: 100,
      OBLITERATE_SWEEP_MS: 400,
      HEAVEN_FALL_LENGTH_PX: 620,
      HEAVEN_FALL_CYCLE_LIMIT: 4,
      HEAVEN_FALL_SLASH_MS: 400,
      HEAVEN_FALL_CHAIN_INTERVAL_MS: 100,
      BASE_COLOR: 0xffffff,
      AURA_COLOR: 0xdbeafe,
      HORIZON_COLOR: 0xbae6fd,
      HORIZON_STAR_COLOR: 0xfef08a,
      OBLITERATE_COLOR: 0xfef9c3,
      OBLITERATE_AURA_COLOR: 0xfde047,
      HEAVEN_FALL_CORE_COLOR: 0x02040a,
      HEAVEN_FALL_EDGE_COLOR: 0xffffff
    },
    CELESTIAL_BODY: {
      DROP_POOL_SIZE: 64,
      PENDING_POOL_SIZE: 64,
      IMPACT_POOL_SIZE: 72,
      SHARD_POOL_SIZE: 160,
      METEOR_TEX_W: 16,
      METEOR_TEX_H: 96,
      PETAL_TEX_PX: 44,
      BURST_TEX_PX: 160,
      SPARK_TEX_PX: 32,
      IMPACT_MS: 340,
      CRYSTAL_IMPACT_MS: 400,
      BLOOM_IMPACT_MS: 440,
      SHARD_LIFE_MS: 400,
      BASE_EXPLOSION_RADIUS_PX: 88,
      FALL_DELAY_MS: 250,
      MEMORY_FALL_DELAY_MS: 500,
      BASE_CHAIN_INTERVAL_MS: 55,
      MEMORY_CHAIN_MUL: 2.5,
      FADING_CHAIN_MUL: 3,
      FALL_OFFSET_X: 42,
      FALL_OFFSET_Y: 260,
      CRYSTAL_IMMOBILIZE_MS: 1000,
      FADING_BATCH_SIZE: 5,
      FADING_STEP_BONUS: 0.2,
      BASE_COLOR: 0x60a5fa,
      BASE_CORE_COLOR: 0xfef08a,
      CRYSTAL_COLOR: 0x67e8f9,
      MEMORY_COLORS: [0xf472b6, 0xc4b5fd, 0x7dd3fc] as readonly number[],
      FADING_COLOR: 0xfb7185,
      FADING_CORE_COLOR: 0xf59e0b
    },
    HEAT_WAVE: {
      WAVE_POOL_SIZE: 24,
      PENDING_POOL_SIZE: 24,
      WAVE_TEX_W: 280,
      WAVE_TEX_H: 420,
      FROST_TEX_W: 240,
      FROST_TEX_H: 360,
      BORDER1_START_X: 1.0,
      BORDER1_START_Y: 0.44,
      BORDER1_END_X: 0.0,
      BORDER1_END_Y: 0.16,
      BORDER2_START_X: 1.0,
      BORDER2_START_Y: 0.8,
      BORDER2_END_X: 0.0,
      BORDER2_END_Y: 0.52,
      CHAIN_INTERVAL_MS: 100,
      RADIATION_CHAIN_MUL: 2,
      WAVE_TRAVEL_MS: 740,
      BASE_WAVE_HALF_WIDTH_PX: 155,
      BASE_WAVE_VISUAL_HALF_LEN_PX: 280,
      BASE_WAVE_HIT_HALF_LEN_PX: 175,
      FROST_DURATION_MS: 3500,
      FROST_SLOW_MULTIPLIER: 0.75,
      FROST_SLOW_REFRESH_MS: 140,
      RADIATION_MIN_RATIO: 1.0,
      RADIATION_MAX_RATIO: 2.0,
      SOLAR_WIND_DAMAGE_PER_QTY: 0.4,
      BASE_COLOR: 0xea580c,
      BASE_CREST_COLOR: 0xfef08a,
      FROST_COLOR: 0x38bdf8,
      FROST_CREST_COLOR: 0xf0f9ff,
      RADIATION_COLOR: 0xd94668,
      RADIATION_CREST_COLOR: 0xfbcfe8,
      SOLAR_WIND_COLOR: 0xf59e0b,
      SOLAR_WIND_CREST_COLOR: 0xffffff
    },
    SCORCH_FLAME: {
      EMBER_POOL_SIZE: 36,
      BODY_POOL_PER_SHAPE: 36,
      CORE_POOL_SIZE: 16,
      PENDING_POOL_SIZE: 40,
      DAMAGE_NUMBER_TARGET_GAP_MS: 120,
      DAMAGE_NUMBER_GLOBAL_GAP_MS: 28,
      TONGUE_A_TEX_W: 72,
      TONGUE_A_TEX_H: 108,
      TONGUE_B_TEX_W: 64,
      TONGUE_B_TEX_H: 104,
      EMBER_TEX_W: 40,
      EMBER_TEX_H: 68,
      MUZZLE_GLOW_TEX_PX: 128,
      BASE_RANGE_PX: 360,
      BASE_CONE_DEG: 36,
      MAX_CONE_DEG: 72,
      MAX_VISUAL_RANGE_PX: 1100,
      PULSE_INTERVAL_MS: 100,
      TONGUE_LIFETIME_MS: 380,
      BLAZING_STEP_PER_PULSE: 0.03,
      GAS_WIDTH_MUL: 0.65,
      GAS_SUB_DAMAGE_RATIO: 0.6,
      GAS_SUB_ANGLE_OFFSET_DEG: 26,
      GAS_SUB_RANGE_RATIO: 0.72,
      GAS_SUB_WIDTH_RATIO: 0.55,
      RAGING_FIXED_QTY: 10,
      RAGING_SIZE_PER_OVERFLOW: 0.1,
      BASE_COLORS: [0xfff7ed, 0xfab875, 0xdd6b20, 0x991b1b] as readonly [number, number, number, number],
      BLAZING_COLORS: [0xfffbeb, 0xfef08a, 0xea580c, 0x991b1b] as readonly [number, number, number, number],
      GAS_COLORS: [0xf0f9ff, 0x93c5fd, 0x2563eb, 0x1e3a8a] as readonly [number, number, number, number],
      RAGING_COLORS: [0xfff7ed, 0xfde047, 0xc2410c, 0x7f1d1d] as readonly [number, number, number, number]
    },
    ARCANE_BEAM: {
      BEAM_POOL_SIZE: 10,
      PENDING_POOL_SIZE: 10,
      BASE_DURATION_MS: 1000,
      BASE_TICK_MS: 125,
      BASE_HALF_WIDTH_PX: 11,
      CORE_HALF_WIDTH_PX: 3,
      REFLECTION_MAX_BOUNCES: 2,
      SWEEP_CONE_DEG: 85,
      SWEEP_TICK_MUL: 0.5,
      DISINTEGRATION_CHAIN_INTERVAL_MS: 300,
      BASE_COLOR: 0xa855f7,
      BASE_CORE_COLOR: 0xf5d0fe,
      REFLECTION_COLOR: 0x38bdf8,
      SWEEP_COLOR: 0xe879f9,
      DISINTEGRATION_COLOR: 0xc084fc
    },
    SATELLITE: {
      ORB_POOL_SIZE: 36,
      PENDING_POOL_SIZE: 36,
      TEXTURE_PX: 64,
      ROCK_TEXTURE_PX: 40,
      NOVA_TEXTURE_PX: 160,
      BASE_RADIUS_PX: 19,
      BASE_SPEED_PX_PER_SEC: 220,
      ZONE_TOP_Y: 48,
      ZONE_BOTTOM_RATIO: 1 / 3,
      CHAIN_INTERVAL_MS: 100,
      ROCK_CHAIN_INTERVAL_MS: 100,
      ANTIGRAVITY_LOOPS: 3,
      NOVA_TICK_MS: 300,
      NOVA_PER_QTY: 0.8,
      BASE_COLOR: 0xffffff,
      ANTIGRAVITY_COLOR: 0x2dd4bf,
      ROCK_COLOR: 0xf59e0b,
      NOVA_COLOR: 0xe879f9
    },
    EM_FIELD: {
      TEXTURE_PX: 256,
      BASE_RADIUS_PX: 174,
      BASE_TICK_MS: 150,
      SURGE_ACTIVE_MS: 3000,
      EMP_TICK_MUL: 0.85,
      EMP_HITS_TO_STUN: 6,
      EMP_STUN_MS: 500,
      BASE_COLOR: 0x38bdf8,
      SURGE_COLOR: 0xc084fc,
      EMP_COLOR: 0x22d3ee,
      MONARCH_COLOR: 0xfacc15
    },
    MAGNETIC_WAVE: {
      POOL_SIZE: 6,
      BASE_RADIUS_PX: 206,
      RING_DURATION_MS: 340,
      FROST_FREEZE_MS: 1500,
      BLOOM_BURSTS: 3,
      BLOOM_STEP_BONUS: 0.5,
      BLOOM_INTERVAL_MS: 250,
      POLARITY_KNOCKBACK_PX: 85,
      POLARITY_KNOCKBACK_MS: 160,
      BASE_COLOR: 0x38bdf8,
      CORE_COLOR: 0xe0f2fe,
      FROST_COLOR: 0x67e8f9,
      BLOOM_COLOR: 0xc084fc,
      POLARITY_COLOR: 0xfb7185
    },
    VOID_RIFT: {
      POOL_SIZE: 16,
      TEXTURE_PX: 192,
      BASE_RADIUS_PX: 95,
      BASE_DURATION_MS: 6000,
      TICK_INTERVAL_MS: 250,
      EDGE_MARGIN_PX: 16,
      NON_OVERLAP_GAP_PX: 8,
      COLLAPSE_BONUS_PER_SEC: 0.2,
      DEVOUR_SLOW_MUL: 0.75,
      DEVOUR_SLOW_REFRESH_MS: 350,
      FRACTURE_SIZE_PER_QTY: 0.3,
      BASE_COLOR: 0xa855f7,
      COLLAPSE_COLOR: 0xf43f5e,
      DEVOUR_COLOR: 0x38bdf8,
      FRACTURE_COLOR: 0xfacc15
    },
    OVERCLOCK: {
      BASE_DAMAGE_BONUS: 0.2,
      PER_LEVEL_DAMAGE_BONUS: 0.04,
      MAX_BONUS_UPGRADES: 4,
      BASE_DURATION_MS: 5000,
      ALGORITHM_CDR_RAW: 0.15,
      SHORT_BURST_ATK_BONUS: 0.4,
      OVERHEAT_BONUS_MUL: 2,
      BASE_COLOR: 0xfbbf24,
      ALGORITHM_COLOR: 0x22d3ee,
      SHORT_BURST_COLOR: 0xf97316,
      OVERHEAT_COLOR: 0xef4444
    },
    SHIELD: {
      BASE_MAX_LAYERS: 1,
      BASE_RECHARGE_LAYERS: 1,
      BREAK_INVINCIBLE_MS: 600,
      BARRIER_INVINCIBLE_MS: 4000,
      REGEN_EXTRA_MAX_LAYERS: 1,
      REGEN_EXTRA_RECHARGE_LAYERS: 1,
      MULTI_LAYER_EXTRA_MAX_LAYERS: 2,
      BASE_COLOR: 0x38bdf8,
      BARRIER_COLOR: 0xfef08a,
      REGEN_COLOR: 0x4ade80,
      MULTI_COLOR: 0xc084fc
    }
  },

  // Juice-1 (ROGUELITE_PLAN, mục Juice-1): cảm giác đã tay. Mỗi hiệu ứng có hệ số riêng để chỉnh; đặt 0 để tắt.
  JUICE: {
    // Màu nền không gian tối sâu (phong cách Nova Drift) dùng chung cho main.ts và GameScene.
    BG_COLOR: 0x020109,
    // Hit-stop: khựng hình ảnh cố định (ms, thời gian thật; `simTime` vẫn chạy). Chỉ còn khi hạ Boss
    // (chủ dự án bỏ hit-stop khi quái thường chết vì gây buồn nôn); đòn chí mạng không kích hoạt.
    HIT_STOP: {
      BOSS_KILL_MS: 100
    },
    // Boss trúng đạn: phình nhẹ rồi thu về (0,035 = +3,5%), cùng cách với ENEMY.HIT_PUNCH_*.
    BOSS_HIT_PUNCH_SCALE: 0.035,
    BOSS_HIT_PUNCH_MS: 140,
    // Juice-3: rung màn hình kiểu trauma (giảm theo thời gian thật để không treo khi hit-stop Boss).
    CAMERA_SHAKE: {
      MAX_OFFSET_X: 8,
      MAX_OFFSET_Y: 6,
      DECAY_PER_SEC: 2.6,
      FREQ_SCALE: 28,
      INTENSITY_TO_TRAUMA_DIVISOR: 14
    },
    // Juice-3: nền tự dịu khi vào trận (menu giữ nguyên độ sáng) + parallax nhẹ theo tàu.
    BACKGROUND_PLAY_DIM: {
      PLAY_DIM_ALPHA: 0.34,
      TRANSITION_SPEED: 4.5,
      PARALLAX_MAX_X: 18,
      PARALLAX_MAX_Y: 10,
      PARALLAX_SMOOTH: 5.5
    },
    // Juice-3: mảnh vỡ giáp hình học vector khi quái / Boss nổ.
    SHARDS: {
      TEXTURE_PX: 20,
      RESERVE: 96,
      SPEED_MIN: 120,
      SPEED_MAX: 360,
      DRAG: 2.6,
      LIFE_MIN_MS: 320,
      LIFE_MAX_MS: 620,
      SCALE_START: 1,
      COUNT_BY_TIER: {
        normal: 3,
        elite: 6,
        super: 9,
        boss: 26
      } satisfies Record<EnemyTier, number>
    },
    // Juice-3: ngân sách VFX tự tiết chế hạt khi màn hình đông hiệu ứng hoặc ở chế độ Tiết kiệm.
    VFX_BUDGET: {
      SOFT_ACTIVE_FX: 18,
      HARD_ACTIVE_FX: 34,
      LOW_MODE_SCALE: 0.45
    },
    // Juice-3: hạt phản lực đuôi tàu.
    PLAYER_TRAIL: {
      EXHAUST_INTERVAL_MS: 34,
      EXHAUST_RESERVE: 48,
      EXHAUST_LIFE_MS: 260,
      EXHAUST_SPEED_MIN: 65,
      EXHAUST_SPEED_MAX: 155
    },
    // Juice-3: vòng khóa telegraph & dấu hiệu khống chế quái.
    ENEMY_VFX: {
      TELEGRAPH_RING_COLOR: 0xff3b30,
      CC_ICE_COLOR: 0x67e8f9,
      CC_SLOW_COLOR: 0x38bdf8
    },
    // Juice-3: vòng nạp đạn Boss, xì tia lửa/khói khi cuồng nộ, vệt đuôi đạn Boss.
    BOSS_VFX: {
      CHARGE_WINDOW_MS: 280,
      ENRAGED_SPARK_INTERVAL_MS: 160,
      ENRAGED_ASH_INTERVAL_MS: 260,
      BULLET_TRAIL_LEN_PX: 20
    },
    // Juice-3: filter Phaser 4 WebGL (chỉ chạy ở cấp Camera khi bật Hiệu ứng nâng cao).
    POST_FX: {
      SHOCKWAVE_BOSS_MS: 440,
      SHOCKWAVE_SKILL_MS: 280,
      SHOCKWAVE_SKILL_MIN_RADIUS_PX: 150,
      SHOCKWAVE_BARREL_BOSS: 0.085,
      SHOCKWAVE_BARREL_SKILL: 0.032,
      SHOCKWAVE_DISPLACE_BOSS: 0.015,
      SHOCKWAVE_DISPLACE_SKILL: 0.006,
      DISPLACE_TEX_PX: 128,
      HIT_VIGNETTE_MS: 200,
      HIT_VIGNETTE_STRENGTH: 0.22,
      HIT_VIGNETTE_COLOR: 0xef4444,
      BOSS_VIGNETTE_MS: 480,
      BOSS_VIGNETTE_STRENGTH: 0.45,
      BOSS_VIGNETTE_COLOR: 0xfacc15,
      SCREEN_FLASH_MIN_GAP_MS: 340
    },
    // Bloom neon toàn màn hình (Downsampled Half-Res Gaussian: Threshold 2x2 + 9-tap Blur + Upsample ADD).
    // Có công tắc tắt trong Cài đặt nếu muốn.
    BLOOM: {
      ENABLED_DEFAULT: true,
      THRESHOLD: 0.61,
      BLUR_RADIUS: 2.4,
      BLUR_STEPS: 4,
      BLUR_QUALITY: 0,
      BLEND_AMOUNT: 0.62,
      RESOLUTION_SCALE: 0.5
    },
    // J1c: ánh lóe ở nòng súng khi bắn (đặt MS = 0 để tắt).
    MUZZLE: {
      SIZE_PX: 34,
      MS: 70,
      ALPHA: 0.95,
      OFFSET_Y: -Math.round(37 * PLAYER_SCALE)
    },
    // J1c: lửa đẩy động phía sau tàu (nhấp nháy theo simTime, kéo dài khi bay lên, co lại khi lùi).
    THRUSTER: {
      WIDTH_PX: 22,
      HEIGHT_PX: 42,
      OFFSET_Y: Math.round(30 * PLAYER_SCALE),
      BASE_SCALE_Y: 0.9,
      FORWARD_SCALE_Y: 1.35,
      BACKWARD_SCALE_Y: 0.55,
      FLICKER_AMP: 0.16,
      FLICKER_SPEED: 0.032,
      ALPHA: 0.92
    },
    // J1c: tàu nghiêng nhẹ khi di chuyển ngang (MAX_DEG = 0 để tắt).
    SHIP_TILT: {
      MAX_DEG: 11,
      DRAG_REF_PX: 10,
      SMOOTH_RATE: 14
    },
    // J1c: nháy sáng nhẹ thân tàu khi trúng đạn (MS = 0 để tắt).
    PLAYER_HIT_FLASH: {
      MS: 85,
      COLOR: 0x883030
    },
    // J1c: viền đỏ nhạt khi HP thấp (THRESHOLD = tỉ lệ HP, đặt 0 để tắt).
    LOW_HP: {
      THRESHOLD: 0.3,
      CRITICAL_THRESHOLD: 0.15,
      MIN_ALPHA: 0.22,
      MAX_ALPHA: 0.48,
      PULSE_SPEED: 0.006,
      VIGNETTE_TEX_PX: 256
    },
    // Đạn trúng quái / Boss (J1b làm lại theo ảnh Nova Drift): một cầu lửa nhỏ, không hạt. SIZE_PX = đường kính cỡ cuối
    // (phần sáng nhìn thấy chiếm khoảng 0,7 cỡ đó); đặt 0 để tắt.
    HIT_FIREBALL: { SIZE_PX: 48, MS: 120 },
    // Hiệu ứng nổ (J1b làm lại): cầu lửa cam vàng + sóng xung kích + tàn lửa; Boss thêm nhiều cầu lửa nổ lệch nhau,
    // tro xám và chớp trắng toàn màn hình. Màu cố định (không theo màu quái). Tất cả dùng pool, cập nhật tay (không tween).
    DEATH: {
      // Cầu lửa: texture gradient vàng trắng -> cam, cộng sáng (ADD). Cỡ cuối do bậc quyết định.
      // START_RATIO: cỡ lúc đầu so với cỡ cuối.
      FIREBALL: { POOL_SIZE: 32, TEXTURE_PX: 128, START_RATIO: 0.25 },
      // Sóng xung kích: vòng mảnh nở nhanh rồi mờ, sống lâu hơn cầu lửa. Đường kính cỡ cuối = RING_RADIUS * 2
      // (vòng vẽ trong texture chiếm khoảng 0,8 cỡ đó).
      SHOCKWAVE: { POOL_SIZE: 36, TEXTURE_PX: 128, START_RATIO: 0.2, COLOR: "#fb923c" },
      // Tàn lửa: hạt nhỏ giảm tốc theo hàm mũ (vận tốc nhân exp(-DRAG * giây)). Màu chọn ngẫu nhiên trong SPARK_COLORS
      // (số 0xRRGGBB). SPARK_RESERVE_BURSTS: số đợt nổ cấp trước cho mỗi emitter theo bậc. Số lượng, tốc độ,
      // thời gian sống nằm trong bảng TIER.
      SPARK_COLORS: [0xfde68a, 0xfbbf24, 0xfb923c] as number[],
      SPARK_RESERVE_BURSTS: 6,
      // Tro xám (chỉ Boss, số lượng ASH trong TIER): bay chậm, mờ dần. RESERVE: số hạt cấp trước.
      ASH: {
        RESERVE: 48,
        SPEED_MIN: 25,
        SPEED_MAX: 100,
        LIFE_MIN_MS: 1500,
        LIFE_MAX_MS: 1900,
        SCALE: 1.3,
        ALPHA: 0.7,
        DRAG: 1.2,
        COLOR: 0x9ca3af
      },
      // Chớp trắng toàn màn hình khi Boss nổ: ALPHA = độ đậm lúc đầu (0,35 = 35%, đặt 0 để tắt), mờ dần trong MS,
      // OVERSIZE_PX = phần tràn thêm mỗi cạnh để khi camera rung vẫn phủ kín màn hình.
      SCREEN_FLASH: { ALPHA: 0.35, MS: 350, OVERSIZE_PX: 32 },
      // Theo bậc quái. FIREBALLS: số cầu lửa; mỗi cầu có cỡ ngẫu nhiên trong [MIN_PX, MAX_PX] (đường kính cỡ cuối), lệch
      // ngẫu nhiên tối đa SPREAD_X/SPREAD_Y px quanh tâm, bắt đầu trễ ngẫu nhiên trong [0, DELAY_MS] (cầu đầu tiên không trễ),
      // sống MS mili giây. RING_*: sóng xung kích. SPARK_*: tàn lửa (SPEED px/giây, SCALE là cỡ lúc đầu của hạt 8px, DRAG).
      // ASH: số hạt tro. SHAKE_*: cùng thang đo với `EffectsSystem.triggerShake`. Tinh anh/Siêu cấp định nghĩa sẵn,
      // chưa kiểm chứng được (chưa có quái bậc đó).
      TIER: {
        normal: {
          FIREBALLS: 1,
          FIREBALL_MIN_PX: 130,
          FIREBALL_MAX_PX: 130,
          FIREBALL_SPREAD_X: 0,
          FIREBALL_SPREAD_Y: 0,
          FIREBALL_MS: 220,
          FIREBALL_DELAY_MS: 0,
          RING_RADIUS: 85,
          RING_MS: 450,
          RING_ALPHA: 0.8,
          SPARKS: 4,
          SPARK_SPEED_MIN: 150,
          SPARK_SPEED_MAX: 380,
          SPARK_MS: 250,
          SPARK_SCALE: 1,
          SPARK_DRAG: 3,
          ASH: 0,
          SHAKE_INTENSITY: 1.5,
          SHAKE_MS: 90
        },
        elite: {
          FIREBALLS: 1,
          FIREBALL_MIN_PX: 190,
          FIREBALL_MAX_PX: 190,
          FIREBALL_SPREAD_X: 0,
          FIREBALL_SPREAD_Y: 0,
          FIREBALL_MS: 260,
          FIREBALL_DELAY_MS: 0,
          RING_RADIUS: 120,
          RING_MS: 500,
          RING_ALPHA: 0.8,
          SPARKS: 8,
          SPARK_SPEED_MIN: 170,
          SPARK_SPEED_MAX: 420,
          SPARK_MS: 300,
          SPARK_SCALE: 1.1,
          SPARK_DRAG: 3,
          ASH: 0,
          SHAKE_INTENSITY: 3,
          SHAKE_MS: 150
        },
        super: {
          FIREBALLS: 1,
          FIREBALL_MIN_PX: 260,
          FIREBALL_MAX_PX: 260,
          FIREBALL_SPREAD_X: 0,
          FIREBALL_SPREAD_Y: 0,
          FIREBALL_MS: 300,
          FIREBALL_DELAY_MS: 0,
          RING_RADIUS: 160,
          RING_MS: 550,
          RING_ALPHA: 0.85,
          SPARKS: 12,
          SPARK_SPEED_MIN: 190,
          SPARK_SPEED_MAX: 460,
          SPARK_MS: 350,
          SPARK_SCALE: 1.2,
          SPARK_DRAG: 3,
          ASH: 0,
          SHAKE_INTENSITY: 5,
          SHAKE_MS: 220
        },
        boss: {
          FIREBALLS: 7,
          FIREBALL_MIN_PX: 110,
          FIREBALL_MAX_PX: 260,
          FIREBALL_SPREAD_X: 85,
          FIREBALL_SPREAD_Y: 50,
          FIREBALL_MS: 500,
          FIREBALL_DELAY_MS: 400,
          RING_RADIUS: 300,
          RING_MS: 700,
          RING_ALPHA: 0.9,
          SPARKS: 40,
          SPARK_SPEED_MIN: 300,
          SPARK_SPEED_MAX: 700,
          SPARK_MS: 700,
          SPARK_SCALE: 1.4,
          SPARK_DRAG: 1.8,
          ASH: 40,
          SHAKE_INTENSITY: 9,
          SHAKE_MS: 500
        }
      } satisfies Record<
        EnemyTier,
        {
          FIREBALLS: number;
          FIREBALL_MIN_PX: number;
          FIREBALL_MAX_PX: number;
          FIREBALL_SPREAD_X: number;
          FIREBALL_SPREAD_Y: number;
          FIREBALL_MS: number;
          FIREBALL_DELAY_MS: number;
          RING_RADIUS: number;
          RING_MS: number;
          RING_ALPHA: number;
          SPARKS: number;
          SPARK_SPEED_MIN: number;
          SPARK_SPEED_MAX: number;
          SPARK_MS: number;
          SPARK_SCALE: number;
          SPARK_DRAG: number;
          ASH: number;
          SHAKE_INTENSITY: number;
          SHAKE_MS: number;
        }
      >
    }
  },

  // GĐ1 (ROGUELITE_PLAN §3): chỉ số cơ bản. Tỉ lệ dùng phân số (0.05 = 5%). HP gốc lấy từ PLAYER.MAX_HP.
  STATS: {
    BASE_ATK: 100,
    BASE_CRIT_CHANCE: 0.05,
    BASE_CRIT_DAMAGE: 0.5,
    BASE_DODGE_CHANCE: 0.05,
    MAX_CRIT_CHANCE: 1,
    // Trần né 70% và trần giảm sát thương nhận 80% do chủ dự án chốt (2026-12-01).
    MAX_DODGE_CHANCE: 0.7,
    MAX_DAMAGE_REDUCTION: 0.8
  },

  // GĐ1 (§5): giảm hồi chiêu có soft lock. X và CDR đều là phân số (0.1 = 10%).
  // BAND_EFFICIENCY là giá trị chính xác (nhân 0.8, 0.8, 0.8, 0.7, 0.7, 0.6, 0.6, 0.6 theo từng bậc);
  // bảng trong plan chỉ làm tròn 4 chữ số và các mốc unit test chỉ khớp khi dùng giá trị chính xác.
  COOLDOWN: {
    MAX_CDR: 0.9,
    BAND_SIZE: 0.1,
    BAND_EFFICIENCY: [1, 0.8, 0.64, 0.512, 0.3584, 0.25088, 0.150528, 0.0903168, 0.05419008]
  },

  // GĐ1 (§8.2): EXP cần để lên cấp = BASE + LINEAR*d + floor(QUAD*d^2), d = Lv - OFFSET.
  EXP: {
    // 2 lv đầu nhận thêm +200% hiệu suất EXP (tổng ×3 EXP gốc).
    EARLY_LEVELS_BONUS: 2,
    EARLY_LEVELS_MAX: 2,
    // Biến ẩn EXP độ khó: từ mốc 1.0, mỗi +0.5 độ khó tăng thêm +10% EXP nhận được.
    DIFFICULTY_BASE: 1,
    DIFFICULTY_STEP: 0.5,
    DIFFICULTY_BONUS_PER_STEP: 0.1,
    STAGES: [
      { FROM_LEVEL: 1, OFFSET: 0, BASE: 20, LINEAR: 15, QUAD: 0 },
      { FROM_LEVEL: 25, OFFSET: 25, BASE: 395, LINEAR: 18, QUAD: 0 },
      { FROM_LEVEL: 50, OFFSET: 50, BASE: 845, LINEAR: 19, QUAD: 0 },
      { FROM_LEVEL: 75, OFFSET: 75, BASE: 1320, LINEAR: 21, QUAD: 0 },
      { FROM_LEVEL: 100, OFFSET: 100, BASE: 2000, LINEAR: 50, QUAD: 0 }
    ]
  },

  // GĐ4 (§8.1): Hạt EXP 3 cỡ, quỹ đạo 2 nhịp (văng giảm tốc -> hút cong), gộp hạt khi vượt MAX_ACTIVE.
  EXP_ORBS: {
    VALUES: {
      small: 10,
      medium: 50,
      large: 250
    } satisfies Record<ExpOrbSize, number>,
    MAX_ACTIVE: 50,
    SCATTER_MS: 250,
    SCATTER_SPEED_MIN: 120,
    SCATTER_SPEED_MAX: 240,
    SCATTER_DRAG: 5.5,
    MAGNET_ACCEL: 1500,
    MAGNET_MAX_SPEED: 980,
    PICKUP_CHAIN_WINDOW_MS: 450,
    PICKUP_CHAIN_MAX: 16,
    MERGE_SCALE_STEP: 0.14,
    MERGE_SCALE_MAX: 2.2,
    TRAIL_LEN: 16,
    ORB_ALPHA: 0.62,
    TRAIL_WIDTH_PX: 2,
    TRAIL_ALPHA_BASE: 0.1,
    TRAIL_ALPHA_SPEED: 0.18,
    // Tốc độ bẻ hướng về phía tàu (1/giây) ở nhịp 2, để hạt cong vào tàu thay vì quay vòng quanh tàu.
    MAGNET_STEER_RATE: 8,
    // Màu vệt đuôi (0xRRGGBB) theo cỡ hạt, khớp màu texture trong textures.ts.
    TRAIL_COLORS: {
      small: 0x22d3ee,
      medium: 0xfacc15,
      large: 0xc084fc
    } satisfies Record<ExpOrbSize, number>,
    // Số hạt rơi khi quái bị đạn hạ, theo bậc (§8.1, §7). Boss: 2 hạt lớn (thiết kế: 1-2) kèm nhiều hạt nhỏ.
    DROPS: {
      normal: { small: 1, medium: 0, large: 0 },
      elite: { small: 0, medium: 1, large: 0 },
      super: { small: 0, medium: 2, large: 0 },
      boss: { small: 10, medium: 0, large: 2 }
    } satisfies Record<EnemyTier, Record<ExpOrbSize, number>>
  },

  // GĐ6 (§8.3): 6 power-up hiếm hơn hẳn hạt EXP. Thời lượng tính theo ctx.simTime.
  POWERUPS: {
    MAX_ACTIVE: 8,
    TEXTURE_PX: 46,
    PICKUP_RADIUS: 42,
    MAGNET_RADIUS: 115,
    MAGNET_SPEED: 320,
    FALL_SPEED: 115,
    HEAL_AMOUNT: 30,
    CDR_BOOST_RAW: 0.4,
    CDR_BOOST_MS: 10000,
    ATK_BOOST_BONUS: 0.5,
    ATK_BOOST_MS: 10000,
    CRIT_BOOST_CHANCE: 0.3,
    CRIT_BOOST_DAMAGE: 0.6,
    CRIT_BOOST_MS: 10000,
    EXP_BOOST_BONUS: 0.5,
    EXP_BOOST_MS: 10000,
    INVINCIBLE_MS: 10000,
    DROP_CHANCE: {
      normal: 0.012,
      elite: 0.05,
      super: 0.1,
      boss: 0.75
    } satisfies Record<EnemyTier, number>
  },

  // GĐ4 (§2 mục 7): Thẻ chọn kỹ năng khi lên cấp (3 thẻ không trùng, 40% đã có / 60% mới).
  // Mỗi lần nâng cấp chỉ xuất hiện tối đa 1 phép bị động (trừ khi thiếu bài mới thêm vào).
  CARDS: {
    CHOICES_PER_LEVEL: 3,
    OWNED_ROLL_CHANCE: 0.4,
    MAX_PASSIVES_PER_ROLL: 1
  },

  // GĐ1 (§6.2, §6.3): Trong 10s đầu ĐộKhóTrongTrận luôn là 0,5; sau đó = 1 + 0,2 × số Boss đã qua.
  RUN_DIFFICULTY: {
    PER_BOSS_PASSED: 0.2,
    EARLY_DURATION_MS: 10000,
    EARLY_MULTIPLIER: 0.5
  },

  // GĐ1 (§6.2): HP quái & Boss (công thức chính thức). Boss dùng BOSS_BASE_HP = 6.000 riêng và không nhân bậc.
  ENEMY_HP: {
    BASE_HP: {
      circle: 440,
      triangle: 350,
      square: 320,
      paperPlane: 250,
      rectangle: 900
    } satisfies Record<EnemyShape, number>,
    BOSS_BASE_HP: 6000,
    TIER_MUL: {
      normal: 1,
      elite: 2.5,
      super: 5
    } satisfies Record<Exclude<EnemyTier, "boss">, number>,
    STAGE_DIFFICULTY_BASE: 0.8,
    STAGE_DIFFICULTY_DIVISOR: 5,
    TIME_LINEAR_COEFF: 0.23,
    TIME_LINEAR_STAGE_BASE: 0.9,
    TIME_LINEAR_STAGE_DIVISOR: 10,
    TIME_GROWTH_BASE: 1.09,
    TIME_GROWTH_STAGE_DIVISOR: 50,
    LEVEL_STEP_BASE: 0.03,
    LEVEL_STEP_STAGE_DIVISOR: 100,
    LEVEL_SCALE_CAP: 100,
    MAX_REDUCTION: 0.9,
    MS_PER_MINUTE: 60000
  },

  // GĐ1, GĐ2c (§6.3): sát thương quái gây ra cho người chơi. Hệ số riêng của từng hình quái nằm ở data/enemies.ts.
  ENEMY_DAMAGE: {
    BASE: 20,
    BULLET_BASE: 15,
    BOSS_WAVE_COLLISION_MUL: 2,
    MAX_HP_RATIO_PER_HIT: 0.49,
    // Tạm thời (GĐ2c): hệ số sát thương của thân Boss và đạn Boss. Chủ dự án chỉnh sau.
    BOSS_DAMAGE_MUL: 1
  },

  // GĐ3 (ROGUELITE_PLAN §7): Spawner 3 tầng (Túi ngẫu nhiên, Format Wave, Boss Wave).
  SPAWN: {
    // Tầng 1: Túi ngẫu nhiên (Enemy Bag).
    MAX_LOOSE_ENEMIES: 18,
    BAG_SPAWN_INTERVAL_MS: 1400,
    BAG_SPAWN_TIERS: [
      { MAX_ALIVE: 4, MS: 250 },
      { MAX_ALIVE: 7, MS: 1000 },
      { MAX_ALIVE: 11, MS: 1500 },
      { MAX_ALIVE: 18, MS: 2500 }
    ],
    // Tầng 2: Format Wave (đội hình định kỳ). Hồi chiêu chỉ tính sau khi thả xong đội hình.
    FORMAT_WAVE_FIRST_AT_MS: 45000,
    FORMAT_WAVE_COOLDOWN_MS: 45000,
    FORMAT_WAVE_SPAWN_INTERVAL_MS: 180,
    FORMAT_WAVE_MAX_OUT_OF_VIEW: 220,
    // Tầng 3: Boss Wave (mỗi 3 phút: 3p, 6p, 9p). Đồng hồ trận dừng trong Boss Wave; hạ Boss phút 9 -> Chiến thắng.
    BOSS_INTERVAL_MS: 180000,
    STAGE_DURATION_MS: 540000,
    BOSS_WAVE_TIMES_MS: [180000, 360000, 540000] as readonly number[],
    BOSS_GUARD_COUNT: 4,
    BOSS_GUARD_SPAWN_INTERVAL_MS: 220,
    BOSS_WAVE_DIFFICULTY: 1
  },

  ENEMY: {
    // Tạm thời (GĐ2): sinh theo bậc số quái đang sống. Quái sống <= MAX_ALIVE của bậc đầu tiên khớp thì dùng MS của bậc đó;
    // đạt MAX_ALIVE của bậc cuối thì ngừng sinh (tối đa 18 con). GĐ3 thay bằng Spawner.
    SPAWN_TIERS: [
      { MAX_ALIVE: 4, MS: 1000 },
      { MAX_ALIVE: 10, MS: 2000 },
      { MAX_ALIVE: 18, MS: 3000 }
    ],
    // Quái không đè nhau (GĐ2): mỗi frame hai quái quá gần bị đẩy ra, mỗi con dịch một đoạn = phần chồng * STRENGTH,
    // tối đa MAX_PUSH_PX px mỗi khung 60 FPS. Khoảng cách tối thiểu = tổng hai bán kính * RADIUS_RATIO
    // (bán kính = trung bình rộng/cao chia đôi). SPAWN_TRIES: số lần thử chọn x trống khi sinh/xuất hiện lại ở trên.
    SEPARATION: {
      STRENGTH: 0.25,
      MAX_PUSH_PX: 5,
      RADIUS_RATIO: 0.9,
      SPAWN_TRIES: 6
    },
    // Hành vi (GĐ2b, ROGUELITE_PLAN §6.1). Tốc độ tính theo "px mỗi khung 60 FPS" (nhân PHYSICS.FPS_SCALE ra px/giây).
    // Giá trị tạm, chủ dự án chỉnh sau.
    BEHAVIOR: {
      // Quái nhắm (Tròn, Máy bay giấy) trượt xuống hàng chờ (y ngẫu nhiên trong [HOLD_Y_MIN, HOLD_Y_MAX]) rồi chờ.
      // Tam giác, Vuông, Chữ nhật không có hàng chờ: đi xuống ngay từ lúc xuất hiện.
      // Chữ nhật dừng ở vùng giữa map [RECTANGLE_WALL_Y_MIN, RECTANGLE_WALL_Y_MAX] để làm tường chắn.
      ENTER_SPEED: 5,
      HOLD_Y_MIN: 120,
      HOLD_Y_MAX: 300,
      RECTANGLE_WALL_Y_MIN: 480,
      RECTANGLE_WALL_Y_MAX: 620,
      // Tốc độ gốc: Tam giác, Vuông, Tròn, Chữ nhật là tốc độ lao; Máy bay giấy là tốc độ bám đuổi.
      MOVE_SPEED: {
        triangle: 4.5,
        square: 4.5,
        circle: 7,
        paperPlane: 3.8,
        rectangle: 3.5
      } satisfies Record<EnemyShape, number>,
      // Telegraph (chỉ quái nhắm): khựng, đổi màu và phát sáng viền (nhấp nháy giữa texture thường và texture cảnh báo).
      TELEGRAPH_MS: 800,
      TELEGRAPH_BLINK_MS: 110,
      TELEGRAPH_COLOR: "#ff3b30",
      // Độ mờ glow viền bản cảnh báo (tối đa bằng TEXTURE_PAD, lớn hơn sẽ bị cắt ở mép texture).
      TELEGRAPH_GLOW_BLUR: 10,
      // Tròn lảng vảng phía trên HOVER_MS + ngẫu nhiên [0, HOVER_JITTER_MS] (5-7s) rồi telegraph và lao vào vị trí người chơi.
      HOVER_MS: 5000,
      HOVER_JITTER_MS: 2000,
      HOVER_SPEED_X: 2.2,
      HOVER_EDGE_MARGIN: 90,
      // Máy bay giấy đứng yên ở hàng chờ HOLD_MS (0,2s) rồi telegraph rồi bám đuổi (thời gian telegraph tính riêng).
      HOLD_MS: 200,
      // Vuông lao zic-zac: đổi hướng ngang mỗi ZIGZAG_HALF_PERIOD_MS.
      ZIGZAG_SPEED_X: 2.2,
      ZIGZAG_HALF_PERIOD_MS: 650,
      // Quái được đưa lên đỉnh (nhắm xuất hiện lại / không nhắm vòng đáy) nằm trong vùng sát mép sẽ trôi nhẹ về giữa.
      EDGE_DRIFT_MARGIN: 110,
      EDGE_DRIFT_SPEED: 1.2,
      // Máy bay giấy: tốc độ quay tối đa về phía người chơi (radian mỗi giây). Nhỏ hơn thì lao đảo rộng hơn, dễ né hơn.
      CHASE_TURN_RATE: 2.6,
      // Tăng tốc khi trật: cộng tuyến tính theo số lần trật, trần riêng cho quái nhắm và không nhắm (§6.1).
      MISS_SPEED_STEP_AIMED: 0.25,
      MISS_SPEED_STEP_UNAIMED: 0.05,
      MISS_SPEED_CAP_AIMED: 1.5,
      MISS_SPEED_CAP_UNAIMED: 1.25
    },
    TEMP_SPAWN_WEIGHTS: {
      circle: 3,
      triangle: 2,
      square: 1,
      paperPlane: 1,
      rectangle: 1
    } satisfies Record<EnemyShape, number>,
    HIT_FLASH_MS: 70,
    // Độ đậm lớp trắng phủ lên quái khi nháy (0 = không nháy, 1 = trắng xóa). Phong cách Nova Drift chớp sáng rõ.
    HIT_FLASH_STRENGTH: 0.65,
    // Hit punch: trúng đạn thì quái phình thêm HIT_PUNCH_SCALE (0,14 = +14%) rồi thu về cỡ gốc trong HIT_PUNCH_MS.
    HIT_PUNCH_SCALE: 0.14,
    HIT_PUNCH_MS: 140,
    // Lề texture để chừa chỗ cho glow viền neon.
    TEXTURE_PAD: 10,
    // Chữ HP (34px, tăng nhẹ từ 30px theo yêu cầu 2026-12-02) cần chỉnh lại nếu đổi ENEMY_SCALE nhiều: quái to hơn thì có thể tăng.
    HP_LABEL_FONT_PX: 34,
    // Dịch nhãn HP lên (px, âm = lên) để nằm ở phần rộng của hình: tam giác mũi xuống và máy bay giấy hẹp ở giữa.
    // Tấm nền tối vẽ trong texture quái cũng dùng đúng độ lệch này (xem enemyShape.ts).
    HP_LABEL_OFFSET_Y: {
      triangle: Math.round(-9 * ENEMY_SCALE),
      square: 0,
      circle: 0,
      paperPlane: Math.round(-6 * ENEMY_SCALE),
      rectangle: 0
    } satisfies Record<EnemyShape, number>,
    // Kích cỡ gốc (60x56, 56x56, 64x64, 56x60, 102x34) nhân với ENEMY_SCALE.
    SIZE: {
      triangle: scaledEnemySize(60, 56),
      square: scaledEnemySize(56, 56),
      circle: scaledEnemySize(64, 64),
      paperPlane: scaledEnemySize(56, 60),
      rectangle: scaledEnemySize(102, 34)
    } satisfies Record<EnemyShape, { WIDTH: number; HEIGHT: number }>
  },

  BOSS: {
    // Tạm thời (GĐ0): Boss xuất hiện theo thời gian chơi. GĐ3 thay bằng Boss Wave (phút 4, 7, 10).
    TEMP_FIRST_AT_MS: 60000,
    TEMP_INTERVAL_MS: 60000,
    // Kích cỡ gốc 164x112 (các số đo trong textures.ts tính theo kích cỡ này), nhân với BOSS_SCALE.
    SCALE: BOSS_SCALE,
    BASE_WIDTH: 164,
    BASE_HEIGHT: 112,
    WIDTH: Math.round(164 * BOSS_SCALE),
    HEIGHT: Math.round(112 * BOSS_SCALE),
    SPEED_X: 3.2,
    ENTER_SPEED_Y: 2.2,
    TARGET_TOP_OFFSET: 120,
    HOVER_SPEED: 0.05,
    HOVER_AMPLITUDE: 12,
    ENRAGED_HP_RATIO: 0.5,
    ENRAGED_SPEED_MUL: 1.25,
    ENRAGED_SHOOT_INTERVAL_MUL: 0.75,
    HIT_FLASH_MS: 70,
    // Độ đậm lớp trắng phủ lên Boss khi nháy (0 = không nháy, 1 = trắng xóa). Boss to nên để thấp hơn quái.
    HIT_FLASH_STRENGTH: 0.3,
    WARNING_DURATION_MS: 2200,
    SHOOT_INTERVAL_MS: 1150,
    BULLET_SPEED: 6.4,
    BULLET_PINK_RADIUS: 8,
    BULLET_ORANGE_RADIUS: 10,
    BULLET_DEPTH: 14,
    BULLET_ROTATE_SPEED: 2.8
  },

  // Font (§11b). Các family khai báo bằng @font-face trong style.css (file ở public/fonts/).
  // DDIN / DDINCondensed = D-DIN (chỉ dùng cho số). GameText = font ghép: chữ số và % + × / lấy từ D-DIN,
  // các ký tự còn lại lấy từ Barlow (đủ dấu tiếng Việt; D-DIN không có).
  FONT: {
    NUMBER: "DDIN, GameText, sans-serif",
    NUMBER_CONDENSED: "DDINCondensed, DDIN, sans-serif",
    TEXT: "GameText, 'Segoe UI', sans-serif",
    // Thời gian tối đa BootScene chờ nạp font (mọi @font-face trong style.css được nạp trước khi tạo scene).
    LOAD_TIMEOUT_MS: 3000
  },

  // Số sát thương nhảy lên (pool cố định, không tạo/hủy theo từng lần trúng).
  DAMAGE_NUMBER: {
    POOL_SIZE: 24,
    FONT_PX: 34,
    DURATION_MS: 600,
    // Cứ mỗi 2 lv của người chơi giảm 1% thời lượng hiển thị, tối đa giảm 30%.
    LEVEL_REDUCTION_PER_TWO_LEVELS: 0.01,
    MAX_LEVEL_REDUCTION: 0.3,
    RISE_PX: 50,
    JITTER_X: 24,
    CRIT_JITTER_X: 44,
    CRIT_SCALE: 1.3,
    // Hiệu ứng bật (pop): số xuất hiện ở cỡ gốc x POP_SCALE rồi thu về cỡ gốc trong POP_MS (chí mạng bật mạnh hơn).
    POP_SCALE: 1.6,
    CRIT_POP_SCALE: 1.5,
    POP_MS: 140,
    // Số giữ nguyên độ rõ đến mốc này (phần trăm thời gian sống) rồi mới mờ dần.
    FADE_START: 0.6,
    STROKE_PX: 3,
    CRIT_STROKE_PX: 5,
    COLOR: "#ffffff",
    CRIT_COLOR: "#fde047",
    // Cỡ số theo mốc tỉ lệ sát thương / Atk thực tế (Juice-1). Lấy mốc cao nhất mà tỉ lệ LỚN HƠN MIN_RATIO.
    // SCALE nhân vào cỡ chữ, STROKE_BONUS cộng thêm độ dày viền (px). Chí mạng nhân thêm CRIT_SCALE như cũ.
    TIERS: [
      { MIN_RATIO: 0, SCALE: 1, STROKE_BONUS: 0 },
      { MIN_RATIO: 1.5, SCALE: 1.1, STROKE_BONUS: 1 },
      { MIN_RATIO: 4, SCALE: 1.25, STROKE_BONUS: 2 },
      { MIN_RATIO: 10, SCALE: 1.4, STROKE_BONUS: 3 }
    ]
  },

  HUD: {
    BOSS_BAR_Y: 96,
    BOSS_BAR_MAX_WIDTH: 440,
    BOSS_BAR_WIDTH_RATIO: 0.62,
    BOSS_BAR_HEIGHT: 16,
    WARNING_MARGIN_X: 48,
    WARNING_TOP_RATIO: 0.28,
    WARNING_HEIGHT: 68
  },

  MUSIC: {
    VOLUME: 0.45,
    CROSSFADE_MS: 600,
    SYNC_THRESHOLD_SEC: 0.04,
    NOW_PLAYING_DURATION_MS: 3000,
    RUN_TRACK_COUNT: 3,
    TRACKS: [
      {
        id: "ablaze",
        title: "Ablaze",
        normalSrc: "audio/tracks/ablaze/normal.mp3",
        underscoreSrc: "audio/tracks/ablaze/underscore.mp3"
      },
      {
        id: "bewitched",
        title: "Bewitched",
        normalSrc: "audio/tracks/bewitched/normal.mp3",
        underscoreSrc: "audio/tracks/bewitched/underscore.mp3"
      },
      {
        id: "dead-center",
        title: "Dead Center",
        normalSrc: "audio/tracks/dead-center/normal.mp3",
        underscoreSrc: "audio/tracks/dead-center/underscore.mp3"
      },
      {
        id: "death-sentence",
        title: "Death Sentence",
        normalSrc: "audio/tracks/death-sentence/normal.mp3",
        underscoreSrc: "audio/tracks/death-sentence/underscore.mp3"
      },
      {
        id: "dissonant",
        title: "Dissonant",
        normalSrc: "audio/tracks/dissonant/normal.mp3",
        underscoreSrc: "audio/tracks/dissonant/underscore.mp3"
      },
      {
        id: "dwellers-fury",
        title: "Dweller's Fury",
        normalSrc: "audio/tracks/dwellers-fury/normal.mp3",
        underscoreSrc: "audio/tracks/dwellers-fury/underscore.mp3"
      },
      {
        id: "imperishable-valour",
        title: "Imperishable Valour",
        normalSrc: "audio/tracks/imperishable-valour/normal.mp3",
        underscoreSrc: "audio/tracks/imperishable-valour/underscore.mp3"
      },
      {
        id: "powerplay",
        title: "Powerplay",
        normalSrc: "audio/tracks/powerplay/normal.mp3",
        underscoreSrc: "audio/tracks/powerplay/underscore.mp3"
      },
      {
        id: "voltaic-dispatch",
        title: "Voltaic Dispatch",
        normalSrc: "audio/tracks/voltaic-dispatch/normal.mp3",
        underscoreSrc: "audio/tracks/voltaic-dispatch/underscore.mp3"
      }
    ] satisfies MusicTrack[],
    MENU_TRACKS: [
      {
        id: "someday-sometime",
        title: "Someday, Sometime",
        normalSrc: "audio/menu/someday-sometime.mp3",
        underscoreSrc: "audio/menu/someday-sometime.mp3"
      },
      {
        id: "0k-eri",
        title: "0k@eri",
        normalSrc: "audio/menu/0k-eri.mp3",
        underscoreSrc: "audio/menu/0k-eri.mp3"
      },
      {
        id: "a-day-in-kivotos",
        title: "A Day in Kivotos",
        normalSrc: "audio/menu/a-day-in-kivotos.mp3",
        underscoreSrc: "audio/menu/a-day-in-kivotos.mp3"
      },
      {
        id: "seaside-town",
        title: "Seaside Town",
        normalSrc: "audio/menu/seaside-town.mp3",
        underscoreSrc: "audio/menu/seaside-town.mp3"
      },
      {
        id: "timeline",
        title: "Timeline",
        normalSrc: "audio/menu/timeline.mp3",
        underscoreSrc: "audio/menu/timeline.mp3"
      },
      {
        id: "dont-cry-my-starlight",
        title: "Don't cry, my starlight.",
        normalSrc: "audio/menu/dont-cry-my-starlight.mp3",
        underscoreSrc: "audio/menu/dont-cry-my-starlight.mp3"
      },
      {
        id: "watcher",
        title: "Watcher",
        normalSrc: "audio/menu/watcher.mp3",
        underscoreSrc: "audio/menu/watcher.mp3"
      },
      {
        id: "surging-reminiscence",
        title: "Surging Reminiscence",
        normalSrc: "audio/menu/surging-reminiscence.mp3",
        underscoreSrc: "audio/menu/surging-reminiscence.mp3"
      }
    ] satisfies MusicTrack[]
  }
};
