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
| Cân bằng Màn 2, công thức EXP & HP, HP Hình chữ nhật, Ghi công | XONG |
| v0.7.3: Bổ sung thanh bên Change log, giảm thời lượng số sát thương theo Lv & số phiên bản góc trái | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### v0.7.3: Bổ sung thanh bên Change log, giảm thời lượng số sát thương theo Lv & số phiên bản góc trái — CHỜ TEST
- **Bước tiếp theo:** Chủ dự án test tay: (1) kiểm tra nút Change log nằm ngay trên Hướng dẫn trong menu góc ☰; (2) mở Change log kiểm tra thanh mục lục phiên bản nằm ngang gọn phía trên (bấm chọn từng phiên bản hoặc lăn chuột ngang, nội dung chữ to rõ toàn chiều ngang); (3) kiểm tra số phiên bản `v0.7.3` mờ ở góc dưới bên trái màn hình với cỡ chữ nhỏ hơn; (4) vào trận kiểm tra khi lên cấp (mỗi 2 lv giảm 1% thời lượng số sát thương, max 30%); (5) kiểm tra changelog v0.7.3 đã ghi kèm tính năng này.
- **Mục tiêu:** Cứ mỗi 2 lv của người chơi giảm 1% thời lượng hiển thị số sát thương (max 30%); ghi kèm vào changelog v0.7.3; đưa Change log lên trên Hướng dẫn trong menu góc; bổ sung thanh mục lục phiên bản gọn gàng (dạng thanh ngang phía trên) trong Change log; chuyển số phiên bản sang góc dưới bên trái và giảm nhẹ cỡ chữ.
- **Danh sách bước:**
  - [x] Bước 1: Thêm cơ chế giảm thời lượng số sát thương theo Lv (mỗi 2 lv giảm 1%, max 30%) trong `src/config.ts`, `src/game/formulas.ts`, `src/game/systems/EffectsSystem.ts` và unit test
  - [x] Bước 2: Ghi kèm tính năng mới vào changelog v0.7.3 trong `src/data/changelog.ts`
  - [x] Bước 3: Đưa nút Change log lên phía trên Hướng dẫn trong `index.html`
  - [x] Bước 4: Xây dựng thanh mục lục phiên bản dạng thanh ngang phía trên gọn gàng cho màn hình Change log trong `index.html`, `src/style.css`, `src/ui/changelogPanel.ts`
  - [x] Bước 5: Chuyển số phiên bản sang góc dưới bên trái màn hình và giảm nhẹ cỡ chữ trong `src/style.css`
  - [x] Bước 6: Kiểm tra `npm run check && npm run build`
- **Kiểm tra:** `npm run typecheck && npm run lint && npm run knip && npm run test && npm run build`.
- **Điều kiện xong:** Build và test passed, không có lỗi console mới.
