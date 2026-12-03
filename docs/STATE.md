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
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, chọn màn & Vô tận, tài liệu | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, kỹ năng mở rộng, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

- **Mục tiêu**: Thêm mục Nhạc (kho nhạc menu & trong trận, chọn nhạc menu ngẫu nhiên khi khởi động, Đặt làm nhạc menu) và mục Danh sách tàu (hiển thị tên tàu kèm chi tiết kỹ năng khởi đầu).
- **Trạng thái**: `CHỜ TEST`
- **Bước tiếp theo**: Chủ dự án kiểm tra mục Nhạc và Danh sách tàu ở Menu chính.
- **Danh sách bước**:
  - [x] `src/config.ts`, `src/core/storage.ts`, `src/audio/sound.ts`: cấu hình 5 bản nhạc menu, lưu trữ nhạc menu mặc định/ngẫu nhiên, phát lặp lại.
  - [x] `index.html`, `src/types.ts`, `src/ui/screens.ts`: thêm màn hình `#musicScreen` và `#shipListScreen`.
  - [x] `src/ui/controls.ts`, `src/style.css`: kết nối nút bấm, tab, danh sách nghe thử, Đặt làm nhạc menu và danh sách chọn tàu kèm kỹ năng.
  - [x] Kiểm tra `npm run typecheck && npm run lint && npm run knip && npm test && npm run build`.
- **Cách test**: Mở menu chính, bấm "Nhạc" để nghe thử các bài, đặt nhạc menu, bấm "Danh sách tàu" để xem chi tiết tàu và kỹ năng.
- **Điều kiện xong**: Pass toàn bộ typecheck, lint, knip, test và build.


