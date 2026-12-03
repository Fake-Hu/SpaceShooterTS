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
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, chọn màn & Vô tận, tài liệu | XONG |
| Cập nhật Reset tiến độ, nhạc menu, thẻ bị động & cân bằng HP | XONG |
| Màn 2: Ánh Sao Trôi, Pháo Yểm Trợ, Ánh Chớp & 2 Chiến cơ mới | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, kỹ năng mở rộng, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

- **Trạng thái**: `CHỜ TEST`
- **Bước tiếp theo**: Chủ dự án chạy test tay theo checklist bên dưới để xác nhận trước khi chuyển sang `XONG`.
- **Mục tiêu**: Thêm Màn 2: Ánh Sao Trôi (×1,2, 12p, Boss mỗi 4p, mở khi thắng Màn 1 hoặc Dev Mode), 2 kỹ năng chủ động (Pháo Yểm Trợ, Ánh Chớp, mỗi chiêu Lv7 + 3 thuộc tính) và 2 chiến cơ mới (Oanh Tạc, Bạch Quang).
- **Danh sách bước**:
  - [x] `src/types.ts`, `src/config.ts`, `src/data/*`: thêm kiểu, thông số và dữ liệu Màn 2, 2 kỹ năng, 2 chiến cơ.
  - [x] `src/game/formulas.ts`: hỗ trợ Bom Nalpal (`1 + 0,5 × SL`) và helper `isStageUnlocked`.
  - [x] `src/game/systems/SpawnSystem.ts`, `src/game/GameScene.ts`: đồng bộ Boss Wave theo màn và kiểm tra mở khóa khi vào trận.
  - [x] `src/game/shipShape.ts`, `src/game/textures.ts`, `src/audio/sound.ts`: vẽ 2 chiến cơ, texture phụ trợ và SFX mới.
  - [x] `src/game/systems/skills/artillerySupport.ts`, `src/game/systems/skills/flashShock.ts`, `src/game/systems/SkillSystem.ts`: cài đặt 2 kỹ năng mới cùng 6 thuộc tính Lv7.
  - [x] `index.html`, `src/style.css`, `src/ui/controls.ts`: UI chọn Màn 1 / Màn 2 có trạng thái khóa, cập nhật 8 chiến cơ, thêm preset Dev Tools 4p/8p/12p.
  - [x] `src/game/formulas.test.ts`, `docs/SKILLS.md`, `docs/DESIGN.md`, `AGENTS.md`, `README.md`: bổ sung test và cập nhật tài liệu.
- **Cách test**:
  1. Kiểm tra tự động: `npm run typecheck && npm run lint && npm run knip && npm test && npm run build`.
  2. Test tay Màn 2 & khóa màn: vào Chọn màn kiểm tra Màn 2 hiển thị đầy đủ thông số nhưng ở trạng thái khóa; bật Dev Mode trong Cài đặt (hoặc thắng Màn 1) → vào được Màn 2, dùng Dev Tools nhảy 4p / 8p / 12p kiểm tra Boss Wave & chiến thắng phút 12.
  3. Test tay 2 chiến cơ & 2 kỹ năng: chọn Oanh Tạc và Bạch Quang ở Hangar/Danh sách tàu, kiểm tra vào trận ở Lv2 + ×1,1 ST, sau đó dùng Dev Tools cấp Lv7 để test đủ 3 thuộc tính của Pháo Yểm Trợ (Pháo Thần Tốc, Mưa Tên Lửa, Bom Nalpal) và 3 thuộc tính của Ánh Chớp (Chân Trời, Xoá Sổ, Đoạ Thiên).

