import type { Achievement } from "../types";

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_kill", icon: "🎯", title: "Phát súng đầu tiên", desc: "Hạ 1 kẻ địch", test: (st) => st.kills >= 1 },
  { id: "kills_100", icon: "💥", title: "Thợ săn", desc: "Hạ tổng cộng 100 kẻ địch", test: (st) => st.kills >= 100 },
  { id: "kills_1000", icon: "☠️", title: "Kẻ hủy diệt", desc: "Hạ tổng cộng 1.000 kẻ địch", test: (st) => st.kills >= 1000 },
  { id: "boss_slayer", icon: "👾", title: "Diệt Boss", desc: "Hạ Boss lần đầu", test: (st) => st.bosses >= 1 },
  { id: "collector", icon: "🎁", title: "Nhà sưu tầm", desc: "Nhặt 15 vật phẩm hỗ trợ", test: (st) => st.powerups >= 15 },
  { id: "level_10", icon: "⚡", title: "Thức tỉnh hỏa lực", desc: "Đạt cấp 10 trong một trận", test: (_st, run) => run.level >= 10 },
  { id: "level_25", icon: "🌟", title: "Bậc thầy nâng cấp", desc: "Đạt cấp 25 trong một trận", test: (_st, run) => run.level >= 25 },
  { id: "milestone_master", icon: "💠", title: "Đột phá giới hạn", desc: "Mở khóa thuộc tính đột phá cho một kỹ năng", test: (st) => st.milestones >= 1 },
  { id: "survivor_4m", icon: "⏱️", title: "Sống sót kiên cường", desc: "Sống sót tới phút 04:00 trong một trận", test: (_st, run) => run.runClockMs >= 240_000 },
  { id: "no_hit_boss", icon: "🛡️", title: "Vô thương", desc: "Hạ một Boss khi chưa mất máu trong trận", test: (_st, run) => run.bossKilled && !run.hit },
  { id: "victory_first", icon: "🏆", title: "Chinh phục tinh hệ", desc: "Giành chiến thắng một trận đấu", test: (st, run) => st.victories >= 1 || run.victory },
  { id: "relax_menu", icon: "🎧", title: "Thư giãn", desc: "Suốt 180s không vào trận (chỉ ở menu nghe nhạc)", test: (_st, run) => run.menuIdleMs >= 180_000 }
];
