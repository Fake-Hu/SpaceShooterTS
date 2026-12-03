import type { ShipId, ShipSpec } from "../types";

export const DEFAULT_SHIP_ID: ShipId = "vanguard";

export const SHIP_IDS: readonly ShipId[] = [
  "vanguard",
  "carrier",
  "inferno",
  "prism",
  "volt",
  "railgun",
  "bomber",
  "lumina"
];

export const SHIPS: Record<ShipId, ShipSpec> = {
  vanguard: {
    id: "vanguard",
    name: "Xung Kích",
    role: "Tiêm kích cân bằng",
    desc: "Vào trận với Đạn Năng Lượng Lv 2 và ×1,1 sát thương, hỏa lực thẳng ổn định.",
    skillId: "energyBolt",
    accentColor: "#22d3ee",
    glowColor: "#67e8f9",
    hullLight: "#164e63",
    hullDark: "#050b18",
    accentHex: 0x22d3ee
  },
  carrier: {
    id: "carrier",
    name: "Mẫu Hạm",
    role: "Điều phối UAV",
    desc: "Vào trận với Trợ Thủ Lv 2 và ×1,1 sát thương, triệu hồi máy bay tự nhắm mục tiêu.",
    skillId: "wingman",
    accentColor: "#34d399",
    glowColor: "#6ee7b7",
    hullLight: "#064e3b",
    hullDark: "#031510",
    accentHex: 0x34d399
  },
  inferno: {
    id: "inferno",
    name: "Hỏa Ngục",
    role: "Pháo kích diện rộng",
    desc: "Vào trận với Bom Lửa Lv 2 và ×1,1 sát thương, phóng cầu plasma nổ lan diệt bầy.",
    skillId: "fireBomb",
    accentColor: "#f97316",
    glowColor: "#fdba74",
    hullLight: "#7c2d12",
    hullDark: "#1a0803",
    accentHex: 0xf97316
  },
  prism: {
    id: "prism",
    name: "Lăng Kính",
    role: "Xuyên phá tầm gần",
    desc: "Vào trận với Hạt Năng Lượng Lv 2 và ×1,1 sát thương, phóng chuỗi tinh thể xuyên địch.",
    skillId: "energyOrb",
    accentColor: "#facc15",
    glowColor: "#fef08a",
    hullLight: "#713f12",
    hullDark: "#1a1102",
    accentHex: 0xfacc15
  },
  volt: {
    id: "volt",
    name: "Lôi Điện",
    role: "Phóng điện chuỗi",
    desc: "Vào trận với Sốc Điện Lv 2 và ×1,1 sát thương, phóng tia điện xuyên chớp tức thì.",
    skillId: "electricShock",
    accentColor: "#c084fc",
    glowColor: "#e9d5ff",
    hullLight: "#4c1d95",
    hullDark: "#100524",
    accentHex: 0xc084fc
  },
  railgun: {
    id: "railgun",
    name: "Xạ Thủ",
    role: "Bắn tỉa chí mạng",
    desc: "Vào trận với Đạn Bắn Tỉa Lv 2 và ×1,1 sát thương, khóa mục tiêu tầm xa sát thương cao.",
    skillId: "sniperShot",
    accentColor: "#f43f5e",
    glowColor: "#fda4af",
    hullLight: "#881337",
    hullDark: "#1f040d",
    accentHex: 0xf43f5e
  },
  bomber: {
    id: "bomber",
    name: "Oanh Tạc",
    role: "Pháo kích quỹ đạo",
    desc: "Vào trận với Pháo Yểm Trợ Lv 2 và ×1,1 sát thương, gọi tên lửa quỹ đạo công phá diện rộng.",
    skillId: "artillerySupport",
    accentColor: "#f59e0b",
    glowColor: "#fdba74",
    hullLight: "#7c2d12",
    hullDark: "#1a0605",
    accentHex: 0xf59e0b
  },
  lumina: {
    id: "lumina",
    name: "Bạch Quang",
    role: "Quang kiếm quét màn",
    desc: "Vào trận với Ánh Chớp Lv 2 và ×1,1 sát thương, quét dải bạch quang càn quét chiến trường.",
    skillId: "flashShock",
    accentColor: "#e2e8f0",
    glowColor: "#bae6fd",
    hullLight: "#334155",
    hullDark: "#090d16",
    accentHex: 0xe2e8f0
  }
};

export function isValidShipId(value: string | null): value is ShipId {
  return value !== null && Object.prototype.hasOwnProperty.call(SHIPS, value);
}
