import type { ShipId, ShipModel } from "../types";

export const SHIP_MODELS: Record<ShipId, ShipModel> = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    desc: "Cân bằng",
    speedMul: 1,
    hpBonus: 0,
    cooldownMul: 1,
    body: "#38bdf8",
    wing: "#0284c7"
  },
  falcon: {
    id: "falcon",
    name: "Falcon",
    desc: "Nhanh, bắn dày, -1 máu",
    speedMul: 1.25,
    hpBonus: -1,
    cooldownMul: 0.8,
    body: "#a3e635",
    wing: "#4d7c0f"
  },
  titan: {
    id: "titan",
    name: "Titan",
    desc: "Trâu bò +1 máu, chậm",
    speedMul: 0.8,
    hpBonus: 1,
    cooldownMul: 1.15,
    body: "#fb923c",
    wing: "#c2410c"
  }
};
