# SpaceShooterTS — Agent Guidelines & Architecture

## Agents & Working Agreement

Two AI agents (Claude and Antigravity) and the owner work on this repo. Both agents read this file; it is the single source of truth for architecture and conventions. If anything in Claude's project instructions conflicts with this file, this file wins.

### Rules for every agent
- Reply to the owner in Vietnamese; keep code identifiers, file names and APIs in English.
- Read this file and every file you will touch before editing. Do not guess file contents or Phaser 4 APIs.
- Re-read a file right before editing it: the other agent or the owner may have changed it. If it differs from what you read earlier, stop and tell the owner.
- Make the smallest diff that does the job. No unrelated refactors, renames, reformatting or file moves. Do not touch `node_modules/`, `dist/`, `.git/`, `package-lock.json` or `.github/workflows/` unless asked. No new dependencies or version bumps without asking.
- Before a large or multi-file change, suggest that the owner commit a checkpoint.
- If information is missing (design intent, desired behavior, environment, results of running the game), ask the owner instead of assuming.
- When asked to plan or upgrade the game, deliver a plan first (scope, affected files, risks, order) and wait for approval before editing code.
- **Resumable work (quota can run out at any time):** before editing code for a task that touches more than one file, add a Handoff Log entry marked `IN PROGRESS` with the goal, the files you intend to touch and the steps still to do. Update that entry after each file is finished. When the task is complete, rewrite it as a normal entry marked `untested` (or confirmed).
- **Taking over unfinished work:** if the Handoff Log has an `IN PROGRESS` entry, do not start something new. Compare the entry with the real files (and with `git status` / `git diff --stat` if the owner pastes them), finish only that scope, and tell the owner anything that does not match. The log can be one step behind the files, so trust the files first.

### Claude (claude.ai, Filesystem access to this folder only)
- Reads and edits files only. It cannot run `npm`, `git` or the game; **the owner does all testing.**
- Never claim that typecheck, lint, tests or build pass. Say they were not run.
- End every task with a handoff: files changed and why, the commands the owner should run (`npm run typecheck && npm run lint && npm run knip`, `npm run build` when relevant; `npm test` only when asked), and concrete manual test steps for that change.
- When the owner pastes errors or console output back, fix them within the same scope.

### Antigravity
- Unchanged: follows this file as written, including running the commands in **Verification**.
- If it needs information it cannot find in the repo, it asks the owner instead of guessing.

## Current Roadmap

The game is being migrated from the old score/wave arcade shooter to a **roguelite** (EXP, skill cards, time-based Boss Waves). The full spec, every owner decision and the phase-by-phase plan live in **`ROGUELITE_PLAN.md`** (Vietnamese, repo root).

- Before any gameplay work, read `ROGUELITE_PLAN.md`. Work on **one phase at a time**, in the order given there.
- When a phase (or part of it) is done, tick its box in the *Trạng thái* section of `ROGUELITE_PLAN.md` and add a Handoff Log entry below (mark `untested` until the owner confirms).
- Design decisions in `ROGUELITE_PLAN.md` are the owner's. Do not change them on your own; ask. Items marked ⚠ there must be confirmed with the owner before coding that part.
- The *Architecture Map* below describes the code **as of GĐ2c** (old core removed, pure formulas, 4 enemy shapes with behaviors, damage taken and dodge; the spawner arrives in GĐ3). Update it (and `README.md`) as each later phase lands, as required by the *Adding a Feature* checklist.

## Tech Stack & Phaser 4 Skills

- **Engine**: Phaser `^4.2.1` (`node_modules/phaser`)
- **Language / Bundler**: TypeScript `^5.7.3` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) + Vite `^6.2.0`
- **Tooling**: ESLint, Prettier, Knip (unused files/exports), Vitest (pure logic only).
- **Phaser 4 Skills**: Registered via `.agents/skills.json` -> `node_modules/phaser/skills`.
  - Consult relevant Phaser 4 skills (`game-setup-and-config`, `scenes`, `sprites-and-images`, `physics-arcade`, `particles`, `tweens`, `scale-and-responsive`, `v4-new-features`, `v3-to-v4-migration`) before writing or refactoring Phaser code.
  - Do **not** use removed Phaser v3 APIs (`preFX`/`postFX`, `Pipeline`, `BitmapMask`, `Point`). Use Phaser 4 equivalents (`Filters`, `RenderNode`, `Vector2`, etc.).

## Architecture Map

### 1. Bootstrap (`src/main.ts`)
- Only wires modules together: creates `SoundManager` and `GameUI`, creates `BootScene` and `GameScene`, injects `{ sound, ui }` via `gameScene.setDependencies(...)`, then mounts `Phaser.Game` in `#gameMount` (`720x1280`, `Phaser.Scale.FIT`, `Phaser.Scale.CENTER_BOTH`, Arcade Physics).
- Keyboard handling lives in `src/input/keyboard.ts` (with Vietnamese IME/Unikey fallback) and forwards actions to `gameScene.setInputAction(...)`. Fullscreen lives in `src/input/fullscreen.ts`.
- Keep `main.ts` small; do not put gameplay or DOM-screen logic here.

### 2. Shared Domain & Data
- `src/config.ts`: central `GAME_CONFIG` (canvas, player/bullet/enemy/boss tuning, HUD layout), `MUSIC.TRACKS`. Put new tuning numbers here, not inline. Entries marked `TEMP`/"Tạm thời" are GĐ0 placeholders replaced by later phases.
- `src/types.ts`: shared types (`GameState`, `ScreenState`, `InputState`, `Achievement`, ...).
- `src/data/achievements.ts`: `ACHIEVEMENTS` — data only. Some tests still read `score`/`wave`/`difficulty` from the run state, which GĐ0 no longer updates (see Handoff Log); do not change them without the owner.
- `src/data/enemies.ts`: `ENEMY_SHAPES` (iteration order) and `ENEMY_SPECS` (neon colour per shape). Sizes, temp spawn weights and speeds live in `GAME_CONFIG.ENEMY`.
- `src/core/storage.ts`: the **only** place allowed to touch `localStorage`. All keys live in `STORAGE_KEYS`. **Never rename an existing key** (it would wipe players' saved data). Keys for high score, leaderboard, last name and ship are kept but unused since GĐ0.

### 3. Phaser Layer (`src/game/`)
- `BootScene.ts`: waits (with a timeout, `GAME_CONFIG.FONT.LOAD_TIMEOUT_MS`) until every `@font-face` declared in `style.css` is loaded, then runs `generateGameTextures(this)` and starts `GameScene`. Fonts live in `public/fonts/` (D-DIN for numbers only, Barlow for all other text; D-DIN has no Vietnamese diacritics) and are declared in `src/style.css`; use `GAME_CONFIG.FONT.*` for Phaser `Text` and `var(--font-ui)` / `var(--font-number)` in CSS. The composite `GameText` family needs a Barlow face (declared first) and a digits-only D-DIN face (declared after) for **every** weight used (400-700), because browsers pick the weight before the unicode-range.
- `textures.ts`: generates every texture procedurally at boot (`scene.textures.createCanvas`), including the 4 enemy shapes (normal + white hit-flash variant, keys via `enemyTextureKey`); `shipShape.ts` holds `drawShipShape` (single player ship) and `enemyShape.ts` holds `drawEnemyShape`. No external sprite sheets.
- `PhaserBackground.ts`: animated multi-layer starfield.
- `formulas.ts`: pure functions. The GĐ1 roguelite formulas: effective Atk, skill multiplier, damage, CDR soft lock (`cdrFromRaw`, `calculateCooldown`), `expToNextLevel`, `calculateEnemyHp`, `calculateEnemyHitDamage`, `calculateEnemySpeedMultiplier`, `calculateSpawnInterval`, `calculateSeparationPush`, `turnToward`, `formatCompactNumber`. Ratios are fractions (0.1 = 10%), including the raw cooldown points X. Add unit tests in `formulas.test.ts` when you change or add formulas.
- `GameScene.ts`: **orchestrator only** (~250 lines): scene lifecycle (`create`, `update`), game state machine (`start` | `playing` | `paused` | `gameover`), and the public API used by `main.ts` and the UI (`startNewGame`, `pauseGame`, `resumeGame`, `returnToMainMenu`, `setInputAction`, `clearInputs`, `toggleAutoFire`, `getGameState`). It creates the systems and calls their `update`/`reset`.
- `systems/GameContext.ts`: shared mutable run state (`gameState`, `simTime`, player HP, `autoFire`, boss state, ...) passed to every system.
- `systems/` — one responsibility per file:
  - `PlayerSystem.ts`: player sprite, movement, shooting (single straight bullet for now), invincibility blink, pointer drag. `handleHit(source, callbacks)` (GĐ2c) returns `"damaged" | "dodged" | "ignored"`: ignored while invincible (`ctx.invincibleUntil`); otherwise rolls dodge via `ctx.stats.rollDodge` (success sets a short blinking invincibility, `PLAYER.DODGE_INVINCIBLE_MS`, so an enemy still overlapping does not re-roll every frame), else damage = `calculateEnemyHitDamage` (§6.3) with `PlayerHitSource` (`damageMul`, `isBossWaveCollision`).
  - `EnemySystem.ts`: spawns the 4 enemy shapes (triangle, square, circle, paper plane) with HP from `calculateEnemyHp`; each pooled sprite owns one HP `Text` label (dirty-checked, compact format ≤4 chars). `damage()` / `release()` are the only ways to hurt or recycle an enemy. Hành vi theo pha (`EnemyData.phase`, §6.1): Tam giác/Vuông xuất hiện là `dive` ngay (đi xuống, không báo hiệu; Vuông zic-zac chậm); quái nhắm: `enter` (trượt xuống hàng chờ) → Tròn `hover` 5-7s / Máy bay giấy `hold` 2s → `telegraph` (nhấp nháy `enemyWarnTextureKey`) → Tròn `dive` (khóa vị trí người chơi) / Máy bay giấy `chase` (`turnToward`). Quái không nhắm qua đáy thì vòng lại từ đỉnh, ra mép ngang thì vòng sang mép đối diện; quái nhắm ra khỏi màn hình ở mép nào cũng tính một lần trật và xuất hiện lại ở trên (`respawnAtTop`: `enter` → `telegraph` → nhắm lại, không hover/hold lại). Tăng tốc khi trật bằng `calculateEnemySpeedMultiplier` (nhắm +10% trần x1,5; không nhắm +5% trần x1,25). Sinh quái tạm thời theo bậc số quái đang sống (`ENEMY.SPAWN_TIERS`, `calculateSpawnInterval`, tối đa 18 con; GĐ3 thay bằng Spawner). Quái không đè nhau: `separateEnemies` đẩy nhẹ hai quái quá gần (`calculateSeparationPush`, `ENEMY.SEPARATION`) và `pickFreeX` ưu tiên chỗ trống khi sinh/xuất hiện lại. Boss trigger vẫn theo thời gian (`ctx.nextBossAt`).
  - `BossSystem.ts`: boss spawn, movement, bullet patterns, enrage phase.
  - `CollisionSystem.ts`: registers all Arcade overlaps and their callbacks; tracks and destroys boss colliders when the boss dies or the run resets. GĐ2c: a body contact kills the enemy only when `onPlayerHit` returns `"damaged"` (dodged or invincible → enemy survives, §2 decision 6); `PlayerHitSource` objects are reused (overlap fires every frame). Enemy `damageMul` lives in `data/enemies.ts`, Boss body/bullets use `ENEMY_DAMAGE.BOSS_DAMAGE_MUL`; contact while a Boss is alive counts as a Boss Wave collision (x2) until GĐ3 adds the real flag.
  - `EffectsSystem.ts`: pooled explosion emitter, pooled floating text, pooled damage numbers (`addDamageNumber`), camera shake.
  - `HudOverlay.ts`: canvas HUD (boss HP, warnings) and dirty-checked DOM HUD sync (player HP bar).
  - `StatsSystem.ts`: raw player stats (`PlayerStats`: Atk, crit, dodge, damage reduction, ...) with `reset()`, effective Atk, crit/dodge rolls (RNG passed in) and `rollDamage(multiplier, critRoll)` (rounded, min 1; `lastRollWasCrit` flags the last roll). Created in `GameContext` as `ctx.stats` and reset in `GameScene.startNewGame`.

### 4. DOM UI (`src/ui/`)
- `GameUI.ts` is the facade used by the scene (`updateHUD`, `showScreen`, `showNowPlaying`, `hideNowPlaying`, `achievements`).
- Split by concern: `screens.ts`, `controls.ts`, `achievementsPanel.ts`, `AchievementManager.ts`, `dom.ts` (element lookup helpers).
- UI never contains simulation logic; persistence goes through `core/storage.ts`.

### 5. Audio (`src/audio/sound.ts`)
- `SoundManager`: music tracks with `normal`/`underscore` crossfade, plus sound effects.

## Input Behavior

- **Touch / mouse drag is relative.** Pressing the screen must not move the ship. The ship moves only by the pointer's delta while dragging (`PlayerSystem`: `dragPointerId`, `lastPointerX/Y`). Only one pointer is tracked at a time.
- Holding the pointer also counts as "shoot" (`isPointerDown`); auto-fire can be toggled in settings.
- Keyboard: WASD / arrows to move, Space to shoot.

## Coding & Performance Conventions

- **Zero per-frame allocation in `update` paths**: reuse pooled Arcade `Group` sprites (`Group.get()` + `enableBody(...)` / `disableBody(true, true)`), the pooled explosion emitter and floating-text pool, and persistent `Graphics`/`Text`. Do not create/destroy objects or tweens per hit or per frame.
- **Time**: every cooldown, buff, warning and blink uses `ctx.simTime` (advances only while `playing`), never Phaser's raw `time`, so pausing does not drift timers.
- **Speed convention**: Arcade velocity = `speed * 60`; manual movement is scaled by `dtFactor = min(50, delta) / 16.67`.
- **Dirty-checked DOM updates**: only write DOM when a displayed value changes (see `HudOverlay.syncDomHUD`).
- **Colliders**: register overlaps once; if you must create them per spawn, keep the reference and `destroy()` it on cleanup (see boss colliders in `CollisionSystem`).
- **Separation of concerns**: simulation in `game/systems`, screens/modals in `ui/`, persistence in `core/storage.ts`, constants in `config.ts`, pure math in `game/formulas.ts`. Avoid circular imports between systems; share state through `GameContext` or callbacks.
- **File size**: keep files focused (aim for under ~400 lines). If `GameScene.ts` starts growing, move logic into a system.
- **TypeScript strictness**: no unused locals/parameters; no `any` without a reason.

## Adding a Feature (checklist)

1. Put tunable numbers in `config.ts` and types in `types.ts`.
2. Put static content (ships, achievements, ...) in `src/data/`.
3. Implement behavior in the matching system (or a new system under `game/systems/`), and wire it in `GameScene.ts`. Give every new system a `reset()` and call it from the run-reset paths.
4. Extend `GameContext` only for state that must be shared.
5. Add a unit test for any new pure formula.
6. Update `README.md` (structure) and this file if the architecture changes.

## Verification

After making code changes, run:
```bash
npm run typecheck && npm run lint && npm run knip
npm run build
```
Do **not** run `npm test` (or `npm run check`, which includes `npm test`) automatically unless the owner explicitly asks to run tests.
Then play a run manually: start a run, reach a boss wave, pause/resume, return to the menu, and confirm there are no new console errors.

- **Antigravity**: follows the above as before.
- **Claude**: does not run anything. It hands the commands and the manual playtest steps relevant to its change to the owner (see *Agents & Working Agreement*).

## Handoff Log

Short notes so the next agent or session knows the current state. Add an entry only for unfinished work, owner decisions worth remembering, or changes the owner has not tested yet (mark those `untested` until the owner confirms). Newest first, keep at most ~10 entries, delete resolved ones.

Format: `- YYYY-MM-DD [Claude|Antigravity] what changed / what is pending / what the owner must test`. Work that is not finished yet starts with `IN PROGRESS:` (goal, files touched so far, files and steps still to do).

- 2026-12-01 [Antigravity] IN PROGRESS: kế hoạch "Sửa J1b, hành vi quái và bloom neon" xong cả 3 lượt, tất cả `untested` (`typecheck` + `lint` + `knip` + `build` đã pass; không tự chạy `npm test` theo quy tắc mới). Lượt 1 sửa J1b: [x] L1a-L1e (`config.ts`, `enemyShape.ts`, `textures.ts`, `EffectsSystem.ts`, `CollisionSystem.ts`, `GameScene.ts`, `ROGUELITE_PLAN.md`). Lượt 2 hành vi quái: [x] `config.ts` (`MOVE_SPEED` Tam giác 4,55 / Vuông 3,9; Vuông `ZIGZAG_SPEED_X` 2,2 / `ZIGZAG_HALF_PERIOD_MS` 650; `EDGE_DRIFT_MARGIN` 110 / `EDGE_DRIFT_SPEED` 1,2), [x] `GameContext.ts` (`EnemyData.centerDrift`), [x] `EnemySystem.ts` (`centerDrift` khi quái nhắm xuất hiện lại ở đỉnh hoặc quái không nhắm vòng đáy→đỉnh), [x] `ROGUELITE_PLAN.md` (§6.1). Lượt 3 bloom neon: [x] `storage.ts` (`BLOOM`), [x] `config.ts` (`JUICE.BLOOM`), [x] `index.html` (`#settingsBloomBtn`), [x] `controls.ts` + `GameScene.ts` (`ParallelFilters` Threshold + Blur + ADD trên `cameras.main.filters.internal`, công tắc BẬT/TẮT lưu vào `localStorage`, mặc định BẬT). Luồng làm việc đã cập nhật trong `AGENTS.md` + `ROGUELITE_PLAN.md`: không tự chạy `npm test` / `npm run check` trừ khi được yêu cầu. Việc kế tiếp: chủ dự án test 3 lượt trên, rồi làm **J1c** (`[ ] C1-C4` ở mục Juice-1 bên dưới). Mục Juice-1 bên dưới vẫn đúng cho J1a và J1c; phần J1b của nó bị mục này thay.
- 2026-12-01 [Claude] IN PROGRESS: Juice-1 (kế hoạch chi tiết đã duyệt, nằm ở `ROGUELITE_PLAN.md`, mục Juice-1 > *Kế hoạch chi tiết*; đọc mục đó trước khi làm tiếp). Chốt: hit-stop 40ms khi quái chết, 100ms khi hạ Boss, chí mạng không kích hoạt, chỉ khựng hình ảnh, tàu vẫn di chuyển được; làm 3 lượt J1a → J1b → J1c, chủ dự án test từng lượt. Kèm việc nhỏ: nhãn HUD "GIÁP" → "HP". Tiến độ (đánh dấu `[x]` khi xong từng bước, cập nhật sau mỗi file): J1a: [x] A0 nhãn HP (`index.html`, `README.md`), [x] A1 `config.ts` nhóm `JUICE` + `DAMAGE_NUMBER.TIERS`, [x] A2 (hit-stop state nằm trong `GameScene` là `hitStopActive`/`hitStopUntil`, không vào `GameContext`; `BossData.hitPunchStart` đã thêm ở `GameContext.ts`), [x] A3 `GameScene.ts` (`startHitStop`, `resetHitStop`, gate `dtFactor` Boss, pause/resume/ván mới/về menu; đã nối `onHitStop` vào callbacks của `CollisionSystem`), [x] A4 `CollisionSystem.ts` (`onHitStop`, rung nhẹ, tỉ lệ sát thương/Atk; hit-stop chỉ khi quái/Boss chết, chí mạng không tự kích hoạt; rung nhẹ khi quái chết hoặc chí mạng không giết; Boss chết chỉ gọi rung lớn cũ), [x] A5 `EffectsSystem.ts` (`addDamageNumber` nhận `damageRatio`, chọn mốc `DAMAGE_NUMBER.TIERS`; `triggerShake` bỏ qua khi cường độ hoặc thời gian = 0), [x] A6 `BossSystem.ts` (khởi tạo `hitPunchStart`, phình `JUICE.BOSS_HIT_PUNCH_*` khi trúng đạn) + `GameScene.ts` (truyền `damageRatio`). **J1a xong, chủ dự án đã test và xác nhận ổn (2026-12-01)**, rồi chỉnh theo yêu cầu: bỏ hit-stop khi quái thường chết (gỡ `HIT_STOP.ENEMY_KILL_MS`; hit-stop Boss 100ms giữ nguyên), đòn chí mạng không còn rung màn hình (gỡ `SHAKE.CRIT`). Hai chỉnh này `untested`. J1b xong về code, `untested` (chủ dự án bảo làm tiếp sau J1a): [x] B1 `enemyShape.ts` (`drawDebrisShape`) + `textures.ts` (texture mảnh vỡ 4 hình `debris_*`, `fx_ring`, `fx_flash`), [x] B2 `config.ts` (`JUICE.DEATH`: `DEBRIS`, `SHOCKWAVE`, `FLASH`, `BOSS_RING_COLOR`, bảng theo bậc `TIER` gồm cả rung; gỡ `JUICE.SHAKE` và `HIT_STOP.ENEMY_KILL_MS`), [x] B3 `EffectsSystem.ts` (4 emitter mảnh vỡ, pool vòng sóng + chớp cập nhật tay trong `updateFloatingTexts`, `spawnEnemyDeath`, `spawnBossDeath`, `reset`), [x] B4 `CollisionSystem.ts` + `GameScene.ts` (callbacks `onEnemyDeath`/`onBossDeath` thay `onShake` của collision; quái chết do đạn và do đâm người chơi đều dùng hiệu ứng mới, không còn nổ đỏ tròn khi đâm; hạt vàng khi chỉ trúng đạn giữ nguyên), [x] B5 Boss chết dùng bảng bậc `boss` (mảnh vỡ cả 4 hình, vòng cam, rung 9/500 như cũ; hit-stop 100ms giữ). `ROGUELITE_PLAN.md` đã sửa đúng quyết định bỏ hit-stop quái thường. J1c: [ ] C1-C4. Việc kế tiếp: chủ dự án test J1b, rồi J1c.
- 2026-12-01 [Claude] Hoàn thiện GĐ2 (chủ dự án chốt 6 điểm) xong, chủ dự án đã test 2b + 2c cùng phần này và xác nhận ổn (2026-12-01). Sau đó chỉnh thêm (chủ dự án đã test ổn): Máy bay giấy `hold` 3,5s → 2s (`BEHAVIOR.HOLD_MS`), Vuông zic-zac ngang chậm hơn (`ZIGZAG_SPEED_X` 1,6 → 1,0). GĐ2 đã tick trong `ROGUELITE_PLAN.md`. Nội dung: (1) né đòn nhấp nháy: né thành công dùng `invincibleUntil` 600ms (`PLAYER.DODGE_INVINCIBLE_MS`), gỡ `dodgeGraceUntil`/`DODGE_GRACE_MS`/`isBodyContact`; (2) Tam giác/Vuông chỉ đi xuống, không báo hiệu; Vuông giảm tốc ngang; (3) tăng tốc khi trật: nhắm +10% trần x1,5, không nhắm +5% trần x1,25; (4) quái nhắm trật thì xuất hiện lại ở trên, trượt xuống hàng chờ, báo hiệu rồi nhắm lại (không lảng vảng/đứng chờ lại); Tròn lảng vảng 5-7s, Máy bay giấy đứng yên 2s (pha `hold`) rồi báo hiệu rồi bám đuổi; (5) sinh quái theo bậc (≤4 con: 1000ms, ≤10: 2000ms, ≤18: 3000ms, tối đa 18); (6) quái không đè nhau: đẩy nhẹ (`calculateSeparationPush`) + tránh chỗ khi sinh/xuất hiện lại. File đã đụng: `config.ts`, `types.ts`, `formulas.ts` (+test), `GameContext.ts`, `PlayerSystem.ts`, `CollisionSystem.ts`, `EnemySystem.ts`, `data/enemies.ts`, `ROGUELITE_PLAN.md` (§6.1), `AGENTS.md` (Architecture Map), `README.md`. Mục này thay các quyết định cũ ở hai mục GĐ2b/GĐ2c bên dưới (đệm né 350ms, Tam giác/Vuông báo hiệu, trật +50%/+25% trần x3,5, trần 14 quái). Chủ dự án cần test: né (nhấp nháy ~0,6s, quái va chạm khi đang bất tử thì không chết), Tam giác/Vuông đi xuống không báo hiệu, quái nhắm trật rồi xuất hiện lại ở trên → báo hiệu → nhắm lại, Tròn lảng vảng 5-7s, Máy bay giấy đứng yên 2s, bậc sinh quái (≤4 con 1s, ≤10 con 2s, ≤18 con 3s, dừng ở 18), quái không đè nhau. Việc kế tiếp: **Juice-1** (lập kế hoạch chi tiết, chờ duyệt rồi mới code).
- 2026-12-01 [Claude] GĐ2c (va chạm, sát thương nhận, né) đã code, chủ dự án đã test ổn 2026-12-01 (một số quyết định bên dưới đã bị mục trên thay). Đã làm: sát thương nhận theo `calculateEnemyHitDamage` (§6.3; gỡ `PLAYER.HIT_DAMAGE`), né qua `ctx.stats.rollDodge` (hiện chữ "NÉ"), quái chỉ chết khi thật sự gây sát thương (né/bất tử/đệm né thì sống), hệ số sát thương riêng mỗi hình quái (`ENEMY_SPECS[].damageMul`, đều 1). File: `config.ts` (`PLAYER.DODGE_GRACE_MS`, `ENEMY_DAMAGE.BOSS_DAMAGE_MUL`), `data/enemies.ts`, `GameContext.ts` (`dodgeGraceUntil`), `PlayerSystem.ts` (`handleHit` trả kết quả, `PlayerHitSource`/`PlayerHitResult`), `CollisionSystem.ts`, `GameScene.ts` (callbacks dùng lại), `README.md`. Quyết định của Claude cần chủ dự án xác nhận: (1) né thành công tạo đệm 350ms bỏ qua va chạm thân, vì quái không chết nên vẫn chồng lên tàu và overlap gọi mỗi frame (không có đệm thì tỉ lệ né thành ~100%); đạn Boss bị hủy khi trúng nên không cần đệm; (2) quái va chạm khi đang bất tử (1200ms sau đòn trước) không chết, nên có thể đứng chồng lên tàu cho tới hết bất tử rồi mới gây sát thương và chết (đúng §2 mục 6); (3) khi Boss còn trên sân, va chạm thân (quái và Boss) ×2 như Boss Wave, đạn Boss không ×2; (4) ĐộKhóTrong Trận khi Boss còn sống tính `bossCount - 1`; (5) né không nhấp nháy, không có âm, chỉ hiện chữ "NÉ". GĐ2 xong về code; README đã cập nhật. Việc kế tiếp: chủ dự án test 2b + 2c, rồi **Juice-1** (phải lập kế hoạch chi tiết, chờ duyệt rồi mới code).
- 2026-12-01 [Claude] GĐ2b (hành vi quái) đã code, chủ dự án đã test ổn 2026-12-01 (một số quyết định bên dưới đã bị mục trên thay). Chủ dự án chốt hit-stop của Juice-1 chỉ khựng hình ảnh (ghi trong `ROGUELITE_PLAN.md`). Đã làm theo §6.1: pha `enter` (trượt vào hàng chờ y 120-300) → Tam giác/Vuông telegraph 0,8s rồi lao (Vuông zic-zac đổi hướng mỗi 450ms), Tròn hover ~2,4-3,4s rồi telegraph rồi khóa vị trí người chơi và lao, Máy bay giấy bám đuổi (quay tối đa 2,6 rad/s); screen wrap 4 cạnh chỉ ở pha dive/chase, mỗi lần vòng là một lần trật (nhắm +50%, không nhắm +25%, trần x3,5); telegraph nhấp nháy texture cảnh báo đỏ (`enemy_*_warn`). File: `EnemySystem.ts`, `GameContext.ts` (`EnemyData`), `config.ts` (`ENEMY.BEHAVIOR`, `TEMP_MAX_ALIVE`, bỏ `TEMP_SPEED_Y`), `data/enemies.ts` (`aimed`), `types.ts` (`EnemyPhase`), `formulas.ts` (+test), `textures.ts`, `enemyShape.ts` (tham số `glowBlur`), `GameScene.ts` (truyền vị trí người chơi, bỏ `enemySystem.cleanupOffscreen`). Quyết định của Claude cần chủ dự án xác nhận: Tròn không đổi hướng sau khi khóa mục tiêu, vòng qua mép nào cũng tính một lần trật; quái chỉ biến mất khi bị hạ hoặc đâm người chơi (2c sửa) nên thêm trần 14 quái cùng lúc tới khi GĐ3 có Spawner; tốc độ và thời lượng là giá trị tạm. Việc kế tiếp: chủ dự án test 2b, rồi **GĐ2c** (va chạm, sát thương nhận, né).
- 2026-12-01 [Claude] Phần chỉnh sau GĐ2a đã xong, chủ dự án đã test và xác nhận hoàn thành: font D-DIN + Barlow nạp bình thường (quyết định 23 trong `ROGUELITE_PLAN.md`); số sát thương pop (`EffectsSystem.stepDamageNumbers`, `DAMAGE_NUMBER.POP_*`); quái có màu + chi tiết bên trong (`enemyShape.ts`, `ENEMY.HP_LABEL_OFFSET_Y`), nháy dịu khi trúng đạn (`ENEMY.HIT_FLASH_STRENGTH`, tham số `flashStrength`) và hit punch (`ENEMY.HIT_PUNCH_*`, `EnemyData.hitPunchStart`). Kích cỡ đã chốt: người chơi x1,15, quái x1,6, Boss x1,3 (`PLAYER_SCALE`/`ENEMY_SCALE`/`BOSS_SCALE` đầu `config.ts`; texture tàu và Boss scale cả canvas, nòng pháo Boss `cannonInset`). Boss vẫn nháy kiểu cũ (vàng/trắng đặc), chưa làm mềm. Bước "Juice" (cảm giác đã tay) đã được chủ dự án duyệt và ghi vào `ROGUELITE_PLAN.md` (quyết định 24, mục Juice-1 sau GĐ2c, Juice-2 sau GĐ5, hai ô trong *Trạng thái*); chỉ là kế hoạch, chưa code gì. Hit-stop đã chốt chỉ khựng hình ảnh; Juice-1 vẫn phải lập kế hoạch chi tiết chờ duyệt trước khi code. Việc kế tiếp lúc đó: GĐ2b (đã code, xem dòng trên).
- 2026-12-01 [Claude] GĐ2a xong, chủ dự án đã test và xác nhận hoàn thành (do phiên AI trước hết quota nên chưa ghi). Chủ dự án duyệt kế hoạch GĐ2 (3 lượt: 2a nền/HP/số, 2b hành vi, 2c va chạm/sát thương nhận). Đã làm: 4 hình quái neon (`data/enemies.ts`, `enemyShape.ts`, `textures.ts`), HP theo `calculateEnemyHp`, nhãn HP trên khối, số sát thương nhảy (pool trong `EffectsSystem`), `StatsSystem` nối vào `ctx.stats`, đạn tạm gây `Atk × TEMP_SKILL_MULTIPLIER` làm tròn (≥1) có chí mạng; Boss dùng HP công thức (Tròn, bậc Boss, ≈10.100 ở phút 0, tạm). Đã gỡ `EnemyType`, `calculateEnemyStats`, `calculateBossMaxHp`, `ENEMY.BASIC/ZIGZAG` và test của chúng. Quái tạm thời rơi thẳng xuống (hành vi ở 2b); va chạm người chơi vẫn trừ 15 HP cố định và quái tự chết (2c sửa). Nên `GAME_CONFIG.FONT` giờ dùng D-DIN/Barlow (xem mục Font). `README.md` cập nhật khi xong GĐ2. Việc kế tiếp: 2b.
- 2026-12-01 [Claude] GĐ0 và GĐ1 đã xong, chủ dự án đã test ổn (đã tick trong `ROGUELITE_PLAN.md`). Chủ dự án chốt: trần né 70%, trần giảm sát thương nhận 80% (`STATS.MAX_*`); né dùng cộng thô + trần (không soft lock); sát thương nhận làm tròn, tối thiểu 1; sát thương gây ra chưa làm tròn (GĐ2 quyết định). `StatsSystem` chưa nối vào `GameScene`. Tạm thời còn lại từ GĐ0: HP 100, mỗi đòn trừ 15 (`PLAYER.HIT_DAMAGE`), 1 viên đạn thẳng, Boss ra mỗi 60s (`BOSS.TEMP_*`), chưa có điểm/EXP. Thành tựu `score_500`, `untouchable`, `hard_300`, `shield_master`, `collector` hiện không thể mở (chờ chủ dự án định nghĩa lại, §10). Việc kế tiếp: GĐ2.
- 2026-12-01 [Claude] Added `ROGUELITE_PLAN.md` (roguelite migration spec and roadmap) and the *Current Roadmap* section above. No code changed; no phase started. Owner is committing a baseline checkpoint before GĐ0.
