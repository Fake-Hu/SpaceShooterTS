import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "../config";
import { SHIP_MODELS } from "../data/ships";
import {
  calculateBossMaxHp,
  calculateEnemyStats,
  calculatePlayerMaxHp,
  calculateWaveFromScore
} from "./formulas";

describe("calculateWaveFromScore", () => {
  it("computes wave from score at 100 points per wave", () => {
    expect(calculateWaveFromScore(0)).toBe(1);
    expect(calculateWaveFromScore(99)).toBe(1);
    expect(calculateWaveFromScore(100)).toBe(2);
    expect(calculateWaveFromScore(499)).toBe(5);
    expect(calculateWaveFromScore(500)).toBe(6);
  });
});

describe("calculatePlayerMaxHp", () => {
  it("combines difficulty base HP and ship HP bonus with a floor of 1", () => {
    expect(calculatePlayerMaxHp(GAME_CONFIG.DIFFICULTIES.easy, SHIP_MODELS.titan)).toBe(6);
    expect(calculatePlayerMaxHp(GAME_CONFIG.DIFFICULTIES.normal, SHIP_MODELS.phantom)).toBe(3);
    expect(calculatePlayerMaxHp(GAME_CONFIG.DIFFICULTIES.hard, SHIP_MODELS.falcon)).toBe(1);
    expect(calculatePlayerMaxHp(GAME_CONFIG.DIFFICULTIES.hard, SHIP_MODELS.titan)).toBe(3);
  });
});

describe("calculateBossMaxHp", () => {
  it("scales boss HP by appearance count and difficulty multiplier", () => {
    expect(calculateBossMaxHp(1, GAME_CONFIG.DIFFICULTIES.easy.bossHpMul)).toBe(27);
    expect(calculateBossMaxHp(1, GAME_CONFIG.DIFFICULTIES.normal.bossHpMul)).toBe(36);
    expect(calculateBossMaxHp(2, GAME_CONFIG.DIFFICULTIES.normal.bossHpMul)).toBe(58);
    expect(calculateBossMaxHp(1, GAME_CONFIG.DIFFICULTIES.hard.bossHpMul)).toBe(49);
    expect(calculateBossMaxHp(1, 0.1)).toBe(GAME_CONFIG.BOSS.MIN_HP);
  });
});

describe("calculateEnemyStats", () => {
  it("scales enemy speed, HP, and score across types and waves", () => {
    const basicWave1 = calculateEnemyStats("basic", 1, GAME_CONFIG.DIFFICULTIES.normal);
    expect(basicWave1).toEqual({
      width: 52,
      height: 50,
      speedY: 4.4,
      hp: 1,
      scoreValue: 10
    });

    const zigzagHardWave5 = calculateEnemyStats("zigzag", 5, GAME_CONFIG.DIFFICULTIES.hard);
    expect(zigzagHardWave5.hp).toBe(3);
    expect(zigzagHardWave5.scoreValue).toBe(30);
    expect(zigzagHardWave5.speedY).toBeCloseTo((3.8 + 1.12) * 1.25);
  });

  it("caps wave speed bonus at WAVE_SPEED_BONUS_MAX", () => {
    const highWave = calculateEnemyStats("basic", 99, GAME_CONFIG.DIFFICULTIES.normal);
    expect(highWave.speedY).toBeCloseTo(
      GAME_CONFIG.ENEMY.BASIC.SPEED_Y + GAME_CONFIG.ENEMY.WAVE_SPEED_BONUS_MAX
    );
  });
});
