# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2027-01-01.

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| v0.1.0 → v0.7.3 + Tối ưu hiệu năng khởi động & FPS | XONG |
| Xoá Intro Splash, Ghi công & tái cấu trúc tài liệu | XONG |
| 3 kỹ năng mới (Thiên Thể, Sóng Nhiệt, Lửa Thiêu), bỏ viền Khí Ăn Mòn / Pháo Thần Tốc & Dev Không lên cấp | XONG |
| 3 kỹ năng mới (Tia Bí Ẩn, Vệ Tinh, Vùng Điện Từ), luôn tự động bắn & cân bằng | XONG |
| Màn hình tải tiến độ thật & tối ưu chống khựng khi vào trận | XONG |
| Nâng cấp đồ họa phong cách Nova Drift (Juice-3) & tinh chỉnh sau test | XONG |
| Tỉ lệ thẻ nâng cấp 40/60 và trọng số theo cấp độ | XONG |
| Bộ đếm sát thương kỹ năng, EXP độ khó, Overlevel (+25), 6 Power-up & Rework tài liệu | XONG |
| Cân bằng Tia Bí Ẩn / Vùng Điện Từ, hoán đổi màu & hình ảnh Vệ Tinh | XONG |
| Sau cùng (Chúc phúc, Di vật, thêm màn mới) | CHƯA LÀM |

## Việc đang mở

### Thêm 4 kỹ năng mới (Sóng Từ Trường, Hố Không Gian, Ép Xung, Khiên)
- Trạng thái: `CHỜ TEST`
- Bước tiếp theo: Chủ dự án test tay lại 4 chỉnh sửa mới (Khiên giết quái va chạm, Sóng Từ Trường +25%, VFX Ép Xung rõ hơn, Hố Không Gian không đè lên nhau).
- Mục tiêu: Mở rộng từ 14 → 18 kỹ năng chủ động theo thiết kế chủ dự án đã duyệt.
- Các bước:
  - [x] `src/types.ts`, `src/config.ts`, `src/data/skills.ts`, `src/game/formulas.ts`, `src/game/formulas.test.ts`
  - [x] `src/game/systems/GameContext.ts`, `src/game/systems/StatsSystem.ts`, `src/game/systems/StatsSystem.test.ts`, `src/game/systems/EnemySystem.ts`, `src/game/systems/PlayerSystem.ts`
  - [x] `src/game/textures.ts`, `src/audio/sound.ts`
  - [x] `src/game/systems/skills/types.ts`, `magneticWave.ts`, `voidRift.ts`, `overclock.ts`, `shield.ts`, `SkillSystem.ts`, `GameScene.ts`
  - [x] `src/game/systems/HudOverlay.ts`, `src/ui/GameUI.ts`, `src/style.css`
  - [x] Cập nhật `docs/SKILLS.md`, `docs/DESIGN.md`, `AGENTS.md`, `README.md`, `docs/STATE.md`
  - [x] Chạy `typecheck`, `lint`, `knip`, `build`
- Điều kiện xong: Chủ dự án xác nhận hoạt động ổn định trong ván chơi thật.

### Phát hành phiên bản v0.8.0
- Trạng thái: `CHỜ TEST`
- Bước tiếp theo: Chủ dự án kiểm tra pop up cập nhật, màn hình Change Log v0.8.0, số phiên bản góc màn hình và làm mới cache PWA.
- Mục tiêu: Nâng phiên bản lên `v0.8.0`, thiết kế lại changelog trực quan dễ nhìn (`highlights` + `sections` chia nhóm màu), đồng bộ `index.html`, `public/sw.js` và tài liệu.
- Các bước:
  - [x] `src/data/changelog.ts` (v0.8.0 + bố cục `highlights` / `sections`, giữ nguyên văn v0.7.0–v0.7.3)
  - [x] `src/ui/changelogPanel.ts` (render mục trực quan cho Change Log & Pop up cập nhật)
  - [x] `src/style.css` (style thẻ highlight, section theo màu danh mục, lưới chip 2 cột)
  - [x] `index.html` (`v0.8.0`), `public/sw.js` (`space-shooter-v4`), `README.md`, `docs/STATE.md`
  - [x] Chạy `typecheck`, `lint`, `knip`, `build`
- Điều kiện xong: Chủ dự án duyệt hiển thị changelog v0.8.0 và phát hành.

### Tối ưu hiệu năng 60 FPS ổn định trên Điện thoại (giữ nguyên 100% đồ họa & Bloom)
- Trạng thái: `CHỜ TEST`
- Bước tiếp theo: Chủ dự án tải lại bản mới trên Chrome Android (GitHub Pages) và kiểm tra thực tế kỹ năng Lửa Thiêu (cả dạng thường lẫn Lv7 Hoả Diệm / Khí Đốt / Cuồng Lửa) khi đông quái để xác nhận hết tụt FPS.
- Mục tiêu: Giữ nguyên 100% chất lượng phần nhìn & Bloom neon, loại bỏ nghẽn FBO/Stencil/Draw Call/Depth-Sort/DOM Layout và triệt tiêu tụt FPS riêng của Lửa Thiêu trên điện thoại Android để đạt 60 FPS ổn định.
- Các bước:
  - [x] `src/game/bloomFilter.ts`, `src/game/GameScene.ts` (Downsampled Bloom 1/2-res 9-tap Gaussian + Upsample ADD, giảm ~85–90% tải FBO Bloom)
  - [x] `src/main.ts`, `src/config.ts` (`stencil: false`, `antialiasGL: false`, mở khóa Multi-Texture Batching `autoMobileTextures: false` + `maxTextures: 8` trên thiết bị cảm ứng)
  - [x] `src/game/systems/skills/scorchFlame.ts`, `src/game/PhaserBackground.ts`, `src/game/systems/ExpOrbSystem.ts`, `src/game/systems/PlayerSystem.ts`, `src/game/systems/skills/energyBolt.ts`, `src/game/systems/skills/wingman.ts`, `src/game/systems/skills/energyOrb.ts`, `src/game/systems/skills/fireBomb.ts`, `src/game/systems/SkillSystem.ts` (bỏ `setDepth` động mỗi frame, tách nhẹ depth `NORMAL`/`ADD`, lazy-init pool 18 kỹ năng)
  - [x] `src/style.css`, `src/ui/GameUI.ts`, `public/sw.js` (chuyển `#hpBarFill` & `#expBarFill` sang `transform: scaleX` trên GPU Compositor, tối ưu Cache-First asset tĩnh cho GitHub Pages)
  - [x] `src/game/systems/skills/scorchFlame.ts`, `src/game/systems/DamageSystem.ts`, `src/game/systems/EnemySystem.ts`, `src/audio/sound.ts` (tách 4 sub-pool cố định depth/texture cho Lửa Thiêu, gom liền mạch Batch `NORMAL`, rải đều góc nón giảm ~45% overdraw, tiết lưu VFX phụ/BitmapText thừa & node BiquadFilter WebAudio)
  - [x] Cập nhật `AGENTS.md`, `README.md`, `docs/STATE.md`; chạy `typecheck`, `lint`, `knip`, `build`, chơi thử kiểm tra và commit/push lên GitHub
- Cách test: `npm run typecheck && npm run lint && npm run knip && npm run build`; mở game trên Chrome Android kiểm tra Bloom bật, bắt đầu trận, di chuyển kéo tay, nhặt hạt EXP liên tục, dùng nhiều kỹ năng (gồm Lửa Thiêu), tới Boss Wave, tạm dừng/tiếp tục, về menu.
- Điều kiện xong: Chủ dự án xác nhận đạt 60 FPS ổn định trên điện thoại Android mà không giảm chất lượng đồ họa.
