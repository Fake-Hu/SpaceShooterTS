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
| v0.7.3: Bổ sung thanh bên Change log, giảm thời lượng số sát thương theo Lv & số phiên bản góc trái | XONG |
| Sửa lỗi nhạc GitHub Pages, Neon nền đen, Change Log, phím tắt & bất tử 800ms | CHỜ TEST |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Sửa lỗi nhạc GitHub Pages, Neon nền đen, Change Log, phím tắt & bất tử 800ms — CHỜ TEST
- **Bước tiếp theo:** Test nhạc trên GitHub Pages, hiệu ứng Neon (không còn nền đen), Change Log, phím `Esc`/`P`, nút Rung màn hình và thời lượng bất tử `800ms`.
- **Mục tiêu:** Khắc phục không phát / phát trễ nhạc trên GitHub Pages, vá lỗi chia 0/0 `ApplyTint` của Phaser 4 gây nền đen hiệu ứng Neon, tối ưu cuộn & highlight Change Log, sửa phím `Esc`/`P`/lọt phím tắt/`menuIdleMs`/nút rung màn hình, và giảm thời lượng bất tử sau sát thương xuống `800ms`.
- **Danh sách bước:**
  - [x] Bước 1: Sửa `public/sw.js` & `src/audio/sound.ts` (nhạc GitHub Pages: bỏ qua audio/Range ở SW, mở khóa `click`/`touchend`, preload & đồng bộ 2 stem)
  - [x] Bước 2: Vá shader `ApplyTint` an toàn trong `src/game/BootScene.ts` (không đụng `node_modules/`)
  - [x] Bước 3: Tối ưu cuộn rAF & sửa active cuối/xung đột cuộn ở `src/ui/changelogPanel.ts`, chỉnh mô tả `v0.5.0` ở `src/data/changelog.ts`
  - [x] Bước 4: Sửa `Esc`/`P`/lọt phím tắt/`menuIdleMs`/nút Rung màn hình/`GameState` (`src/ui/screens.ts`, `src/ui/GameUI.ts`, `src/input/keyboard.ts`, `index.html`, `src/ui/controls.ts`, `src/game/GameScene.ts`, `src/types.ts`)
  - [x] Bước 5: Giảm `INVINCIBLE_MS` còn `800` và dọn config thừa (`src/config.ts`, `docs/DESIGN.md`)
  - [x] Bước 6: Kiểm tra typecheck, lint, knip và build
- **Kiểm tra:** Đã chạy `npm run typecheck`, `npm run knip`, `npm run lint`, `npm run build` (pass). Test tay: nghe nhạc menu & chuyển nhạc khi vào màn trên GitHub Pages; kiểm tra hiệu ứng Neon/Bloom không bị viền hay nền đen; cuộn Change Log tới cuối (`v0.1.0`) và bấm mục lục; mở Cài đặt từ Pause rồi bấm `Esc`/`P`; kiểm tra nút Rung màn hình; chịu đòn trong trận để xác nhận bất tử 800ms.
- **Điều kiện xong:** Build và kiểm tra tĩnh đều pass, chủ dự án xác nhận test trên GitHub Pages & trong trận.
