import type { EnemyShape, EnemyTier, MusicTrack } from "./types";

export const GAME_CONFIG = {
  CANVAS_WIDTH: 720,
  CANVAS_HEIGHT: 1280,

  PHYSICS: {
    MAX_DELTA_MS: 50,
    FRAME_MS: 16.67,
    FPS_SCALE: 60
  },

  PLAYER: {
    WIDTH: 64,
    HEIGHT: 70,
    SPEED: 7.5,
    MAX_HP: 100,
    // Tạm thời (GĐ0): sát thương cố định mỗi đòn. GĐ1 thay bằng công thức §6.3 trong ROGUELITE_PLAN.md.
    HIT_DAMAGE: 15,
    SHOOT_COOLDOWN_MS: 180,
    INVINCIBLE_MS: 1200
  },

  BULLET: {
    WIDTH: 7,
    HEIGHT: 22,
    SPEED: 14,
    // Tạm thời (GĐ2): bội số sát thương của viên đạn thẳng (= Đạn Năng Lượng Lv1, 100%). GĐ5 thay bằng SkillSystem.
    TEMP_SKILL_MULTIPLIER: 1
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
    STAGES: [
      { FROM_LEVEL: 1, OFFSET: 0, BASE: 15, LINEAR: 10, QUAD: 0 },
      { FROM_LEVEL: 25, OFFSET: 25, BASE: 265, LINEAR: 20, QUAD: 0.15 },
      { FROM_LEVEL: 50, OFFSET: 50, BASE: 860, LINEAR: 35, QUAD: 0.4 },
      { FROM_LEVEL: 75, OFFSET: 75, BASE: 1985, LINEAR: 70, QUAD: 1.2 },
      { FROM_LEVEL: 100, OFFSET: 100, BASE: 4485, LINEAR: 180, QUAD: 3.5 }
    ]
  },

  // GĐ1 (§6.2, §6.3): ĐộKhóTrongTrận = 1 + PER_BOSS_PASSED * số Boss đã qua.
  RUN_DIFFICULTY: {
    PER_BOSS_PASSED: 0.25
  },

  // GĐ1 (§6.2): HP quái. GLOBAL_MUL là nút chỉnh tổng. Giá trị tạm, chủ dự án sẽ cân bằng sau.
  ENEMY_HP: {
    BASE_HP: {
      circle: 200,
      triangle: 160,
      square: 130,
      paperPlane: 100
    } satisfies Record<EnemyShape, number>,
    GLOBAL_MUL: 2,
    TIER_MUL: {
      normal: 1,
      elite: 5,
      super: 10,
      boss: 25
    } satisfies Record<EnemyTier, number>,
    TIME_GROWTH_PER_MINUTE: 1.1,
    LEVEL_STEP: 0.01,
    LEVEL_SCALE_CAP: 100,
    MAX_REDUCTION: 0.9,
    MS_PER_MINUTE: 60000
  },

  // GĐ1 (§6.3): sát thương quái gây ra. PLAYER.HIT_DAMAGE (tạm thời) sẽ bị thay bằng công thức này ở GĐ2.
  ENEMY_DAMAGE: {
    BASE: 15,
    BOSS_WAVE_COLLISION_MUL: 2,
    MAX_HP_RATIO_PER_HIT: 0.49
  },

  ENEMY: {
    // Tạm thời (GĐ2a): sinh theo nhịp cố định, bốc theo trọng số, rơi thẳng xuống. GĐ2b thêm hành vi,
    // GĐ3 thay bằng Spawner.
    SPAWN_MS: 1100,
    TEMP_SPEED_Y: 4,
    TEMP_SPAWN_WEIGHTS: {
      circle: 3,
      triangle: 2,
      square: 1,
      paperPlane: 1
    } satisfies Record<EnemyShape, number>,
    HIT_FLASH_MS: 70,
    // Lề texture để chừa chỗ cho glow viền neon.
    TEXTURE_PAD: 10,
    HP_LABEL_FONT_PX: 18,
    SIZE: {
      triangle: { WIDTH: 60, HEIGHT: 56 },
      square: { WIDTH: 56, HEIGHT: 56 },
      circle: { WIDTH: 64, HEIGHT: 64 },
      paperPlane: { WIDTH: 56, HEIGHT: 60 }
    } satisfies Record<EnemyShape, { WIDTH: number; HEIGHT: number }>
  },

  BOSS: {
    // Tạm thời (GĐ0): Boss xuất hiện theo thời gian chơi. GĐ3 thay bằng Boss Wave (phút 4, 7, 10).
    TEMP_FIRST_AT_MS: 60000,
    TEMP_INTERVAL_MS: 60000,
    WIDTH: 164,
    HEIGHT: 112,
    SPEED_X: 3.2,
    ENTER_SPEED_Y: 2.2,
    TARGET_TOP_OFFSET: 120,
    HOVER_SPEED: 0.05,
    HOVER_AMPLITUDE: 12,
    ENRAGED_HP_RATIO: 0.5,
    ENRAGED_SPEED_MUL: 1.25,
    ENRAGED_SHOOT_INTERVAL_MUL: 0.75,
    HIT_FLASH_MS: 70,
    WARNING_DURATION_MS: 2200,
    SHOOT_INTERVAL_MS: 1150,
    BULLET_SPEED: 6.4
  },

  // Font số (sát thương, HP trên khối). ExcelsiorSans (§11b) chưa có file trong repo nên tạm rơi về font dự phòng.
  FONT: {
    NUMBER: "ExcelsiorSans, Orbitron, 'Segoe UI', sans-serif"
  },

  // Số sát thương nhảy lên (pool cố định, không tạo/hủy theo từng lần trúng).
  DAMAGE_NUMBER: {
    POOL_SIZE: 24,
    FONT_PX: 22,
    DURATION_MS: 600,
    RISE_PX: 50,
    JITTER_X: 24,
    CRIT_SCALE: 1.3,
    COLOR: "#ffffff",
    CRIT_COLOR: "#fde047"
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
    ] satisfies MusicTrack[]
  }
};
