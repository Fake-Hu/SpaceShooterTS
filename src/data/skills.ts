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
  "sniperShot",
  "artillerySupport",
  "flashShock"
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
            lines: [
              { text: "Đạn xuyên toàn bộ kẻ địch", tone: "mechanic" },
              { text: "Sát thương thuộc tính +80%", tone: "buff" },
              { text: "Kích cỡ đạn +150%", tone: "buff" },
              { text: "Tốc độ bay +120%", tone: "buff" },
              { text: "Hồi chiêu +50% (chậm hơn)", tone: "debuff" }
            ],
            effect: { damageBonus: 0.8, sizeBonus: 1.5, speedBonus: 1.2, cooldownSlow: 0.5 }
          },
          {
            id: "smg",
            name: "Tiểu Liên",
            desc: "Số lượng +2, Hồi chiêu −20%.",
            lines: [
              { text: "Số lượng đạn +2", tone: "buff" },
              { text: "Giảm hồi chiêu 20%", tone: "buff" }
            ],
            effect: { quantityAdd: 2, cdrRaw: 0.2 }
          },
          {
            id: "homing",
            name: "Dò Đường",
            desc: "Số lượng +1; nửa số đạn tự nhắm mục tiêu gần nhất.",
            lines: [
              { text: "Nửa số đạn tự tìm mục tiêu gần nhất", tone: "mechanic" },
              { text: "Số lượng đạn +1", tone: "buff" }
            ],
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
            lines: [
              { text: "Đạn phát nổ gây sát thương diện rộng khi va chạm", tone: "mechanic" },
              { text: "Sát thương thuộc tính +80%", tone: "buff" },
              { text: "Hồi chiêu gốc +1,5s", tone: "debuff" }
            ],
            effect: { damageBonus: 0.8, cooldownAddSec: 1.5 }
          },
          {
            id: "scatter",
            name: "Đạn Chùm",
            desc: "Bắn đạn ngẫu nhiên trong hình nón 85° phía trước; Số lượng ×3, Sát thương +50%, Hồi chiêu gốc +2.5s.",
            lines: [
              { text: "Bắn tỏa ngẫu nhiên trong hình nón 85° phía trước", tone: "mechanic" },
              { text: "Số lượng đạn ×3", tone: "buff" },
              { text: "Sát thương thuộc tính +50%", tone: "buff" },
              { text: "Hồi chiêu gốc +2,5s", tone: "debuff" }
            ],
            effect: { quantityMul: 3, damageBonus: 0.5, cooldownAddSec: 2.5 }
          },
          {
            id: "rapidFire",
            name: "Liên Thanh",
            desc: "Hồi chiêu −50%.",
            lines: [{ text: "Giảm hồi chiêu 50%", tone: "buff" }],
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
            lines: [
              { text: "Mỗi Trợ Thủ giảm 0,04s hồi chiêu gốc", tone: "buff" },
              { text: "Giảm hồi chiêu 20%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.2 }
          },
          {
            id: "swarm",
            name: "Bầy Đàn",
            desc: "Trợ Thủ phóng thẳng vào mục tiêu; Sát thương ×2.5.",
            lines: [
              { text: "Trợ Thủ lao trực tiếp vào kẻ địch trong tầm 520 px", tone: "mechanic" },
              { text: "Hệ số sát thương ×2,5", tone: "buff" }
            ],
            effect: { damageFactor: 2.5 }
          },
          {
            id: "fusion",
            name: "Hợp Thể",
            desc: "Hợp thành 1 Trợ Thủ bắn tỏa nón 85° (chuỗi 0,05s), +7 phát mỗi Trợ Thủ; Hồi chiêu +400%.",
            lines: [
              { text: "Hợp toàn bộ thành 1 Trợ Thủ bắn tỏa nón 85° (chuỗi 0,05s)", tone: "mechanic" },
              { text: "+7 phát bắn cho mỗi Trợ Thủ đã hợp", tone: "buff" },
              { text: "Hồi chiêu +400% (chậm hơn)", tone: "debuff" }
            ],
            effect: { cooldownSlow: 4 }
          }
        ]
      }
    }
  },

  fireBomb: {
    id: "fireBomb",
    name: "Bom Lửa",
    summary: "Bắn đạn nổ về phía kẻ địch gây sát thương vùng (250% Atk, hồi chiêu 1,5s).",
    maxLevel: 7,
    baseDamageMul: 2.5,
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
            lines: [
              { text: "Để lại vùng khí độc 3s gây 100% sát thương Bom Lửa mỗi giây", tone: "mechanic" },
              { text: "Sát thương thuộc tính −30%", tone: "debuff" }
            ],
            effect: { damageBonus: -0.3 }
          },
          {
            id: "thermonuclear",
            name: "Bom Nhiệt Hạch",
            desc: "Hợp thành 1 bom lớn; sát thương và phạm vi nổ ×(1 + 0,25×n); Sát thương +80%.",
            lines: [
              { text: "Hợp toàn bộ bom thành 1 bom nhiệt hạch khổng lồ", tone: "mechanic" },
              { text: "Sát thương và phạm vi nổ ×(1 + 0,25 × số bom)", tone: "buff" },
              { text: "Sát thương thuộc tính +80%", tone: "buff" }
            ],
            effect: { damageBonus: 0.8 }
          },
          {
            id: "fireworks",
            name: "Pháo Hoa",
            desc: "Bom tách thành 3 sau 0.2s (hình nón 40°); Sát thương −25%.",
            lines: [
              { text: "Bom tách thành 3 bom nhỏ sau 0,2s (hình nón 40°)", tone: "mechanic" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" }
            ],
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
            lines: [
              { text: "Khi hết thời lượng, toàn bộ hạt quay ngược về tàu", tone: "mechanic" },
              { text: "Số lượng hạt +5", tone: "buff" },
              { text: "Tốc độ bay +40%", tone: "buff" }
            ],
            effect: { quantityAdd: 5, speedBonus: 0.4 }
          },
          {
            id: "flare",
            name: "Pháo Sáng",
            desc: "Tỏa góc 85° phía trước và phát nổ gấp đôi sát thương khi tắt; Sát thương +30%.",
            lines: [
              { text: "Tỏa góc 85° phía trước và phát nổ ×2 sát thương khi tắt", tone: "mechanic" },
              { text: "Sát thương thuộc tính +30%", tone: "buff" }
            ],
            effect: { damageBonus: 0.3 }
          },
          {
            id: "chargedOrb",
            name: "Hạt Tích Điện",
            desc: "Gây sát thương mỗi 0,5s và giật điện kẻ địch gần nhất; Thời lượng +2.5s, Kích cỡ +30%, Tốc độ bay −50%, Sát thương −25%.",
            lines: [
              { text: "Gây sát thương mỗi 0,5s và phóng sét vào địch gần nhất", tone: "mechanic" },
              { text: "Thời lượng tồn tại +2,5s", tone: "buff" },
              { text: "Kích cỡ hạt +30%", tone: "buff" },
              { text: "Tốc độ bay −50%", tone: "debuff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" }
            ],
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
            lines: [
              { text: "Mỗi tia sau khi trúng địch đầu nảy chuỗi sang 1–3 địch lân cận", tone: "mechanic" },
              { text: "Sát thương thuộc tính +50%", tone: "buff" }
            ],
            effect: { damageBonus: 0.5 }
          },
          {
            id: "superconductor",
            name: "Siêu Dẫn",
            desc: "Khóa vị trí cố định bắn chuỗi sét xuyên hết màn hình (0,1s); Sát thương ×3, Kích cỡ ×2, Hồi chiêu +40%.",
            lines: [
              { text: "Khóa vị trí cố định của mục tiêu và bắn chuỗi sét (0,1s)", tone: "mechanic" },
              { text: "Tia sét xuyên toàn bộ kẻ địch tới hết màn hình", tone: "mechanic" },
              { text: "Hệ số sát thương ×3", tone: "buff" },
              { text: "Kích cỡ tia ×2", tone: "buff" },
              { text: "Hồi chiêu +40% (chậm hơn)", tone: "debuff" }
            ],
            effect: { damageFactor: 3, sizeBonus: 1, cooldownSlow: 0.4 }
          },
          {
            id: "highVoltage",
            name: "Công Suất Lớn",
            desc: "Có 50% tỉ lệ khiến dòng điện đó ×2 lần sát thương (tính theo từng dòng); Hồi chiêu −15%.",
            lines: [
              { text: "Mỗi dòng điện có 50% tỉ lệ gây ×2 lần sát thương", tone: "mechanic" },
              { text: "Giảm hồi chiêu 15%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.15 }
          }
        ]
      }
    }
  },

  sniperShot: {
    id: "sniperShot",
    name: "Đạn Bắn Tỉa",
    summary: "Bắn tức thì tối đa 1 phát mỗi kẻ địch gần nhất (450% Atk, hồi chiêu 2s).",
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
            lines: [
              { text: "Bắn liên tục 1–3 đợt mỗi lần kích hoạt", tone: "mechanic" },
              { text: "Giảm hồi chiêu 25%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.25 }
          },
          {
            id: "carpetBomb",
            name: "Rải Bom",
            desc: "Bắn tuần tự tại các điểm ngẫu nhiên hình nón 85°, phạm vi nổ ×1; Sát thương +80%.",
            lines: [
              { text: "Bắn tuần tự tại các điểm ngẫu nhiên trong hình nón 85° (nổ AoE ×1)", tone: "mechanic" },
              { text: "Sát thương thuộc tính +80%", tone: "buff" }
            ],
            effect: { damageBonus: 0.8 }
          },
          {
            id: "excavate",
            name: "Khai Phá",
            desc: "Hợp toàn bộ đạn thành 1 phát nổ lớn (phạm vi ×2.5 +20%/số lượng), gây nửa sát thương cho địch ngoài tâm nổ; Sát thương ×5, Hồi chiêu gốc +2s.",
            lines: [
              { text: "Hợp toàn bộ đạn thành 1 phát nổ lớn (tầm ×2,5 + 20% mỗi đạn)", tone: "mechanic" },
              { text: "Địch ngoài tâm nổ chịu nửa sát thương", tone: "mechanic" },
              { text: "Hệ số sát thương ×5", tone: "buff" },
              { text: "Hồi chiêu gốc +2s", tone: "debuff" }
            ],
            effect: { damageFactor: 5, cooldownAddSec: 2 }
          }
        ]
      }
    }
  },

  artillerySupport: {
    id: "artillerySupport",
    name: "Pháo Yểm Trợ",
    summary: "Khóa mục tiêu ngẫu nhiên và gọi tên lửa từ không gian giáng xuống nổ diện rộng (450% Atk, hồi chiêu 4,5s).",
    maxLevel: 7,
    baseDamageMul: 4.5,
    baseCooldownSec: 4.5,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +1", effect: { quantityAdd: 1 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Kích cỡ +20%", effect: { sizeBonus: 0.2 } },
      5: { desc: "Số lượng +1, Hồi chiêu −15%", effect: { quantityAdd: 1, cdrRaw: 0.15 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "rapidArtillery",
            name: "Pháo Thần Tốc",
            desc: "Tên lửa rơi đến ngay lập tức và để lại vùng lửa gây 25% sát thương Pháo Yểm Trợ mỗi giây trong 3s.",
            lines: [
              { text: "Tên lửa giáng xuống tức thì (bỏ độ trễ 0,5s)", tone: "mechanic" },
              { text: "Để lại vùng lửa 3s gây 25% sát thương Pháo Yểm Trợ mỗi giây", tone: "mechanic" }
            ]
          },
          {
            id: "missileRain",
            name: "Mưa Tên Lửa",
            desc: "Số lượng ×3; Sát thương −25%, Kích cỡ −25% (phóng liên hoàn theo chuỗi).",
            lines: [
              { text: "Phóng tên lửa liên hoàn theo chuỗi xuống các mục tiêu", tone: "mechanic" },
              { text: "Số lượng ×3", tone: "buff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" },
              { text: "Kích cỡ & phạm vi nổ −25%", tone: "debuff" }
            ],
            effect: { quantityMul: 3, damageBonus: -0.25, sizeBonus: -0.25 }
          },
          {
            id: "napalmBomb",
            name: "Bom Nalpal",
            desc: "Hợp nhất toàn bộ thành 1 tên lửa; Kích cỡ +50%, sát thương +50% mỗi số lượng Pháo Yểm Trợ; Hồi chiêu +100%.",
            lines: [
              { text: "Hợp nhất toàn bộ thành 1 siêu tên lửa công phá", tone: "mechanic" },
              { text: "Sát thương ×(1 + 0,5 × số lượng Pháo Yểm Trợ)", tone: "buff" },
              { text: "Kích cỡ & phạm vi nổ +50%", tone: "buff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { sizeBonus: 0.5, cooldownSlow: 1.0 }
          }
        ]
      }
    }
  },

  flashShock: {
    id: "flashShock",
    name: "Ánh Chớp",
    summary: "Quét nhanh một tia sáng rộng 290px trong 0,2s dọc toàn bộ màn hình từ dưới lên gây sát thương AoE (550% Atk, hồi chiêu 10s).",
    maxLevel: 7,
    baseDamageMul: 5.5,
    baseCooldownSec: 10.0,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Hồi chiêu −30%", effect: { cdrRaw: 0.3 } },
      5: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "horizon",
            name: "Chân Trời",
            desc: "Tia trung tâm rộng 1/5 dải sáng gây ×8 sát thương; Kích cỡ +30%, xuất hiện chớp sao 4 cánh dọc đường bay.",
            lines: [
              { text: "Tia trung tâm (1/5 bề rộng dải sáng) gây ×8 sát thương", tone: "mechanic" },
              { text: "Các chớp sao 4 cánh lóe sáng dọc theo đường quét", tone: "mechanic" },
              { text: "Kích cỡ chiều rộng +30%", tone: "buff" }
            ],
            effect: { sizeBonus: 0.3 }
          },
          {
            id: "obliterate",
            name: "Xoá Sổ",
            desc: "Phóng liên tiếp nhiều đường ánh sáng từ các hướng ngẫu nhiên; Số lượng +5, Hồi chiêu +85%, Kích cỡ −15%.",
            lines: [
              { text: "Phóng chuỗi tia sáng vàng rực từ các hướng ngẫu nhiên", tone: "mechanic" },
              { text: "Số lượng tia quét +5", tone: "buff" },
              { text: "Hồi chiêu +85% (chậm hơn)", tone: "debuff" },
              { text: "Kích cỡ chiều rộng −15%", tone: "debuff" }
            ],
            effect: { quantityAdd: 5, cooldownSlow: 0.85, sizeBonus: -0.15 }
          },
          {
            id: "heavenFall",
            name: "Đoạ Thiên",
            desc: "Độ dài giảm còn 550px, chém kẻ địch ngẫu nhiên từ hướng ngẫu nhiên. +1 nhát mỗi lần dùng (đặt lại sau 4 lần). Hồi chiêu −40%, ST +25%, Kích cỡ −50%.",
            lines: [
              { text: "Chiều dài còn 550px; khóa kẻ địch và chém lõi đen viền trắng", tone: "mechanic" },
              { text: "Số lượng +1 mỗi lần dùng, đặt lại sau 4 lần kích hoạt", tone: "buff" },
              { text: "Giảm hồi chiêu 40%", tone: "buff" },
              { text: "Sát thương thuộc tính +25%", tone: "buff" },
              { text: "Kích cỡ chiều rộng −50%", tone: "debuff" }
            ],
            effect: { cdrRaw: 0.4, damageBonus: 0.25, sizeBonus: -0.5 }
          }
        ]
      }
    }
  }
};
