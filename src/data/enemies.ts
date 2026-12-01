import type { EnemyShape } from "../types";

// Thứ tự cố định để duyệt 4 hình (tạo texture, bốc ngẫu nhiên theo trọng số).
export const ENEMY_SHAPES: readonly EnemyShape[] = ["triangle", "square", "circle", "paperPlane"];

interface EnemySpec {
  // Màu viền neon và mảnh vỡ khi quái chết.
  color: string;
  // Có nhắm mục tiêu (§6.1): quy định mức tăng tốc mỗi lần lao trật (nhắm +50%, không nhắm +25%).
  aimed: boolean;
}

export const ENEMY_SPECS: Record<EnemyShape, EnemySpec> = {
  triangle: { color: "#fb7185", aimed: false },
  square: { color: "#facc15", aimed: false },
  circle: { color: "#c084fc", aimed: true },
  paperPlane: { color: "#4ade80", aimed: true }
};
