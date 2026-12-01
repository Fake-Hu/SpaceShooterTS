import type { EnemyShape } from "../types";

// Thứ tự cố định để duyệt 4 hình (tạo texture, bốc ngẫu nhiên theo trọng số).
export const ENEMY_SHAPES: readonly EnemyShape[] = ["triangle", "square", "circle", "paperPlane"];

interface EnemySpec {
  // Màu viền neon và mảnh vỡ khi quái chết.
  color: string;
}

export const ENEMY_SPECS: Record<EnemyShape, EnemySpec> = {
  triangle: { color: "#fb7185" },
  square: { color: "#facc15" },
  circle: { color: "#c084fc" },
  paperPlane: { color: "#4ade80" }
};
