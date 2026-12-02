import { describe, expect, it } from "vitest";
import {
  applyExpGain,
  calculateCooldown,
  calculateDamage,
  calculateEffectiveAtk,
  calculateEnemyHitDamage,
  calculateEnemyHp,
  calculateEnemySpeedMultiplier,
  calculateRunDifficulty,
  calculateSeparationPush,
  calculateSkillMultiplier,
  calculateSpawnInterval,
  cdrFromRaw,
  clamp,
  expToNextLevel,
  formatCompactNumber,
  turnToward
} from "./formulas";

describe("clamp", () => {
  it("keeps values inside [min, max]", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
  });
});

describe("damage formula (ROGUELITE_PLAN §4)", () => {
  it("applies Atk bonus to base Atk", () => {
    expect(calculateEffectiveAtk(100, 0)).toBe(100);
    expect(calculateEffectiveAtk(100, 0.4)).toBeCloseTo(140, 6);
  });

  it("stacks damageBonus once, then multiplies each xN factor as a single factor", () => {
    // Trợ thủ: gốc 170%, hai dòng +50% => damageBonus 1.0 => 340%; Bầy Đàn x2.5 => 850%.
    expect(calculateSkillMultiplier(1.7, 1.0)).toBeCloseTo(3.4, 6);
    expect(calculateSkillMultiplier(1.7, 1.0, [2.5])).toBeCloseTo(8.5, 6);
    expect(calculateSkillMultiplier(1, 0, [1.45, 2])).toBeCloseTo(2.9, 6);
  });

  it("combines multiplier, Atk, global bonus and crit", () => {
    expect(calculateDamage(8.5, 100, 0)).toBeCloseTo(850, 6);
    expect(calculateDamage(1, 100, 0.5)).toBeCloseTo(150, 6);
    expect(calculateDamage(1, 100, 0, 1.5)).toBeCloseTo(150, 6);
    expect(calculateDamage(2, 140, 0.5, 1.5)).toBeCloseTo(630, 6);
  });
});

describe("cdrFromRaw (soft lock, §5)", () => {
  // [X, CDR thực], dạng phân số. Các mốc trong plan được làm tròn 2 chữ số phần trăm.
  const milestones: Array<[number, number]> = [
    [0.1, 0.1],
    [0.225, 0.2],
    [0.3813, 0.3],
    [0.5766, 0.4],
    [0.8556, 0.5],
    [1.2542, 0.6],
    [1.9185, 0.7],
    [3.0, 0.7977],
    [3.0257, 0.8]
  ];

  it.each(milestones)("X=%s gives CDR=%s", (x, cdr) => {
    expect(cdrFromRaw(x)).toBeCloseTo(cdr, 4);
  });

  it("hits the hard cap of 90%", () => {
    expect(cdrFromRaw(4.8712)).toBeCloseTo(0.9, 6);
    expect(cdrFromRaw(10)).toBeCloseTo(0.9, 6);
  });

  it("returns 0 for non-positive X", () => {
    expect(cdrFromRaw(0)).toBe(0);
    expect(cdrFromRaw(-1)).toBe(0);
  });
});

describe("calculateCooldown", () => {
  it("reduces cooldown through the soft lock for positive X", () => {
    expect(calculateCooldown(0.5, 0)).toBeCloseTo(0.5, 6);
    expect(calculateCooldown(2, 0.1)).toBeCloseTo(1.8, 6);
    expect(calculateCooldown(2, 0.225)).toBeCloseTo(1.6, 6);
    expect(calculateCooldown(1, 10)).toBeCloseTo(0.1, 6);
  });

  it("slows down linearly for negative X (no soft lock)", () => {
    expect(calculateCooldown(1, -0.5)).toBeCloseTo(1.5, 6);
    expect(calculateCooldown(1, -5)).toBeCloseTo(6, 6);
  });
});

describe("expToNextLevel (§8.2)", () => {
  const milestones: Array<[number, number]> = [
    [1, 25],
    [10, 115],
    [24, 255],
    [25, 265],
    [40, 598],
    [50, 860],
    [65, 1475],
    [75, 1985],
    [99, 4356],
    [100, 4485],
    [110, 6635],
    [120, 9485]
  ];

  it.each(milestones)("level %s needs %s EXP", (level, exp) => {
    expect(expToNextLevel(level)).toBe(exp);
  });

  it("treats levels below 1 as level 1", () => {
    expect(expToNextLevel(0)).toBe(25);
  });
});

describe("applyExpGain (§8.2)", () => {
  it("adds EXP without levelling up below the threshold", () => {
    expect(applyExpGain(1, 0, 24, 35)).toEqual({ level: 1, exp: 24, levelsGained: 0 });
  });

  it("levels up and carries the remainder to the new bar", () => {
    // Lv1 -> Lv2 cần 25 EXP.
    expect(applyExpGain(1, 20, 10, 35)).toEqual({ level: 2, exp: 5, levelsGained: 1 });
  });

  it("can gain several levels at once", () => {
    // Lv1 cần 25, Lv2 cần 35: 65 EXP lên Lv3, dư 5.
    expect(applyExpGain(1, 0, 65, 35)).toEqual({ level: 3, exp: 5, levelsGained: 2 });
  });

  it("stops at the level cap and drops the leftover EXP", () => {
    expect(applyExpGain(34, 0, 100000, 35)).toEqual({ level: 35, exp: 0, levelsGained: 1 });
  });

  it("does nothing once the cap is reached", () => {
    expect(applyExpGain(35, 0, 500, 35)).toEqual({ level: 35, exp: 0, levelsGained: 0 });
  });

  it("ignores non-positive or invalid gains", () => {
    expect(applyExpGain(3, 10, 0, 35)).toEqual({ level: 3, exp: 10, levelsGained: 0 });
    expect(applyExpGain(3, 10, -5, 35)).toEqual({ level: 3, exp: 10, levelsGained: 0 });
    expect(applyExpGain(3, 10, Number.NaN, 35)).toEqual({ level: 3, exp: 10, levelsGained: 0 });
  });
});

describe("calculateRunDifficulty", () => {
  it("adds 25% per boss passed", () => {
    expect(calculateRunDifficulty(0)).toBe(1);
    expect(calculateRunDifficulty(1)).toBeCloseTo(1.25, 6);
    expect(calculateRunDifficulty(4)).toBeCloseTo(2, 6);
    expect(calculateRunDifficulty(-3)).toBe(1);
  });
});

describe("calculateEnemyHp (§6.2)", () => {
  const circle = { shape: "circle", tier: "normal", hpReduction: 0 } as const;

  it("matches the examples in the plan for a normal circle", () => {
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 0, playerLevel: 1, bossesPassed: 0 })
    ).toBe(404);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 4, playerLevel: 15, bossesPassed: 0 })
    ).toBe(673);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 7, playerLevel: 25, bossesPassed: 1 })
    ).toBe(1218);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 10, playerLevel: 35, bossesPassed: 2 })
    ).toBe(2101);
  });

  it("scales with shape and tier", () => {
    const base = { minutesPlayed: 0, playerLevel: 1, bossesPassed: 0, hpReduction: 0 };
    expect(calculateEnemyHp({ ...base, shape: "triangle", tier: "elite" })).toBe(1616);
    expect(calculateEnemyHp({ ...base, shape: "square", tier: "normal" })).toBe(263);
    expect(calculateEnemyHp({ ...base, shape: "paperPlane", tier: "super" })).toBe(2020);
  });

  it("gives about 16,800 HP to the first boss at minute 4 (temporary value)", () => {
    const hp = calculateEnemyHp({
      ...circle,
      tier: "boss",
      minutesPlayed: 4,
      playerLevel: 15,
      bossesPassed: 0
    });
    expect(hp).toBe(16837);
  });

  it("caps the level factor at level 100 and the HP reduction at 90%", () => {
    const base = { ...circle, minutesPlayed: 0, bossesPassed: 0 };
    expect(calculateEnemyHp({ ...base, playerLevel: 150 })).toBe(
      calculateEnemyHp({ ...base, playerLevel: 100 })
    );
    expect(calculateEnemyHp({ ...base, playerLevel: 1, hpReduction: 0.5 })).toBe(202);
    expect(calculateEnemyHp({ ...base, playerLevel: 1, hpReduction: 5 })).toBe(40);
  });

  it("applies stage and boss-wave difficulty", () => {
    expect(
      calculateEnemyHp({
        ...circle,
        minutesPlayed: 0,
        playerLevel: 1,
        bossesPassed: 0,
        stageDifficulty: 2,
        bossWaveDifficulty: 1.5
      })
    ).toBe(1212);
  });
});

describe("calculateEnemyHitDamage (§6.3)", () => {
  it("deals the base 15 damage at the start of a run", () => {
    expect(calculateEnemyHitDamage(0, 1, false, 0, 100)).toBe(15);
  });

  it("scales with bosses passed, enemy multiplier and boss-wave collisions", () => {
    expect(calculateEnemyHitDamage(2, 1, false, 0, 100)).toBe(23);
    expect(calculateEnemyHitDamage(2, 1, true, 0, 100)).toBe(45);
  });

  it("applies damage reduction (clamped to the configured cap)", () => {
    expect(calculateEnemyHitDamage(0, 1, false, 0.5, 100)).toBe(8);
    expect(calculateEnemyHitDamage(0, 1, false, 5, 100)).toBe(
      calculateEnemyHitDamage(0, 1, false, 0.9, 100)
    );
  });

  it("never exceeds 49% of max HP in a single hit and is at least 1", () => {
    expect(calculateEnemyHitDamage(4, 2, true, 0, 100)).toBe(49);
    expect(calculateEnemyHitDamage(4, 2, true, 0, 1)).toBe(1);
  });
});

describe("calculateEnemySpeedMultiplier (generic step and cap)", () => {
  it("adds a linear step per miss (0.5) and caps at the given cap (3.5) on the 5th miss", () => {
    expect(calculateEnemySpeedMultiplier(0, 0.5, 3.5)).toBe(1);
    expect(calculateEnemySpeedMultiplier(1, 0.5, 3.5)).toBeCloseTo(1.5, 6);
    expect(calculateEnemySpeedMultiplier(3, 0.5, 3.5)).toBeCloseTo(2.5, 6);
    expect(calculateEnemySpeedMultiplier(5, 0.5, 3.5)).toBeCloseTo(3.5, 6);
    expect(calculateEnemySpeedMultiplier(9, 0.5, 3.5)).toBeCloseTo(3.5, 6);
  });

  it("adds a smaller step per miss (0.25) and caps at the given cap (3.5) on the 10th miss", () => {
    expect(calculateEnemySpeedMultiplier(4, 0.25, 3.5)).toBeCloseTo(2, 6);
    expect(calculateEnemySpeedMultiplier(9, 0.25, 3.5)).toBeCloseTo(3.25, 6);
    expect(calculateEnemySpeedMultiplier(10, 0.25, 3.5)).toBeCloseTo(3.5, 6);
    expect(calculateEnemySpeedMultiplier(20, 0.25, 3.5)).toBeCloseTo(3.5, 6);
  });

  it("treats a negative miss count as zero", () => {
    expect(calculateEnemySpeedMultiplier(-2, 0.5, 3.5)).toBe(1);
  });
});

describe("calculateEnemySpeedMultiplier with the current tuning (§6.1)", () => {
  it("aimed enemies gain 10% per miss up to x1.5", () => {
    expect(calculateEnemySpeedMultiplier(1, 0.1, 1.5)).toBeCloseTo(1.1, 6);
    expect(calculateEnemySpeedMultiplier(5, 0.1, 1.5)).toBeCloseTo(1.5, 6);
    expect(calculateEnemySpeedMultiplier(8, 0.1, 1.5)).toBeCloseTo(1.5, 6);
  });

  it("unaimed enemies gain 5% per miss up to x1.25", () => {
    expect(calculateEnemySpeedMultiplier(2, 0.05, 1.25)).toBeCloseTo(1.1, 6);
    expect(calculateEnemySpeedMultiplier(5, 0.05, 1.25)).toBeCloseTo(1.25, 6);
    expect(calculateEnemySpeedMultiplier(9, 0.05, 1.25)).toBeCloseTo(1.25, 6);
  });
});

describe("calculateSpawnInterval", () => {
  const tiers = [
    { MAX_ALIVE: 4, MS: 1000 },
    { MAX_ALIVE: 10, MS: 2000 },
    { MAX_ALIVE: 18, MS: 3000 }
  ];

  it("picks the interval of the first tier that fits", () => {
    expect(calculateSpawnInterval(0, tiers)).toBe(1000);
    expect(calculateSpawnInterval(4, tiers)).toBe(1000);
    expect(calculateSpawnInterval(5, tiers)).toBe(2000);
    expect(calculateSpawnInterval(10, tiers)).toBe(2000);
    expect(calculateSpawnInterval(11, tiers)).toBe(3000);
    expect(calculateSpawnInterval(17, tiers)).toBe(3000);
  });

  it("stops spawning at the cap of the last tier", () => {
    expect(calculateSpawnInterval(18, tiers)).toBeNull();
    expect(calculateSpawnInterval(25, tiers)).toBeNull();
    expect(calculateSpawnInterval(0, [])).toBeNull();
  });
});

describe("calculateSeparationPush", () => {
  it("does not push when enemies are far enough apart", () => {
    expect(calculateSeparationPush(100, 100, 0.25, 5)).toBe(0);
    expect(calculateSeparationPush(150, 100, 0.25, 5)).toBe(0);
  });

  it("pushes proportionally to the overlap", () => {
    expect(calculateSeparationPush(90, 100, 0.25, 5)).toBeCloseTo(2.5, 6);
  });

  it("caps the push at maxStep", () => {
    expect(calculateSeparationPush(0, 100, 0.25, 5)).toBe(5);
  });
});

describe("turnToward", () => {
  it("reaches the target when it is within one step", () => {
    expect(turnToward(0, 0.1, 0.5)).toBeCloseTo(0.1, 6);
  });

  it("turns at most maxStep towards the target in either direction", () => {
    expect(turnToward(0, 2, 0.5)).toBeCloseTo(0.5, 6);
    expect(turnToward(0, -2, 0.5)).toBeCloseTo(-0.5, 6);
  });

  it("takes the short way around the +-PI boundary", () => {
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1, 6);
    expect(turnToward(-3, 3, 0.1)).toBeCloseTo(-3.1, 6);
  });

  it("does not move when already facing the target", () => {
    expect(turnToward(1.2, 1.2, 0.5)).toBeCloseTo(1.2, 6);
  });
});

describe("formatCompactNumber (§4)", () => {
  const cases: Array<[number, string]> = [
    [0, "0"],
    [850, "850"],
    [849.6, "850"],
    [999, "999"],
    [1000, "1k"],
    [4000, "4k"],
    [8500, "8,5k"],
    [9999, "9,9k"],
    [12000, "12k"],
    [12345, "12k"],
    [100000, "100k"],
    [999999, "999k"],
    [1000000, "1M"],
    [1500000, "1,5M"],
    [25000000, "25M"],
    [3000000000, "3B"],
    [1e18, "999T"]
  ];

  it.each(cases)("formats %s as %s", (value, text) => {
    expect(formatCompactNumber(value)).toBe(text);
  });

  it("never exceeds 4 characters", () => {
    for (const value of [1, 99, 999, 1234, 9999, 54321, 123456, 987654321, 5e12, 1e18]) {
      expect(formatCompactNumber(value).length).toBeLessThanOrEqual(4);
    }
  });

  it("returns 0 for negative or non-finite input", () => {
    expect(formatCompactNumber(-5)).toBe("0");
    expect(formatCompactNumber(Number.NaN)).toBe("0");
    expect(formatCompactNumber(Number.POSITIVE_INFINITY)).toBe("0");
  });
});
