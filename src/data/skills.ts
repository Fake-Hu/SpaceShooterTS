import type { SkillAttrOption, SkillEffect, SkillId } from "../types";

export interface SkillLevelDef {
  desc: string;
  // Hiệu ứng số khi đạt cấp này (không gồm thuộc tính/lựa chọn 1/2: chúng có `effect` riêng trong `SkillAttrOption`).
  effect?: SkillEffect;
  milestoneAttrs?: readonly SkillAttrOption[];
  dualOptions?: readonly SkillAttrOption[];
}

export interface SkillSpec {
  id: SkillId;
  name: string;
  summary: string;
  maxLevel: number;
  baseDamageMul: number;
  baseCooldownSec: number;
  baseQuantity: number;
  milestoneLevels: readonly number[];
  levels: Record<number, SkillLevelDef>;
}

const ENERGY_BOLT_DUAL_OPTIONS: readonly SkillAttrOption[] = [
  {
    id: "quantity_plus_1",
    name: "Số lượng +1",
    desc: "Bắn thêm 1 tia đạn năng lượng mỗi loạt.",
    effect: { quantityAdd: 1 }
  },
  {
    id: "damage_plus_100",
    name: "Sát thương +100%",
    desc: "Cộng thêm +100% sát thương cho Đạn Năng Lượng.",
    effect: { damageBonus: 1.0 }
  }
];

export const SKILL_IDS: readonly SkillId[] = [
  "energyBolt",
  "wingman",
  "fireBomb",
  "energyOrb",
  "electricShock",
  "sniperShot"
];

export const SKILL_SPECS: Record<SkillId, SkillSpec> = {
  energyBolt: {
    id: "energyBolt",
    name: "Đạn Năng Lượng",
    summary: "Bắn đạn thẳng về phía trước (100% Atk, hồi chiêu 0,5s).",
    maxLevel: 9,
    baseDamageMul: 1.0,
    baseCooldownSec: 0.5,
    baseQuantity: 1,
    milestoneLevels: [5, 9],
    levels: {
      2: { desc: "Số lượng +1", effect: { quantityAdd: 1 } },
      3: { desc: "Sát thương +20%", effect: { damageBonus: 0.2 } },
      4: { desc: "Hồi chiêu gốc −0.075s", effect: { cooldownAddSec: -0.075 } },
      5: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "wolfram",
            name: "Volfram",
            desc: "Đạn xuyên toàn bộ kẻ địch; Sát thương +80%, Kích cỡ +150%, Tốc độ bay +120%, Hồi chiêu +50%.",
            effect: { damageBonus: 0.8, sizeBonus: 1.5, speedBonus: 1.2, cooldownSlow: 0.5 }
          },
          {
            id: "smg",
            name: "Tiểu Liên",
            desc: "Số lượng +2, Hồi chiêu −20%.",
            effect: { quantityAdd: 2, cdrRaw: 0.2 }
          },
          {
            id: "homing",
            name: "Dò Đường",
            desc: "Số lượng +1; nửa số đạn tự nhắm mục tiêu gần nhất.",
            effect: { quantityAdd: 1 }
          }
        ]
      },
      6: {
        desc: "Chọn 1 trong 2: Số lượng +1 hoặc Sát thương +100%.",
        dualOptions: ENERGY_BOLT_DUAL_OPTIONS
      },
      7: {
        desc: "Chọn 1 trong 2: Số lượng +1 hoặc Sát thương +100%.",
        dualOptions: ENERGY_BOLT_DUAL_OPTIONS
      },
      8: { desc: "Hồi chiêu gốc −0.075s", effect: { cooldownAddSec: -0.075 } },
      9: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính tối thượng.",
        milestoneAttrs: [
          {
            id: "detonator",
            name: "Kíp Nổ",
            desc: "Đạn gây sát thương AoE khi va chạm; Sát thương +80%, Hồi chiêu gốc +1.5s.",
            effect: { damageBonus: 0.8, cooldownAddSec: 1.5 }
          },
          {
            id: "scatter",
            name: "Đạn Chùm",
            desc: "Bắn đạn ngẫu nhiên trong hình nón 85° phía trước; Số lượng ×3, Sát thương +50%, Hồi chiêu gốc +2.5s.",
            effect: { quantityMul: 3, damageBonus: 0.5, cooldownAddSec: 2.5 }
          },
          {
            id: "rapidFire",
            name: "Liên Thanh",
            desc: "Hồi chiêu −50%.",
            effect: { cdrRaw: 0.5 }
          }
        ]
      }
    }
  },

  wingman: {
    id: "wingman",
    name: "Trợ Thủ",
    summary: "Triệu hồi máy bay hỗ trợ bắn đạn về phía kẻ địch (170% Atk, hồi chiêu 0,8s).",
    maxLevel: 7,
    baseDamageMul: 1.7,
    baseCooldownSec: 0.8,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      3: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      4: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      5: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      6: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "legion",
            name: "Quân Đội",
            desc: "Mỗi Trợ Thủ giảm hồi chiêu gốc 0.04s; Hồi chiêu −20%.",
            effect: { cdrRaw: 0.2 }
          },
          {
            id: "swarm",
            name: "Bầy Đàn",
            desc: "Trợ Thủ phóng thẳng vào mục tiêu; Sát thương ×2.5.",
            effect: { damageFactor: 2.5 }
          },
          {
            id: "fusion",
            name: "Hợp Thể",
            desc: "Hợp thành 1 Trợ Thủ bắn tỏa nón 85°, +10 phát mỗi Trợ Thủ; Hồi chiêu +400%.",
            effect: { cooldownSlow: 4 }
          }
        ]
      }
    }
  },

  fireBomb: {
    id: "fireBomb",
    name: "Bom Lửa",
    summary: "Bắn đạn nổ về phía kẻ địch gây sát thương vùng (210% Atk, hồi chiêu 1,5s).",
    maxLevel: 7,
    baseDamageMul: 2.1,
    baseCooldownSec: 1.5,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +1", effect: { quantityAdd: 1 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Phạm vi nổ +20%, Hồi chiêu −10%", effect: { rangeBonus: 0.2, cdrRaw: 0.1 } },
      5: { desc: "Số lượng +1, Hồi chiêu −10%", effect: { quantityAdd: 1, cdrRaw: 0.1 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "corrosiveGas",
            name: "Khí Ăn Mòn",
            desc: "Để lại vùng khí độc 3s gây 100% sát thương Bom Lửa mỗi giây; Sát thương −30%.",
            effect: { damageBonus: -0.3 }
          },
          {
            id: "thermonuclear",
            name: "Bom Nhiệt Hạch",
            desc: "Hợp thành 1 bom lớn; sát thương và phạm vi nổ ×(1 + 0,15×n); Sát thương +80%.",
            effect: { damageBonus: 0.8 }
          },
          {
            id: "fireworks",
            name: "Pháo Hoa",
            desc: "Bom tách thành 3 sau 0.2s (hình nón 40°); Sát thương −25%.",
            effect: { damageBonus: -0.25 }
          }
        ]
      }
    }
  },

  energyOrb: {
    id: "energyOrb",
    name: "Hạt Năng Lượng",
    summary: "Phóng chuỗi hạt năng lượng tầm gần xuyên kẻ địch (225% Atk, hồi chiêu 3,3s).",
    maxLevel: 7,
    baseDamageMul: 2.25,
    baseCooldownSec: 3.3,
    baseQuantity: 5,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Sát thương +20%, Số lượng +3", effect: { damageBonus: 0.2, quantityAdd: 3 } },
      3: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      4: { desc: "Sát thương +20%, Số lượng +3", effect: { damageBonus: 0.2, quantityAdd: 3 } },
      5: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      6: { desc: "Sát thương +20%, Số lượng +4", effect: { damageBonus: 0.2, quantityAdd: 4 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "magneticField",
            name: "Từ Trường",
            desc: "Khi hết thời lượng, tất cả hạt quay về tàu; Số lượng +5, Tốc độ bay +40%.",
            effect: { quantityAdd: 5, speedBonus: 0.4 }
          },
          {
            id: "flare",
            name: "Pháo Sáng",
            desc: "Tỏa góc 85° phía trước và phát nổ gấp đôi sát thương khi tắt; Sát thương +30%.",
            effect: { damageBonus: 0.3 }
          },
          {
            id: "chargedOrb",
            name: "Hạt Tích Điện",
            desc: "Gây sát thương mỗi 0,45s và giật điện kẻ địch gần nhất; Thời lượng +2.5s, Kích cỡ +30%, Tốc độ bay −50%, Sát thương −25%.",
            effect: { durationAddSec: 2.5, sizeBonus: 0.3, speedBonus: -0.5, damageBonus: -0.25 }
          }
        ]
      }
    }
  },

  electricShock: {
    id: "electricShock",
    name: "Sốc Điện",
    summary: "Phóng tia điện ngắn xuyên toàn bộ kẻ địch (150% Atk, hồi chiêu 2s).",
    maxLevel: 7,
    baseDamageMul: 1.5,
    baseCooldownSec: 2.0,
    baseQuantity: 2,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      3: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      4: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      5: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      6: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "induction",
            name: "Điện Cảm",
            desc: "Mỗi tia nảy chuỗi sang 1–3 kẻ địch lân cận; Sát thương +50%.",
            effect: { damageBonus: 0.5 }
          },
          {
            id: "superconductor",
            name: "Siêu Dẫn",
            desc: "Phóng điện trực tiếp vào địch gần nhất, bỏ giới hạn dài (không giật lan); Sát thương ×3, Kích cỡ ×2.",
            effect: { damageFactor: 3, sizeBonus: 1 }
          },
          {
            id: "highVoltage",
            name: "Công Suất Lớn",
            desc: "Chiều dài ×4, Sát thương ×1,75, Hồi chiêu −15%.",
            effect: { rangeBonus: 3, damageFactor: 1.75, cdrRaw: 0.15 }
          }
        ]
      }
    }
  },

  sniperShot: {
    id: "sniperShot",
    name: "Đạn Bắn Tỉa",
    summary: "Bắn tức thì vào những kẻ địch gần nhất (450% Atk, hồi chiêu 2s).",
    maxLevel: 7,
    baseDamageMul: 4.5,
    baseCooldownSec: 2.0,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      3: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      4: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      5: { desc: "Sát thương +20%, Hồi chiêu −10%", effect: { damageBonus: 0.2, cdrRaw: 0.1 } },
      6: { desc: "Sát thương +20%, Số lượng +2", effect: { damageBonus: 0.2, quantityAdd: 2 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "stardust",
            name: "Bụi Sao",
            desc: "Bắn liên tục 1–3 lần mỗi đợt; Hồi chiêu −25%.",
            effect: { cdrRaw: 0.25 }
          },
          {
            id: "carpetBomb",
            name: "Rải Bom",
            desc: "Bắn tuần tự tại các điểm ngẫu nhiên hình nón 85°, phạm vi nổ ×1; Sát thương +80%.",
            effect: { damageBonus: 0.8 }
          },
          {
            id: "excavate",
            name: "Khai Phá",
            desc: "Hợp toàn bộ đạn thành 1 phát nổ lớn (phạm vi ×2.5 +20%/số lượng), gây nửa sát thương cho địch ngoài tâm nổ; Sát thương ×5, Hồi chiêu gốc +2s.",
            effect: { damageFactor: 5, cooldownAddSec: 2 }
          }
        ]
      }
    }
  }
};
