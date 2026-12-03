import type { PassiveSkillId, PassiveSkillSpec } from "../types";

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
    desc: "Tăng 5% tấn công mỗi cấp.",
    maxLevel: 5,
    perLevelText: "+5% Tấn công"
  },
  crit_chance_up: {
    id: "crit_chance_up",
    name: "Tăng chí mạng",
    desc: "Tăng 5% tỉ lệ chí mạng mỗi cấp.",
    maxLevel: 4,
    perLevelText: "+5% Tỉ lệ chí mạng"
  },
  max_hp_up: {
    id: "max_hp_up",
    name: "Tăng máu",
    desc: "Tăng 25 máu tối đa mỗi cấp.",
    maxLevel: 4,
    perLevelText: "+25 Máu tối đa"
  },
  crit_damage_up: {
    id: "crit_damage_up",
    name: "Tăng sát thương chí mạng",
    desc: "Tăng 10% sát thương chí mạng mỗi cấp.",
    maxLevel: 4,
    perLevelText: "+10% Sát thương chí mạng"
  },
  dodge_up: {
    id: "dodge_up",
    name: "Tăng né",
    desc: "Tăng 5% tỉ lệ né mỗi cấp.",
    maxLevel: 3,
    perLevelText: "+5% Tỉ lệ né"
  },
  cooldown_reduction: {
    id: "cooldown_reduction",
    name: "Giảm hồi chiêu",
    desc: "Nhận 4% giảm hồi chiêu mỗi cấp.",
    maxLevel: 5,
    perLevelText: "+4% Giảm hồi chiêu"
  }
};
