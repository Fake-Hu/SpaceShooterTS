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
    achievements.ts        # Danh sách 12 thành tựu roguelite (ACHIEVEMENTS)
    enemies.ts             # 4 hình quái: màu neon, có nhắm mục tiêu, hệ số sát thương
    ships.ts               # 6 chiến cơ tương ứng 6 kỹ năng khởi đầu Lv 2 + ×1,1 ST (SHIPS, SHIP_IDS)
    skills.ts              # Dữ liệu kỹ năng (SKILL_SPECS, SKILL_IDS) cho thẻ chọn khi lên cấp
    waves.ts               # Túi quái theo mốc phút, Format Wave và Boss Wave
  input/
    keyboard.ts            # Điều khiển bàn phím (hỗ trợ Unikey/EVKey)
    fullscreen.ts          # Xử lý chế độ toàn màn hình
  audio/
    sound.ts               # Quản lý nhạc nền crossfade và hiệu ứng âm thanh (gồm power-up)
  ui/
    GameUI.ts              # Điều phối DOM UI (HUD, Buff HUD, Pause 2 tab, tóm tắt cuối trận, thành tựu)
    screens.ts             # Chuyển đổi màn hình, intro splash & ẩn HUD ngoài trận (.is-in-match)
    controls.ts            # Hangar chọn 6 chiến cơ, Cài đặt (Menu & Pause), Công cụ Dev Mode
    achievementsPanel.ts   # Danh sách & thông báo thành tựu
    AchievementManager.ts  # Logic theo dõi & mở khóa thành tựu
    dom.ts                 # Tiện ích truy xuất phần tử DOM
  game/
    BootScene.ts           # Nạp font, sinh texture tại lúc khởi động
    GameScene.ts           # Điều phối vòng lặp game, hit-stop, bloom neon, Dev Mode & trạng thái
    PhaserBackground.ts    # Nền không gian phong cách Nova Drift (tinh vân ADD, hành tinh tối rim-light, sao)
    textures.ts            # Sinh texture bằng Canvas2D (6 tàu, 3 power-up, đạn, quái, Boss, hiệu ứng)
    shipShape.ts           # Hàm vẽ 6 hình dáng tàu phong cách giáp phân mảng + lõi trắng
    enemyShape.ts          # Hàm vẽ 4 hình quái vector phân mảng + viền neon
    formulas.ts            # Công thức thuần (sát thương, CDR soft lock, EXP, HP quái, rút gọn số) + test
    systems/
      GameContext.ts       # Trạng thái dùng chung giữa các system
      StatsSystem.ts       # Chỉ số thô của người chơi (+300% hiệu suất EXP ở Lv 1, buff AtkBoost)
      EffectsSystem.ts     # Cầu lửa/sóng xung kích pooled, tia lửa thoi & tro, chớp trắng Boss, số sát thương
      HudOverlay.ts        # HUD canvas (boss HP, cảnh báo, viền đỏ khi HP thấp) & DOM dirty-check
      PlayerSystem.ts      # Di chuyển, nghiêng tàu, lửa đẩy, lóe nòng, hào quang bất tử, né & va chạm
      EnemySystem.ts       # Sinh 4 hình quái theo bậc số quái đang sống, HP, hành vi theo pha, screen wrap
      BossSystem.ts        # Spawn, di chuyển, pattern đạn, hit punch của Boss
      CollisionSystem.ts   # Quản lý Arcade overlap giữa người chơi và quái/Boss/đạn địch
      DamageSystem.ts      # Nơi duy nhất gây sát thương lên quái/Boss, số nhảy, hiệu ứng chết, rơi hạt
      SkillSystem.ts       # Điều phối hồi chiêu theo simTime và 6 hành vi kỹ năng trong skills/
      skills/              # 6 kỹ năng GĐ5 (energyBolt, sniperShot, electricShock, fireBomb, wingman, energyOrb) + skillTargets.ts
      ExpOrbSystem.ts      # Hạt EXP 3 cỡ (pool 50, không physics body): văng rồi hút cong vào tàu
      PowerUpSystem.ts     # 3 power-up hiếm (pool 8): Hồi 30 HP, +40% Atk & -15% hồi chiêu 10s, Bất tử 10s
      LevelUpSystem.ts     # Cộng EXP, hàng đợi lên cấp, dừng game để chọn thẻ
      CardSystem.ts        # Rút thẻ kỹ năng, khởi đầu Lv 2 kỹ năng theo tàu đã chọn, hỗ trợ Dev Mode
```

`public/fonts/` chứa font (D-DIN chỉ cho số, Barlow cho mọi chữ còn lại, giấy phép OFL kèm theo); `@font-face` nằm trong `src/style.css`, chuỗi font và danh sách nạp trước ở `GAME_CONFIG.FONT`.

## Ghi chú kiến trúc

- **Zero per-frame allocation**: Đạn, địch, vật phẩm, hạt nổ và chữ bay dùng object pool (`Group.get()` / `enableBody()` / `disableBody(true, true)`).
- **Thời gian mô phỏng (`simTime`)**: Mọi cooldown, buff, cảnh báo và nhấp nháy chạy theo `simTime` (chỉ tăng khi `gameState === "playing"`), đảm bảo tạm dừng (`paused`) không làm trôi bộ đếm.
- **Dirty-check DOM**: `HudOverlay.syncDomHUD` chỉ ghi DOM khi máu, đồng hồ, cấp/EXP hoặc buff thay đổi; HUD thời gian/HP/EXP tự ẩn ngoài trận đấu.
- **Lõi roguelite (đến GĐ6)**: hỗ trợ chọn 6 chiến cơ gắn 6 kỹ năng khởi đầu Lv 2 (×1,1 ST), +300% hiệu suất EXP ở Lv 1, 3 power-up hiếm, Pause 2 tab (đủ 9 chỉ số + bấm Atk xem cộng thêm + danh sách kỹ năng), Dev Mode, 12 thành tựu roguelite và màn kết thúc chi tiết. Quy tắc làm việc ở `AGENTS.md`, trạng thái ở `docs/STATE.md`, thiết kế ở `docs/DESIGN.md`, kỹ năng ở `docs/SKILLS.md`.
