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
    achievements.ts        # Danh sách thành tựu (ACHIEVEMENTS)
    enemies.ts             # 4 hình quái: màu neon, có nhắm mục tiêu, hệ số sát thương
    skills.ts              # Dữ liệu kỹ năng (SKILL_SPECS, SKILL_IDS) cho thẻ chọn khi lên cấp
  input/
    keyboard.ts            # Điều khiển bàn phím (hỗ trợ Unikey/EVKey)
    fullscreen.ts          # Xử lý chế độ toàn màn hình
  audio/
    sound.ts               # Quản lý nhạc nền crossfade và hiệu ứng âm thanh
  ui/
    GameUI.ts              # Điều phối DOM UI (thanh HP, thông báo nhạc, thành tựu)
    screens.ts             # Chuyển đổi các màn hình & intro splash
    controls.ts            # Gắn sự kiện nút menu, cài đặt
    achievementsPanel.ts   # Danh sách & thông báo thành tựu
    AchievementManager.ts  # Logic theo dõi & mở khóa thành tựu
    dom.ts                 # Tiện ích truy xuất phần tử DOM
  game/
    BootScene.ts           # Nạp font, sinh texture tại lúc khởi động
    GameScene.ts           # Điều phối vòng lặp game, hit-stop, bloom neon (ParallelFilters) & trạng thái
    PhaserBackground.ts    # Nền không gian phong cách Nova Drift (tinh vân ADD, hành tinh tối rim-light, sao)
    textures.ts            # Sinh texture bằng Canvas2D (tàu, đạn, quái, Boss, hiệu ứng nổ/tàu)
    shipShape.ts           # Hàm vẽ hình dáng tàu phong cách giáp phân mảng + lõi trắng
    enemyShape.ts          # Hàm vẽ 4 hình quái vector phân mảng + viền neon
    formulas.ts            # Công thức thuần (sát thương, CDR soft lock, EXP, HP quái, rút gọn số) + test
    systems/
      GameContext.ts       # Trạng thái dùng chung giữa các system
      StatsSystem.ts       # Chỉ số thô của người chơi (Atk, chí mạng, né...), nối vào ctx.stats
      EffectsSystem.ts     # Cầu lửa/sóng xung kích pooled, tia lửa thoi & tro (DragProcessor), chớp trắng Boss, số sát thương
      HudOverlay.ts        # HUD canvas (boss HP, cảnh báo, viền đỏ khi HP thấp) & DOM dirty-check thanh HP, đồng hồ, cấp/EXP
      PlayerSystem.ts      # Di chuyển, nghiêng tàu, lửa đẩy, lóe nòng, nháy khi trúng đạn, giữ bắn, bất tử và né
      EnemySystem.ts       # Sinh 4 hình quái theo bậc số quái đang sống, HP, hành vi theo pha, screen wrap, trôi vào giữa, chống đè nhau
      BossSystem.ts        # Spawn, di chuyển, pattern đạn, hit punch của Boss
      CollisionSystem.ts   # Quản lý Arcade overlap giữa người chơi và quái/Boss/đạn địch
      DamageSystem.ts      # Nơi duy nhất gây sát thương lên quái/Boss, số nhảy, hiệu ứng chết, hit-stop Boss, rơi hạt EXP
      SkillSystem.ts       # Điều phối hồi chiêu theo simTime và 6 hành vi kỹ năng trong skills/
      skills/              # 6 kỹ năng GĐ5 (energyBolt, sniperShot, electricShock, fireBomb, wingman, energyOrb) + skillTargets.ts
      ExpOrbSystem.ts      # Hạt EXP 3 cỡ (pool 50, không physics body): văng rồi hút cong vào tàu, gộp khi vượt trần, nhặt theo khoảng cách
      LevelUpSystem.ts     # Cộng EXP, hàng đợi lên cấp, dừng game để chọn thẻ (3 thẻ, thuộc tính mốc, chọn 1/2)
      CardSystem.ts        # Rút thẻ kỹ năng, áp lựa chọn vào ctx.ownedSkills, hỗ trợ DEV_GRANT_SKILLS, reset EXP/cấp/kỹ năng mỗi ván
```

`public/fonts/` chứa font (D-DIN chỉ cho số, Barlow cho mọi chữ còn lại, giấy phép OFL kèm theo); `@font-face` nằm trong `src/style.css`, chuỗi font và danh sách nạp trước ở `GAME_CONFIG.FONT`.

## Ghi chú kiến trúc

- **Zero per-frame allocation**: Đạn, địch, vật phẩm, hạt nổ và chữ bay dùng object pool (`Group.get()` / `enableBody()` / `disableBody(true, true)`).
- **Thời gian mô phỏng (`simTime`)**: Mọi cooldown, buff, cảnh báo và nhấp nháy chạy theo `simTime` (chỉ tăng khi `gameState === "playing"`), đảm bảo tạm dừng (`paused`) không làm trôi bộ đếm.
- **Dirty-check DOM**: `HudOverlay.syncDomHUD` chỉ ghi DOM khi máu, đồng hồ hoặc cấp/EXP thay đổi.
- **Đang chuyển sang roguelite**: lõi cũ (điểm/wave, chọn tàu, bảng xếp hạng, power-up) đã bị gỡ ở GĐ0. Quy tắc làm việc nằm ở `AGENTS.md`, trạng thái và việc đang mở ở `docs/STATE.md`, thiết kế game ở `docs/DESIGN.md`, kỹ năng ở `docs/SKILLS.md`; bản cũ ở `docs/archive/`.
