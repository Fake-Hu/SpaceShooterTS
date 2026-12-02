import { SKILL_IDS, SKILL_SPECS } from "../../data/skills";
import type { SkillId } from "../../types";
import { resolveSkillStats, type ResolvedSkillStats } from "../formulas";
import type { GameContext } from "./GameContext";

// Hành vi của một kỹ năng (GĐ5): mỗi kỹ năng một file ở `systems/skills/`, tự giữ pool đạn/tia/hạt của mình.
interface SkillBehavior {
  // Thi triển một lượt khi hồi chiêu xong (chỉ gọi khi người chơi đang muốn bắn).
  fire(stats: ResolvedSkillStats): void;
  // Cập nhật thực thể kéo dài (đạn dò đường, Trợ Thủ, hạt...) mỗi khung hình đang chơi, kể cả khi không bắn.
  update?(dtMs: number): void;
  reset(): void;
}

// GĐ5: điều phối kỹ năng. Giữ chỉ số đã tính (`resolveSkillStats`) của từng kỹ năng đang có, đếm hồi chiêu riêng theo
// `ctx.simTime` và gọi hành vi tương ứng. Chỉ số chỉ tính lại khi đổi kỹ năng (`refresh`), không tính mỗi frame.
// Thêm kỹ năng mới: thêm dữ liệu ở `data/skills.ts`, viết hành vi ở `systems/skills/` rồi đăng ký ở `behaviors`.
export class SkillSystem {
  private readonly behaviors: Partial<Record<SkillId, SkillBehavior>> = {};
  private readonly stats = new Map<SkillId, ResolvedSkillStats>();
  // Mốc simTime kỹ năng được thi triển lần tiếp theo; chưa có mục = thi triển ngay.
  private readonly nextFireAt = new Map<SkillId, number>();

  constructor(private readonly ctx: GameContext) {
    this.refresh();
  }

  // Tính lại chỉ số mọi kỹ năng đang có (gọi sau khi chọn thẻ và khi bắt đầu ván).
  refresh(): void {
    this.stats.clear();
    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      if (owned) this.stats.set(id, resolveSkillStats(SKILL_SPECS[id], owned));
    }
  }

  // Gọi sau `CardSystem.reset()` để đọc đúng kỹ năng của ván mới.
  reset(): void {
    this.nextFireAt.clear();
    for (const behavior of Object.values(this.behaviors)) behavior.reset();
    this.refresh();
  }

  // Gọi mỗi khung hình đang chơi. `wantsFire`: tự bắn đang bật hoặc đang giữ phím/chuột bắn.
  update(dtMs: number, wantsFire: boolean): void {
    const now = this.ctx.simTime;
    for (const id of SKILL_IDS) {
      const stats = this.stats.get(id);
      const behavior = this.behaviors[id];
      if (!stats || !behavior) continue;

      behavior.update?.(dtMs);
      if (!wantsFire) continue;

      const readyAt = this.nextFireAt.get(id) ?? 0;
      if (now < readyAt) continue;
      behavior.fire(stats);
      this.nextFireAt.set(id, now + stats.cooldownMs);
    }
  }
}
