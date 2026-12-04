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
| Công thức HP chính thức, VFX Ánh Chớp 0,4s, cân bằng kỹ năng, rút gọn thẻ & gom nhạc menu | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, kỹ năng mở rộng, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

- **Trạng thái**: `CHỜ TEST`
- **Bước tiếp theo**: Chủ dự án test tay cân bằng kỹ năng, hiệu ứng Ánh Chớp 0,4s, thẻ bị động/nâng cấp và 8 bài nhạc menu trong `public/audio/menu/`.
- **Mục tiêu**: Chốt công thức HP chính thức, làm lại hiệu ứng Ánh Chớp 0,4s để lại tàn nét đứt đoạn ở đuôi cho mọi thuộc tính, cập nhật cân bằng kỹ năng, làm gọn mô tả thẻ và gom toàn bộ nhạc menu + 3 bài mới vào `public/audio/menu/`.
- **Danh sách bước**:
  - [x] `src/config.ts`, `src/game/formulas.ts`: chốt công thức HP chính thức và cập nhật hằng số cân bằng kỹ năng.
  - [x] `src/game/systems/skills/flashShock.ts`, `src/game/systems/skills/wingman.ts`: làm lại VFX Ánh Chớp 0,4s có tàn nét đứt đoạn ở đuôi vệt sáng; Hợp Thể dùng chuỗi gốc 0,1s.
  - [x] `src/data/skills.ts`, `src/data/passives.ts`, `src/game/systems/CardSystem.ts`: chỉnh thông số cân bằng, làm gọn mô tả Pháo Yểm Trợ / Ánh Chớp và bỏ lặp ý trên thẻ bị động.
  - [x] `public/audio/menu/*`, `src/config.ts`: gom 5 bài cũ + thêm 3 bài nhạc menu mới vào `public/audio/menu/`, dọn `public/assets/aistudio/`.
  - [x] `src/game/formulas.test.ts`, `docs/DESIGN.md`, `docs/SKILLS.md`, `docs/STATE.md`: cập nhật unit test và tài liệu.
- **Cách test**:
  1. Kiểm tra tự động: `npm run typecheck && npm run lint && npm run knip && npm test && npm run build`.
  2. Test tay: mở menu kiểm tra phát đủ 8 bài nhạc trong `public/audio/menu/`; vào trận test thẻ bị động gọn (vd `Tăng 5% Tấn công`), test Ánh Chớp Lv7 (Thường, Chân Trời, Xoá Sổ, Đoạ Thiên 620px) kiểm tra vệt sáng 0,4s để lại tàn nét đứt đoạn ở đuôi, và kiểm tra mô tả Pháo Yểm Trợ / Ánh Chớp.

