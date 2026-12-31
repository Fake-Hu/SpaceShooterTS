import { describe, expect, it } from "vitest";
import { GAME_CONFIG } from "../config";
import { ACHIEVEMENTS } from "../data/achievements";
import {
  OVERLEVEL_PASSIVE_IDS,
  OVERLEVEL_PASSIVE_SPECS,
  PASSIVE_IDS,
  PASSIVE_SPECS
} from "../data/passives";
import { SHIPS, SHIP_IDS } from "../data/ships";
import { SKILL_IDS, SKILL_SPECS, type SkillSpec } from "../data/skills";
import { STAGES, STAGE_IDS } from "../data/stages";
import {
  ENEMY_BAGS,
  ENEMY_BAGS_STAGE_2,
  getStageBossWaves,
  getStageEnemyBags,
  getStageFormatWaves
} from "../data/waves";
import type { OwnedSkillState } from "../types";
import {
  applyExpGain,
  calculateCooldown,
  calculateDamage,
  calculateDamageNumberDuration,
  calculateDifficultyExpBonus,
  calculateEffectiveAtk,
  calculateEndlessCycle,
  calculateEndlessMultiplier,
  calculateEnemyHitDamage,
  calculateEnemyHp,
  calculateEnemySpeedMultiplier,
  calculateExpGainAmount,
  calculateOverclockDamageBonus,
  calculateRunDifficulty,
  calculateSeparationPush,
  calculateShieldLayerSpec,
  calculateSkillMultiplier,
  calculateSpawnInterval,
  cdrFromRaw,
  clamp,
  expToNextLevel,
  formatCompactNumber,
  formatPlayerLevel,
  getMaxTotalLevel,
  isOverlevel,
  isStageUnlocked,
  pickBagStage,
  pickRunTracks,
  resolveSkillStats,
  canPickPassiveCard,
  pickWeightedIndex,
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

  it("applies cooldownSlow linearly and separately from positive X", () => {
    expect(calculateCooldown(1, 0, 0.5)).toBeCloseTo(1.5, 6);
    expect(calculateCooldown(1, 0, 5)).toBeCloseTo(6, 6);
    // X = 0.225 -> CDR thực 20% (×0.8), làm chậm +50% (×1.5) -> 0.8 × 1.5 = 1.2.
    expect(calculateCooldown(1, 0.225, 0.5)).toBeCloseTo(1.2, 6);
    // Làm chậm cộng dồn và không bị triệt tiêu với X dương; X ≤ 0 không làm chậm.
    expect(calculateCooldown(1, -0.5)).toBeCloseTo(1, 6);
  });
});

describe("expToNextLevel (§8.2)", () => {
  const milestones: Array<[number, number]> = [
    [1, 35],
    [10, 170],
    [24, 380],
    [25, 395],
    [40, 665],
    [50, 845],
    [65, 1130],
    [75, 1320],
    [99, 1824],
    [100, 2000],
    [110, 2500],
    [120, 3000]
  ];

  it.each(milestones)("level %s needs %s EXP", (level, exp) => {
    expect(expToNextLevel(level)).toBe(exp);
  });

  it("treats levels below 1 as level 1", () => {
    expect(expToNextLevel(0)).toBe(35);
  });
});

describe("applyExpGain (§8.2)", () => {
  it("adds EXP without levelling up below the threshold", () => {
    expect(applyExpGain(1, 0, 34, 35)).toEqual({ level: 1, exp: 34, levelsGained: 0 });
  });

  it("levels up and carries the remainder to the new bar", () => {
    // Lv1 -> Lv2 cần 35 EXP. Đang có 30, nhận 15 -> lên Lv2 dư 10.
    expect(applyExpGain(1, 30, 15, 35)).toEqual({ level: 2, exp: 10, levelsGained: 1 });
  });

  it("can gain several levels at once", () => {
    // Lv1 cần 35, Lv2 cần 50 (20 + 15*2): 90 EXP lên Lv3, dư 5.
    expect(applyExpGain(1, 0, 90, 35)).toEqual({ level: 3, exp: 5, levelsGained: 2 });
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
  it("returns 0.5 during the first 10 seconds regardless of bosses passed", () => {
    expect(calculateRunDifficulty(0, 0)).toBe(0.5);
    expect(calculateRunDifficulty(0, 5000)).toBe(0.5);
    expect(calculateRunDifficulty(0, 9999)).toBe(0.5);
    expect(calculateRunDifficulty(2, 5000)).toBe(0.5);
  });

  it("adds 0.2 * bossesPassed from 10 seconds onward", () => {
    expect(calculateRunDifficulty(0)).toBe(1);
    expect(calculateRunDifficulty(0, 10000)).toBe(1);
    expect(calculateRunDifficulty(1)).toBeCloseTo(1.2, 6);
    expect(calculateRunDifficulty(4)).toBeCloseTo(1.8, 6);
    expect(calculateRunDifficulty(-3)).toBe(1);
  });
});

describe("calculateEndlessCycle & calculateEndlessMultiplier", () => {
  it("increments endless cycle every 3 bosses passed", () => {
    expect(calculateEndlessCycle(0)).toBe(0);
    expect(calculateEndlessCycle(2)).toBe(0);
    expect(calculateEndlessCycle(3)).toBe(1);
    expect(calculateEndlessCycle(5)).toBe(1);
    expect(calculateEndlessCycle(6)).toBe(2);
  });

  it("applies 2x normal / 3x boss wave per endless cycle", () => {
    expect(calculateEndlessMultiplier(0, false)).toBe(1);
    expect(calculateEndlessMultiplier(2, true)).toBe(1);
    expect(calculateEndlessMultiplier(3, false)).toBe(2);
    expect(calculateEndlessMultiplier(3, true)).toBe(3);
    expect(calculateEndlessMultiplier(6, false)).toBe(4);
    expect(calculateEndlessMultiplier(6, true)).toBe(6);
  });
});

describe("calculateEnemyHp (§6.2)", () => {
  const circle = { shape: "circle", tier: "normal", hpReduction: 0 } as const;

  it("matches the official scaling (0.8 + diff/5, 0.23*(0.9+diff/10)*min + (1.09+diff/50)^min, 1 + (0.03+diff/100)*Lv, 1+0.2*boss) for a normal circle", () => {
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 0, playerLevel: 1, bossesPassed: 0 })
    ).toBe(229);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 3, playerLevel: 12, bossesPassed: 0 })
    ).toBe(1340);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 6, playerLevel: 22, bossesPassed: 1 })
    ).toBe(3226);
    expect(
      calculateEnemyHp({ ...circle, minutesPlayed: 9, playerLevel: 32, bossesPassed: 2 })
    ).toBe(6500);
  });

  it("scales with shape (440/350/320/250/900) and tier (1/2.5/5)", () => {
    const base = { minutesPlayed: 0, playerLevel: 1, bossesPassed: 0, hpReduction: 0 };
    expect(calculateEnemyHp({ ...base, shape: "triangle", tier: "elite" })).toBe(455);
    expect(calculateEnemyHp({ ...base, shape: "square", tier: "normal" })).toBe(166);
    expect(calculateEnemyHp({ ...base, shape: "paperPlane", tier: "super" })).toBe(650);
    expect(calculateEnemyHp({ ...base, shape: "rectangle", tier: "normal" })).toBe(468);
  });

  it("uses boss base HP 6,000 without tier multiplier (18,272 HP at minute 3, Lv 12)", () => {
    const hp = calculateEnemyHp({
      ...circle,
      tier: "boss",
      minutesPlayed: 3,
      playerLevel: 12,
      bossesPassed: 0
    });
    expect(hp).toBe(18272);
  });

  it("caps the level factor at level 100 and the HP reduction at 90%", () => {
    const base = { ...circle, minutesPlayed: 0, bossesPassed: 0 };
    expect(calculateEnemyHp({ ...base, playerLevel: 150 })).toBe(
      calculateEnemyHp({ ...base, playerLevel: 100 })
    );
    expect(calculateEnemyHp({ ...base, playerLevel: 1, hpReduction: 0.5 })).toBe(114);
    expect(calculateEnemyHp({ ...base, playerLevel: 1, hpReduction: 5 })).toBe(23);
  });

  it("applies stage and boss-wave difficulty (no endless multiplier in HP)", () => {
    expect(
      calculateEnemyHp({
        ...circle,
        minutesPlayed: 0,
        playerLevel: 1,
        bossesPassed: 0,
        stageDifficulty: 2,
        bossWaveDifficulty: 1.5
      })
    ).toBe(416);
    // Hệ số Endless đã bị loại bỏ hoàn toàn khỏi HP quái:
    expect(
      calculateEnemyHp({
        ...circle,
        minutesPlayed: 0,
        playerLevel: 1,
        bossesPassed: 0,
        stageDifficulty: 2,
        bossWaveDifficulty: 1.5,
        endlessMultiplier: 2
      })
    ).toBe(416);
    // Sau 10s và đã qua Boss, ĐộKhóMàn áp dụng vào thời gian, level và (0,8 + ĐộKhóMàn/5):
    expect(
      calculateEnemyHp({
        ...circle,
        minutesPlayed: 1,
        playerLevel: 1,
        bossesPassed: 1,
        stageDifficulty: 2
      })
    ).toBe(920);
  });
});

describe("calculateEnemyHitDamage (§6.3)", () => {
  it("applies 0.5 run difficulty in the first 10s and full 1.0 afterwards", () => {
    expect(calculateEnemyHitDamage(0, 1, false, 0, 100, GAME_CONFIG.ENEMY_DAMAGE.BASE, 0)).toBe(10);
    expect(
      calculateEnemyHitDamage(0, 1, false, 0, 100, GAME_CONFIG.ENEMY_DAMAGE.BULLET_BASE, 5000)
    ).toBe(8);
    expect(calculateEnemyHitDamage(0, 1, false, 0, 100, GAME_CONFIG.ENEMY_DAMAGE.BASE, 10000)).toBe(20);
    expect(
      calculateEnemyHitDamage(0, 1, false, 0, 100, GAME_CONFIG.ENEMY_DAMAGE.BULLET_BASE, 10000)
    ).toBe(15);
  });

  it("scales with bosses passed, enemy multiplier and boss-wave collisions", () => {
    expect(calculateEnemyHitDamage(2, 1, false, 0, 200)).toBe(28);
    expect(calculateEnemyHitDamage(2, 1, true, 0, 200)).toBe(56);
    expect(calculateEnemyHitDamage(2, 1, false, 0, 200, GAME_CONFIG.ENEMY_DAMAGE.BASE, 10000)).toBe(28);
  });

  it("applies damage reduction (clamped to the configured cap)", () => {
    expect(calculateEnemyHitDamage(0, 1, false, 0.5, 100)).toBe(10);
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
  it("aimed enemies gain 25% per miss up to x1.5", () => {
    expect(calculateEnemySpeedMultiplier(1, 0.25, 1.5)).toBeCloseTo(1.25, 6);
    expect(calculateEnemySpeedMultiplier(2, 0.25, 1.5)).toBeCloseTo(1.5, 6);
    expect(calculateEnemySpeedMultiplier(8, 0.25, 1.5)).toBeCloseTo(1.5, 6);
  });

  it("unaimed enemies gain 5% per miss up to x1.25", () => {
    expect(calculateEnemySpeedMultiplier(2, 0.05, 1.25)).toBeCloseTo(1.1, 6);
    expect(calculateEnemySpeedMultiplier(5, 0.05, 1.25)).toBeCloseTo(1.25, 6);
    expect(calculateEnemySpeedMultiplier(9, 0.05, 1.25)).toBeCloseTo(1.25, 6);
  });
});

describe("calculateSpawnInterval", () => {
  // Khớp GAME_CONFIG.SPAWN.BAG_SPAWN_TIERS hiện tại: 0-4 quái 250ms, 5-7 quái 1000ms, 8-11 quái 1500ms, 12-17 quái 2500ms.
  const tiers = [
    { MAX_ALIVE: 4, MS: 250 },
    { MAX_ALIVE: 7, MS: 1000 },
    { MAX_ALIVE: 11, MS: 1500 },
    { MAX_ALIVE: 18, MS: 2500 }
  ];

  it("picks the interval of the first tier that fits", () => {
    expect(calculateSpawnInterval(0, tiers)).toBe(250);
    expect(calculateSpawnInterval(4, tiers)).toBe(250);
    expect(calculateSpawnInterval(5, tiers)).toBe(1000);
    expect(calculateSpawnInterval(7, tiers)).toBe(1000);
    expect(calculateSpawnInterval(8, tiers)).toBe(1500);
    expect(calculateSpawnInterval(11, tiers)).toBe(1500);
    expect(calculateSpawnInterval(12, tiers)).toBe(2500);
    expect(calculateSpawnInterval(17, tiers)).toBe(2500);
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

describe("resolveSkillStats (GĐ5, docs/SKILLS.md)", () => {
  // Kỹ năng giả để test công thức gom hiệu ứng, không phụ thuộc số cân bằng thật.
  const spec: SkillSpec = {
    id: "energyBolt",
    name: "Test",
    summary: "",
    maxLevel: 9,
    baseDamageMul: 1,
    baseCooldownSec: 0.5,
    baseQuantity: 1,
    milestoneLevels: [5],
    levels: {
      2: { desc: "", effect: { quantityAdd: 1 } },
      3: { desc: "", effect: { damageBonus: 1 } },
      4: { desc: "", effect: { cooldownAddSec: -0.075 } },
      5: {
        desc: "",
        milestoneAttrs: [
          {
            id: "heavy",
            name: "",
            desc: "",
            effect: { damageBonus: 0.8, sizeBonus: 1.5, speedBonus: 1.2, cooldownSlow: 0.5 }
          },
          { id: "rapid", name: "", desc: "", effect: { quantityAdd: 2, cdrRaw: 0.2 } }
        ]
      },
      6: {
        desc: "",
        dualOptions: [
          { id: "qty", name: "", desc: "", effect: { quantityAdd: 1 } },
          { id: "dmg", name: "", desc: "", effect: { damageBonus: 1 } }
        ]
      }
    }
  };

  function owned(
    level: number,
    chosenAttrs: Record<number, string> = {},
    dualPicks: Record<number, number> = {}
  ): OwnedSkillState {
    return { level, chosenAttrs, dualPicks };
  }

  it("returns the base values at level 1", () => {
    const stats = resolveSkillStats(spec, owned(1));
    expect(stats.damageMultiplier).toBeCloseTo(1, 6);
    expect(stats.quantity).toBe(1);
    expect(stats.cooldownMs).toBeCloseTo(500, 6);
    expect(stats.sizeMul).toBe(1);
    expect(stats.rangeMul).toBe(1);
    expect(stats.speedMul).toBe(1);
    expect(stats.durationAddSec).toBe(0);
    expect(stats.attrs.size).toBe(0);
  });

  it("adds up level effects: quantity, damageBonus and base cooldown in seconds", () => {
    const stats = resolveSkillStats(spec, owned(4));
    expect(stats.quantity).toBe(2);
    expect(stats.damageMultiplier).toBeCloseTo(2, 6);
    expect(stats.cooldownMs).toBeCloseTo(425, 6);
  });

  it("ignores a milestone attribute that has not been chosen yet", () => {
    const stats = resolveSkillStats(spec, owned(5));
    expect(stats.damageMultiplier).toBeCloseTo(2, 6);
    expect(stats.cooldownMs).toBeCloseTo(425, 6);
    expect(stats.attrs.size).toBe(0);
  });

  it("applies the chosen attribute, keeping attribute damageBonus separate from upgrade damageBonus", () => {
    const stats = resolveSkillStats(spec, owned(5, { 5: "heavy" }));
    // upgradeDamageBonus = +1.0 (Lv3) -> x2.0; attrDamageBonus = +0.8 (heavy) -> x1.8 => 3.6.
    expect(stats.damageMultiplier).toBeCloseTo(3.6, 6);
    expect(stats.sizeMul).toBeCloseTo(2.5, 6);
    expect(stats.speedMul).toBeCloseTo(2.2, 6);
    // 0,425s x (1 + 0,5) = 637,5ms.
    expect(stats.cooldownMs).toBeCloseTo(637.5, 4);
    expect(stats.attrs.has("heavy")).toBe(true);
  });

  it("runs positive X through the soft lock", () => {
    const stats = resolveSkillStats(spec, owned(5, { 5: "rapid" }));
    expect(stats.quantity).toBe(4);
    // X = 0,2 => CDR thực 18% => 0,425s x 0,82 = 348,5ms.
    expect(stats.cooldownMs).toBeCloseTo(348.5, 3);
    expect(stats.attrs.has("rapid")).toBe(true);
  });

  it("applies only the picked option of a one-of-two level", () => {
    const qty = resolveSkillStats(spec, owned(6, {}, { 6: 0 }));
    expect(qty.quantity).toBe(3);
    expect(qty.damageMultiplier).toBeCloseTo(2, 6);
    const dmg = resolveSkillStats(spec, owned(6, {}, { 6: 1 }));
    expect(dmg.quantity).toBe(2);
    expect(dmg.damageMultiplier).toBeCloseTo(3, 6);
    const undecided = resolveSkillStats(spec, owned(6));
    expect(undecided.quantity).toBe(2);
    expect(undecided.damageMultiplier).toBeCloseTo(2, 6);
  });

  it("treats each damageFactor as one factor and applies it after damageBonus (§2 mục 22)", () => {
    // Trợ thủ: gốc 170%, +50%, Bầy Đàn x2,5 => 1,7 x 1,5 x 2,5.
    const swarmSpec: SkillSpec = {
      ...spec,
      baseDamageMul: 1.7,
      levels: {
        2: { desc: "", effect: { damageBonus: 0.5, damageFactor: 2.5 } }
      }
    };
    expect(resolveSkillStats(swarmSpec, owned(2)).damageMultiplier).toBeCloseTo(6.375, 6);
  });

  it("multiplies the quantity after adding, and rounds to a whole number of at least 1", () => {
    const scatterSpec: SkillSpec = {
      ...spec,
      baseQuantity: 2,
      levels: {
        2: { desc: "", effect: { quantityAdd: 1, quantityMul: 5 } },
        3: { desc: "", effect: { quantityAdd: -10 } }
      }
    };
    expect(resolveSkillStats(scatterSpec, owned(2)).quantity).toBe(15);
    expect(resolveSkillStats(scatterSpec, owned(3)).quantity).toBe(1);
  });

  it("stacks cooldownSlow additively and keeps it separate from positive cdrRaw", () => {
    const slowSpec: SkillSpec = {
      ...spec,
      levels: {
        2: { desc: "", effect: { cdrRaw: 0.2 } },
        3: { desc: "", effect: { cooldownSlow: 5 } },
        4: { desc: "", effect: { cooldownSlow: 0.5 } },
        5: { desc: "", effect: { cooldownAddSec: -1 } }
      }
    };
    // Hợp Thể (+500%) tách riêng với X=0.2 (CDR thực 18%): 500ms × 0.82 × 6 = 2460ms.
    expect(resolveSkillStats(slowSpec, owned(3)).cooldownMs).toBeCloseTo(2460, 4);
    // Nhiều nguồn làm chậm cộng dồn: 500ms × 0.82 × (1 + 5 + 0.5) = 2665ms.
    expect(resolveSkillStats(slowSpec, owned(4)).cooldownMs).toBeCloseTo(2665, 4);
    // Hồi chiêu gốc giảm xuống <= 0 thì kẹp về 0.
    expect(resolveSkillStats(slowSpec, owned(5)).cooldownMs).toBe(0);
  });

  it("adds the shared cooldown X from other sources without cancelling cooldownSlow", () => {
    expect(resolveSkillStats(spec, owned(1), 0.1).cooldownMs).toBeCloseTo(450, 6);
    // Volfram (+50% làm chậm) + shared CDR 0.1 (10%): 425ms × 0.9 × 1.5 = 573.75ms.
    expect(resolveSkillStats(spec, owned(5, { 5: "heavy" }), 0.1).cooldownMs).toBeCloseTo(573.75, 4);
  });

  it("accumulates durationAddSec across levels and attributes", () => {
    const orbSpec: SkillSpec = {
      ...spec,
      levels: {
        2: { desc: "", effect: { durationAddSec: 0.1 } },
        3: { desc: "", effect: { durationAddSec: 0.5 } }
      }
    };
    expect(resolveSkillStats(orbSpec, owned(3)).durationAddSec).toBeCloseTo(0.6, 6);
  });

  it("resolves real SKILL_SPECS stats accurately including Wingman Quân Đội and EnergyBolt milestones", () => {
    const boltLv9 = resolveSkillStats(
      SKILL_SPECS.energyBolt,
      owned(9, { 5: "wolfram", 9: "scatter" }, { 6: 0, 7: 1 })
    );
    // qty: (1 + 1 + 1) * 3 = 9; upgradeDmg: 1 + 0.2 + 1.0 = 2.2; attrDmg: 1 + 0.8 + 0.5 = 2.3 => 5.06
    // baseCooldown: 0.5 - 0.075 - 0.075 + 2.5 = 2.85s; cooldownSlow = 0.5 => 2.85 * 1.5 = 4.275s
    expect(boltLv9.quantity).toBe(9);
    expect(boltLv9.damageMultiplier).toBeCloseTo(5.06, 6);
    expect(boltLv9.sizeMul).toBeCloseTo(2.5, 6);
    expect(boltLv9.speedMul).toBeCloseTo(2.2, 6);
    expect(boltLv9.cooldownMs).toBeCloseTo(4275, 3);

    const boltRapid = resolveSkillStats(
      SKILL_SPECS.energyBolt,
      owned(9, { 5: "smg", 9: "rapidFire" }, { 6: 0, 7: 0 })
    );
    // qty: 1 + 1 + 2 + 1 + 1 = 6; baseCd = 0.5 - 0.15 = 0.35s; X = 0.2 + 0.5 = 0.7 -> cdrFromRaw(0.7)
    expect(boltRapid.quantity).toBe(6);
    expect(boltRapid.attrs.has("smg")).toBe(true);
    expect(boltRapid.attrs.has("rapidFire")).toBe(true);
    expect(boltRapid.cooldownMs).toBeCloseTo(0.35 * (1 - cdrFromRaw(0.7)) * 1000, 3);

    const boltHomingDetonator = resolveSkillStats(
      SKILL_SPECS.energyBolt,
      owned(9, { 5: "homing", 9: "detonator" }, { 6: 1, 7: 1 })
    );
    expect(boltHomingDetonator.quantity).toBe(3);
    // upgradeDmg: 1 + 0.2 + 1 + 1 = 3.2; attrDmg: 1 + 0.8 = 1.8 => 5.76
    expect(boltHomingDetonator.damageMultiplier).toBeCloseTo(3.2 * 1.8, 6);
    expect(boltHomingDetonator.attrs.has("homing")).toBe(true);
    expect(boltHomingDetonator.attrs.has("detonator")).toBe(true);
    expect(boltHomingDetonator.cooldownMs).toBeCloseTo(1850, 3);

    const wingmanLegion = resolveSkillStats(SKILL_SPECS.wingman, owned(7, { 7: "legion" }));
    // qty = 1 + 1 + 2 + 2 = 6; baseCooldown = 0.8 - 6*0.04 = 0.56s; X = 0.1+0.1+0.2 = 0.4 -> cdrFromRaw(0.4) = 0.3096
    expect(wingmanLegion.quantity).toBe(6);
    expect(wingmanLegion.damageMultiplier).toBeCloseTo(1.7 * 2.0, 6);
    expect(wingmanLegion.cooldownMs).toBeCloseTo(0.56 * (1 - 0.3096) * 1000, 3);

    const wingmanFusion = resolveSkillStats(SKILL_SPECS.wingman, owned(7, { 7: "fusion" }));
    // baseCooldown = 0.8s; X = 0.1 + 0.1 = 0.2 -> cdrFromRaw(0.2) = 0.18; cooldownSlow = 4 (1 + 4 = 5)
    // 0.8 * (1 - 0.18) * 5 * 1000 = 3280ms
    expect(wingmanFusion.cooldownMs).toBeCloseTo(3280, 3);
    expect(wingmanFusion.attrs.has("fusion")).toBe(true);

    const fireBombGas = resolveSkillStats(SKILL_SPECS.fireBomb, owned(7, { 7: "corrosiveGas" }));
    // upgradeDmg: 1 + 0.5 + 0.5 = 2.0; attrDmg: 1 - 0.3 = 0.7 => 2.5 * 2.0 * 0.7 = 3.5
    expect(fireBombGas.damageMultiplier).toBeCloseTo(3.5, 6);

    const shockSuper = resolveSkillStats(SKILL_SPECS.electricShock, owned(7, { 7: "superconductor" }));
    // dmg: 1.5 * 2.0 * 3 = 9.0; X = 0.2 -> 0.82; slow = 0.4 -> 2.0 * 0.82 * 1.4 = 2.296s
    expect(shockSuper.damageMultiplier).toBeCloseTo(9, 6);
    expect(shockSuper.sizeMul).toBeCloseTo(2, 6);
    expect(shockSuper.cooldownMs).toBeCloseTo(2296, 3);

    const shockHigh = resolveSkillStats(SKILL_SPECS.electricShock, owned(7, { 7: "highVoltage" }));
    // Công Suất Lớn: X = 0.2 + 0.25 = 0.45 -> cdrFromRaw(0.45); sát thương x2 theo tỉ lệ 50% từng dòng khi bắn
    expect(shockHigh.rangeMul).toBeCloseTo(1, 6);
    expect(shockHigh.damageMultiplier).toBeCloseTo(1.5 * 2.0, 6);
    expect(shockHigh.cooldownMs).toBeCloseTo(2 * (1 - cdrFromRaw(0.45)) * 1000, 3);

    const sniperExcavate = resolveSkillStats(SKILL_SPECS.sniperShot, owned(7, { 7: "excavate" }));
    // dmg: 4.5 * (1 + 5*0.2) * 5 = 45; baseCd: 2 + 2 = 4s; X = 0.2 -> 0.82 => 3280ms
    expect(sniperExcavate.quantity).toBe(6);
    expect(sniperExcavate.damageMultiplier).toBeCloseTo(45, 6);
    expect(sniperExcavate.cooldownMs).toBeCloseTo(3280, 3);

    const sniperCarpet = resolveSkillStats(SKILL_SPECS.sniperShot, owned(7, { 7: "carpetBomb" }));
    expect(sniperCarpet.rangeMul).toBeCloseTo(1.25, 6);
    expect(sniperCarpet.damageMultiplier).toBeCloseTo(4.5 * 2 * 1.8, 6);

    const orbCharged = resolveSkillStats(SKILL_SPECS.energyOrb, owned(7, { 7: "chargedOrb" }));
    expect(orbCharged.durationAddSec).toBeCloseTo(2, 6);
    expect(orbCharged.sizeMul).toBeCloseTo(1.3, 6);
    expect(orbCharged.speedMul).toBeCloseTo(0.6, 6);
    // dmg: 2.25 * 2.0 * 0.75 = 3.375
    expect(orbCharged.damageMultiplier).toBeCloseTo(3.375, 6);

    // Pháo Yểm Trợ: 450% gốc, Lv2/Lv5 +1 SL (tổng 3), Lv3/Lv6 +50% ST (x2), Lv4 +20% cỡ, Lv5 -15% CD
    const artilleryRain = resolveSkillStats(SKILL_SPECS.artillerySupport, owned(7, { 7: "missileRain" }));
    expect(artilleryRain.quantity).toBe(9);
    expect(artilleryRain.sizeMul).toBeCloseTo(0.95, 6);
    expect(artilleryRain.damageMultiplier).toBeCloseTo(4.5 * 2 * 0.75, 6);
    expect(artilleryRain.cooldownMs).toBeCloseTo(4.5 * (1 - cdrFromRaw(0.15)) * 1000, 3);

    const artilleryNapalm = resolveSkillStats(SKILL_SPECS.artillerySupport, owned(7, { 7: "napalmBomb" }));
    // Bom Nalpal: 1 + 0.5 * 3 = 2.5 => 4.5 * 2 * 2.5 = 22.5; sizeMul = 1.8; cooldownSlow = 1 (x2)
    expect(artilleryNapalm.quantity).toBe(3);
    expect(artilleryNapalm.sizeMul).toBeCloseTo(1.8, 6);
    expect(artilleryNapalm.damageMultiplier).toBeCloseTo(22.5, 6);
    expect(artilleryNapalm.cooldownMs).toBeCloseTo(4.5 * (1 - cdrFromRaw(0.15)) * 2 * 1000, 3);

    // Ánh Chớp: 580% gốc, Lv2/Lv5 +15% cỡ (+30%), Lv3/Lv6 +50% ST (x2), Lv4 -30% CD
    const flashHorizon = resolveSkillStats(SKILL_SPECS.flashShock, owned(7, { 7: "horizon" }));
    expect(flashHorizon.quantity).toBe(1);
    expect(flashHorizon.sizeMul).toBeCloseTo(1.6, 6);
    expect(flashHorizon.damageMultiplier).toBeCloseTo(11.6, 6);
    expect(flashHorizon.cooldownMs).toBeCloseTo(10 * (1 - cdrFromRaw(0.3)) * 1000, 3);

    const flashObliterate = resolveSkillStats(SKILL_SPECS.flashShock, owned(7, { 7: "obliterate" }));
    expect(flashObliterate.quantity).toBe(8);
    expect(flashObliterate.sizeMul).toBeCloseTo(1.4, 6);
    expect(flashObliterate.damageMultiplier).toBeCloseTo(11.6, 6);
    expect(flashObliterate.cooldownMs).toBeCloseTo(10 * (1 - cdrFromRaw(0.3)) * 2.0 * 1000, 3);

    const flashHeavenFall = resolveSkillStats(SKILL_SPECS.flashShock, owned(7, { 7: "heavenFall" }));
    expect(flashHeavenFall.quantity).toBe(1);
    expect(flashHeavenFall.sizeMul).toBeCloseTo(0.8, 6);
    expect(flashHeavenFall.damageMultiplier).toBeCloseTo(5.8 * 2 * 1.25, 6);
    expect(flashHeavenFall.cooldownMs).toBeCloseTo(10 * (1 - cdrFromRaw(0.7)) * 1000, 3);

    // Thiên Thể: 200% gốc, SL 20 (+7 Lv2, +7 Lv5 => 34), ST +100% (x2), CD 6s (-20% Lv4)
    const celestialCrystal = resolveSkillStats(SKILL_SPECS.celestialBody, owned(7, { 7: "crystal" }));
    expect(celestialCrystal.quantity).toBe(44); // Math.round(34 * 1.3) = 44
    expect(celestialCrystal.rangeMul).toBeCloseTo(1.2, 6);
    expect(celestialCrystal.damageMultiplier).toBeCloseTo(4, 6);
    expect(celestialCrystal.cooldownMs).toBeCloseTo(6 * (1 - cdrFromRaw(0.2)) * 1000, 3);

    const celestialMemory = resolveSkillStats(SKILL_SPECS.celestialBody, owned(7, { 7: "memoryRain" }));
    expect(celestialMemory.quantity).toBe(17);
    expect(celestialMemory.rangeMul).toBeCloseTo(1.3, 6);
    expect(celestialMemory.damageMultiplier).toBeCloseTo(10, 6);
    expect(celestialMemory.cooldownMs).toBeCloseTo(6 * (1 - cdrFromRaw(0.8)) * 1000, 3);

    const celestialFading = resolveSkillStats(SKILL_SPECS.celestialBody, owned(7, { 7: "fadingTears" }));
    expect(celestialFading.quantity).toBe(34);
    expect(celestialFading.damageMultiplier).toBeCloseTo(4, 6);
    expect(celestialFading.cooldownMs).toBeCloseTo(6 * (1 - cdrFromRaw(0.2)) * 1.2 * 1000, 3);

    // Sóng Nhiệt: 200% gốc, SL 8 (+3 Lv2, +3 Lv5 => 14), ST +100% (x2), CD 9s (-25% Lv4)
    const heatFrost = resolveSkillStats(SKILL_SPECS.heatWave, owned(7, { 7: "frost" }));
    expect(heatFrost.quantity).toBe(14);
    expect(heatFrost.damageMultiplier).toBeCloseTo(2 * 2 * 0.8, 6);
    expect(heatFrost.cooldownMs).toBeCloseTo(9 * (1 - cdrFromRaw(0.25)) * 1000, 3);

    const heatRadiation = resolveSkillStats(SKILL_SPECS.heatWave, owned(7, { 7: "thermalRadiation" }));
    expect(heatRadiation.quantity).toBe(7);
    expect(heatRadiation.damageMultiplier).toBeCloseTo(4, 6);
    expect(heatRadiation.cooldownMs).toBeCloseTo(9 * (1 - cdrFromRaw(0.9)) * 1000, 3);

    const heatSolarWind = resolveSkillStats(SKILL_SPECS.heatWave, owned(7, { 7: "solarWind" }));
    // Gió Mặt Trời: 1 + 0.4 * 14 = 6.6; upgradeDmg = 2, attrDmg = 1.5 => 2 * 2 * 1.5 * 6.6 = 39.6
    expect(heatSolarWind.quantity).toBe(14);
    expect(heatSolarWind.sizeMul).toBeCloseTo(2, 6);
    expect(heatSolarWind.damageMultiplier).toBeCloseTo(39.6, 6);
    expect(heatSolarWind.cooldownMs).toBeCloseTo(9 * (1 - cdrFromRaw(0.25)) * 1.25 * 1000, 3);

    // Lửa Thiêu: 90% gốc, SL 15 (+5 Lv2, +5 Lv5 => 25), ST +100% (x2), Cỡ +15% (1.15), CD 4.5s
    const flameBlazing = resolveSkillStats(SKILL_SPECS.scorchFlame, owned(7, { 7: "blazingFlame" }));
    expect(flameBlazing.quantity).toBe(25);
    expect(flameBlazing.sizeMul).toBeCloseTo(1.15, 6);
    expect(flameBlazing.damageMultiplier).toBeCloseTo(0.9 * 2 * 1.35, 6);
    expect(flameBlazing.cooldownMs).toBeCloseTo(4500, 3);

    const flameGas = resolveSkillStats(SKILL_SPECS.scorchFlame, owned(7, { 7: "combustibleGas" }));
    expect(flameGas.quantity).toBe(18); // Math.round(25 * 0.7) = 18
    expect(flameGas.rangeMul).toBeCloseTo(1.3, 6);
    expect(flameGas.damageMultiplier).toBeCloseTo(0.9 * 2 * 1.2, 6);

    const flameRaging = resolveSkillStats(SKILL_SPECS.scorchFlame, owned(7, { 7: "ragingFire" }));
    // Cuồng Lửa: cố định 10 SL, dư 15 => 1.15 * (1 + 0.1 * 15) = 1.15 * 2.5 = 2.875
    expect(flameRaging.quantity).toBe(10);
    expect(flameRaging.sizeMul).toBeCloseTo(2.875, 6);
    expect(flameRaging.damageMultiplier).toBeCloseTo(0.9 * 2 * 2.5, 6);
    expect(flameRaging.cooldownMs).toBeCloseTo(9000, 3);

    // Tia Bí Ẩn: 55% gốc, SL 1, TL +50% (Lv2+Lv5), ST +100% (x2), CD 3.5s (-30% Lv4)
    const beamReflect = resolveSkillStats(SKILL_SPECS.arcaneBeam, owned(7, { 7: "reflection" }));
    expect(beamReflect.durationMul).toBeCloseTo(1.5, 6);
    expect(beamReflect.damageMultiplier).toBeCloseTo(0.55 * 2 * 1.5, 6);
    expect(beamReflect.cooldownMs).toBeCloseTo(3.5 * (1 - cdrFromRaw(0.3)) * 1000, 3);

    const beamSweep = resolveSkillStats(SKILL_SPECS.arcaneBeam, owned(7, { 7: "laserSweep" }));
    expect(beamSweep.durationMul).toBeCloseTo(1.5, 6);
    expect(beamSweep.damageMultiplier).toBeCloseTo(0.55 * 2 * 0.75, 6);

    const beamDisint = resolveSkillStats(SKILL_SPECS.arcaneBeam, owned(7, { 7: "disintegrationBeam" }));
    expect(beamDisint.quantity).toBe(5);
    expect(beamDisint.damageMultiplier).toBeCloseTo(1.1, 6);
    expect(beamDisint.cooldownMs).toBeCloseTo(3.5 * (1 - cdrFromRaw(0.3)) * 3.0 * 1000, 3);

    // Vệ Tinh: 180% gốc, SL 1 (+5 = 6), ST +100% (x2), CD 6s
    const satAnti = resolveSkillStats(SKILL_SPECS.satellite, owned(7, { 7: "antigravity" }));
    expect(satAnti.quantity).toBe(6);
    expect(satAnti.damageMultiplier).toBeCloseTo(1.8 * 2 * 0.75, 6);
    expect(satAnti.cooldownMs).toBeCloseTo(8100, 3);

    const satRock = resolveSkillStats(SKILL_SPECS.satellite, owned(7, { 7: "spaceRock" }));
    expect(satRock.quantity).toBe(18);
    expect(satRock.sizeMul).toBeCloseTo(0.4, 6);
    expect(satRock.damageMultiplier).toBeCloseTo(3.6, 6);

    const satNova = resolveSkillStats(SKILL_SPECS.satellite, owned(7, { 7: "nova" }));
    // Tân Tinh: 1 + 0.8 * 6 = 5.8 => ST = 1.8 * 2 * 5.8 = 20.88, Cỡ = 5.8, Tốc = 0.7, CD = 6 * 2 = 12s
    expect(satNova.quantity).toBe(6);
    expect(satNova.damageMultiplier).toBeCloseTo(1.8 * 2 * 5.8, 6);
    expect(satNova.sizeMul).toBeCloseTo(5.8, 6);
    expect(satNova.speedMul).toBeCloseTo(0.7, 6);
    expect(satNova.cooldownMs).toBeCloseTo(12000, 3);

    // Vùng Điện Từ: 65% gốc, CD 0s, Cỡ +45% (1.45), ST +100% (x2)
    const emBase = resolveSkillStats(SKILL_SPECS.emField, owned(6));
    expect(emBase.cooldownMs).toBe(0);
    expect(emBase.sizeMul).toBeCloseTo(1.45, 6);
    expect(emBase.damageMultiplier).toBeCloseTo(1.3, 6);

    const emSurge = resolveSkillStats(SKILL_SPECS.emField, owned(7, { 7: "highVoltageWave" }));
    expect(emSurge.damageMultiplier).toBeCloseTo(0.65 * 2 * 2.5, 6);
    expect(emSurge.sizeMul).toBeCloseTo(1.8, 6);
    expect(emSurge.cooldownMs).toBeCloseTo(2000, 3);
    const emSurgeCdr = resolveSkillStats(SKILL_SPECS.emField, owned(7, { 7: "highVoltageWave" }), 0.2);
    expect(emSurgeCdr.cooldownMs).toBeCloseTo(2 * (1 - cdrFromRaw(0.2)) * 1000, 3);

    const emEmp = resolveSkillStats(SKILL_SPECS.emField, owned(7, { 7: "emp" }));
    expect(emEmp.cooldownMs).toBe(0);
    expect(emEmp.sizeMul).toBeCloseTo(1.45, 6);

    const emMonarch = resolveSkillStats(SKILL_SPECS.emField, owned(7, { 7: "monarch" }));
    expect(emMonarch.damageMultiplier).toBeCloseTo(0.65 * 2 * 10, 6);
    expect(emMonarch.sizeMul).toBeCloseTo(1.65, 6);
  });
});

describe("pickRunTracks", () => {
  const sampleTracks = [
    { id: "t1" },
    { id: "t2" },
    { id: "t3" },
    { id: "t4" },
    { id: "t5" }
  ];

  it("picks 3 distinct tracks with no duplicates", () => {
    const picked = pickRunTracks(sampleTracks, 3);
    expect(picked).toHaveLength(3);
    const ids = new Set(picked.map((t) => t.id));
    expect(ids.size).toBe(3);
  });

  it("avoids repeating avoidFirstId as the first track when possible", () => {
    for (let i = 0; i < 20; i++) {
      const picked = pickRunTracks(sampleTracks, 3, "t1", () => 0.9999);
      expect(picked[0].id).not.toBe("t1");
      expect(new Set(picked.map((t) => t.id)).size).toBe(3);
    }
  });
});

describe("GĐ6 power-up buff & 6 ships mapping", () => {
  it("applies CDR_BOOST_RAW (0.4) into shared X without negating cooldownSlow", () => {
    const owned: OwnedSkillState = { level: 5, chosenAttrs: { 5: "wolfram" }, dualPicks: {} };
    // EnergyBolt Lv5 Volfram: baseCd = 0.5 - 0.075 = 0.425s; slow = 0.5; X = 0.4 -> cdrFromRaw(0.4)
    const resolved = resolveSkillStats(
      SKILL_SPECS.energyBolt,
      owned,
      GAME_CONFIG.POWERUPS.CDR_BOOST_RAW
    );
    expect(resolved.cooldownMs).toBeCloseTo(0.425 * (1 - cdrFromRaw(0.4)) * 1.5 * 1000, 3);
  });

  it("maps each of the 8 ships to a distinct valid skill among 14 skills", () => {
    expect(SHIP_IDS).toHaveLength(8);
    expect(SKILL_IDS).toHaveLength(14);
    const allSkillIds = new Set(SKILL_IDS);
    const mappedSkills = new Set(SHIP_IDS.map((id) => SHIPS[id].skillId));
    expect(mappedSkills.size).toBe(SHIP_IDS.length);
    for (const skillId of mappedSkills) {
      expect(allSkillIds.has(skillId)).toBe(true);
    }
    expect(SHIPS.bomber.skillId).toBe("artillerySupport");
    expect(SHIPS.lumina.skillId).toBe("flashShock");
  });

  it("applies the ship Lv 2 start and x1.1 skill damage factor cleanly", () => {
    const startLv = GAME_CONFIG.PLAYER.SHIP_START_SKILL_LEVEL;
    const factor = GAME_CONFIG.PLAYER.SHIP_SKILL_DAMAGE_FACTOR;
    expect(startLv).toBe(2);
    expect(factor).toBeCloseTo(1.1, 6);

    // Đạn Năng Lượng Lv2: +1 số lượng -> 1.0 * 1.1 = 1.1; Lv3: +20% damageBonus -> 1.2 * 1.1 = 1.32.
    const boltShipLv2 = resolveSkillStats(SKILL_SPECS.energyBolt, {
      level: startLv,
      chosenAttrs: {},
      dualPicks: {}
    }, 0, factor);
    expect(boltShipLv2.damageMultiplier).toBeCloseTo(1.1, 6);
    expect(boltShipLv2.quantity).toBe(2);

    const boltShipLv3 = resolveSkillStats(SKILL_SPECS.energyBolt, {
      level: 3,
      chosenAttrs: {},
      dualPicks: {}
    }, 0, factor);
    expect(boltShipLv3.damageMultiplier).toBeCloseTo(1.32, 6);
  });

  it("defines 12 unique achievable roguelite achievements including relax_menu", () => {
    expect(ACHIEVEMENTS).toHaveLength(12);
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
    expect(ids.size).toBe(12);
    expect(ids.has("score_500")).toBe(false);
    expect(ids.has("shield_master")).toBe(false);
    expect(ids.has("dodge_master")).toBe(false);
    expect(ids.has("victory_first")).toBe(true);
    expect(ids.has("relax_menu")).toBe(true);

    const relax = ACHIEVEMENTS.find((a) => a.id === "relax_menu");
    const emptyStats = {
      kills: 0,
      bosses: 0,
      powerups: 0,
      games: 0,
      dodges: 0,
      milestones: 0,
      victories: 0
    };
    const baseRun = {
      level: 1,
      runClockMs: 0,
      hit: false,
      bossKilled: false,
      victory: false,
      menuIdleMs: 179_999
    };
    expect(relax?.test(emptyStats, baseRun)).toBe(false);
    expect(relax?.test(emptyStats, { ...baseRun, menuIdleMs: 180_000 })).toBe(true);
  });

  it("configures 6 passive skills with max levels and specs accurately", () => {
    expect(PASSIVE_IDS).toHaveLength(6);
    expect(PASSIVE_SPECS.attack_up.maxLevel).toBe(5);
    expect(PASSIVE_SPECS.crit_chance_up.maxLevel).toBe(4);
    expect(PASSIVE_SPECS.max_hp_up.maxLevel).toBe(4);
    expect(PASSIVE_SPECS.crit_damage_up.maxLevel).toBe(4);
    expect(PASSIVE_SPECS.dodge_up.maxLevel).toBe(3);
    expect(PASSIVE_SPECS.cooldown_reduction.maxLevel).toBe(5);

    expect(GAME_CONFIG.MAX_LEVEL).toBe(100);
    expect(GAME_CONFIG.OVERLEVEL_MAX).toBe(25);
    expect(getMaxTotalLevel()).toBe(125);
    expect(isOverlevel(100)).toBe(false);
    expect(isOverlevel(101)).toBe(true);
    expect(GAME_CONFIG.CARDS.OWNED_ROLL_CHANCE).toBe(0.4);
    expect(GAME_CONFIG.CARDS.MAX_PASSIVES_PER_ROLL).toBe(1);
  });

  it("configures 6 separate overlevel passives with doubled max levels", () => {
    expect(OVERLEVEL_PASSIVE_IDS).toHaveLength(6);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_attack_up.maxLevel).toBe(10);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_crit_chance_up.maxLevel).toBe(8);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_max_hp_up.maxLevel).toBe(8);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_crit_damage_up.maxLevel).toBe(8);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_dodge_up.maxLevel).toBe(6);
    expect(OVERLEVEL_PASSIVE_SPECS.ol_cooldown_reduction.maxLevel).toBe(10);
  });

  it("calculates hidden difficulty EXP bonus and formats overlevel display", () => {
    expect(calculateDifficultyExpBonus(0.5)).toBe(0);
    expect(calculateDifficultyExpBonus(1)).toBe(0);
    expect(calculateDifficultyExpBonus(1.5)).toBeCloseTo(0.1, 6);
    expect(calculateDifficultyExpBonus(2)).toBeCloseTo(0.2, 6);

    expect(calculateExpGainAmount(10, 0, 0.1)).toBe(11);
    expect(calculateExpGainAmount(10, 2, 0.1)).toBe(33);
    expect(calculateExpGainAmount(10, 0.5, 0.1)).toBe(17);

    expect(formatPlayerLevel(1)).toBe("LV 1");
    expect(formatPlayerLevel(100)).toBe("LV 100");
    expect(formatPlayerLevel(101)).toBe("LV 100 +1");
    expect(formatPlayerLevel(125, true)).toBe("LV 100 +25 MAX");
  });

  it("restricts passive cards to at most 1 per roll unless active skills are exhausted", () => {
    // Khi còn kỹ năng chủ động: chỉ cho phép tối đa 1 phép bị động
    expect(canPickPassiveCard(0, true)).toBe(true);
    expect(canPickPassiveCard(1, true)).toBe(false);
    expect(canPickPassiveCard(2, true)).toBe(false);

    // Khi đã hết kỹ năng chủ động (thiếu bài): cho phép thêm phép bị động để đủ 3 thẻ
    expect(canPickPassiveCard(0, false)).toBe(true);
    expect(canPickPassiveCard(1, false)).toBe(true);
    expect(canPickPassiveCard(2, false)).toBe(true);
  });

  it("configures Màn 2: Ánh Sao Trôi (12m, x1.5, boss every 4m) and unlock rules", () => {
    expect(STAGE_IDS).toEqual(["galaxy_sea", "drifting_starlight"]);
    const stage2 = STAGES.drifting_starlight;
    expect(stage2.difficulty).toBe(1.5);
    expect(stage2.durationMs).toBe(720000);
    expect(stage2.bossIntervalMs).toBe(240000);

    const bossWaves = getStageBossWaves("drifting_starlight");
    expect(bossWaves).toHaveLength(3);
    expect(bossWaves.map((w) => w.triggerAtMs)).toEqual([240000, 480000, 720000]);
    expect(bossWaves[2].isFinal).toBe(true);

    expect(pickBagStage(600000, ENEMY_BAGS)?.id).toBe("bag_stage_5");

    expect(isStageUnlocked("galaxy_sea", false, false)).toBe(true);
    expect(isStageUnlocked("drifting_starlight", false, false)).toBe(false);
    expect(isStageUnlocked("drifting_starlight", true, false)).toBe(true);
    expect(isStageUnlocked("drifting_starlight", false, true)).toBe(true);
  });

  it("configures rectangle enemy stats and Stage 2 waves without squares (rectangle from 4m)", () => {
    expect(GAME_CONFIG.ENEMY_HP.BASE_HP.rectangle).toBe(900);
    expect(GAME_CONFIG.ENEMY.BEHAVIOR.MOVE_SPEED.rectangle).toBe(3.5);

    const stage2Bags = getStageEnemyBags("drifting_starlight");
    expect(stage2Bags).toBe(ENEMY_BAGS_STAGE_2);
    for (const bag of stage2Bags) {
      expect(bag.entries.some((e) => e.shape === "square")).toBe(false);
      const hasRectangle = bag.entries.some((e) => e.shape === "rectangle");
      if (bag.fromMs < 240_000) {
        expect(hasRectangle).toBe(false);
      } else {
        expect(hasRectangle).toBe(true);
      }
    }

    const stage2Formats = getStageFormatWaves("drifting_starlight");
    for (const wave of stage2Formats) {
      expect(wave.shape).not.toBe("square");
      expect(wave.shape).not.toBe("rectangle");
    }

    const stage2Bosses = getStageBossWaves("drifting_starlight");
    for (const bossWave of stage2Bosses) {
      expect(bossWave.guardShapes).not.toContain("square");
      expect(bossWave.guardShapes).toContain("rectangle");
    }
  });

  describe("pickWeightedIndex", () => {
    it("selects indices proportionally to weights (e.g. 3/11, 5/11, 3/11)", () => {
      const weights = [3, 5, 3];
      expect(pickWeightedIndex(weights, 0)).toBe(0);
      expect(pickWeightedIndex(weights, 3 / 11 - 1e-9)).toBe(0);
      expect(pickWeightedIndex(weights, 3 / 11)).toBe(1);
      expect(pickWeightedIndex(weights, 8 / 11 - 1e-9)).toBe(1);
      expect(pickWeightedIndex(weights, 8 / 11)).toBe(2);
      expect(pickWeightedIndex(weights, 0.999999)).toBe(2);
      expect(pickWeightedIndex(weights, 1)).toBe(2);
    });

    it("ignores non-positive weights", () => {
      expect(pickWeightedIndex([3, 0, 8], 3 / 11)).toBe(2);
    });

    it("returns -1 for empty array and falls back uniformly when total weight is 0", () => {
      expect(pickWeightedIndex([], 0.5)).toBe(-1);
      expect(pickWeightedIndex([0, 0, 0], 0)).toBe(0);
      expect(pickWeightedIndex([0, 0, 0], 0.5)).toBe(1);
      expect(pickWeightedIndex([0, 0, 0], 1)).toBe(2);
    });
  });

  describe("calculateDamageNumberDuration", () => {
    it("keeps full duration at level 1", () => {
      expect(calculateDamageNumberDuration(600, 1)).toBe(600);
    });

    it("reduces 1% per 2 levels", () => {
      expect(calculateDamageNumberDuration(600, 2)).toBe(594);
      expect(calculateDamageNumberDuration(600, 3)).toBe(594);
      expect(calculateDamageNumberDuration(600, 4)).toBe(588);
      expect(calculateDamageNumberDuration(600, 20)).toBe(540);
    });

    it("caps reduction at 30%", () => {
      expect(calculateDamageNumberDuration(600, 60)).toBe(420);
      expect(calculateDamageNumberDuration(600, 100)).toBe(420);
    });
  });

  describe("new skills (magneticWave, voidRift, overclock, shield)", () => {
    it("resolves magneticWave bloom and oppositePolarity stats accurately", () => {
      const bloom = resolveSkillStats(SKILL_SPECS.magneticWave, {
        level: 7,
        chosenAttrs: { 7: "bloom" },
        dualPicks: {}
      });
      expect(bloom.damageMultiplier).toBeCloseTo(4.2 * 2, 6);
      expect(bloom.sizeMul).toBeCloseTo(1 + 0.15 + 0.2 - 0.25, 6);
      expect(bloom.cooldownMs).toBeCloseTo(5.5 * (1 - cdrFromRaw(0.25)) * 2 * 1000, 3);

      const polarity = resolveSkillStats(SKILL_SPECS.magneticWave, {
        level: 7,
        chosenAttrs: { 7: "oppositePolarity" },
        dualPicks: {}
      });
      expect(polarity.damageMultiplier).toBeCloseTo(4.2 * 2 * 0.8, 6);
    });

    it("resolves voidRift fracture scaling linearly by quantity", () => {
      const fracture = resolveSkillStats(SKILL_SPECS.voidRift, {
        level: 7,
        chosenAttrs: { 7: "fracture" },
        dualPicks: {}
      });
      expect(fracture.quantity).toBe(3);
      expect(fracture.damageMultiplier).toBeCloseTo(1.7 * 2 * 2, 6);
      expect(fracture.sizeMul).toBeCloseTo(1.2 * (1 + 0.3 * 3), 6);
      expect(fracture.cooldownMs).toBeCloseTo(10000, 3);
    });

    it("calculates overclock bonus and duration with shortBurst and overheat", () => {
      const lv1: OwnedSkillState = { level: 1, chosenAttrs: {}, dualPicks: {} };
      const lv5: OwnedSkillState = { level: 5, chosenAttrs: {}, dualPicks: {} };
      const overheat: OwnedSkillState = { level: 6, chosenAttrs: { 6: "overheat" }, dualPicks: {} };
      expect(calculateOverclockDamageBonus(lv1)).toBeCloseTo(0.2, 6);
      expect(calculateOverclockDamageBonus(lv5)).toBeCloseTo(0.36, 6);
      expect(calculateOverclockDamageBonus(overheat)).toBeCloseTo(0.72, 6);

      const shortBurst = resolveSkillStats(SKILL_SPECS.overclock, {
        level: 6,
        chosenAttrs: { 6: "shortBurst" },
        dualPicks: {}
      });
      expect(shortBurst.durationMul).toBeCloseTo(1.1, 6);
      expect(shortBurst.cooldownMs).toBeCloseTo(20 * (1 - cdrFromRaw(0.6)) * 1000, 3);
    });

    it("calculates shield layer specs and cooldowns", () => {
      expect(calculateShieldLayerSpec(new Set())).toEqual({ maxLayers: 1, rechargeLayers: 1 });
      expect(calculateShieldLayerSpec(new Set(["regenerate"]))).toEqual({
        maxLayers: 2,
        rechargeLayers: 2
      });
      expect(calculateShieldLayerSpec(new Set(["multiLayer"]))).toEqual({
        maxLayers: 3,
        rechargeLayers: 1
      });

      const barrier = resolveSkillStats(SKILL_SPECS.shield, {
        level: 5,
        chosenAttrs: { 5: "barrier" },
        dualPicks: {}
      });
      expect(barrier.cooldownMs).toBeCloseTo(45 * (1 - cdrFromRaw(0.4)) * 1000, 3);
    });
  });
});
