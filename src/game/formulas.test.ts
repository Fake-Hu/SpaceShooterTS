import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "../config";
import { calculateBossMaxHp, calculateEnemyStats } from "./formulas";

describe("calculateBossMaxHp", () => {
  it("scales boss HP by appearance count with a floor of MIN_HP", () => {
    expect(calculateBossMaxHp(1)).toBe(36);
    expect(calculateBossMaxHp(2)).toBe(58);
    expect(calculateBossMaxHp(0)).toBe(GAME_CONFIG.BOSS.MIN_HP);
  });
});

describe("calculateEnemyStats", () => {
  it("returns size, speed and HP from config for each enemy type", () => {
    expect(calculateEnemyStats("basic")).toEqual({
      width: 52,
      height: 50,
      speedY: 4.4,
      hp: 1
    });
    expect(calculateEnemyStats("zigzag")).toEqual({
      width: 58,
      height: 56,
      speedY: 3.8,
      hp: 2
    });
  });
});
