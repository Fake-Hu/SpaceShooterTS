import type Phaser from "phaser";
import type { ResolvedSkillStats } from "../../formulas";
import type { DamageSystem } from "../DamageSystem";
import type { EffectsSystem } from "../EffectsSystem";
import type { EnemySystem } from "../EnemySystem";
import type { GameContext } from "../GameContext";
import type { PlayerSystem } from "../PlayerSystem";

export interface SkillRuntime {
  scene: Phaser.Scene;
  ctx: GameContext;
  player: PlayerSystem;
  enemies: EnemySystem;
  damage: DamageSystem;
  effects: EffectsSystem;
  onStatsRefreshNeeded?: () => void;
}

export interface SkillBehavior {
  // Trả về true nếu đã thi triển (đặt lại hồi chiêu); false nếu bỏ qua do không có mục tiêu hợp lệ.
  fire(stats: ResolvedSkillStats): boolean;
  // Cập nhật các thực thể kéo dài mỗi frame đang chơi (`gameState === "playing"`).
  update?(dtMs: number, stats?: ResolvedSkillStats): void;
  // Trả về true khi kỹ năng đang bắn dở chuỗi (chỉ tính hồi chiêu sau khi chuỗi kết thúc).
  isBusy?(): boolean;
  // Gọi khi chỉ số kỹ năng đổi hoặc khi bắt đầu ván.
  onStatsChanged?(stats?: ResolvedSkillStats): void;
  reset(): void;
}
