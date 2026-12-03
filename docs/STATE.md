# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-03.

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| GĐ0 Dọn lõi cũ | XONG |
| GĐ1 Chỉ số và công thức thuần | XONG |
| GĐ2 Quái mới, HP, hiển thị số | XONG |
| Juice-1 Cảm giác đã tay đợt 1 (gồm bloom neon, đồ họa Nova Drift) | XONG |
| GĐ3 Spawner 3 tầng và Boss Wave | XONG |
| GĐ4 EXP, cấp độ, màn chọn thẻ | XONG |
| GĐ5 Kỹ năng thật | XONG |
| Juice-2 Cảm giác đã tay đợt 2 | XONG |
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, tài liệu | CHỜ TEST |
| Sau cùng (Endless, Overlevel, Chúc phúc, Di vật, kỹ năng mở rộng) | CHƯA LÀM |

## Việc đang mở

- **Mục tiêu**: Hoàn thiện GĐ6 (3 power-up mới, menu tạm dừng đủ chỉ số + nâng cấp, Dev Mode, màn kết thúc thắng/thua), ẩn HUD ngoài trận, làm đẹp menu + Hangar chọn 6 tàu (vào trận **Lv 2** kỹ năng tương ứng + **×1,1** ST kỹ năng đó), **Lv 1 +300% hiệu suất EXP**, và làm mới **12 thành tựu** roguelite (xóa 4 mục cũ không thể đạt).
- **Trạng thái**: `CHỜ TEST`
- **Bước tiếp theo**: Chủ dự án test tay các tính năng GĐ6, Hangar chọn 6 tàu (Lv 2 + ×1,1 ST), Lv 1 nhận +300% EXP và 12 thành tựu mới.
- **Danh sách bước**:
  - [x] `src/types.ts`, `src/core/storage.ts`, `src/data/ships.ts`, `src/data/achievements.ts`, `src/config.ts`: kiểu dữ liệu, 6 tàu Lv 2 + ×1,1 ST, +300% EXP ở Lv 1, 12 thành tựu roguelite, `POWERUPS`.
  - [x] `src/game/shipShape.ts`, `src/game/textures.ts`, `src/game/formulas.ts`: vẽ 6 tàu + 3 power-up, hỗ trợ `extraDamageFactor` trong `resolveSkillStats`.
  - [x] `src/game/systems/`, `src/game/GameScene.ts`: `PowerUpSystem`, `StatsSystem.getEffectiveExpEfficiency`, `SkillSystem` nhân ×1,1 kỹ năng tàu, `CardSystem` cấp Lv 2, nối đủ trigger thành tựu (`dodge`, `milestone`, `level`, `runClock`, `victory`).
  - [x] `src/audio/sound.ts`, `index.html`, `src/style.css`, `src/ui/`: ẩn HUD ngoài trận, Hangar chọn tàu, Pause 2 tab, Dev Tools, Màn kết thúc thắng/thua, `AchievementManager` 12 thành tựu.
  - [x] `src/game/formulas.test.ts`, `src/game/systems/StatsSystem.test.ts`, tài liệu (`AGENTS.md`, `README.md`, `docs/DESIGN.md`, `docs/STATE.md`, `docs/archive/decisions.md`) và kiểm tra tĩnh/test/build.
- **Cách test**: `npm run typecheck && npm run lint && npm run knip && npm run build` (kèm `npm test`), sau đó chơi thử chọn từng tàu (kiểm tra Lv 2 + ×1,1 ST trong Pause), kiểm tra Lv 1 lên Lv 2 nhanh với +300% EXP, power-up, Dev Mode và mở khóa các thành tựu mới.
- **Điều kiện xong**: Không lỗi kiểm tra tĩnh/build, chủ dự án test đạt toàn bộ mục tiêu và xác nhận.

