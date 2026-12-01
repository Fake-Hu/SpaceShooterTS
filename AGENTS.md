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
- The *Architecture Map* below describes the code **as of GĐ1** (old core removed, pure formulas added). Update it (and `README.md`) as each later phase lands, as required by the *Adding a Feature* checklist.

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
- `src/types.ts`: shared types (`GameState`, `ScreenState`, `InputState`, `EnemyType`, `Achievement`, ...).
- `src/data/achievements.ts`: `ACHIEVEMENTS` — data only. Some tests still read `score`/`wave`/`difficulty` from the run state, which GĐ0 no longer updates (see Handoff Log); do not change them without the owner.
- `src/core/storage.ts`: the **only** place allowed to touch `localStorage`. All keys live in `STORAGE_KEYS`. **Never rename an existing key** (it would wipe players' saved data). Keys for high score, leaderboard, last name and ship are kept but unused since GĐ0.

### 3. Phaser Layer (`src/game/`)
- `BootScene.ts`: runs `generateGameTextures(this)` then starts `GameScene`.
- `textures.ts`: generates every texture procedurally at boot (`scene.textures.createCanvas`); `shipShape.ts` holds `drawShipShape` (single player ship). No external sprite sheets.
- `PhaserBackground.ts`: animated multi-layer starfield.
- `formulas.ts`: pure functions. Old GĐ0 placeholders (Boss HP, enemy stats) plus the GĐ1 roguelite formulas: effective Atk, skill multiplier, damage, CDR soft lock (`cdrFromRaw`, `calculateCooldown`), `expToNextLevel`, `calculateEnemyHp`, `calculateEnemyHitDamage`, `formatCompactNumber`. Ratios are fractions (0.1 = 10%), including the raw cooldown points X. Add unit tests in `formulas.test.ts` when you change or add formulas.
- `GameScene.ts`: **orchestrator only** (~250 lines): scene lifecycle (`create`, `update`), game state machine (`start` | `playing` | `paused` | `gameover`), and the public API used by `main.ts` and the UI (`startNewGame`, `pauseGame`, `resumeGame`, `returnToMainMenu`, `setInputAction`, `clearInputs`, `toggleAutoFire`, `getGameState`). It creates the systems and calls their `update`/`reset`.
- `systems/GameContext.ts`: shared mutable run state (`gameState`, `simTime`, player HP, `autoFire`, boss state, ...) passed to every system.
- `systems/` — one responsibility per file:
  - `PlayerSystem.ts`: player sprite, movement, shooting (single straight bullet for now), invincibility blink, pointer drag, damage on hit.
  - `EnemySystem.ts`: fixed-rhythm spawning of basic and zigzag enemies; temporary time-based Boss trigger (`ctx.nextBossAt`).
  - `BossSystem.ts`: boss spawn, movement, bullet patterns, enrage phase.
  - `CollisionSystem.ts`: registers all Arcade overlaps and their callbacks; tracks and destroys boss colliders when the boss dies or the run resets.
  - `EffectsSystem.ts`: pooled explosion emitter, pooled floating text, camera shake.
  - `HudOverlay.ts`: canvas HUD (boss HP, warnings) and dirty-checked DOM HUD sync (player HP bar).
  - `StatsSystem.ts`: raw player stats (`PlayerStats`: Atk, crit, dodge, damage reduction, ...) with `reset()`, effective Atk, crit/dodge rolls (RNG passed in). Not wired into `GameScene` yet (GĐ1 is formulas only).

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

- 2026-12-01 [Claude] GĐ1 (chỉ số + công thức thuần) `untested`: thêm `STATS`/`COOLDOWN`/`EXP`/`RUN_DIFFICULTY`/`ENEMY_HP`/`ENEMY_DAMAGE` vào `config.ts`; `EnemyShape`/`EnemyTier`/`EnemyHpInput`/`PlayerStats` vào `types.ts`; công thức + test trong `formulas.ts`/`formulas.test.ts`; `systems/StatsSystem.ts` + test (chưa nối vào GameScene, gameplay không đổi). Giả định tạm cần chủ dự án xác nhận: trần né 75% (`MAX_DODGE_CHANCE`) và trần giảm sát thương nhận 90% (`MAX_DAMAGE_REDUCTION`); né dùng cộng thô + trần (không soft lock); sát thương nhận làm tròn, tối thiểu 1. Cũng dọn CSS mồ côi trong `style.css` (ship/leaderboard/difficulty/name-entry/orb/telemetry-grid, `.hud-item .value`, biến `--cyan-dim`, `--bg-panel`). Chờ chủ dự án chạy `npm run check` + test tay rồi mới tick GĐ0/GĐ1.
- 2026-12-01 [Claude] GĐ0 (dọn lõi cũ) `untested`: đã sửa code (config/types/formulas/systems/UI/index.html/README/AGENTS). 4 file thừa (`ships.ts`, `shipSelector.ts`, `leaderboard.ts`, `PowerUpSystem.ts`) đã được xóa (Claude thấy không còn trên đĩa ngày 2026-12-01). Tạm thời: HP 100, mỗi đòn trừ 15 (`PLAYER.HIT_DAMAGE`), 1 viên đạn thẳng, Boss ra mỗi 60s (`BOSS.TEMP_*`), chưa có điểm/EXP. Thành tựu `score_500`, `untouchable`, `hard_300`, `shield_master`, `collector` hiện không thể mở (chờ chủ dự án định nghĩa lại, §10). CSS mồ côi trong `style.css` đã dọn (xem entry GĐ1 bên trên).
- 2026-12-01 [Claude] Added `ROGUELITE_PLAN.md` (roguelite migration spec and roadmap) and the *Current Roadmap* section above. No code changed; no phase started. Owner is committing a baseline checkpoint before GĐ0.
