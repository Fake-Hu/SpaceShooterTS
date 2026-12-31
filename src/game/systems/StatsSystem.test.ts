import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "../../config";
import { StatsSystem } from "./StatsSystem";

describe("StatsSystem", () => {
  it("starts with the base stats from ROGUELITE_PLAN §3", () => {
    const system = new StatsSystem();
    expect(system.stats).toEqual({
      maxHp: GAME_CONFIG.PLAYER.MAX_HP,
      baseAtk: 100,
      atkBonus: 0,
      damageBonus: 0,
      critChance: 0.05,
      critDamage: 0.5,
      enemyHpReduction: 0,
      expEfficiency: 0,
      damageReduction: 0,
      dodgeChance: 0.05
    });
    expect(system.getEffectiveAtk()).toBe(100);
  });

  it("applies the Atk bonus to the effective Atk", () => {
    const system = new StatsSystem();
    system.stats.atkBonus = 0.4;
    expect(system.getEffectiveAtk()).toBeCloseTo(140, 6);
  });

  it("rolls critical hits below the crit chance only", () => {
    const system = new StatsSystem();
    expect(system.rollCritMultiplier(0.04)).toBeCloseTo(1.5, 6);
    expect(system.rollCritMultiplier(0.05)).toBe(1);
    expect(system.rollCritMultiplier(0.99)).toBe(1);

    system.stats.critChance = 2;
    expect(system.rollCritMultiplier(0.99)).toBeCloseTo(1.5, 6);
  });

  it("rolls dodges below the dodge chance, capped by MAX_DODGE_CHANCE", () => {
    const system = new StatsSystem();
    expect(system.rollDodge(0.04)).toBe(true);
    expect(system.rollDodge(0.05)).toBe(false);

    system.stats.dodgeChance = 2;
    expect(system.rollDodge(GAME_CONFIG.STATS.MAX_DODGE_CHANCE - 0.01)).toBe(true);
    expect(system.rollDodge(GAME_CONFIG.STATS.MAX_DODGE_CHANCE)).toBe(false);
  });

  it("rolls damage as multiplier x effective Atk x (1 + damageBonus), rounded, min 1", () => {
    const system = new StatsSystem();
    // Atk 100, bội số 100%, không chí mạng.
    expect(system.rollDamage(1, 0.99)).toBe(100);
    expect(system.lastRollWasCrit).toBe(false);
    // Chí mạng: x1.5.
    expect(system.rollDamage(1, 0.01)).toBe(150);
    expect(system.lastRollWasCrit).toBe(true);

    system.stats.atkBonus = 0.4;
    system.stats.damageBonus = 0.5;
    // 2.5 x 140 x 1.5 = 525
    expect(system.rollDamage(2.5, 0.99)).toBe(525);
    expect(system.lastRollWasCrit).toBe(false);

    system.stats.baseAtk = 0.001;
    expect(system.rollDamage(1, 0.99)).toBe(1);
  });

  it("restores the base stats on reset while keeping the same stats object", () => {
    const system = new StatsSystem();
    const statsRef = system.stats;
    system.stats.atkBonus = 1;
    system.stats.dodgeChance = 0.5;
    system.reset();
    expect(system.stats).toBe(statsRef);
    expect(system.stats.atkBonus).toBe(0);
    expect(system.stats.dodgeChance).toBe(0.05);
  });

  it("grants +200% EXP efficiency for first 4 levels and reverts to raw stat from level 5 onward", () => {
    const system = new StatsSystem();
    expect(system.getEffectiveExpEfficiency(1)).toBeCloseTo(2, 6);
    expect(system.getEffectiveExpEfficiency(4)).toBeCloseTo(2, 6);
    expect(system.getEffectiveExpEfficiency(5)).toBeCloseTo(0, 6);

    system.stats.expEfficiency = 0.25;
    expect(system.getEffectiveExpEfficiency(1)).toBeCloseTo(2.25, 6);
    expect(system.getEffectiveExpEfficiency(4)).toBeCloseTo(2.25, 6);
    expect(system.getEffectiveExpEfficiency(5)).toBeCloseTo(0.25, 6);
  });

  it("applies and clears overclock boosts cleanly", () => {
    const system = new StatsSystem();
    expect(system.setOverclockBoost(0.36, 0.4, 0.15)).toBe(true);
    expect(system.getEffectiveDamageBonus()).toBeCloseTo(0.36, 6);
    expect(system.getEffectiveAtk()).toBeCloseTo(140, 6);
    expect(system.getEffectiveSharedCdrRaw()).toBeCloseTo(0.15, 6);
    // 1.0 * 140 * 1.36 = 190.4 -> 190
    expect(system.rollDamage(1, 0.99)).toBe(190);

    expect(system.setOverclockBoost(0.2, 0, 0.15)).toBe(false);
    expect(system.setOverclockBoost(0, 0, 0)).toBe(true);
    expect(system.getEffectiveDamageBonus()).toBe(0);
    expect(system.getEffectiveAtk()).toBe(100);
    expect(system.getEffectiveSharedCdrRaw()).toBe(0);

    system.setOverclockBoost(0.72, 0, 0);
    system.reset();
    expect(system.getEffectiveDamageBonus()).toBe(0);
  });
});
