import type {
  OverlevelPassiveId,
  OverlevelPassiveSpec,
  PassiveSkillId,
  PassiveSkillSpec
} from "../types";

export const PASSIVE_IDS: readonly PassiveSkillId[] = [
  "attack_up",
  "crit_chance_up",
  "max_hp_up",
  "crit_damage_up",
  "dodge_up",
  "cooldown_reduction"
];

export const PASSIVE_SPECS: Record<PassiveSkillId, PassiveSkillSpec> = {
  attack_up: {
    id: "attack_up",
    name: "Tăng tấn công",
    desc: "Tăng 5% Tấn công",
    maxLevel: 5,
    perLevelText: "+5% Tấn công"
  },
  crit_chance_up: {
    id: "crit_chance_up",
    name: "Tăng chí mạng",
    desc: "Tăng 5% Tỉ lệ chí mạng",
    maxLevel: 4,
    perLevelText: "+5% Tỉ lệ chí mạng"
  },
  max_hp_up: {
    id: "max_hp_up",
    name: "Tăng máu",
    desc: "Tăng 25 Máu tối đa",
    maxLevel: 4,
    perLevelText: "+25 Máu tối đa"
  },
  crit_damage_up: {
    id: "crit_damage_up",
    name: "Tăng sát thương chí mạng",
    desc: "Tăng 10% Sát thương chí mạng",
    maxLevel: 4,
    perLevelText: "+10% Sát thương chí mạng"
  },
  dodge_up: {
    id: "dodge_up",
    name: "Tăng né",
    desc: "Tăng 5% Tỉ lệ né",
    maxLevel: 3,
    perLevelText: "+5% Tỉ lệ né"
  },
  cooldown_reduction: {
    id: "cooldown_reduction",
    name: "Giảm hồi chiêu",
    desc: "Tăng 4% Giảm hồi chiêu",
    maxLevel: 5,
    perLevelText: "+4% Giảm hồi chiêu"
  }
};

export const OVERLEVEL_PASSIVE_IDS: readonly OverlevelPassiveId[] = [
  "ol_attack_up",
  "ol_crit_chance_up",
  "ol_max_hp_up",
  "ol_crit_damage_up",
  "ol_dodge_up",
  "ol_cooldown_reduction"
];

// 6 kỹ năng bị động vượt cấp (Lv 101–125): riêng biệt với bị động thường,
// hiệu quả ≈ 1/4 bản gốc (làm tròn lên) và Max Lv gấp đôi bản gốc.
export const OVERLEVEL_PASSIVE_SPECS: Record<OverlevelPassiveId, OverlevelPassiveSpec> = {
  ol_attack_up: {
    id: "ol_attack_up",
    name: "Tăng tấn công (Vượt cấp)",
    desc: "Tăng 2% Tấn công",
    maxLevel: 10,
    perLevelText: "+2% Tấn công"
  },
  ol_crit_chance_up: {
    id: "ol_crit_chance_up",
    name: "Tăng chí mạng (Vượt cấp)",
    desc: "Tăng 2% Tỉ lệ chí mạng",
    maxLevel: 8,
    perLevelText: "+2% Tỉ lệ chí mạng"
  },
  ol_max_hp_up: {
    id: "ol_max_hp_up",
    name: "Tăng máu (Vượt cấp)",
    desc: "Tăng 7 Máu tối đa",
    maxLevel: 8,
    perLevelText: "+7 Máu tối đa"
  },
  ol_crit_damage_up: {
    id: "ol_crit_damage_up",
    name: "Tăng ST chí mạng (Vượt cấp)",
    desc: "Tăng 3% Sát thương chí mạng",
    maxLevel: 8,
    perLevelText: "+3% Sát thương chí mạng"
  },
  ol_dodge_up: {
    id: "ol_dodge_up",
    name: "Tăng né (Vượt cấp)",
    desc: "Tăng 2% Tỉ lệ né",
    maxLevel: 6,
    perLevelText: "+2% Tỉ lệ né"
  },
  ol_cooldown_reduction: {
    id: "ol_cooldown_reduction",
    name: "Giảm hồi chiêu (Vượt cấp)",
    desc: "Tăng 1% Giảm hồi chiêu",
    maxLevel: 10,
    perLevelText: "+1% Giảm hồi chiêu"
  }
};
