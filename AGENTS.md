# SpaceShooterTS: hướng dẫn cho mọi agent

Hai agent (Antigravity, Google AI Studio) và chủ dự án cùng làm trên repo này. File này là nguồn duy nhất về **quy tắc làm việc và kiến trúc code**. Trả lời chủ dự án bằng **tiếng Việt**; tên biến, file, API giữ tiếng Anh. Trần dung lượng: `AGENTS.md` ≤ 12 KB, `docs/STATE.md` ≤ 8 KB, `docs/DESIGN.md` ≤ 25 KB; vượt thì rút gọn trước khi thêm.

## 1. Đọc gì

Luôn đọc: file này, rồi `docs/STATE.md` (trạng thái và việc đang mở). Đọc thêm theo việc:

| Việc | Đọc thêm |
|---|---|
| Gameplay, cân bằng, quái, spawner, EXP/thẻ, công thức, font, hiệu ứng | `docs/DESIGN.md` |
| Kỹ năng (GĐ5) | `docs/SKILLS.md` |
| Cần khôi phục thiết kế hoặc lịch sử cũ | `docs/archive/decisions.md` (quyết định đã bị thay); bản cũ hơn xem lịch sử git (chỉ khi chủ dự án yêu cầu hoặc thật cần) |

Công thức ở `src/game/formulas.ts` (+ test), số cân bằng ở `src/config.ts`, dữ liệu ở `src/data/`: đọc code thay vì tìm lại trong tài liệu. Mâu thuẫn: file này thắng về quy ước code; `docs/DESIGN.md` thắng về thiết kế game.

## 2. Luật chung

- Đọc đủ các file sẽ đụng vào trước khi sửa; **đọc lại ngay trước khi ghi**. Nếu file khác lần đọc trước (agent kia hoặc chủ dự án đã sửa), dừng và báo.
- Sửa nhỏ nhất có thể. Không refactor, đổi tên, format lại hay di chuyển file ngoài phạm vi yêu cầu. Không đụng `node_modules/`, `dist/`, `.git/`, `package-lock.json`, `.github/workflows/`; không thêm hay nâng dependency nếu chưa hỏi.
- Thiếu thông tin (ý đồ thiết kế, hành vi mong muốn, kết quả chạy game) thì hỏi chủ dự án, không đoán.
- Yêu cầu lập kế hoạch hoặc nâng cấp: đưa kế hoạch trước (phạm vi, file ảnh hưởng, rủi ro, thứ tự), chờ duyệt rồi mới sửa code. Việc lớn hoặc nhiều file: đề nghị chủ dự án commit một mốc trước.
- Quyết định thiết kế trong `docs/DESIGN.md` §2 là của chủ dự án: không tự đổi, hỏi. Mục đánh ⚠ phải được xác nhận trước khi code.
- Trước khi viết code Phaser, đọc skill phù hợp trong `node_modules/phaser/skills` (Phaser `^4.2.1`; skill đăng ký ở `.agents/skills.json`). Không dùng API Phaser 3 đã gỡ (`preFX`/`postFX`, `Pipeline`, `BitmapMask`, `Point`); dùng `Filters`, `RenderNode`, `Vector2`. Không bịa API.

## 3. Giữ tài liệu đúng

- Thông tin đổi thì **sửa tại chỗ** đang chứa nó; không thêm dòng "đã đổi thành". Trạng thái cũng vậy: đổi ngay trên dòng của việc đó trong `docs/STATE.md`.
- Chỉ khi một **quyết định hoặc thiết kế đã bị thay** và còn giá trị tham khảo: thêm một mục cuối `docs/archive/decisions.md` (ngày, cái cũ, cái mới, lý do). Sửa lỗi, tinh chỉnh số thì không cần lưu cũ; git giữ phần còn lại.
- Giai đoạn `XONG` (chủ dự án đã test): `STATE.md` chỉ giữ một dòng trong bảng; xóa checklist chi tiết của nó.
- Đổi code thì cập nhật tài liệu liên quan ngay trong lượt đó: kiến trúc → mục 6 file này + `README.md`; thiết kế → `DESIGN.md`; trạng thái → `STATE.md`. Chưa cập nhật tài liệu là chưa xong việc.

## 4. Việc dở và hết quota

Quota có thể hết bất cứ lúc nào, nên:
- Việc chạm **nhiều file**: trước khi sửa code, tạo mục trong `docs/STATE.md` → "Việc đang mở": trạng thái, `Bước tiếp theo` (một câu đủ để làm ngay), mục tiêu, danh sách bước (mỗi bước một file hoặc một thay đổi nhỏ), cách test, điều kiện xong. Kế hoạch chờ duyệt cũng ghi vào đây (`CHỜ DUYỆT`).
- Trước khi sửa file của một bước thì đánh `[~]`; sửa xong đánh `[x]` ngay (sửa chính dòng đó, không dồn đến cuối) và cập nhật `Bước tiếp theo`.
- **Tiếp quản việc `ĐANG LÀM`** (hoặc khi chủ dự án nói "làm tiếp việc dở"): (1) đọc mục đó trong STATE.md; (2) mở file của bước `[~]` xem đã sửa tới đâu; (3) kiểm nhanh vài bước `[x]` bằng file thật (và `git status` / `git diff --stat` nếu chủ dự án dán); (4) hoàn thành bước `[~]`, rồi làm các bước `[ ]`; (5) file lệch ghi chú thì tin file và báo chủ dự án. Không bắt đầu việc mới khi còn việc `ĐANG LÀM`.
- Code xong: đổi thành `CHỜ TEST` kèm lệnh và bước test tay. Chủ dự án xác nhận thì thành `XONG` (mục 3).

## 5. Kiểm tra

- **Antigravity** chạy: `npm run typecheck && npm run lint && npm run knip`, rồi `npm run build`. Không tự chạy `npm test` hay `npm run check` trừ khi chủ dự án yêu cầu. Sau đó chơi thử một ván: bắt đầu, tới Boss Wave, tạm dừng/tiếp tục, về menu, không có lỗi console mới.
- **Google AI Studio**: nếu có terminal thì chạy cùng lệnh như Antigravity; nếu không chạy được npm/game thì ghi rõ "chưa chạy kiểm tra" kèm lệnh và bước test tay cho chủ dự án.

## 6. Kiến trúc (cập nhật theo code)

- **`src/main.ts`**: chỉ nối module (SoundManager, GameUI, BootScene, GameScene, `setDependencies`) và mount `Phaser.Game` vào `#gameMount` (720×1280, `Scale.FIT`, `CENTER_BOTH`, Arcade Physics). Giữ nhỏ. Phím ở `src/input/keyboard.ts` (có fallback Unikey), toàn màn hình ở `src/input/fullscreen.ts`.
- **Dữ liệu chung**: `src/config.ts` (`GAME_CONFIG`, gồm `SKILLS`, `POWERUPS`, `DEV_GRANT_SKILLS` mặc định `[]`); `src/types.ts` (kiểu dùng chung); `src/data/` (`achievements`, `enemies`, `passives`, `ships`, `skills`, `stages`, `waves`; chỉ dữ liệu).
- **`src/core/storage.ts`**: nơi **duy nhất** chạm `localStorage`; mọi key ở `STORAGE_KEYS`. **Không bao giờ đổi tên key đã có** (mất điểm và thành tựu của người chơi). `SHIP`, `DEV_MODE`, `STAGE_RECORDS` được dùng; key điểm cao, bảng xếp hạng, tên cuối giữ nguyên không dùng.
- **`src/game/`**:
  - `BootScene.ts`: chờ font (`@font-face` trong `style.css`, timeout `GAME_CONFIG.FONT.LOAD_TIMEOUT_MS`), gọi `generateGameTexturesAsync` (chia lát ~8ms/frame), vá `ApplyTint` tránh `0/0 = NaN` nền đen, vào `GameScene`.
  - `textures.ts`, `shipShape.ts`, `enemyShape.ts`: tạo texture bằng code (8 tàu `ship_player_<id>`, 5 quái gồm `rectangle`, 3 power-up `powerup_*`, nền Màn 1/Màn 2, hiệu ứng, 2 `BitmapFont` số `BITMAP_FONT_DAMAGE_KEY`/`BITMAP_FONT_HP_KEY`). `PhaserBackground.ts`: nền theo màn (sao, tinh vân, hành tinh, dải ánh sao trôi Màn 2).
  - `formulas.ts`: hàm thuần (`resolveSkillStats` gom hiệu ứng + Quân Đội + Bom Nalpal + Gió Mặt Trời + Cuồng Lửa + CDR chung, `isStageUnlocked`); đổi/thêm công thức thì thêm test ở `formulas.test.ts`.
  - `GameScene.ts`: **chỉ điều phối**: vòng đời scene, `gameState` (gồm `"victory"`), `menuIdleMs` (cho `relax_menu`, chỉ tăng khi không mở modal), hit-stop khi hạ Boss, Bloom (`ParallelFilters`, `STORAGE_KEYS.BLOOM`), Dev Mode (`STORAGE_KEYS.DEV_MODE`), lưu kỷ lục màn (`recordStageRun`), API cho UI.
  - `systems/` (một việc mỗi file, đều có `reset()`): `GameContext` (`selectedShip`, `selectedStage`, `gameMode`, `runKills`, `atkBoostUntil`, `powerupInvincibleUntil`, `devGodMode`, `ownedSkills`, ...), `PlayerSystem` (texture theo tàu, hào quang bất tử, `handleHit`), `EnemySystem` (gồm `rectangle` dừng giữa map làm tường, bỏ qua tách/va chạm giữa quái, khống chế `applyImmobilize`/`applySlow` — Boss miễn nhiễm mặc định), `BossSystem`, `SpawnSystem` (Spawner 3 tầng theo màn `getStageEnemyBags`/`getStageFormatWaves`/`getCachedStageBossWaves` + Endless + `jumpToMinute`/`forceBossWave`), `CollisionSystem` (va chạm gốc 20, đạn gốc 15), `DamageSystem`, `SkillSystem` (×1,1 ST kỹ năng tàu, `sharedCdrRaw`, 11 chiêu ở `systems/skills/`), `EffectsSystem`, `HudOverlay`, `StatsSystem`, `CardSystem`, `ExpOrbSystem`, `PowerUpSystem`, `LevelUpSystem`.
  - Bất biến: `EnemySystem.damage()`/`release()` là cách duy nhất làm quái bị thương/thu hồi; `DamageSystem.hitEnemy()`/`hitBoss()` là nơi duy nhất gây sát thương; `PlayerSystem.handleHit` trả `"damaged" | "dodged" | "ignored"`; quái chỉ chết khi va chạm nếu trả `"damaged"`. Khi chọn thẻ game ở `paused` (`pauseForLevelUp`), `resumeGame` bị chặn bởi `LevelUpSystem.isOpen()`.
- **`src/ui/`**: `GameUI` (HUD, Buff HUD, Pause 2 tab, bấm `Atk` xem `+N Atk cộng thêm`, tóm tắt thắng/thua + nút Chơi Vô tận, `resetAllProgress`, `toggleShake`), `screens.ts` (toggle `.is-in-match`, `stageSelect`, `getActiveScreen`), `controls.ts` (Hangar 8 tàu, thanh bài đang phát, kho nhạc menu 1 nút `Phát`, menu góc `☰`, Chọn Màn 1/2, Cài đặt gồm Rung màn hình, Dev Tools, xử lý `Esc`/`P`), `changelogPanel.ts`, `achievementsPanel.ts`, `AchievementManager.ts` (12 thành tựu), `dom.ts`.
- **`src/audio/sound.ts`**: `SoundManager`: nhạc 1-stem (`public/audio/menu/`, `playMenuTrack`) & 2-stem `normal`/`underscore` crossfade (`public/audio/tracks/`), mở khóa `pointerdown`/`click`/`touchend`/`keydown`, preload stem (`warmRunMusic`), `public/sw.js` bỏ qua audio/Range.
- **Input**: kéo chuột/cảm ứng tương đối (1 pointer); giữ pointer = bắn; tự bắn bật/tắt ở Cài đặt. Bàn phím: WASD/mũi tên, Space bắn, `F` tự bắn, `M` tiếng (chỉ khi `playing`), `P`/`Esc` tạm dừng/đóng modal.

## 7. Quy ước code

- **Không cấp phát trong `update`**: dùng pool (`Group.get()` + `enableBody`, `disableBody(true, true)`), emitter, pool chữ nổi, `Graphics`/`Text` bền. Không tạo/hủy object hay tween theo từng va chạm hoặc frame.
- **Thời gian**: mọi cooldown, buff, cảnh báo, nhấp nháy dùng `ctx.simTime` (chỉ chạy khi `playing`), không dùng `time` thô của Phaser. Tốc độ: Arcade velocity = `speed * 60`; di chuyển tay nhân `dtFactor = min(50, delta) / 16.67`.
- **DOM**: ghi kiểu dirty-check, chỉ ghi khi giá trị đổi (xem `HudOverlay.syncDomHUD`).
- **Collider**: đăng ký một lần; nếu phải tạo theo spawn thì giữ tham chiếu và `destroy()` khi dọn.
- **Tách trách nhiệm**: mô phỏng ở `game/systems`, màn hình ở `ui/`, lưu trữ ở `core/storage.ts`, hằng số ở `config.ts`, toán thuần ở `formulas.ts`. Tránh import vòng giữa systems; chia sẻ qua `GameContext` hoặc callback. File tập trung (dưới ~400 dòng); `GameScene` phình thì chuyển logic vào system.
- **Hiệu năng**: chữ/số đổi liên tục (số sát thương, HP quái) phải dùng `BitmapText` (`BITMAP_FONT_*`), tránh gọi `Text.setText/setColor/setStroke` hàng loạt trong 1 frame; texture mới đi qua `createCanvasTexture` (chia lát ~8ms lúc boot); vòng $O(N^2)$ phải lọc AABB/`distSq` trước `Math.sqrt`; không chạy RAF phụ liên tục ngoài Phaser (chỉ bật khi crossfade) và không nạp nhạc đồng bộ lúc boot.
- **TypeScript** `strict`: không biến/tham số thừa, không `any` vô cớ, không export thừa (Knip).

## 8. Thêm tính năng (checklist)

1. Số vào `config.ts`, kiểu vào `types.ts`. 2. Nội dung tĩnh vào `src/data/`. 3. Hành vi vào system tương ứng (hoặc system mới trong `game/systems/` có `reset()` gọi ở các đường reset ván), nối ở `GameScene.ts`. 4. Chỉ thêm vào `GameContext` state thật sự cần chia sẻ. 5. Công thức thuần mới thì thêm unit test. 6. Cập nhật `README.md`, mục 6 file này và `docs/STATE.md`.
