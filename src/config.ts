import type { MusicTrack } from "./types";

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
    SPEED: 14
  },

  // Tạm thời (GĐ0): quái cũ (basic/zigzag) sinh theo nhịp cố định. GĐ2/GĐ3 thay bằng quái mới + Spawner.
  ENEMY: {
    SPAWN_MS: 1100,
    ZIGZAG_CHANCE: 0.25,
    ZIGZAG_AMPLITUDE: 68,
    ZIGZAG_ANGULAR_SPEED: 0.06,
    BASIC: {
      WIDTH: 52,
      HEIGHT: 50,
      SPEED_Y: 4.4,
      HP: 1
    },
    ZIGZAG: {
      WIDTH: 58,
      HEIGHT: 56,
      SPEED_Y: 3.8,
      HP: 2
    }
  },

  BOSS: {
    // Tạm thời (GĐ0): Boss xuất hiện theo thời gian chơi. GĐ3 thay bằng Boss Wave (phút 4, 7, 10).
    TEMP_FIRST_AT_MS: 60000,
    TEMP_INTERVAL_MS: 60000,
    WIDTH: 164,
    HEIGHT: 112,
    BASE_HP: 36,
    HP_PER_APPEARANCE: 22,
    MIN_HP: 15,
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
