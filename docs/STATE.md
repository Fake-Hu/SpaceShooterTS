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
| Thành tựu Thư giãn, kho nhạc menu 1 nút Phát, nền Màn 2, quái Hình chữ nhật & bộ quái Màn 2 | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Thành tựu Thư giãn, kho nhạc menu 1 nút Phát, nền Màn 2, quái Hình chữ nhật & bộ quái Màn 2 — CHỜ TEST
- **Mục tiêu:** Thêm thành tựu `relax_menu` (180s ở menu không vào trận); kho nhạc menu chỉ còn nút `Phát` gắn theo chế độ phát; làm nền riêng độc đáo cho Màn 2 (`Ánh Sao Trôi`); thêm quái `Hình chữ nhật` (750 HP, tốc độ 3,5, dừng giữa map làm tường chắn, xuyên quái khác); tạo bộ quái riêng cho Màn 2 không có Vuông và thả Hình chữ nhật từ phút 4.
- **Kiểm tra:** `npm run typecheck && npm run lint && npm run knip && npm run build` và `npm run test` (chủ dự án xác nhận), test tay: nghe nhạc menu 180s mở khóa "Thư giãn", nút `Phát` ở Kho Nhạc Menu đổi bài theo chế độ Lặp lại / Theo trình tự, nền Màn 2 và nhịp spawn Hình chữ nhật từ phút 4 (kể cả qua Dev Mode nhảy phút).
