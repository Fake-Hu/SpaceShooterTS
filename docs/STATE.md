# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-04.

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
| Màn 2: Ánh Sao Trôi, Pháo Yểm Trợ, Ánh Chớp & 2 Chiến cơ mới | XONG |
| Công thức HP chính thức, VFX Ánh Chớp 0,4s, cân bằng kỹ năng, rút gọn thẻ & gom nhạc menu | XONG |
| Sửa nhạc trận, hiển thị giảm hồi chiêu, Màn 2 ×1,5, công thức EXP/HP, Pháo Yểm Trợ 140px & hiệu ứng vùng cố định | XONG |
| Thành tựu Thư giãn, kho nhạc menu 1 nút Phát, nền Màn 2, quái Hình chữ nhật & bộ quái Màn 2 | XONG |
| Cân bằng Màn 2, công thức EXP & HP, HP Hình chữ nhật, Ghi công | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Cân bằng Màn 2, công thức EXP & HP, HP Hình chữ nhật, Ghi công — CHỜ TEST
- **Bước tiếp theo:** Chủ dự án test tay: kiểm tra màn hình Ghi công (Hoàng, Hiệp, Linh), kiểm tra nhịp lên cấp theo EXP mới, và chơi Màn 2 (HP quái, quái Hình chữ nhật 900 HP, nhịp quái Tinh anh/Siêu cấp).
- **Mục tiêu:** Giảm mạnh tỉ lệ quái tinh anh/siêu cấp Màn 2; đổi công thức EXP theo 4 chặng mới; tăng HP cơ bản Hình chữ nhật lên 900; điều chỉnh công thức tăng HP theo thời gian (`0,23` và `1,09`); cập nhật vai trò Ghi công của Hoàng, Hiệp, Linh.
- **Danh sách bước:**
  - [x] Bước 1: Cập nhật `src/config.ts` (EXP stages, rectangle HP = 900, TIME_LINEAR_COEFF = 0.23, TIME_GROWTH_BASE = 1.09)
  - [x] Bước 2: Cập nhật `src/data/waves.ts` (giảm mạnh tỉ lệ elite/super trong ENEMY_BAGS_STAGE_2)
  - [x] Bước 3: Cập nhật `index.html` (vai trò Ghi công)
  - [x] Bước 4: Cập nhật `src/game/formulas.test.ts` khớp số liệu mới
  - [x] Bước 5: Cập nhật `docs/DESIGN.md` và `docs/STATE.md` (chuyển sang CHỜ TEST)
- **Kiểm tra:** `npm run typecheck && npm run lint && npm run knip && npm run test && npm run build`, test tay: mở Ghi công, test EXP lên cấp, nhịp quái Màn 2.
- **Điều kiện xong:** Build và test passed, không có lỗi console mới.
