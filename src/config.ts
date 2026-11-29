import type { DifficultyConfig, DifficultyId, MusicTrack } from "./types";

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
    MAX_HP: 3,
    SHOOT_COOLDOWN_MS: 180,
    INVINCIBLE_MS: 1200,
    SHIELD_BLOCK_INVINCIBLE_MS: 650,
    SHIELD_BLINK_THRESHOLD_MS: 2000,
    SHIELD_RADIUS_MUL: 0.68
  },

  BULLET: {
    WIDTH: 7,
    HEIGHT: 22,
    SPEED: 14
  },

  ENEMY: {
    BASE_SPAWN_MS: 1100,
    MIN_SPAWN_MS: 380,
    SCORE_PER_KILL: 10,
    SCORE_PER_WAVE: 100,
    SPAWN_DECAY_PER_WAVE_MS: 85,
    WAVE_SPEED_BONUS_PER_WAVE: 0.28,
    WAVE_SPEED_BONUS_MAX: 3.2,
    ZIGZAG_CHANCE_BASE: 0.12,
    ZIGZAG_CHANCE_PER_WAVE: 0.05,
    ZIGZAG_CHANCE_MAX: 0.45,
    ZIGZAG_AMPLITUDE: 68,
    ZIGZAG_ANGULAR_SPEED: 0.06,
    BASIC: {
      WIDTH: 52,
      HEIGHT: 50,
      SPEED_Y: 4.4,
      HP: 1,
      SCORE: 10
    },
    ZIGZAG: {
      WIDTH: 58,
      HEIGHT: 56,
      SPEED_Y: 3.8,
      HP: 2,
      SCORE: 20
    }
  },

  DIFFICULTIES: {
    easy: {
      id: "easy",
      label: "Dễ",
      playerMaxHp: 5,
      enemySpeedMul: 0.8,
      spawnRateMul: 1.25,
      enemyHpMul: 1.0,
      bossHpMul: 0.75,
      scoreMul: 0.8
    },
    normal: {
      id: "normal",
      label: "Thường",
      playerMaxHp: 3,
      enemySpeedMul: 1.0,
      spawnRateMul: 1.0,
      enemyHpMul: 1.0,
      bossHpMul: 1.0,
      scoreMul: 1.0
    },
    hard: {
      id: "hard",
      label: "Khó",
      playerMaxHp: 2,
      enemySpeedMul: 1.25,
      spawnRateMul: 0.8,
      enemyHpMul: 1.5,
      bossHpMul: 1.35,
      scoreMul: 1.5
    }
  } satisfies Record<DifficultyId, DifficultyConfig>,

  BOSS: {
    EVERY_WAVES: 5,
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
    BULLET_SPEED: 6.4,
    SCORE_REWARD: 150
  },

  HUD: {
    BOSS_BAR_Y: 96,
    BOSS_BAR_MAX_WIDTH: 440,
    BOSS_BAR_WIDTH_RATIO: 0.62,
    BOSS_BAR_HEIGHT: 16,
    WARNING_MARGIN_X: 48,
    WARNING_TOP_RATIO: 0.28,
    WARNING_HEIGHT: 68,
    BADGE_LEFT_X: 24,
    BADGE_BOTTOM_MARGIN: 20
  },

  POWERUP: {
    SIZE: 40,
    SPEED_Y: 3.2,
    DROP_CHANCE: 0.22,
    WEAPON_DURATION_MS: 10000,
    SHIELD_DURATION_MS: 8000
  },

  LEADERBOARD_LIMIT: 5,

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
