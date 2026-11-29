import type { Achievement } from "../types";

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_kill", icon: "🎯", title: "Phát súng đầu tiên", desc: "Hạ 1 kẻ địch", test: (st) => st.kills >= 1 },
  { id: "kills_100", icon: "💥", title: "Thợ săn", desc: "Hạ tổng cộng 100 kẻ địch", test: (st) => st.kills >= 100 },
  { id: "boss_slayer", icon: "👾", title: "Diệt Boss", desc: "Hạ Boss lần đầu", test: (st) => st.bosses >= 1 },
  { id: "score_500", icon: "⭐", title: "Điểm cao", desc: "Đạt 500 điểm trong một ván", test: (_st, run) => run.score >= 500 },
  { id: "untouchable", icon: "🛡️", title: "Bất khả xâm phạm", desc: "Đạt Đợt 4 mà không mất máu", test: (_st, run) => run.wave >= 4 && !run.hit },
  { id: "shield_master", icon: "🔰", title: "Bậc thầy khiên", desc: "Chắn 5 đòn bằng khiên", test: (st) => st.blocks >= 5 },
  { id: "collector", icon: "🎁", title: "Nhà sưu tầm", desc: "Nhặt 15 vật phẩm", test: (st) => st.powerups >= 15 },
  { id: "hard_300", icon: "🔥", title: "Bất khuất", desc: "Đạt 300 điểm ở độ khó Khó", test: (_st, run) => run.difficulty === "hard" && run.score >= 300 }
];
