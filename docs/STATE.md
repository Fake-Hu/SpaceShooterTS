# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-24.

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| v0.1.0 → v0.7.3 + Tối ưu hiệu năng khởi động & FPS | XONG |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Xoá Intro Splash, Ghi công & tái cấu trúc tài liệu (Antigravity + Google AI Studio) — `CHỜ TEST`
- **Bước tiếp theo**: Chủ dự án test tay xác nhận vào thẳng menu chính, không còn Intro Splash và Ghi công, pop-up cập nhật hoạt động bình thường.
- **Mục tiêu**: Bỏ màn intro splash cũ và màn Ghi công (dự án chuyển sang một mình chủ dự án làm cùng Antigravity và Google AI Studio), dọn gọn tài liệu bỏ phần không cần thiết/đã hoàn thành.
- **Các bước**:
  - [x] `index.html`, `src/types.ts`, `src/ui/screens.ts`, `src/ui/GameUI.ts`, `src/ui/controls.ts`, `src/main.ts`, `src/style.css`: xoá Intro Splash và Credits, vào thẳng menu chính kèm kiểm tra pop-up cập nhật.
  - [x] `AGENTS.md`, `docs/HUONG_DAN.md`, `docs/DESIGN.md`, `README.md`: chuyển quy tắc sang Antigravity + Google AI Studio, bỏ tham chiếu Claude/intro/credits, rút gọn câu chữ cũ và đồng bộ HP Hình chữ nhật `900`.
  - [x] Kiểm tra dung lượng tài liệu, `git grep` tham chiếu sót, chạy `typecheck`, `lint`, `knip`, `build`.
- **Cách test**: `npm run typecheck`, `npm run lint`, `npm run knip`, `npm run build`; mở game xác nhận vào thẳng menu chính (không còn intro splash `Nhóm 2 • Nhập môn CNTT`), không còn nút `Ghi công`, pop-up cập nhật vẫn hoạt động, không lỗi console.
- **Điều kiện xong**: Kiểm tra kỹ thuật pass, tài liệu đúng trần dung lượng, chủ dự án xác nhận `XONG`.
