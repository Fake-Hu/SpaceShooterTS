# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-30.

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| v0.1.0 → v0.7.3 + Tối ưu hiệu năng khởi động & FPS | XONG |
| Xoá Intro Splash, Ghi công & tái cấu trúc tài liệu | XONG |
| 3 kỹ năng mới (Thiên Thể, Sóng Nhiệt, Lửa Thiêu), bỏ viền Khí Ăn Mòn / Pháo Thần Tốc & Dev Không lên cấp | XONG |
| 3 kỹ năng mới (Tia Bí Ẩn, Vệ Tinh, Vùng Điện Từ) & luôn tự động bắn | XONG |
| Màn hình tải tiến độ thật & tối ưu chống khựng khi vào trận | XONG |
| Sau cùng (Overlevel, Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Nâng cấp đồ họa phong cách Nova Drift (Juice-3) — `CHỜ DUYỆT`
- **Bước tiếp theo**: Chờ chủ dự án commit mốc hiện tại và duyệt kế hoạch (xác nhận thứ tự G1→G4, cách dịu nền khi vào trận và tùy chọn hiệu ứng máy yếu) trước khi bắt đầu code Đợt G1.
- **Mục tiêu**: Nâng chất thị giác theo phong cách Nova Drift (tương phản nền–tiền cảnh sạch, phá hủy đa lớp có mảnh vỡ vector, trauma-based shake, sức sống tàu/quái/Boss, shader sóng xung kích Phaser 4 WebGL, đồng bộ nguyên tố cho 14 kỹ năng) mà vẫn giữ zero-alloc trong `update` và ổn định 60 FPS.
- **Các bước**:
  - [ ] **Đợt G1 (Nền tảng chấn động, mảnh vỡ & tương phản)**: Trauma-based camera shake (real time, tôn trọng Rung màn hình), pool mảnh vỡ giáp hình học vector trong `EffectsSystem.ts` + `textures.ts`, VFX budget/LOD tự tiết chế hạt cuối trận, dịu nền dưới ngưỡng Bloom & thêm parallax nhẹ theo vị trí tàu trong `PhaserBackground.ts`.
  - [ ] **Đợt G2 (Sức sống tàu, quái & Boss)**: Hạt phản lực đuôi tàu + vệt kéo nhanh (`PlayerSystem.ts`), vòng khóa/tia ngắm telegraph + hiệu ứng băng/điện khi bị khống chế (`EnemySystem.ts`), vòng nạp đạn trước loạt bắn + xì tia lửa/khói khi Boss cuồng nộ + halo/đuôi đạn Boss (`BossSystem.ts`).
  - [ ] **Đợt G3 (Shader & Post-FX Phaser 4 WebGL)**: Sóng xung kích bẻ cong không gian (`FilterDisplacement` / custom `BaseFilterShader` trên `cameras.main.filters.internal`, chỉ bật khi Boss nổ hoặc đại chiêu), hit-vignette/chromatic nhẹ khi trúng đòn hoặc hạ Boss, tùy chọn hiệu ứng cho máy yếu (nếu chủ dự án chọn thêm).
  - [ ] **Đợt G4 (Bản sắc nguyên tố 14 kỹ năng)**: Chuẩn hóa bảng màu lõi trắng + hào quang theo 5 hệ nguyên tố trong `config.ts` & `src/game/systems/skills/` để giảm rối mắt cuối trận và làm nổi bật biến thể Lv7/Lv9.
- **Cách test**: Sau từng đợt chạy `npm run typecheck && npm run lint && npm run knip && npm run build`; test tay đầu trận → Boss Wave → cuối trận/Vô tận (nhiều kỹ năng cùng lúc) → Pause/Resume → về menu, kiểm tra FPS, độ dễ nhìn đạn địch, tắt/bật Bloom & Rung màn hình, không có lỗi console.
- **Điều kiện xong**: Chủ dự án duyệt và xác nhận test tay từng đợt; tài liệu (`AGENTS.md`, `docs/DESIGN.md`, `docs/STATE.md`, `README.md`) cập nhật đầy đủ, đúng trần dung lượng.
