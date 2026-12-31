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
  "flashShock",
  "celestialBody",
  "heatWave",
  "scorchFlame",
  "arcaneBeam",
  "satellite",
  "emField",
  "magneticWave",
  "voidRift",
  "overclock",
  "shield"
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
            desc: "Hợp thành 1 Trợ Thủ bắn tỏa nón 85°, +8 phát mỗi Trợ Thủ; Hồi chiêu +400%.",
            lines: [
              { text: "Hợp toàn bộ thành 1 Trợ Thủ bắn tỏa nón 85°", tone: "mechanic" },
              { text: "+8 phát bắn cho mỗi Trợ Thủ đã hợp", tone: "buff" },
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
            desc: "Để lại vùng khí độc 3s gây 90% sát thương Bom Lửa mỗi giây; Sát thương −30%.",
            lines: [
              { text: "Để lại vùng khí độc 3s gây 90% sát thương Bom Lửa mỗi giây", tone: "mechanic" },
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
            desc: "Gây sát thương mỗi 0,4s và giật điện kẻ địch gần nhất; Thời lượng +2s, Kích cỡ +30%, Tốc độ bay −40%, Sát thương −25%.",
            lines: [
              { text: "Gây sát thương mỗi 0,4s và phóng sét vào địch gần nhất", tone: "mechanic" },
              { text: "Thời lượng tồn tại +2s", tone: "buff" },
              { text: "Kích cỡ hạt +30%", tone: "buff" },
              { text: "Tốc độ bay −40%", tone: "debuff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" }
            ],
            effect: { durationAddSec: 2, sizeBonus: 0.3, speedBonus: -0.4, damageBonus: -0.25 }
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
            desc: "Có 50% tỉ lệ khiến dòng điện đó ×2 lần sát thương (tính theo từng dòng); Hồi chiêu −25%.",
            lines: [
              { text: "Mỗi dòng điện có 50% tỉ lệ gây ×2 lần sát thương", tone: "mechanic" },
              { text: "Giảm hồi chiêu 25%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.25 }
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
            desc: "Bắn tuần tự tại các điểm ngẫu nhiên hình nón 85°, phạm vi nổ ×1,25; Sát thương +80%.",
            lines: [
              { text: "Bắn tuần tự tại các điểm ngẫu nhiên trong hình nón 85°", tone: "mechanic" },
              { text: "Phạm vi nổ ×1,25", tone: "buff" },
              { text: "Sát thương thuộc tính +80%", tone: "buff" }
            ],
            effect: { damageBonus: 0.8, rangeBonus: 0.25 }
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
    summary: "Khóa mục tiêu ngẫu nhiên và gọi tên lửa giáng xuống nổ vùng (450% Atk, hồi chiêu 4,5s).",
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
              { text: "Tên lửa rơi đến ngay lập tức (bỏ thời gian khóa)", tone: "mechanic" },
              { text: "Để lại vùng lửa 3s gây 25% sát thương Pháo Yểm Trợ mỗi giây", tone: "mechanic" }
            ]
          },
          {
            id: "missileRain",
            name: "Mưa Tên Lửa",
            desc: "Phóng tên lửa liên hoàn theo chuỗi; Số lượng ×3, Sát thương −25%, Kích cỡ −25%.",
            lines: [
              { text: "Phóng tên lửa liên hoàn theo chuỗi", tone: "mechanic" },
              { text: "Số lượng ×3", tone: "buff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" },
              { text: "Kích cỡ −25%", tone: "debuff" }
            ],
            effect: { quantityMul: 3, damageBonus: -0.25, sizeBonus: -0.25 }
          },
          {
            id: "napalmBomb",
            name: "Bom Nalpal",
            desc: "Hợp nhất toàn bộ thành 1 tên lửa; Kích cỡ +60%, sát thương ×(1 + 0,5 × số lượng); Hồi chiêu +100%.",
            lines: [
              { text: "Hợp nhất toàn bộ thành 1 tên lửa", tone: "mechanic" },
              { text: "Sát thương ×(1 + 0,5 × số lượng Pháo Yểm Trợ)", tone: "buff" },
              { text: "Kích cỡ +60%", tone: "buff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { sizeBonus: 0.6, cooldownSlow: 1.0 }
          }
        ]
      }
    }
  },

  flashShock: {
    id: "flashShock",
    name: "Ánh Chớp",
    summary: "Quét tia sáng dọc toàn bộ màn hình từ dưới lên gây sát thương vùng (580% Atk, hồi chiêu 10s).",
    maxLevel: 7,
    baseDamageMul: 5.8,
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
            desc: "Tia trung tâm rộng 1/5 dải sáng gây ×9 sát thương; Kích cỡ +30%.",
            lines: [
              { text: "Tia trung tâm (1/5 bề rộng dải sáng) gây ×9 sát thương", tone: "mechanic" },
              { text: "Kích cỡ +30%", tone: "buff" }
            ],
            effect: { sizeBonus: 0.3 }
          },
          {
            id: "obliterate",
            name: "Xoá Sổ",
            desc: "Phóng liên tiếp các tia sáng từ hướng ngẫu nhiên; Số lượng +7, Kích cỡ +10%, Hồi chiêu +100%.",
            lines: [
              { text: "Phóng liên tiếp các tia sáng từ hướng ngẫu nhiên", tone: "mechanic" },
              { text: "Số lượng +7", tone: "buff" },
              { text: "Kích cỡ +10%", tone: "buff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { quantityAdd: 7, cooldownSlow: 1.0, sizeBonus: 0.1 }
          },
          {
            id: "heavenFall",
            name: "Đoạ Thiên",
            desc: "Rút ngắn tầm quét, khóa kẻ địch ngẫu nhiên từ hướng ngẫu nhiên; +1 nhát mỗi lần dùng (đặt lại sau 4 lần), Hồi chiêu −40%, Sát thương +25%, Kích cỡ −50%.",
            lines: [
              { text: "Thu gọn tầm quét; khóa kẻ địch và chém từ hướng ngẫu nhiên", tone: "mechanic" },
              { text: "Số lượng +1 mỗi lần dùng (đặt lại sau 4 lần)", tone: "buff" },
              { text: "Giảm hồi chiêu 40%", tone: "buff" },
              { text: "Sát thương thuộc tính +25%", tone: "buff" },
              { text: "Kích cỡ −50%", tone: "debuff" }
            ],
            effect: { cdrRaw: 0.4, damageBonus: 0.25, sizeBonus: -0.5 }
          }
        ]
      }
    }
  },

  celestialBody: {
    id: "celestialBody",
    name: "Thiên Thể",
    summary: "Gọi mưa thiên thể rơi xuống điểm ngẫu nhiên gây nổ vùng (200% Atk, hồi chiêu 6s).",
    maxLevel: 7,
    baseDamageMul: 2.0,
    baseCooldownSec: 6.0,
    baseQuantity: 20,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +7", effect: { quantityAdd: 7 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Hồi chiêu −20%", effect: { cdrRaw: 0.2 } },
      5: { desc: "Số lượng +7", effect: { quantityAdd: 7 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "crystal",
            name: "Tinh Thể",
            desc: "Làm bất động mục tiêu 1s khi trúng đòn; Số lượng +30%, Phạm vi nổ +20%.",
            lines: [
              { text: "Làm bất động mục tiêu 1s khi trúng đòn", tone: "mechanic" },
              { text: "Số lượng +30%", tone: "buff" },
              { text: "Phạm vi nổ +20%", tone: "buff" }
            ],
            effect: { quantityMul: 1.3, rangeBonus: 0.2 }
          },
          {
            id: "memoryRain",
            name: "Mưa Kí Ức",
            desc: "Tốc độ rơi chậm một nửa; Sát thương ×2,5, Phạm vi nổ +30%, Hồi chiêu −60%, Số lượng −50%, Giãn cách chuỗi ×2,5.",
            lines: [
              { text: "Tốc độ rơi của Thiên Thể chậm một nửa", tone: "mechanic" },
              { text: "Hệ số sát thương ×2,5", tone: "buff" },
              { text: "Phạm vi nổ +30%", tone: "buff" },
              { text: "Giảm hồi chiêu 60%", tone: "buff" },
              { text: "Số lượng −50%", tone: "debuff" },
              { text: "Thời gian giãn cách chuỗi ×2,5", tone: "debuff" }
            ],
            effect: { damageFactor: 2.5, rangeBonus: 0.3, cdrRaw: 0.6, quantityMul: 0.5 }
          },
          {
            id: "fadingTears",
            name: "Lệ Tàn",
            desc: "Rơi 5 mảnh mỗi lần, mỗi lần rơi +20% Phạm vi nổ và Sát thương; Hồi chiêu +20%, Giãn cách chuỗi ×3.",
            lines: [
              { text: "Rơi 5 mảnh mỗi đợt, mỗi đợt tiếp +20% phạm vi nổ và sát thương", tone: "mechanic" },
              { text: "Hồi chiêu +20% (chậm hơn)", tone: "debuff" },
              { text: "Thời gian giãn cách chuỗi ×3", tone: "debuff" }
            ],
            effect: { cooldownSlow: 0.2 }
          }
        ]
      }
    }
  },

  heatWave: {
    id: "heatWave",
    name: "Sóng Nhiệt",
    summary: "Phóng chuỗi sóng nhiệt quét chéo ngang màn hình (200% Atk, hồi chiêu 9s).",
    maxLevel: 7,
    baseDamageMul: 2.0,
    baseCooldownSec: 9.0,
    baseQuantity: 8,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +3", effect: { quantityAdd: 3 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Hồi chiêu −25%", effect: { cdrRaw: 0.25 } },
      5: { desc: "Số lượng +3", effect: { quantityAdd: 3 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "frost",
            name: "Hàn Băng",
            desc: "Để lại dải khí lạnh 3,5s làm chậm 25% tốc độ địch nơi sóng quét qua; Sát thương −20%.",
            lines: [
              { text: "Tạo dải khí lạnh 3,5s giảm 25% tốc độ di chuyển của địch", tone: "mechanic" },
              { text: "Sát thương thuộc tính −20%", tone: "debuff" }
            ],
            effect: { damageBonus: -0.2 }
          },
          {
            id: "thermalRadiation",
            name: "Bức Xạ Nhiệt",
            desc: "Mỗi đợt sinh ngẫu nhiên 100%–200% số lượng sóng; Hồi chiêu −65%, Số lượng −50%, Giãn cách chuỗi ×2.",
            lines: [
              { text: "Mỗi đợt sóng sinh ngẫu nhiên từ 100% đến 200% số lượng", tone: "mechanic" },
              { text: "Giảm hồi chiêu 65%", tone: "buff" },
              { text: "Số lượng −50%", tone: "debuff" },
              { text: "Thời gian giãn cách chuỗi ×2", tone: "debuff" }
            ],
            effect: { cdrRaw: 0.65, quantityMul: 0.5 }
          },
          {
            id: "solarWind",
            name: "Gió Mặt Trời",
            desc: "Hợp nhất thành 1 sóng, Kích cỡ ×2, sát thương ×(1 + 0,4 × số lượng); Sát thương +50%, Hồi chiêu +25%.",
            lines: [
              { text: "Hợp nhất thành 1 sóng lớn quét qua màn hình", tone: "mechanic" },
              { text: "Kích cỡ ×2", tone: "buff" },
              { text: "Sát thương ×(1 + 0,4 × số lượng Sóng Nhiệt)", tone: "buff" },
              { text: "Sát thương thuộc tính +50%", tone: "buff" },
              { text: "Hồi chiêu +25% (chậm hơn)", tone: "debuff" }
            ],
            effect: { sizeBonus: 1.0, damageBonus: 0.5, cooldownSlow: 0.25 }
          }
        ]
      }
    }
  },

  scorchFlame: {
    id: "scorchFlame",
    name: "Lửa Thiêu",
    summary: "Phun lửa hình nón về phía trước tầm 360 px (90% Atk, hồi chiêu 4,5s).",
    maxLevel: 7,
    baseDamageMul: 0.9,
    baseCooldownSec: 4.5,
    baseQuantity: 15,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +5", effect: { quantityAdd: 5 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      5: { desc: "Số lượng +5", effect: { quantityAdd: 5 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "blazingFlame",
            name: "Hoả Diệm",
            desc: "Sát thương và kích thước tăng +3% với mỗi số lượng tung ra trong đợt; Sát thương +35%.",
            lines: [
              { text: "Mỗi số lượng tung ra trong đợt tăng +3% sát thương và kích thước", tone: "mechanic" },
              { text: "Sát thương thuộc tính +35%", tone: "buff" }
            ],
            effect: { damageBonus: 0.35 }
          },
          {
            id: "combustibleGas",
            name: "Khí Đốt",
            desc: "Tạo thêm 2 cột lửa phụ gây 60% sát thương chính; Phạm vi +30%, Sát thương +20%, Chiều rộng −35%, Số lượng −30%.",
            lines: [
              { text: "Tạo 2 cột lửa phụ gây 60% sát thương ngọn lửa chính", tone: "mechanic" },
              { text: "Phạm vi +30%", tone: "buff" },
              { text: "Sát thương thuộc tính +20%", tone: "buff" },
              { text: "Chiều rộng −35%", tone: "debuff" },
              { text: "Số lượng −30%", tone: "debuff" }
            ],
            effect: { rangeBonus: 0.3, damageBonus: 0.2, quantityMul: 0.7 }
          },
          {
            id: "ragingFire",
            name: "Cuồng Lửa",
            desc: "Cố định 10 số lượng, mỗi số lượng vượt quá tăng +10% kích cỡ; Sát thương ×2,5, Hồi chiêu +100%.",
            lines: [
              { text: "Số lượng cố định ở 10; mỗi số lượng dư +10% kích cỡ", tone: "mechanic" },
              { text: "Hệ số sát thương ×2,5", tone: "buff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { damageFactor: 2.5, cooldownSlow: 1.0 }
          }
        ]
      }
    }
  },

  arcaneBeam: {
    id: "arcaneBeam",
    name: "Tia Bí Ẩn",
    summary: "Bắn tia laser xuyên mọi kẻ địch phía trước gây sát thương định kỳ (55% Atk, thời lượng 1s, hồi chiêu 3,5s).",
    maxLevel: 7,
    baseDamageMul: 0.55,
    baseCooldownSec: 3.5,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Thời lượng +25%", effect: { durationBonus: 0.25 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Hồi chiêu −30%", effect: { cdrRaw: 0.3 } },
      5: { desc: "Thời lượng +25%", effect: { durationBonus: 0.25 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "reflection",
            name: "Phản Quang",
            desc: "Nhắm mục tiêu vào kẻ địch gần nhất và nảy bật tối đa 2 lần khi chạm rìa màn hình; Sát thương +50%.",
            lines: [
              { text: "Khóa hướng kẻ địch gần nhất và nảy tối đa 2 lần tại rìa màn hình", tone: "mechanic" },
              { text: "Sát thương thuộc tính +50%", tone: "buff" }
            ],
            effect: { damageBonus: 0.5 }
          },
          {
            id: "laserSweep",
            name: "Quét Laser",
            desc: "Xoay quét phía trước (hình nón 85°) trong thời gian tồn tại; Giãn cách sát thương −50%, Sát thương −25%.",
            lines: [
              { text: "Xoay quét phía trước trong hình nón 85°", tone: "mechanic" },
              { text: "Giãn cách sát thương −50%", tone: "buff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" }
            ],
            effect: { damageBonus: -0.25 }
          },
          {
            id: "disintegrationBeam",
            name: "Tia Phân Rã",
            desc: "Tia không cố định ở tàu, tạo theo chuỗi 0,3s; Số lượng +4, Hồi chiêu +200%.",
            lines: [
              { text: "Không cố định ở tàu; tạo tia theo chuỗi mỗi 0,3s", tone: "mechanic" },
              { text: "Số lượng +4", tone: "buff" },
              { text: "Hồi chiêu +200% (chậm hơn)", tone: "debuff" }
            ],
            effect: { quantityAdd: 4, cooldownSlow: 2.0 }
          }
        ]
      }
    }
  },

  satellite: {
    id: "satellite",
    name: "Vệ Tinh",
    summary: "Triệu hồi vệ tinh bay ngang 1/3 trên màn hình xuyên kẻ địch (180% Atk, hồi chiêu 6s).",
    maxLevel: 7,
    baseDamageMul: 1.8,
    baseCooldownSec: 6,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      3: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      4: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      5: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      6: { desc: "Sát thương +20%, Số lượng +1", effect: { damageBonus: 0.2, quantityAdd: 1 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "antigravity",
            name: "Phản Trọng Lực",
            desc: "Vệ tinh bay lặp (loop) 3 lần; Hồi chiêu +35%, Sát thương −25%.",
            lines: [
              { text: "Vệ tinh vòng lặp cùng chiều tổng cộng 3 lượt", tone: "mechanic" },
              { text: "Hồi chiêu +35% (chậm hơn)", tone: "debuff" },
              { text: "Sát thương thuộc tính −25%", tone: "debuff" }
            ],
            effect: { cooldownSlow: 0.35, damageBonus: -0.25 }
          },
          {
            id: "spaceRock",
            name: "Đá Vũ Trụ",
            desc: "Không còn xuyên thấu, tất cả bay cùng một hướng; Số lượng ×3, Kích cỡ −60%.",
            lines: [
              { text: "Không xuyên thấu; toàn bộ bay cùng một hướng", tone: "mechanic" },
              { text: "Số lượng ×3", tone: "buff" },
              { text: "Kích cỡ −60%", tone: "debuff" }
            ],
            effect: { quantityMul: 3, sizeBonus: -0.6 }
          },
          {
            id: "nova",
            name: "Tân Tinh",
            desc: "Hợp nhất thành 1 khối cầu gây sát thương mỗi 0,3s; Sát thương và Kích cỡ +80% mỗi số lượng, Tốc độ −30%, Hồi chiêu +100%.",
            lines: [
              { text: "Hợp nhất toàn bộ thành 1 khối cầu gây sát thương mỗi 0,3s", tone: "mechanic" },
              { text: "Sát thương và Kích cỡ ×(1 + 0,8 × số lượng Vệ Tinh)", tone: "buff" },
              { text: "Tốc độ bay −30%", tone: "debuff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { speedBonus: -0.3, cooldownSlow: 1 }
          }
        ]
      }
    }
  },

  emField: {
    id: "emField",
    name: "Vùng Điện Từ",
    summary: "Tạo một vòng điện cố định quanh tàu gây sát thương định kỳ mỗi 0,15s (65% Atk).",
    maxLevel: 7,
    baseDamageMul: 0.65,
    baseCooldownSec: 0,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      5: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "highVoltageWave",
            name: "Sóng Cao Áp",
            desc: "Kích hoạt định kỳ 3s, hồi chiêu 2s; Sát thương ×2,5, Kích cỡ +35%.",
            lines: [
              { text: "Kích hoạt định kỳ 3s, sau đó hồi chiêu 2s", tone: "mechanic" },
              { text: "Hệ số sát thương ×2,5", tone: "buff" },
              { text: "Kích cỡ +35%", tone: "buff" }
            ],
            effect: { damageFactor: 2.5, sizeBonus: 0.35, cooldownAddSec: 2 }
          },
          {
            id: "emp",
            name: "EMP",
            desc: "Làm choáng kẻ địch 0,5s sau mỗi 6 lần nhận sát thương; Giãn cách sát thương −15%.",
            lines: [
              { text: "Làm choáng kẻ địch 0,5s sau mỗi 6 lần trúng đòn", tone: "mechanic" },
              { text: "Giãn cách sát thương −15%", tone: "buff" }
            ]
          },
          {
            id: "monarch",
            name: "Nhà Vua",
            desc: "Vùng điện từ gây sát thương một lần duy nhất mỗi kẻ địch; Sát thương ×10, Kích cỡ +20%.",
            lines: [
              { text: "Chỉ gây sát thương một lần duy nhất mỗi kẻ địch", tone: "mechanic" },
              { text: "Hệ số sát thương ×10", tone: "buff" },
              { text: "Kích cỡ +20%", tone: "buff" }
            ],
            effect: { damageFactor: 10, sizeBonus: 0.2 }
          }
        ]
      }
    }
  },

  magneticWave: {
    id: "magneticWave",
    name: "Sóng Từ Trường",
    summary: "Tạo ra vụ nổ sóng từ trường quanh tàu (420% Atk, hồi chiêu 5,5s).",
    maxLevel: 7,
    baseDamageMul: 4.2,
    baseCooldownSec: 5.5,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Kích cỡ +15%", effect: { sizeBonus: 0.15 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Hồi chiêu −25%", effect: { cdrRaw: 0.25 } },
      5: { desc: "Kích cỡ +20%", effect: { sizeBonus: 0.2 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "frostBlast",
            name: "Vụ Nổ Băng",
            desc: "Đóng băng kẻ địch trúng đòn 1,5s.",
            lines: [{ text: "Đóng băng kẻ địch trúng đòn trong 1,5s", tone: "mechanic" }]
          },
          {
            id: "bloom",
            name: "Bung Toả",
            desc: "Nổ 3 lần liên tiếp, sát thương và kích cỡ tăng tuyến tính +50% mỗi vụ nổ; Kích thước −25%, Hồi chiêu ×2.",
            lines: [
              { text: "Nổ 3 lần liên tiếp, sát thương và kích cỡ ×1 → ×1,5 → ×2", tone: "mechanic" },
              { text: "Kích cỡ cơ bản −25%", tone: "debuff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { sizeBonus: -0.25, cooldownSlow: 1.0 }
          },
          {
            id: "oppositePolarity",
            name: "Trái Cực",
            desc: "Đẩy lùi mọi kẻ địch trúng đòn ra một khoảng nhỏ; Sát thương −20%.",
            lines: [
              { text: "Đẩy lùi kẻ địch trúng vụ nổ ra xa tàu", tone: "mechanic" },
              { text: "Sát thương thuộc tính −20%", tone: "debuff" }
            ],
            effect: { damageBonus: -0.2 }
          }
        ]
      }
    }
  },

  voidRift: {
    id: "voidRift",
    name: "Hố Không Gian",
    summary: "Triệu hồi hố không gian tại vị trí kẻ địch gây sát thương mỗi 0,25s trong 6s (170% Atk, hồi chiêu 5s).",
    maxLevel: 7,
    baseDamageMul: 1.7,
    baseCooldownSec: 5,
    baseQuantity: 1,
    milestoneLevels: [7],
    levels: {
      2: { desc: "Số lượng +1", effect: { quantityAdd: 1 } },
      3: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      4: { desc: "Kích cỡ +20%", effect: { sizeBonus: 0.2 } },
      5: { desc: "Số lượng +1", effect: { quantityAdd: 1 } },
      6: { desc: "Sát thương +50%", effect: { damageBonus: 0.5 } },
      7: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "collapse",
            name: "Sụp Đổ",
            desc: "Mỗi giây tồn tại của Hố Không Gian +20% sát thương.",
            lines: [{ text: "Mỗi giây tồn tại cộng thêm +20% sát thương (tuyến tính)", tone: "buff" }]
          },
          {
            id: "devour",
            name: "Nuốt Chửng",
            desc: "Giảm 25% tốc độ cho kẻ địch trong vùng; Kích cỡ +15%.",
            lines: [
              { text: "Giảm 25% tốc độ di chuyển của kẻ địch trong vùng", tone: "mechanic" },
              { text: "Kích cỡ +15%", tone: "buff" }
            ],
            effect: { sizeBonus: 0.15 }
          },
          {
            id: "fracture",
            name: "Nứt Vỡ",
            desc: "Hợp nhất các Hố Không Gian thành duy nhất; Kích cỡ +30% mỗi Số lượng, Sát thương ×2, Hồi chiêu ×2.",
            lines: [
              { text: "Hợp nhất toàn bộ thành 1 Hố Không Gian duy nhất", tone: "mechanic" },
              { text: "Kích cỡ ×(1 + 0,3 × số lượng Hố Không Gian)", tone: "buff" },
              { text: "Hệ số sát thương ×2", tone: "buff" },
              { text: "Hồi chiêu +100% (chậm hơn)", tone: "debuff" }
            ],
            effect: { damageFactor: 2, cooldownSlow: 1.0 }
          }
        ]
      }
    }
  },

  overclock: {
    id: "overclock",
    name: "Ép Xung",
    summary: "Tăng +20% chỉ số Tăng sát thương thô trong 5s (hồi chiêu 20s).",
    maxLevel: 6,
    baseDamageMul: 0,
    baseCooldownSec: 20,
    baseQuantity: 1,
    milestoneLevels: [6],
    levels: {
      2: { desc: "Chỉ số tăng +4%, Thời lượng +15%", effect: { durationBonus: 0.15 } },
      3: { desc: "Chỉ số tăng +4%, Thời lượng +15%", effect: { durationBonus: 0.15 } },
      4: { desc: "Chỉ số tăng +4%, Thời lượng +15%", effect: { durationBonus: 0.15 } },
      5: { desc: "Chỉ số tăng +4%, Thời lượng +15%", effect: { durationBonus: 0.15 } },
      6: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "algorithm",
            name: "Thuật Toán",
            desc: "Giảm hồi chiêu 15% khi Ép Xung đang hoạt động; Hồi chiêu −15%.",
            lines: [
              { text: "Cộng +15% giảm hồi chiêu chung khi đang hoạt động", tone: "buff" },
              { text: "Giảm hồi chiêu 15%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.15 }
          },
          {
            id: "shortBurst",
            name: "Bùng Nổ Ngắn",
            desc: "Tăng tấn công 40% khi Ép Xung hoạt động; Hồi chiêu −60%, Thời lượng −50%.",
            lines: [
              { text: "Cộng +40% Tấn công khi Ép Xung đang hoạt động", tone: "buff" },
              { text: "Giảm hồi chiêu 60%", tone: "buff" },
              { text: "Thời lượng −50%", tone: "debuff" }
            ],
            effect: { cdrRaw: 0.6, durationBonus: -0.5 }
          },
          {
            id: "overheat",
            name: "Quá Nhiệt",
            desc: "×2 Chỉ số tăng; Hồi chiêu +40%.",
            lines: [
              { text: "Nhân đôi lượng Tăng sát thương thô từ Ép Xung", tone: "buff" },
              { text: "Hồi chiêu +40% (chậm hơn)", tone: "debuff" }
            ],
            effect: { cooldownSlow: 0.4 }
          }
        ]
      }
    }
  },

  shield: {
    id: "shield",
    name: "Khiên",
    summary: "Chặn 100% sát thương của 1 đòn đánh (tự nạp lại sau 45s).",
    maxLevel: 5,
    baseDamageMul: 0,
    baseCooldownSec: 45,
    baseQuantity: 1,
    milestoneLevels: [5],
    levels: {
      2: { desc: "Hồi chiêu −10%", effect: { cdrRaw: 0.1 } },
      3: { desc: "Hồi chiêu −10%", effect: { cdrRaw: 0.1 } },
      4: { desc: "Hồi chiêu −10%", effect: { cdrRaw: 0.1 } },
      5: {
        desc: "Mở khóa chọn 1 trong 3 thuộc tính đột phá.",
        milestoneAttrs: [
          {
            id: "barrier",
            name: "Rào Cản",
            desc: "Khi khiên vỡ, nhận 4s bất tử; Hồi chiêu −10%.",
            lines: [
              { text: "Khi khiên vỡ nhận 4s bất tử", tone: "mechanic" },
              { text: "Giảm hồi chiêu 10%", tone: "buff" }
            ],
            effect: { cdrRaw: 0.1 }
          },
          {
            id: "regenerate",
            name: "Tái Tạo",
            desc: "Số lớp khiên +1, số lớp mỗi lần tái tạo +1; Hồi chiêu +35%.",
            lines: [
              { text: "Tăng tối đa thêm +1 lớp và mỗi lần nạp +1 lớp khiên", tone: "buff" },
              { text: "Hồi chiêu +35% (chậm hơn)", tone: "debuff" }
            ],
            effect: { cooldownSlow: 0.35 }
          },
          {
            id: "multiLayer",
            name: "Đa Tầng",
            desc: "Tăng số lớp khiên tối đa có thể tích trữ thêm +2 lớp.",
            lines: [{ text: "Tích trữ tối đa thêm +2 lớp khiên", tone: "buff" }]
          }
        ]
      }
    }
  }
};
