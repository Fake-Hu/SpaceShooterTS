import type { EnemyShape } from "../types";

// Thứ tự cố định để duyệt 5 hình (tạo texture, bốc ngẫu nhiên theo trọng số).
export const ENEMY_SHAPES: readonly EnemyShape[] = [
  "triangle",
  "square",
  "circle",
  "paperPlane",
  "rectangle"
];

interface EnemySpec {
  // Màu viền neon và mảnh vỡ khi quái chết.
  color: string;
  // Có nhắm mục tiêu (§6.1): quy định mức tăng tốc mỗi lần lao trật (nhắm +10% trần x1,5, không nhắm +5% trần x1,25).
  aimed: boolean;
  // Hệ số sát thương quái gây ra khi va chạm người chơi (§6.3). 1 = bình thường; quái khó nhằn dùng số khác. Giá trị tạm.
  damageMul: number;
}

export const ENEMY_SPECS: Record<EnemyShape, EnemySpec> = {
  triangle: { color: "#fb7185", aimed: false, damageMul: 1 },
  square: { color: "#facc15", aimed: false, damageMul: 1 },
  circle: { color: "#c084fc", aimed: true, damageMul: 1 },
  paperPlane: { color: "#4ade80", aimed: true, damageMul: 1 },
  rectangle: { color: "#22d3ee", aimed: false, damageMul: 1 }
};
