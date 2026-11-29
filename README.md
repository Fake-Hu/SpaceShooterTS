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
    ships.ts               # Dữ liệu các mẫu phi thuyền (SHIP_MODELS)
    achievements.ts        # Danh sách thành tựu (ACHIEVEMENTS)
  input/
    keyboard.ts            # Điều khiển bàn phím (hỗ trợ Unikey/EVKey)
    fullscreen.ts          # Xử lý chế độ toàn màn hình
  audio/
    sound.ts               # Quản lý nhạc nền crossfade và hiệu ứng âm thanh
  ui/
    GameUI.ts              # Điều phối DOM UI & telemetry
    screens.ts             # Chuyển đổi các màn hình & intro splash
    controls.ts            # Gắn sự kiện nút menu, cài đặt, lưu điểm
    leaderboard.ts         # Bảng xếp hạng & điểm cao
    shipSelector.ts        # Giao diện chọn phi thuyền
    achievementsPanel.ts   # Danh sách & thông báo thành tựu
    AchievementManager.ts  # Logic theo dõi & mở khóa thành tựu
    dom.ts                 # Tiện ích truy xuất phần tử DOM
  game/
    BootScene.ts           # Sinh texture tại lúc khởi động
    GameScene.ts           # Điều phối vòng lặp game & trạng thái
    PhaserBackground.ts    # Nền không gian nhiều lớp
    textures.ts            # Sinh texture bằng Canvas2D
    shipShape.ts           # Hàm vẽ hình dáng tàu dùng chung
    formulas.ts            # Công thức thuần (wave, HP, điểm)
    systems/
      GameContext.ts       # Trạng thái dùng chung giữa các system
      EffectsSystem.ts     # Emitter nổ, chữ bay pooled, rung camera
      HudOverlay.ts        # HUD canvas (boss HP, cảnh báo, buff) & DOM dirty-check
      PowerUpSystem.ts     # Rơi, nhặt và hiệu lực vật phẩm
      PlayerSystem.ts      # Di chuyển, bắn, khiên, nhấp nháy bất tử
      EnemySystem.ts       # Spawn đợt địch thường & zigzag
      BossSystem.ts        # Spawn, di chuyển, pattern đạn của Boss
      CollisionSystem.ts   # Quản lý Arcade overlap & gỡ collider boss
```

## Ghi chú kiến trúc

- **Zero per-frame allocation**: Đạn, địch, vật phẩm, hạt nổ và chữ bay dùng object pool (`Group.get()` / `enableBody()` / `disableBody(true, true)`).
- **Thời gian mô phỏng (`simTime`)**: Mọi cooldown, buff, cảnh báo và nhấp nháy chạy theo `simTime` (chỉ tăng khi `gameState === "playing"`), đảm bảo tạm dừng (`paused`) không làm trôi bộ đếm.
- **Dirty-check DOM**: `HudOverlay.syncDomHUD` chỉ ghi DOM khi điểm, đợt, máu hoặc trạng thái buff thay đổi.
