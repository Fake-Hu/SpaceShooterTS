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

### Claude (claude.ai, Filesystem access to this folder only)
- Reads and edits files only. It cannot run `npm`, `git` or the game; **the owner does all testing.**
- Never claim that typecheck, lint, tests or build pass. Say they were not run.
- End every task with a handoff: files changed and why, the commands the owner should run (`npm run check`, `npm run build` when relevant), and concrete manual test steps for that change.
- When the owner pastes errors or console output back, fix them within the same scope.

### Antigravity
- Unchanged: follows this file as written, including running the commands in **Verification**.
- If it needs information it cannot find in the repo, it asks the owner instead of guessing.

## Current Roadmap

The game is being migrated from the old score/wave arcade shooter to a **roguelite** (EXP, skill cards, time-based Boss Waves). The full spec, every owner decision and the phase-by-phase plan live in **`ROGUELITE_PLAN.md`** (Vietnamese, repo root).

- Before any gameplay work, read `ROGUELITE_PLAN.md`. Work on **one phase at a time**, in the order given there.
- When a phase (or part of it) is done, tick its box in the *Trạng thái* section of `ROGUELITE_PLAN.md` and add a Handoff Log entry below (mark `untested` until the owner confirms).
- Design decisions in `ROGUELITE_PLAN.md` are the owner's. Do not change them on your own; ask. Items marked ⚠ there must be confirmed with the owner before coding that part.
- The *Architecture Map* below describes the code **as of GĐ2a** (old core removed, pure formulas added, 4 new enemy shapes with HP/damage numbers; enemy behaviors arrive in GĐ2b). Update it (and `README.md`) as each later phase lands, as required by the *Adding a Feature* checklist.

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
- `formulas.ts`: pure functions. The GĐ1 roguelite formulas: effective Atk, skill multiplier, damage, CDR soft lock (`cdrFromRaw`, `calculateCooldown`), `expToNextLevel`, `calculateEnemyHp`, `calculateEnemyHitDamage`, `formatCompactNumber`. Ratios are fractions (0.1 = 10%), including the raw cooldown points X. Add unit tests in `formulas.test.ts` when you change or add formulas.
- `GameScene.ts`: **orchestrator only** (~250 lines): scene lifecycle (`create`, `update`), game state machine (`start` | `playing` | `paused` | `gameover`), and the public API used by `main.ts` and the UI (`startNewGame`, `pauseGame`, `resumeGame`, `returnToMainMenu`, `setInputAction`, `clearInputs`, `toggleAutoFire`, `getGameState`). It creates the systems and calls their `update`/`reset`.
- `systems/GameContext.ts`: shared mutable run state (`gameState`, `simTime`, player HP, `autoFire`, boss state, ...) passed to every system.
- `systems/` — one responsibility per file:
  - `PlayerSystem.ts`: player sprite, movement, shooting (single straight bullet for now), invincibility blink, pointer drag, damage on hit.
  - `EnemySystem.ts`: spawns the 4 enemy shapes (triangle, square, circle, paper plane) with HP from `calculateEnemyHp`; each pooled sprite owns one HP `Text` label (dirty-checked, compact format ≤4 chars). `damage()` / `release()` are the only ways to hurt or recycle an enemy. GĐ2b: mỗi quái có pha hành vi (`EnemyData.phase`: enter → telegraph/hover → dive/chase, §6.1), screen wrap 4 cạnh và tăng tốc khi lao trật (`calculateEnemySpeedMultiplier`), Máy bay giấy bám đuổi bằng `turnToward`; telegraph nhấp nháy texture cảnh báo (`enemyWarnTextureKey`). Spawn tạm thời vẫn theo nhịp cố định có trọng số và trần `ENEMY.TEMP_MAX_ALIVE`; boss trigger vẫn theo thời gian (`ctx.nextBossAt`).
  - `BossSystem.ts`: boss spawn, movement, bullet patterns, enrage phase.
  - `CollisionSystem.ts`: registers all Arcade overlaps and their callbacks; tracks and destroys boss colliders when the boss dies or the run resets.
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
npm run check   # typecheck + lint + knip + test
npm run build
```
Then play a run manually: start with each difficulty, reach a boss wave, pause/resume, return to the menu, and confirm there are no new console errors.

- **Antigravity**: follows the above as before.
- **Claude**: does not run anything. It hands the commands and the manual playtest steps relevant to its change to the owner (see *Agents & Working Agreement*).

## Handoff Log

Short notes so the next agent or session knows the current state. Add an entry only for unfinished work, owner decisions worth remembering, or changes the owner has not tested yet (mark those `untested` until the owner confirms). Newest first, keep at most ~10 entries, delete resolved ones.

Format: `- YYYY-MM-DD [Claude|Antigravity] what changed / what is pending / what the owner must test`

- 2026-12-01 [Claude] GĐ2b (hành vi quái) đã code, `untested`, chưa chạy `npm run check`/`build`. Chủ dự án chốt hit-stop của Juice-1 chỉ khựng hình ảnh (ghi trong `ROGUELITE_PLAN.md`). Đã làm theo §6.1: pha `enter` (trượt vào hàng chờ y 120-300) → Tam giác/Vuông telegraph 0,8s rồi lao (Vuông zic-zac đổi hướng mỗi 450ms), Tròn hover ~2,4-3,4s rồi telegraph rồi khóa vị trí người chơi và lao, Máy bay giấy bám đuổi (quay tối đa 2,6 rad/s); screen wrap 4 cạnh chỉ ở pha dive/chase, mỗi lần vòng là một lần trật (nhắm +50%, không nhắm +25%, trần x3,5); telegraph nhấp nháy texture cảnh báo đỏ (`enemy_*_warn`). File: `EnemySystem.ts`, `GameContext.ts` (`EnemyData`), `config.ts` (`ENEMY.BEHAVIOR`, `TEMP_MAX_ALIVE`, bỏ `TEMP_SPEED_Y`), `data/enemies.ts` (`aimed`), `types.ts` (`EnemyPhase`), `formulas.ts` (+test), `textures.ts`, `enemyShape.ts` (tham số `glowBlur`), `GameScene.ts` (truyền vị trí người chơi, bỏ `enemySystem.cleanupOffscreen`). Quyết định của Claude cần chủ dự án xác nhận: Tròn không đổi hướng sau khi khóa mục tiêu, vòng qua mép nào cũng tính một lần trật; quái chỉ biến mất khi bị hạ hoặc đâm người chơi (2c sửa) nên thêm trần 14 quái cùng lúc tới khi GĐ3 có Spawner; tốc độ và thời lượng là giá trị tạm. Việc kế tiếp: chủ dự án test 2b, rồi **GĐ2c** (va chạm, sát thương nhận, né).
- 2026-12-01 [Claude] Phần chỉnh sau GĐ2a đã xong, chủ dự án đã test và xác nhận hoàn thành: font D-DIN + Barlow nạp bình thường (quyết định 23 trong `ROGUELITE_PLAN.md`); số sát thương pop (`EffectsSystem.stepDamageNumbers`, `DAMAGE_NUMBER.POP_*`); quái có màu + chi tiết bên trong (`enemyShape.ts`, `ENEMY.HP_LABEL_OFFSET_Y`), nháy dịu khi trúng đạn (`ENEMY.HIT_FLASH_STRENGTH`, tham số `flashStrength`) và hit punch (`ENEMY.HIT_PUNCH_*`, `EnemyData.hitPunchStart`). Kích cỡ đã chốt: người chơi x1,15, quái x1,6, Boss x1,3 (`PLAYER_SCALE`/`ENEMY_SCALE`/`BOSS_SCALE` đầu `config.ts`; texture tàu và Boss scale cả canvas, nòng pháo Boss `cannonInset`). Boss vẫn nháy kiểu cũ (vàng/trắng đặc), chưa làm mềm. Bước "Juice" (cảm giác đã tay) đã được chủ dự án duyệt và ghi vào `ROGUELITE_PLAN.md` (quyết định 24, mục Juice-1 sau GĐ2c, Juice-2 sau GĐ5, hai ô trong *Trạng thái*); chỉ là kế hoạch, chưa code gì. Hit-stop đã chốt chỉ khựng hình ảnh; Juice-1 vẫn phải lập kế hoạch chi tiết chờ duyệt trước khi code. Việc kế tiếp lúc đó: GĐ2b (đã code, xem dòng trên).
- 2026-12-01 [Claude] GĐ2a xong, chủ dự án đã test và xác nhận hoàn thành (do phiên AI trước hết quota nên chưa ghi). Chủ dự án duyệt kế hoạch GĐ2 (3 lượt: 2a nền/HP/số, 2b hành vi, 2c va chạm/sát thương nhận). Đã làm: 4 hình quái neon (`data/enemies.ts`, `enemyShape.ts`, `textures.ts`), HP theo `calculateEnemyHp`, nhãn HP trên khối, số sát thương nhảy (pool trong `EffectsSystem`), `StatsSystem` nối vào `ctx.stats`, đạn tạm gây `Atk × TEMP_SKILL_MULTIPLIER` làm tròn (≥1) có chí mạng; Boss dùng HP công thức (Tròn, bậc Boss, ≈10.100 ở phút 0, tạm). Đã gỡ `EnemyType`, `calculateEnemyStats`, `calculateBossMaxHp`, `ENEMY.BASIC/ZIGZAG` và test của chúng. Quái tạm thời rơi thẳng xuống (hành vi ở 2b); va chạm người chơi vẫn trừ 15 HP cố định và quái tự chết (2c sửa). Nên `GAME_CONFIG.FONT` giờ dùng D-DIN/Barlow (xem mục Font). `README.md` cập nhật khi xong GĐ2. Việc kế tiếp: 2b.
- 2026-12-01 [Claude] GĐ0 và GĐ1 đã xong, chủ dự án đã test ổn (đã tick trong `ROGUELITE_PLAN.md`). Chủ dự án chốt: trần né 70%, trần giảm sát thương nhận 80% (`STATS.MAX_*`); né dùng cộng thô + trần (không soft lock); sát thương nhận làm tròn, tối thiểu 1; sát thương gây ra chưa làm tròn (GĐ2 quyết định). `StatsSystem` chưa nối vào `GameScene`. Tạm thời còn lại từ GĐ0: HP 100, mỗi đòn trừ 15 (`PLAYER.HIT_DAMAGE`), 1 viên đạn thẳng, Boss ra mỗi 60s (`BOSS.TEMP_*`), chưa có điểm/EXP. Thành tựu `score_500`, `untouchable`, `hard_300`, `shield_master`, `collector` hiện không thể mở (chờ chủ dự án định nghĩa lại, §10). Việc kế tiếp: GĐ2.
- 2026-12-01 [Claude] Added `ROGUELITE_PLAN.md` (roguelite migration spec and roadmap) and the *Current Roadmap* section above. No code changed; no phase started. Owner is committing a baseline checkpoint before GĐ0.
