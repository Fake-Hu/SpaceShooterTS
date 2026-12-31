# SpaceShooterTS

Game bắn tàu vũ trụ arcade dọc (`720×1280`) viết bằng **Phaser 4.2.1 + TypeScript + Vite**.

## Yêu cầu & Cài đặt

```bash
npm ci
```

## Các lệnh thường dùng

- `npm run dev` — Chạy server phát triển Vite tại `http://localhost:5173/`.
- `npm run typecheck` — Kiểm tra kiểu TypeScript (`tsc --noEmit`).
- `npm run lint` — Kiểm tra code bằng ESLint.
- `npm run knip` — Phát hiện file/export/dependency dư thừa.
- `npm run test` — Chạy unit test (Vitest) cho logic thuần.
- `npm run check` — Chạy gộp `typecheck`, `lint`, `knip`, `test`.
- `npm run build` — Kiểm tra kiểu và build bản production vào `dist/`.
- `npm run preview` — Xem trước bản build production.

## Cấu trúc thư mục

```text
src/
  main.ts                  # Khởi tạo Phaser và nối các module
  config.ts                # Toàn bộ hằng số cân bằng game & HUD
  types.ts                 # Kiểu dữ liệu dùng chung
  core/
    storage.ts             # Gom toàn bộ localStorage & storage keys
  data/
    achievements.ts        # Danh sách 12 thành tựu roguelite (ACHIEVEMENTS, gồm relax_menu)
    changelog.ts           # Dữ liệu lịch sử thay đổi (v0.1.0 -> v0.8.0)
    enemies.ts             # 5 hình quái: màu neon, có nhắm mục tiêu, hệ số sát thương
    passives.ts            # Dữ liệu 6 kỹ năng bị động thường + 6 bị động vượt cấp (Overlevel Lv 101–125)
    ships.ts               # 8 chiến cơ tương ứng 8 kỹ năng khởi đầu Lv 2 + ×1,1 ST (SHIPS, SHIP_IDS)
    skills.ts              # Dữ liệu 18 kỹ năng (SKILL_SPECS, SKILL_IDS) cho thẻ chọn khi lên cấp
    stages.ts              # Định nghĩa màn chơi (Màn 1: Biển Ngân Hà 9p; Màn 2: Ánh Sao Trôi 12p ×1,5)
    waves.ts               # Túi quái theo màn (Màn 2 không Vuông, Hình chữ nhật từ phút 4), Format Wave & Boss Wave
  input/
    keyboard.ts            # Điều khiển bàn phím (hỗ trợ Unikey/EVKey)
    fullscreen.ts          # Xử lý chế độ toàn màn hình
  audio/
    sound.ts               # Quản lý nhạc nền crossfade và hiệu ứng âm thanh (gồm power-up)
  ui/
    GameUI.ts              # Điều phối DOM UI (HUD, Buff HUD + Ép Xung/Khiên/Rào Cản, Pause 2 tab + ST kỹ năng, tóm tắt cuối trận, thành tựu)
    screens.ts             # Chuyển đổi màn hình (gồm Stage Select) & ẩn HUD ngoài trận (.is-in-match)
    controls.ts            # Chọn màn (có trạng thái khóa) & Vô tận, Hangar 8 chiến cơ, Cài đặt, Dev Tools
    achievementsPanel.ts   # Danh sách & thông báo thành tựu
    AchievementManager.ts  # Logic theo dõi & mở khóa thành tựu
    changelogPanel.ts      # Danh sách Change log & Pop up cập nhật phiên bản mới
    dom.ts                 # Tiện ích truy xuất phần tử DOM
  game/
    BootScene.ts           # Nạp font, sinh texture theo lát ~8ms/frame, báo tiến độ màn tải
    GameScene.ts           # Điều phối vòng lặp game, warm-up WebGL, hit-stop, bloom neon, Dev Mode & trạng thái
    bloomFilter.ts         # RenderNode Bloom neon hạ độ phân giải (Half-Res 9-tap Gaussian + Upsample ADD)
    PhaserBackground.ts    # Nền không gian theo màn (pool cố định, dịu nền khi vào trận, parallax nhẹ)
    textures.ts            # Sinh texture Canvas2D theo lát & BitmapFont số (8 tàu, 6 power-up, đạn, quái, Boss, nền, hiệu ứng)
    shipShape.ts           # Hàm vẽ 8 hình dáng tàu phong cách giáp phân mảng + lõi trắng
    enemyShape.ts          # Hàm vẽ 5 hình quái vector phân mảng + viền neon (gồm Hình chữ nhật tường chắn)
    formulas.ts            # Công thức thuần (sát thương, CDR soft lock, EXP, HP quái, rút gọn số) + test
    systems/
      GameContext.ts       # Trạng thái dùng chung giữa các system
      StatsSystem.ts       # Chỉ số thô của người chơi (+200% hiệu suất EXP ở 2 Lv đầu, 4 buff chỉ số power-up)
      EffectsSystem.ts     # Trauma shake, mảnh vỡ vector, VFX budget, cầu lửa/vòng kép, filter Phaser 4 WebGL
      HudOverlay.ts        # HUD canvas (boss HP, cảnh báo, viền đỏ khi HP thấp) & DOM dirty-check
      PlayerSystem.ts      # Di chuyển, nghiêng tàu, lửa đẩy, hạt phản lực, lóe nòng, hào quang bất tử, né & va chạm
      EnemySystem.ts       # Sinh 5 hình quái, HP, hành vi (tường chắn, CC), vòng khóa telegraph & khung băng/làm chậm, screen wrap
      BossSystem.ts        # Spawn, di chuyển, pattern đạn, đuôi đạn, vòng nạp lực, xì tia cuồng nộ, hit punch của Boss
      CollisionSystem.ts   # Quản lý Arcade overlap giữa người chơi và quái/Boss/đạn địch
      DamageSystem.ts      # Nơi duy nhất gây sát thương lên quái/Boss, đếm tổng ST kỹ năng (overkill), số nhảy, hiệu ứng chết, rơi hạt
      SkillSystem.ts       # Điều phối hồi chiêu theo simTime và khởi tạo lười (lazy-init) 18 hành vi kỹ năng trong skills/
      skills/              # 18 kỹ năng (energyBolt, sniperShot, electricShock, fireBomb, wingman, energyOrb, artillerySupport, flashShock, celestialBody, heatWave, scorchFlame, arcaneBeam, satellite, emField, magneticWave, voidRift, overclock, shield) + skillTargets.ts
      ExpOrbSystem.ts      # Hạt EXP 3 cỡ (pool 50, không physics body): văng rồi hút cong vào tàu
      PowerUpSystem.ts     # 6 power-up hiếm (pool 8): Hồi 30 HP, -40% CD, +50% Atk, +30% Crit/+60% ST, +50% EXP, Bất tử (10s)
      LevelUpSystem.ts     # Cộng EXP (kèm biến ẩn EXP độ khó), Max Level 100 + Overlevel +25, hàng đợi chọn thẻ
      CardSystem.ts        # Rút thẻ 40/60 (trọng số theo cấp), bị động Overlevel riêng, khởi đầu Lv 2 theo tàu, Dev Mode
```

`public/fonts/` chứa font (D-DIN chỉ cho số, Barlow cho mọi chữ còn lại, giấy phép OFL kèm theo); `@font-face` nằm trong `src/style.css`, chuỗi font và danh sách nạp trước ở `GAME_CONFIG.FONT`. `public/audio/menu/` chứa 8 bài nhạc menu (1-stem), `public/audio/tracks/` chứa 9 bài nhạc trận (2-stem `normal`/`underscore`).

## Ghi chú kiến trúc

- **Zero per-frame allocation**: Đạn, địch, vật phẩm, hạt nổ và chữ bay dùng object pool (`Group.get()` / `enableBody()` / `disableBody(true, true)`).
- **Thời gian mô phỏng (`simTime`)**: Mọi cooldown, buff, cảnh báo và nhấp nháy chạy theo `simTime` (chỉ tăng khi `gameState === "playing"`), đảm bảo tạm dừng (`paused`) không làm trôi bộ đếm.
- **Dirty-check DOM**: `HudOverlay.syncDomHUD` chỉ ghi DOM khi máu, đồng hồ, cấp/EXP hoặc buff thay đổi; HUD thời gian/HP/EXP tự ẩn ngoài trận đấu.
- **Lõi roguelite**: hỗ trợ Chọn màn (Màn 1: Biển Ngân Hà 9p; Màn 2: Ánh Sao Trôi 12p ×1,5 mở khi thắng Màn 1 hoặc bật Dev Mode, lưu kỷ lục, nền & bộ quái riêng & mở khóa Vô tận), tự động bắn luôn bật, 8 chiến cơ (Lv 2 + ×1,1 ST), 18 kỹ năng chủ động + 6 bị động thường + 6 bị động vượt cấp (Overlevel Lv 101–125), bộ đếm tổng sát thương kỹ năng, EXP độ khó ẩn, rút thẻ 40/60 trọng số cấp độ, 6 power-up hiếm, đồ họa Nova Drift (Juice-3) kèm tùy chọn Hiệu ứng nâng cao (`Cao / Tiết kiệm`), Pause 2 tab, Dev Mode, 12 thành tựu roguelite, màn hình Change log & Pop up cập nhật. Quy tắc làm việc ở `AGENTS.md`, trạng thái ở `docs/STATE.md`, thiết kế ở `docs/DESIGN.md`, kỹ năng ở `docs/SKILLS.md`.
