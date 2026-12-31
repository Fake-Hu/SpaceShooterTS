import { GAME_CONFIG } from "../../config";
import {
  OVERLEVEL_PASSIVE_IDS,
  OVERLEVEL_PASSIVE_SPECS,
  PASSIVE_IDS,
  PASSIVE_SPECS
} from "../../data/passives";
import { SHIPS } from "../../data/ships";
import { SKILL_IDS, SKILL_SPECS } from "../../data/skills";
import type {
  OverlevelPassiveId,
  OwnedSkillState,
  PassiveSkillId,
  SkillAttrOption,
  SkillId,
  SkillLevelChoice
} from "../../types";
import { canPickPassiveCard, expToNextLevel, isOverlevel, pickWeightedIndex } from "../formulas";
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

// GĐ4 (§8, §9): Khung rút thẻ khi lên cấp (3 thẻ không trùng, 40/60 đã có vs mới,
// gồm kỹ năng chủ động và bị động, chọn thẻ nâng cấp theo trọng số cấp độ hiện tại, tối đa 1 bị động/lượt,
// đánh dấu mốc thuộc tính và xử lý lựa chọn nối tiếp).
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
    c.ownedPassives.clear();
    c.ownedOverlevelPassives.clear();

    const devGrants = GAME_CONFIG.DEV_GRANT_SKILLS;
    if (devGrants.length === 0) {
      const startSkillId = SHIPS[c.selectedShip].skillId;
      c.ownedSkills.set(startSkillId, {
        level: GAME_CONFIG.PLAYER.SHIP_START_SKILL_LEVEL,
        chosenAttrs: {},
        dualPicks: {}
      });
      return;
    }

    for (const grant of devGrants) {
      const spec = SKILL_SPECS[grant.id];
      const level = Math.max(1, Math.min(spec.maxLevel, Math.floor(grant.level)));
      c.ownedSkills.set(grant.id, {
        level,
        chosenAttrs: grant.chosenAttrs ? { ...grant.chosenAttrs } : {},
        dualPicks: grant.dualPicks ? { ...grant.dualPicks } : {}
      });
    }
  }

  // Dev Mode (§11): thêm hoặc đặt kỹ năng ở cấp chỉ định (tự gán thuộc tính/lựa chọn mặc định nếu người dùng chưa chọn).
  devSetSkillLevel(
    skillId: SkillId,
    level: number,
    chosenAttrs?: Record<number, string>,
    dualPicks?: Record<number, number>
  ): void {
    const spec = SKILL_SPECS[skillId];
    const clampedLevel = Math.max(1, Math.min(spec.maxLevel, Math.floor(level)));
    const existing = this.ctx.ownedSkills.get(skillId);

    const nextAttrs: Record<number, string> = {};
    const nextDuals: Record<number, number> = {};

    for (const milestoneLv of spec.milestoneLevels) {
      if (clampedLevel < milestoneLv) continue;
      const provided = chosenAttrs?.[milestoneLv] ?? existing?.chosenAttrs[milestoneLv];
      const def = spec.levels[milestoneLv];
      if (provided && def?.milestoneAttrs?.some((opt) => opt.id === provided)) {
        nextAttrs[milestoneLv] = provided;
      }
    }

    for (let lv = 2; lv <= clampedLevel; lv++) {
      const def = spec.levels[lv];
      if (!def?.dualOptions || def.dualOptions.length === 0) continue;
      const provided = dualPicks?.[lv] ?? existing?.dualPicks[lv];
      if (
        provided !== undefined &&
        provided >= 0 &&
        provided < def.dualOptions.length
      ) {
        nextDuals[lv] = provided;
      }
    }

    this.ctx.ownedSkills.set(skillId, {
      level: clampedLevel,
      chosenAttrs: nextAttrs,
      dualPicks: nextDuals
    });
  }

  canOfferCards(forLevel?: number): boolean {
    if (forLevel !== undefined && isOverlevel(forLevel)) {
      for (const id of OVERLEVEL_PASSIVE_IDS) {
        const lvl = this.ctx.ownedOverlevelPassives.get(id) ?? 0;
        if (lvl < OVERLEVEL_PASSIVE_SPECS[id].maxLevel) return true;
      }
      return false;
    }
    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      if (!owned || owned.level < SKILL_SPECS[id].maxLevel) return true;
    }
    for (const id of PASSIVE_IDS) {
      const lvl = this.ctx.ownedPassives.get(id) ?? 0;
      if (lvl < PASSIVE_SPECS[id].maxLevel) return true;
    }
    return false;
  }

  rollChoices(
    rng: () => number = Math.random,
    forLevel = this.ctx.playerLevel
  ): SkillLevelChoice[] {
    if (isOverlevel(forLevel)) {
      return this.rollOverlevelChoices(rng);
    }
    const ownedSkillPool: SkillId[] = [];
    const newSkillPool: SkillId[] = [];
    const ownedPassivePool: PassiveSkillId[] = [];
    const newPassivePool: PassiveSkillId[] = [];

    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      if (!owned) {
        newSkillPool.push(id);
      } else if (owned.level < SKILL_SPECS[id].maxLevel) {
        ownedSkillPool.push(id);
      }
    }

    for (const id of PASSIVE_IDS) {
      const lvl = this.ctx.ownedPassives.get(id) ?? 0;
      if (lvl === 0) {
        newPassivePool.push(id);
      } else if (lvl < PASSIVE_SPECS[id].maxLevel) {
        ownedPassivePool.push(id);
      }
    }

    const targetCount = GAME_CONFIG.CARDS.CHOICES_PER_LEVEL;
    const ownedChance = GAME_CONFIG.CARDS.OWNED_ROLL_CHANCE;
    const choices: SkillLevelChoice[] = [];

    while (choices.length < targetCount) {
      const passivesChosen = choices.filter((c) => c.isPassive).length;
      const hasActiveSkills = ownedSkillPool.length > 0 || newSkillPool.length > 0;
      const canPickPassive = canPickPassiveCard(passivesChosen, hasActiveSkills);

      const availableOwnedCount =
        ownedSkillPool.length + (canPickPassive ? ownedPassivePool.length : 0);
      const availableNewCount =
        newSkillPool.length + (canPickPassive ? newPassivePool.length : 0);

      if (availableOwnedCount === 0 && availableNewCount === 0) break;

      const pickOwned =
        availableOwnedCount > 0 && availableNewCount > 0
          ? rng() < ownedChance
          : availableOwnedCount > 0;

      if (pickOwned) {
        const weights: number[] = [];
        for (const id of ownedSkillPool) {
          weights.push(this.ctx.ownedSkills.get(id)?.level ?? 1);
        }
        if (canPickPassive) {
          for (const id of ownedPassivePool) {
            weights.push(this.ctx.ownedPassives.get(id) ?? 1);
          }
        }
        const pickedIdx = pickWeightedIndex(weights, rng());
        if (pickedIdx < ownedSkillPool.length) {
          const [skillId] = ownedSkillPool.splice(pickedIdx, 1);
          choices.push(this.buildChoice(skillId));
        } else {
          const [passiveId] = ownedPassivePool.splice(pickedIdx - ownedSkillPool.length, 1);
          choices.push(this.buildPassiveChoice(passiveId));
        }
      } else {
        const passiveCount = canPickPassive ? newPassivePool.length : 0;
        const totalNew = newSkillPool.length + passiveCount;
        const pickedIdx = Math.min(totalNew - 1, Math.max(0, Math.floor(rng() * totalNew)));
        if (pickedIdx < newSkillPool.length) {
          const [skillId] = newSkillPool.splice(pickedIdx, 1);
          choices.push(this.buildChoice(skillId));
        } else {
          const [passiveId] = newPassivePool.splice(pickedIdx - newSkillPool.length, 1);
          choices.push(this.buildPassiveChoice(passiveId));
        }
      }
    }

    return choices;
  }

  applyChoice(choice: SkillLevelChoice): CardApplyResult {
    if (choice.isOverlevel && choice.overlevelPassiveId) {
      const id = choice.overlevelPassiveId;
      const current = this.ctx.ownedOverlevelPassives.get(id) ?? 0;
      const nextLevel = Math.min(OVERLEVEL_PASSIVE_SPECS[id].maxLevel, current + 1);
      this.ctx.ownedOverlevelPassives.set(id, nextLevel);
      this.applyOverlevelPassiveEffect(id);
      this.ctx.pendingCardMode = "cards";
      return { followUp: "none" };
    }

    if (choice.isPassive && choice.passiveId) {
      const current = this.ctx.ownedPassives.get(choice.passiveId) ?? 0;
      const nextLevel = Math.min(PASSIVE_SPECS[choice.passiveId].maxLevel, current + 1);
      this.ctx.ownedPassives.set(choice.passiveId, nextLevel);
      this.applyPassiveEffect(choice.passiveId);
      this.ctx.pendingCardMode = "cards";
      return { followUp: "none" };
    }

    if (!choice.skillId) {
      this.ctx.pendingCardMode = "cards";
      return { followUp: "none" };
    }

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

  private applyPassiveEffect(id: PassiveSkillId): void {
    const c = this.ctx;
    switch (id) {
      case "attack_up":
        c.stats.stats.atkBonus += 0.05;
        break;
      case "crit_chance_up":
        c.stats.stats.critChance += 0.05;
        break;
      case "max_hp_up":
        c.stats.stats.maxHp += 25;
        c.playerMaxHp = c.stats.stats.maxHp;
        c.playerHp = Math.min(c.playerMaxHp, c.playerHp + 25);
        c.ui.updateHUD(c.playerHp, c.playerMaxHp);
        break;
      case "crit_damage_up":
        c.stats.stats.critDamage += 0.1;
        break;
      case "dodge_up":
        c.stats.stats.dodgeChance += 0.05;
        break;
      case "cooldown_reduction":
        c.stats.sharedCdrRaw += 0.04;
        break;
    }
  }

  private rollOverlevelChoices(rng: () => number): SkillLevelChoice[] {
    const ownedPool: OverlevelPassiveId[] = [];
    const newPool: OverlevelPassiveId[] = [];

    for (const id of OVERLEVEL_PASSIVE_IDS) {
      const lvl = this.ctx.ownedOverlevelPassives.get(id) ?? 0;
      if (lvl === 0) {
        newPool.push(id);
      } else if (lvl < OVERLEVEL_PASSIVE_SPECS[id].maxLevel) {
        ownedPool.push(id);
      }
    }

    const targetCount = GAME_CONFIG.CARDS.CHOICES_PER_LEVEL;
    const ownedChance = GAME_CONFIG.CARDS.OWNED_ROLL_CHANCE;
    const choices: SkillLevelChoice[] = [];

    while (choices.length < targetCount) {
      if (ownedPool.length === 0 && newPool.length === 0) break;
      const pickOwned =
        ownedPool.length > 0 && newPool.length > 0
          ? rng() < ownedChance
          : ownedPool.length > 0;

      if (pickOwned) {
        const weights = ownedPool.map((id) => this.ctx.ownedOverlevelPassives.get(id) ?? 1);
        const pickedIdx = pickWeightedIndex(weights, rng());
        const [id] = ownedPool.splice(pickedIdx, 1);
        choices.push(this.buildOverlevelPassiveChoice(id));
      } else {
        const pickedIdx = Math.min(newPool.length - 1, Math.max(0, Math.floor(rng() * newPool.length)));
        const [id] = newPool.splice(pickedIdx, 1);
        choices.push(this.buildOverlevelPassiveChoice(id));
      }
    }

    return choices;
  }

  private applyOverlevelPassiveEffect(id: OverlevelPassiveId): void {
    const c = this.ctx;
    switch (id) {
      case "ol_attack_up":
        c.stats.stats.atkBonus += 0.02;
        break;
      case "ol_crit_chance_up":
        c.stats.stats.critChance += 0.02;
        break;
      case "ol_max_hp_up":
        c.stats.stats.maxHp += 7;
        c.playerMaxHp = c.stats.stats.maxHp;
        c.playerHp = Math.min(c.playerMaxHp, c.playerHp + 7);
        c.ui.updateHUD(c.playerHp, c.playerMaxHp);
        break;
      case "ol_crit_damage_up":
        c.stats.stats.critDamage += 0.03;
        break;
      case "ol_dodge_up":
        c.stats.stats.dodgeChance += 0.02;
        break;
      case "ol_cooldown_reduction":
        c.stats.sharedCdrRaw += 0.01;
        break;
    }
  }

  private buildOverlevelPassiveChoice(id: OverlevelPassiveId): SkillLevelChoice {
    const spec = OVERLEVEL_PASSIVE_SPECS[id];
    const current = this.ctx.ownedOverlevelPassives.get(id) ?? 0;
    const isNew = current === 0;
    const nextLevel = current + 1;
    const subtitle = isNew ? "Bị động vượt cấp mới • Lv 1" : `Lv ${current} → Lv ${nextLevel}`;

    return {
      kind: isNew ? "new" : "upgrade",
      overlevelPassiveId: id,
      title: spec.name,
      subtitle,
      desc: spec.desc,
      badge: isNew ? "VƯỢT CẤP" : `VƯỢT CẤP • LV ${nextLevel}`,
      nextLevel,
      isMilestone: false,
      isPassive: true,
      isOverlevel: true
    };
  }

  private buildPassiveChoice(passiveId: PassiveSkillId): SkillLevelChoice {
    const spec = PASSIVE_SPECS[passiveId];
    const current = this.ctx.ownedPassives.get(passiveId) ?? 0;
    const isNew = current === 0;
    const nextLevel = current + 1;
    const subtitle = isNew ? "Bị động mới • Lv 1" : `Lv ${current} → Lv ${nextLevel}`;

    return {
      kind: isNew ? "new" : "upgrade",
      passiveId,
      title: spec.name,
      subtitle,
      desc: spec.desc,
      badge: isNew ? "BỊ ĐỘNG" : `BỊ ĐỘNG • LV ${nextLevel}`,
      nextLevel,
      isMilestone: false,
      isPassive: true
    };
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
