# SpaceShooterTS — Agent Guidelines & Architecture

## Tech Stack & Phaser 4 Skills

- **Engine**: Phaser `^4.2.1` (`node_modules/phaser`)
- **Language / Bundler**: TypeScript `^5.7.3` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) + Vite `^6.2.0`
- **Phaser 4 Skills**: Registered via `.agents/skills.json` -> `node_modules/phaser/skills`.
  - Consult relevant Phaser 4 skills (`game-setup-and-config`, `scenes`, `sprites-and-images`, `physics-arcade`, `particles`, `tweens`, `scale-and-responsive`, `v4-new-features`, `v3-to-v4-migration`) before writing or refactoring Phaser code.
  - Do **not** use removed Phaser v3 APIs (`preFX`/`postFX`, `Pipeline`, `BitmapMask`, `Point`). Use Phaser 4 equivalents (`Filters`, `RenderNode`, `Vector2`, etc.).

## Architecture Map

### 1. Bootstrap & DOM Bridge (`src/main.ts`)
- Instantiates `SoundManager` (`src/sound.ts`) and `GameUI` (`src/ui.ts`).
- Creates `BootScene` and `GameScene`, injects `{ sound, ui }` via `gameScene.setDependencies(...)`, and mounts `Phaser.Game` inside `#gameMount` (`720x1280`, `Phaser.Scale.FIT`, `Phaser.Scale.CENTER_BOTH`, Arcade Physics).
- Binds DOM buttons, fullscreen handling, PWA service worker registration, and keyboard listeners (with Vietnamese IME/Unikey fallback) that forward actions to `gameScene.setInputAction(...)`.

### 2. Phaser Scenes & Rendering (`src/game/`)
- `src/game/BootScene.ts`: Runs `generateGameTextures(this)` then transitions to `GameScene`.
- `src/game/textures.ts`: Procedurally generates all textures at boot via `scene.textures.createCanvas(...)` (ships per level via `drawShipShape`, bullets, enemies, boss, power-ups, particles). No external sprite sheets are used.
- `src/game/GameScene.ts`: Core gameplay loop (`update`), game state machine (`start` | `playing` | `paused` | `gameover`), wave/boss progression, Arcade Physics groups (`playerBullets`, `enemies`, `enemyBullets`, `powerUps`), pooled `explosionEmitter`, pooled `floatingTextPool`, persistent Canvas HUD overlays, and dirty-checked DOM HUD syncing.
- `src/game/PhaserBackground.ts`: Animated space/starfield background managed by `GameScene`.

### 3. Shared Domain, Config, UI & Audio (`src/`)
- `src/config.ts`: Central `GAME_CONFIG` constants (canvas dimensions, player/bullet/enemy/boss/power-up tuning, `DIFFICULTIES`, storage keys, `MUSIC.TRACKS`).
- `src/types.ts`: Shared types (`DifficultyId`, `ShipId`, `GameState`, `ScreenState`, `InputState`, `Achievement`, `LeaderboardEntry`, etc.).
- `src/ships.ts`: `SHIP_MODELS` (`phantom`, `falcon`, `titan`) and `drawShipShape` Canvas2D helper shared by `textures.ts` and `ui.ts`.
- `src/ui.ts`: `GameUI` and `AchievementManager` — owns DOM screens, HUD elements, leaderboard, achievements, and `localStorage` persistence.
- `src/sound.ts`: `SoundManager` — music tracks (`normal`/`underscore` crossfade) and sound effects.

### 4. Legacy / Unused Modules
- `src/player.ts`, `src/enemy.ts`, and `src/background.ts` are pre-Phaser Canvas2D files not imported by `src/main.ts` or `src/game/*`. Do not edit them expecting live gameplay changes.

## Coding & Performance Conventions

- **Zero per-frame allocation in `GameScene.update`**: Reuse pooled Arcade `Group` sprites, `explosionEmitter`, `floatingTextPool`, and persistent `Graphics`/`Text` instances instead of creating/destroying objects or tweens every hit/frame.
- **Dirty-checked DOM updates**: Only update `GameUI` DOM elements when rendered values change (see `lastDomScore`, `lastDomWave`, `lastSideWeapon`, etc. in `GameScene.ts`).
- **Scene vs. DOM separation**: Keep physics, collisions, spawning, and simulation in `GameScene`; keep menus, modals, and `localStorage` in `GameUI`.
- **TypeScript strictness**: Avoid unused locals/parameters and verify all changes cleanly against `tsconfig.json`.

## Verification

After making code changes, run:
```bash
npm run typecheck
npm run build
```
