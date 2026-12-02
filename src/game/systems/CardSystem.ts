import { GAME_CONFIG } from "../../config";
import { SKILL_IDS, SKILL_SPECS } from "../../data/skills";
import type {
  OwnedSkillState,
  SkillAttrOption,
  SkillId,
  SkillLevelChoice
} from "../../types";
import { expToNextLevel } from "../formulas";
import type { GameContext } from "./GameContext";

export type CardApplyResult =
  | { followUp: "none" }
  | {
      followUp: "attributes";
      skillId: SkillId;
      level: number;
      options: readonly SkillAttrOption[];
    }
  | {
      followUp: "dual";
      skillId: SkillId;
      level: number;
      options: readonly SkillAttrOption[];
    };

function pickRandomFromPool<T>(pool: T[], rng: () => number): T {
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  const [picked] = pool.splice(idx, 1);
  return picked;
}

// GĐ4 (§8, §9): Khung rút thẻ khi lên cấp (3 thẻ không trùng, 50/50 đã có vs mới,
// đánh dấu mốc thuộc tính và xử lý lựa chọn nối tiếp cho milestone / Lv6-Lv7 Đạn Năng Lượng).
export class CardSystem {
  constructor(private readonly ctx: GameContext) {}

  reset(): void {
    const c = this.ctx;
    c.playerLevel = 1;
    c.playerExp = 0;
    c.expToNext = expToNextLevel(1);
    c.levelUpQueue = 0;
    c.pendingCardMode = "cards";
    c.ownedSkills.clear();
    c.ownedSkills.set("energyBolt", { level: 1, chosenAttrs: {}, dualPicks: {} });
  }

  canOfferCards(): boolean {
    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      if (!owned || owned.level < SKILL_SPECS[id].maxLevel) return true;
    }
    return false;
  }

  rollChoices(rng: () => number = Math.random): SkillLevelChoice[] {
    const ownedPool: SkillId[] = [];
    const newPool: SkillId[] = [];

    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      if (!owned) {
        newPool.push(id);
      } else if (owned.level < SKILL_SPECS[id].maxLevel) {
        ownedPool.push(id);
      }
    }

    const targetCount = GAME_CONFIG.CARDS.CHOICES_PER_LEVEL;
    const ownedChance = GAME_CONFIG.CARDS.OWNED_ROLL_CHANCE;
    const choices: SkillLevelChoice[] = [];

    while (choices.length < targetCount && (ownedPool.length > 0 || newPool.length > 0)) {
      let pickOwned: boolean;
      if (ownedPool.length > 0 && newPool.length > 0) {
        pickOwned = rng() < ownedChance;
      } else {
        pickOwned = ownedPool.length > 0;
      }

      const skillId = pickOwned
        ? pickRandomFromPool(ownedPool, rng)
        : pickRandomFromPool(newPool, rng);

      choices.push(this.buildChoice(skillId));
    }

    return choices;
  }

  applyChoice(choice: SkillLevelChoice): CardApplyResult {
    let state = this.ctx.ownedSkills.get(choice.skillId);
    if (!state) {
      state = { level: choice.nextLevel, chosenAttrs: {}, dualPicks: {} };
      this.ctx.ownedSkills.set(choice.skillId, state);
    } else {
      state.level = choice.nextLevel;
    }

    if (choice.kind === "milestone" && choice.attrChoices && choice.attrChoices.length > 0) {
      this.ctx.pendingCardMode = "attributes";
      return {
        followUp: "attributes",
        skillId: choice.skillId,
        level: choice.nextLevel,
        options: choice.attrChoices
      };
    }

    if (choice.kind === "dualChoice" && choice.dualOptions && choice.dualOptions.length > 0) {
      this.ctx.pendingCardMode = "dual";
      return {
        followUp: "dual",
        skillId: choice.skillId,
        level: choice.nextLevel,
        options: choice.dualOptions
      };
    }

    this.ctx.pendingCardMode = "cards";
    return { followUp: "none" };
  }

  applyAttributeChoice(skillId: SkillId, level: number, attrId: string): void {
    const state = this.ctx.ownedSkills.get(skillId);
    if (state) {
      state.chosenAttrs[level] = attrId;
    }
    this.ctx.pendingCardMode = "cards";
  }

  applyDualChoice(skillId: SkillId, level: number, optionIndex: number): void {
    const state = this.ctx.ownedSkills.get(skillId);
    if (state) {
      state.dualPicks[level] = optionIndex;
    }
    this.ctx.pendingCardMode = "cards";
  }

  // Hệ số sát thương tạm cho Đạn Năng Lượng trong GĐ4 trước khi GĐ5 cài SkillSystem đầy đủ.
  getTempEnergyMultiplier(): number {
    const spec = SKILL_SPECS.energyBolt;
    const state = this.ctx.ownedSkills.get("energyBolt");
    if (!state) return spec.baseDamageMul;

    let damageBonus = 0;
    if (state.level >= 3) damageBonus += 1.0;
    if (state.dualPicks[6] === 1) damageBonus += 1.0;
    if (state.dualPicks[7] === 1) damageBonus += 1.0;
    if (state.chosenAttrs[5] === "wolfram") damageBonus += 0.8;
    if (state.chosenAttrs[9] === "detonator") damageBonus += 0.8;
    if (state.chosenAttrs[9] === "scatter") damageBonus += 0.5;

    return spec.baseDamageMul * (1 + damageBonus);
  }

  private buildChoice(skillId: SkillId): SkillLevelChoice {
    const spec = SKILL_SPECS[skillId];
    const owned: OwnedSkillState | undefined = this.ctx.ownedSkills.get(skillId);

    if (!owned) {
      return {
        kind: "new",
        skillId,
        title: spec.name,
        subtitle: "Kỹ năng mới • Lv 1",
        desc: spec.summary,
        badge: "MỚI",
        nextLevel: 1,
        isMilestone: false
      };
    }

    const nextLevel = Math.min(spec.maxLevel, owned.level + 1);
    const step = spec.levels[nextLevel];
    const subtitle = `Lv ${owned.level} → Lv ${nextLevel}`;

    if (spec.milestoneLevels.includes(nextLevel) && step?.milestoneAttrs) {
      return {
        kind: "milestone",
        skillId,
        title: spec.name,
        subtitle,
        desc: step.desc,
        badge: `MỐC LV ${nextLevel}`,
        nextLevel,
        isMilestone: true,
        attrChoices: step.milestoneAttrs
      };
    }

    if (step?.dualOptions) {
      return {
        kind: "dualChoice",
        skillId,
        title: spec.name,
        subtitle,
        desc: step.desc,
        badge: `LV ${nextLevel} • CHỌN 1/2`,
        nextLevel,
        isMilestone: false,
        dualOptions: step.dualOptions
      };
    }

    return {
      kind: "upgrade",
      skillId,
      title: spec.name,
      subtitle,
      desc: step?.desc ?? "Nâng cấp kỹ năng.",
      badge: `LV ${nextLevel}`,
      nextLevel,
      isMilestone: false
    };
  }
}
