import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SPECS } from "../../data/enemies";
import { STAGES } from "../../data/stages";
import type { EnemyPhase, EnemyShape, EnemyTier } from "../../types";
import {
  calculateEndlessMultiplier,
  calculateEnemyHp,
  calculateEnemySpeedMultiplier,
  calculateSeparationPush,
  formatCompactNumber,
  turnToward
} from "../formulas";
import { BITMAP_FONT_HP_KEY, enemyTextureKey, enemyWarnTextureKey } from "../textures";
import type { EnemyData, GameContext } from "./GameContext";

export class EnemySystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  readonly group: Phaser.Physics.Arcade.Group;
  // Nhãn HP: mỗi sprite trong pool giữ một BitmapText suốt đời (không vẽ lại Canvas 2D khi đổi HP).
  private readonly hpLabels = new Map<Phaser.Physics.Arcade.Sprite, Phaser.GameObjects.BitmapText>();
  private readonly overlayGraphics: Phaser.GameObjects.Graphics;
  private hasDrawnOverlay = false;
  private nextSpawnSeq = 1;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;
    this.group = scene.physics.add.group();
    this.overlayGraphics = scene.add
      .graphics()
      .setDepth(6.5)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  // Tạo sẵn pool quái & nhãn HP BitmapText ẩn lúc boot để đợt quái đầu tiên không khựng khung hình.
  prewarm(count = 24): void {
    const texKey = enemyTextureKey("circle", "normal");
    const fontPx = GAME_CONFIG.ENEMY.HP_LABEL_FONT_PX;
    while (this.group.getLength() < count) {
      const sprite = this.group.create(-200, -200, texKey) as Phaser.Physics.Arcade.Sprite;
      sprite.disableBody(true, true);
      const label = this.scene.add
        .bitmapText(-200, -200, BITMAP_FONT_HP_KEY, "", fontPx)
        .setOrigin(0.5)
        .setDepth(6)
        .setVisible(false);
      this.hpLabels.set(sprite, label);
    }
  }

  reset(): void {
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) this.release(s);
    }
    for (const label of this.hpLabels.values()) label.setVisible(false);
    if (this.hasDrawnOverlay) {
      this.overlayGraphics.clear();
      this.hasDrawnOverlay = false;
    }
  }

  activeCount(): number {
    return this.group.countActive(true);
  }

  hasActiveEnemies(): boolean {
    return this.group.countActive(true) > 0;
  }

  // Tắt screen wrap cho mọi quái đang sống (Format Wave / Boss Wave): khi ra khỏi rìa sẽ tự tái chế.
  disableWrapForLooseEnemies(): void {
    for (const child of this.group.getChildren()) {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const data = enemy.getData("enemy") as EnemyData | undefined;
      if (data) data.wrapEnabled = false;
    }
  }

  // Các tham số vị trí người chơi và dtMs dùng cho hành vi (Tròn khóa mục tiêu, Máy bay giấy bám đuổi).
  update(playerX: number, playerY: number, dtMs: number): void {
    const c = this.ctx;

    this.separateEnemies(dtMs);

    if (this.hasDrawnOverlay) {
      this.overlayGraphics.clear();
      this.hasDrawnOverlay = false;
    }
    const g = this.overlayGraphics;
    const evfx = GAME_CONFIG.JUICE.ENEMY_VFX;

    for (const child of this.group.getChildren()) {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      const label = this.hpLabels.get(enemy);
      if (!label) continue;
      if (!enemy.active) {
        if (label.visible) label.setVisible(false);
        continue;
      }
      const data = enemy.getData("enemy") as EnemyData | undefined;
      if (!data) continue;

      const isImmobilized = c.simTime < data.immobilizeUntil;
      const isSlowed = !isImmobilized && c.simTime < data.slowUntil;
      const speedFactor = isImmobilized ? 0 : isSlowed ? data.slowMultiplier : 1;

      if (isImmobilized) {
        data.phaseStart += dtMs;
        if (data.nextZigzagAt > 0) data.nextZigzagAt += dtMs;
        if (data.appliedSpeedFactor !== 0) {
          data.appliedSpeedFactor = 0;
          const body = enemy.body as Phaser.Physics.Arcade.Body;
          body.setVelocity(0, 0);
        }
      } else {
        if (data.appliedSpeedFactor !== speedFactor) {
          data.appliedSpeedFactor = speedFactor;
          this.applyPhaseVelocity(enemy, data);
        }
        this.stepBehavior(enemy, data, playerX, playerY, dtMs, speedFactor);
      }

      if (data.hitFlashUntil > 0) {
        if (c.simTime >= data.hitFlashUntil) {
          data.hitFlashUntil = 0;
          data.warnShown = false;
          enemy.setTexture(enemyTextureKey(data.shape, data.tier));
          if (data.ccTint !== 0) enemy.setTint(data.ccTint);
          else enemy.clearTint();
        }
      } else {
        // Telegraph: nhấp nháy giữa texture thường và texture cảnh báo. Chỉ đổi texture khi trạng thái đổi.
        const blinkMs = GAME_CONFIG.ENEMY.BEHAVIOR.TELEGRAPH_BLINK_MS;
        const blinkOn = Math.floor((c.simTime - data.phaseStart) / blinkMs) % 2 === 0;
        const warn = data.phase === "telegraph" && blinkOn;
        if (warn !== data.warnShown) {
          data.warnShown = warn;
          enemy.setTexture(warn ? enemyWarnTextureKey(data.shape, data.tier) : enemyTextureKey(data.shape, data.tier));
        }
        const desiredTint = isImmobilized ? 0xa5f3fc : isSlowed ? 0x7dd3fc : 0;
        if (desiredTint !== data.ccTint) {
          data.ccTint = desiredTint;
          if (desiredTint !== 0) enemy.setTint(desiredTint);
          else enemy.clearTint();
        }
      }

      // Hit punch: phình nhẹ rồi thu về (bình phương, nhanh rồi chậm). Chỉ đổi scale khi giá trị thay đổi.
      let punch = 1;
      if (data.hitPunchStart > 0) {
        const t = (c.simTime - data.hitPunchStart) / GAME_CONFIG.ENEMY.HIT_PUNCH_MS;
        if (t >= 1) {
          data.hitPunchStart = 0;
        } else {
          const inv = 1 - t;
          punch = 1 + GAME_CONFIG.ENEMY.HIT_PUNCH_SCALE * inv * inv;
        }
      }
      if (enemy.scaleX !== punch) {
        enemy.setScale(punch);
        label.setScale(punch);
      }

      label.setPosition(enemy.x, enemy.y + GAME_CONFIG.ENEMY.HP_LABEL_OFFSET_Y[data.shape]);
      if (data.shownHp !== data.hp) {
        data.shownHp = data.hp;
        const nextHpText = formatCompactNumber(data.hp);
        if (label.text !== nextHpText) {
          label.setText(nextHpText);
        }
      }

      const sz = GAME_CONFIG.ENEMY.SIZE[data.shape];
      if (c.simTime < data.knockbackUntil && data.knockbackDurationMs > 0) {
        const remainRatio = Math.max(0, (data.knockbackUntil - c.simTime) / data.knockbackDurationMs);
        const padX = sz.WIDTH * 0.5 + 8;
        const padY = sz.HEIGHT * 0.5 + 8;
        const nx = Phaser.Math.Clamp(
          enemy.x + data.knockbackVx * remainRatio * dtMs,
          padX,
          this.scene.scale.width - padX
        );
        const ny = Phaser.Math.Clamp(
          enemy.y + data.knockbackVy * remainRatio * dtMs,
          padY,
          this.scene.scale.height - padY
        );
        enemy.setPosition(nx, ny);
      }

      const baseR = (sz.WIDTH + sz.HEIGHT) * 0.28;
      if (data.phase === "telegraph") {
        const p = data.phaseMs > 0 ? Math.min(1, (c.simTime - data.phaseStart) / data.phaseMs) : 1;
        const ringR = baseR * (1.85 - 0.8 * p);
        const alpha = 0.45 + 0.45 * p;
        g.lineStyle(2, evfx.TELEGRAPH_RING_COLOR, alpha);
        g.strokeCircle(enemy.x, enemy.y, ringR);
        const tick = 8;
        g.beginPath();
        g.moveTo(enemy.x - ringR - tick * 0.5, enemy.y);
        g.lineTo(enemy.x - ringR + tick * 0.5, enemy.y);
        g.moveTo(enemy.x + ringR - tick * 0.5, enemy.y);
        g.lineTo(enemy.x + ringR + tick * 0.5, enemy.y);
        g.moveTo(enemy.x, enemy.y - ringR - tick * 0.5);
        g.lineTo(enemy.x, enemy.y - ringR + tick * 0.5);
        g.moveTo(enemy.x, enemy.y + ringR - tick * 0.5);
        g.lineTo(enemy.x, enemy.y + ringR + tick * 0.5);
        g.strokePath();
        this.hasDrawnOverlay = true;
      }

      if (isImmobilized) {
        const r = baseR * 1.15;
        g.lineStyle(2, evfx.CC_ICE_COLOR, 0.8);
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + Math.PI / 6;
          const vx = enemy.x + Math.cos(ang) * r;
          const vy = enemy.y + Math.sin(ang) * r;
          if (k === 0) g.moveTo(vx, vy);
          else g.lineTo(vx, vy);
        }
        g.closePath();
        g.strokePath();
        this.hasDrawnOverlay = true;
      } else if (isSlowed) {
        const r = baseR * 1.1;
        const rot = c.simTime * 0.0022;
        g.lineStyle(1.8, evfx.CC_SLOW_COLOR, 0.65);
        for (let k = 0; k < 4; k++) {
          const start = rot + k * (Math.PI / 2);
          g.beginPath();
          g.arc(enemy.x, enemy.y, r, start, start + 0.72, false);
          g.strokePath();
        }
        this.hasDrawnOverlay = true;
      }
    }
  }

  // Trừ HP quái. Trả về true nếu quái chết (đã được trả về pool).
  damage(enemy: Phaser.Physics.Arcade.Sprite, amount: number): boolean {
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data || !enemy.active) return false;

    data.hp = Math.max(0, data.hp - amount);
    if (data.hp <= 0) {
      this.release(enemy);
      return true;
    }
    data.hitFlashUntil = this.ctx.simTime + GAME_CONFIG.ENEMY.HIT_FLASH_MS;
    data.hitPunchStart = this.ctx.simTime;
    enemy.setTexture(enemyTextureKey(data.shape, data.tier, true));
    return false;
  }

  // Trả quái về pool (tắt body, ẩn sprite và nhãn HP).
  release(enemy: Phaser.Physics.Arcade.Sprite): void {
    enemy.disableBody(true, true);
    this.hpLabels.get(enemy)?.setVisible(false);
  }

  // Khống chế bất động theo simTime (chỉ áp cho quái; Boss miễn nhiễm mặc định).
  applyImmobilize(enemy: Phaser.Physics.Arcade.Sprite, durationMs: number): void {
    if (!enemy.active || durationMs <= 0) return;
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;
    const until = this.ctx.simTime + durationMs;
    if (until > data.immobilizeUntil) data.immobilizeUntil = until;
  }

  // Khống chế làm chậm tốc độ di chuyển theo simTime (chỉ áp cho quái; Boss miễn nhiễm mặc định).
  applySlow(
    enemy: Phaser.Physics.Arcade.Sprite,
    durationMs: number,
    speedMultiplier: number
  ): void {
    if (!enemy.active || durationMs <= 0) return;
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;
    const mul = Math.max(0.1, Math.min(1, speedMultiplier));
    const now = this.ctx.simTime;
    if (now >= data.slowUntil || mul <= data.slowMultiplier) {
      data.slowMultiplier = mul;
    }
    const until = now + durationMs;
    if (until > data.slowUntil) data.slowUntil = until;
  }

  // Đẩy lùi quái khỏi tâm (fromX, fromY) theo quãng đường `distancePx` trong `durationMs` (giảm tốc tuyến tính).
  // Boss không đi qua EnemySystem nên tự động miễn nhiễm.
  applyKnockback(
    enemy: Phaser.Physics.Arcade.Sprite,
    fromX: number,
    fromY: number,
    distancePx: number,
    durationMs: number
  ): void {
    if (!enemy.active || distancePx <= 0 || durationMs <= 0) return;
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;
    let dx = enemy.x - fromX;
    let dy = enemy.y - fromY;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      dx = 0;
      dy = -1;
    } else {
      dx /= len;
      dy /= len;
    }
    // Tích phân vận tốc giảm tuyến tính (1 - t) trên [0, 1] bằng 0.5 -> nhân 2 để đi đúng distancePx.
    const speed0 = (2 * distancePx) / durationMs;
    data.knockbackVx = dx * speed0;
    data.knockbackVy = dy * speed0;
    data.knockbackDurationMs = durationMs;
    data.knockbackUntil = this.ctx.simTime + durationMs;
  }

  // Hành vi theo pha (§6.1). Tam giác/Vuông: dive ngay từ lúc xuất hiện, không báo hiệu. Quái nhắm: enter (trượt xuống
  // hàng chờ) → Tròn hover / Máy bay giấy hold → telegraph → Tròn dive (khóa vị trí người chơi) / Máy bay giấy chase.
  // Quái nhắm trật (ra khỏi màn hình) thì xuất hiện lại ở trên: enter → telegraph → nhắm lại (không hover/hold lại).
  // Vận tốc chỉ gán lại khi đổi pha, đổi hướng, trật (hoặc mỗi frame ở pha chase); không cấp phát mới trong vòng lặp.
  private stepBehavior(
    enemy: Phaser.Physics.Arcade.Sprite,
    data: EnemyData,
    playerX: number,
    playerY: number,
    dtMs: number,
    speedFactor: number
  ): void {
    const c = this.ctx;
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;

    if (data.centerDrift) {
      const margin = beh.EDGE_DRIFT_MARGIN;
      const step = beh.EDGE_DRIFT_SPEED * speedFactor * (dtMs / GAME_CONFIG.PHYSICS.FRAME_MS);
      const width = this.scene.scale.width;
      if (enemy.x < margin) {
        enemy.x += step;
        if (enemy.x >= margin) data.centerDrift = false;
      } else if (enemy.x > width - margin) {
        enemy.x -= step;
        if (enemy.x <= width - margin) data.centerDrift = false;
      } else {
        data.centerDrift = false;
      }
    }

    switch (data.phase) {
      case "enter": {
        if (enemy.y >= data.holdY) {
          // Sau khi trật (misses > 0) thì báo hiệu rồi nhắm lại ngay, không hover/hold lại.
          const next: EnemyPhase =
            data.misses > 0 ? "telegraph" : data.shape === "circle" ? "hover" : "hold";
          this.beginPhase(enemy, data, next, playerX, playerY);
        }
        break;
      }
      case "hold": {
        if (c.simTime - data.phaseStart >= data.phaseMs) {
          this.beginPhase(enemy, data, "telegraph", playerX, playerY);
        }
        break;
      }
      case "hover": {
        if (c.simTime - data.phaseStart >= data.phaseMs) {
          this.beginPhase(enemy, data, "telegraph", playerX, playerY);
          break;
        }
        const width = this.scene.scale.width;
        if (
          (data.hoverDir < 0 && enemy.x < beh.HOVER_EDGE_MARGIN) ||
          (data.hoverDir > 0 && enemy.x > width - beh.HOVER_EDGE_MARGIN)
        ) {
          data.hoverDir = data.hoverDir < 0 ? 1 : -1;
          const body = enemy.body as Phaser.Physics.Arcade.Body;
          body.setVelocityX(
            data.hoverDir * beh.HOVER_SPEED_X * GAME_CONFIG.PHYSICS.FPS_SCALE * data.appliedSpeedFactor
          );
        }
        break;
      }
      case "telegraph": {
        if (c.simTime - data.phaseStart >= data.phaseMs) {
          const next: EnemyPhase = data.shape === "paperPlane" ? "chase" : "dive";
          this.beginPhase(enemy, data, next, playerX, playerY);
        }
        break;
      }
      case "dive": {
        if (data.shape === "rectangle" && data.wrapEnabled && enemy.y >= data.holdY) {
          this.beginPhase(enemy, data, "wall", playerX, playerY);
          break;
        }
        if (data.shape === "square" && c.simTime >= data.nextZigzagAt) {
          data.zigzagDir = data.zigzagDir < 0 ? 1 : -1;
          data.nextZigzagAt += beh.ZIGZAG_HALF_PERIOD_MS;
          this.applyVelocity(enemy, data);
        }
        this.handleExit(enemy, data, playerX, playerY);
        break;
      }
      case "wall": {
        if (!data.wrapEnabled) {
          this.beginPhase(enemy, data, "dive", playerX, playerY);
        }
        break;
      }
      case "chase": {
        const desired = Math.atan2(playerY - enemy.y, playerX - enemy.x);
        data.heading = turnToward(
          data.heading,
          desired,
          (beh.CHASE_TURN_RATE * speedFactor * dtMs) / 1000
        );
        // Sprite mũi xuống: xoay lệch PI/2 so với hướng bay.
        enemy.setRotation(data.heading - Math.PI / 2);
        this.applyVelocity(enemy, data);
        this.handleExit(enemy, data, playerX, playerY);
        break;
      }
    }
  }

  private beginPhase(
    enemy: Phaser.Physics.Arcade.Sprite,
    data: EnemyData,
    phase: EnemyPhase,
    playerX: number,
    playerY: number
  ): void {
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    data.phase = phase;
    data.phaseStart = this.ctx.simTime;
    data.phaseMs = 0;

    switch (phase) {
      case "hover":
        data.phaseMs = beh.HOVER_MS + Math.random() * beh.HOVER_JITTER_MS;
        data.hoverDir = enemy.x < this.scene.scale.width / 2 ? 1 : -1;
        body.setVelocity(
          data.hoverDir * beh.HOVER_SPEED_X * GAME_CONFIG.PHYSICS.FPS_SCALE * data.appliedSpeedFactor,
          0
        );
        break;
      case "hold":
        data.phaseMs = beh.HOLD_MS;
        body.setVelocity(0, 0);
        break;
      case "telegraph":
        data.phaseMs = beh.TELEGRAPH_MS;
        body.setVelocity(0, 0);
        break;
      case "dive":
        if (data.shape === "circle") {
          // Khóa vị trí người chơi tại thời điểm bắt đầu lao; không đổi hướng sau đó.
          const dx = playerX - enemy.x;
          const dy = playerY - enemy.y;
          const len = Math.hypot(dx, dy) || 1;
          data.dirX = dx / len;
          data.dirY = dy / len;
        } else {
          data.dirX = 0;
          data.dirY = 1;
        }
        if (data.shape === "square") {
          data.zigzagDir = Math.random() < 0.5 ? -1 : 1;
          data.nextZigzagAt = this.ctx.simTime + beh.ZIGZAG_HALF_PERIOD_MS;
        }
        this.applyVelocity(enemy, data);
        break;
      case "chase":
        // Bắt đầu bám đuổi: quay mũi về phía người chơi ngay, không bắt đầu từ hướng cũ.
        data.heading = Math.atan2(playerY - enemy.y, playerX - enemy.x);
        enemy.setRotation(data.heading - Math.PI / 2);
        this.applyVelocity(enemy, data);
        break;
      case "wall":
        body.setVelocity(0, 0);
        break;
      case "enter":
        body.setVelocity(0, beh.ENTER_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * data.appliedSpeedFactor);
        break;
    }
  }

  private applyPhaseVelocity(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    switch (data.phase) {
      case "enter":
        body.setVelocity(0, beh.ENTER_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * data.appliedSpeedFactor);
        break;
      case "hover":
        body.setVelocity(
          data.hoverDir * beh.HOVER_SPEED_X * GAME_CONFIG.PHYSICS.FPS_SCALE * data.appliedSpeedFactor,
          0
        );
        break;
      case "dive":
      case "chase":
        this.applyVelocity(enemy, data);
        break;
      case "hold":
      case "telegraph":
      case "wall":
        body.setVelocity(0, 0);
        break;
    }
  }

  // Đặt vận tốc theo pha dive/chase và hệ số tăng tốc hiện tại (số lần lao trật, làm chậm).
  private applyVelocity(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    const fps = GAME_CONFIG.PHYSICS.FPS_SCALE;
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    const aimed = ENEMY_SPECS[data.shape].aimed;
    const step = aimed ? beh.MISS_SPEED_STEP_AIMED : beh.MISS_SPEED_STEP_UNAIMED;
    const cap = aimed ? beh.MISS_SPEED_CAP_AIMED : beh.MISS_SPEED_CAP_UNAIMED;
    const mul = calculateEnemySpeedMultiplier(data.misses, step, cap) * data.appliedSpeedFactor;
    const speed = beh.MOVE_SPEED[data.shape] * fps * mul;

    if (data.phase === "chase") {
      body.setVelocity(Math.cos(data.heading) * speed, Math.sin(data.heading) * speed);
    } else if (data.shape === "square") {
      body.setVelocity(data.zigzagDir * beh.ZIGZAG_SPEED_X * fps * mul, speed);
    } else {
      body.setVelocity(data.dirX * speed, data.dirY * speed);
    }
  }

  // Quái ra khỏi màn hình (§6.1). Quái nhắm: ra mép nào cũng tính một lần trật (tăng tốc) và xuất hiện lại ở trên để nhắm lại.
  // Quái không nhắm: chỉ qua đáy mới tính trật và quay lại đỉnh (giữ x, tiếp tục đi xuống); ra mép trái/phải (do zic-zac)
  // thì vòng sang mép đối diện, không tính trật.
  private handleExit(
    enemy: Phaser.Physics.Arcade.Sprite,
    data: EnemyData,
    playerX: number,
    playerY: number
  ): void {
    const size = GAME_CONFIG.ENEMY.SIZE[data.shape];
    const halfW = size.WIDTH / 2;
    const halfH = size.HEIGHT / 2;
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const exitedBottom = enemy.y - halfH > height;

    if (ENEMY_SPECS[data.shape].aimed) {
      const exited =
        exitedBottom || enemy.y + halfH < 0 || enemy.x - halfW > width || enemy.x + halfW < 0;
      if (!exited) return;
      if (!data.wrapEnabled) {
        this.release(enemy);
        return;
      }
      data.misses++;
      this.respawnAtTop(enemy, data, playerX, playerY);
      return;
    }

    const exitedSide = enemy.x - halfW > width || enemy.x + halfW < 0;
    if (!data.wrapEnabled) {
      if (exitedBottom || exitedSide) {
        this.release(enemy);
      }
      return;
    }

    if (exitedBottom) {
      enemy.y = -halfH;
      data.misses++;
      this.maybeStartCenterDrift(enemy, data);
      this.applyVelocity(enemy, data);
    }
    if (enemy.x - halfW > width) enemy.x = -halfW;
    else if (enemy.x + halfW < 0) enemy.x = width + halfW;
  }

  // Quái nhắm xuất hiện lại ở mép trên (x ngẫu nhiên, ưu tiên chỗ trống), trượt xuống hàng chờ mới rồi telegraph và nhắm lại.
  private respawnAtTop(
    enemy: Phaser.Physics.Arcade.Sprite,
    data: EnemyData,
    playerX: number,
    playerY: number
  ): void {
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    const size = GAME_CONFIG.ENEMY.SIZE[data.shape];
    const y = -size.HEIGHT / 2;
    enemy.setPosition(this.pickFreeX(data.shape, y, enemy) ?? this.randomSpawnX(data.shape), y);
    enemy.setRotation(0);
    data.heading = Math.PI / 2;
    data.dirX = 0;
    data.dirY = 1;
    data.holdY = beh.HOLD_Y_MIN + Math.random() * (beh.HOLD_Y_MAX - beh.HOLD_Y_MIN);
    this.maybeStartCenterDrift(enemy, data);
    this.beginPhase(enemy, data, "enter", playerX, playerY);
  }

  private maybeStartCenterDrift(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    const margin = GAME_CONFIG.ENEMY.BEHAVIOR.EDGE_DRIFT_MARGIN;
    data.centerDrift = enemy.x < margin || enemy.x > this.scene.scale.width - margin;
  }

  private randomSpawnX(shape: EnemyShape): number {
    const size = GAME_CONFIG.ENEMY.SIZE[shape];
    return 20 + size.WIDTH / 2 + Math.random() * (this.scene.scale.width - size.WIDTH - 40);
  }

  // Khoảng cách tối thiểu giữa tâm hai quái để không đè nhau (bán kính = trung bình rộng/cao chia đôi).
  private minDistance(a: EnemyShape, b: EnemyShape): number {
    const sizes = GAME_CONFIG.ENEMY.SIZE;
    const radiusA = (sizes[a].WIDTH + sizes[a].HEIGHT) / 4;
    const radiusB = (sizes[b].WIDTH + sizes[b].HEIGHT) / 4;
    return (radiusA + radiusB) * GAME_CONFIG.ENEMY.SEPARATION.RADIUS_RATIO;
  }

  // Chọn x trống tại độ cao y (thử SPAWN_TRIES lần), không tính quái `ignore`. Trả null nếu không có chỗ.
  private pickFreeX(
    shape: EnemyShape,
    y: number,
    ignore: Phaser.Physics.Arcade.Sprite | null
  ): number | null {
    const children = this.group.getChildren();
    for (let attempt = 0; attempt < GAME_CONFIG.ENEMY.SEPARATION.SPAWN_TRIES; attempt++) {
      const x = this.randomSpawnX(shape);
      let free = true;
      for (const child of children) {
        const other = child as Phaser.Physics.Arcade.Sprite;
        if (!other.active || other === ignore) continue;
        const otherData = other.getData("enemy") as EnemyData | undefined;
        if (!otherData) continue;
        // Hình chữ nhật cho phép quái khác xuyên qua; chỉ né chồng với Hình chữ nhật khác ngay mép sinh.
        if ((shape === "rectangle") !== (otherData.shape === "rectangle")) continue;
        const minDist = this.minDistance(shape, otherData.shape);
        const dx = other.x - x;
        const dy = other.y - y;
        if (dx * dx + dy * dy < minDist * minDist) {
          free = false;
          break;
        }
      }
      if (free) return x;
    }
    return null;
  }

  // Quái không đè nhau: mỗi frame hai quái quá gần nhau bị đẩy ra theo đường nối hai tâm (dịch vị trí, không đổi
  // pha hay vận tốc). Không cấp phát mới; lọc nhanh AABB + bình phương khoảng cách trước khi gọi Math.sqrt.
  private separateEnemies(dtMs: number): void {
    const cfg = GAME_CONFIG.ENEMY.SEPARATION;
    const dtFactor = dtMs / GAME_CONFIG.PHYSICS.FRAME_MS;
    const strength = Math.min(1, cfg.STRENGTH * dtFactor);
    const maxStep = cfg.MAX_PUSH_PX * dtFactor;
    const children = this.group.getChildren();
    const len = children.length;

    for (let i = 0; i < len; i++) {
      const a = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!a.active) continue;
      const dataA = a.getData("enemy") as EnemyData | undefined;
      if (!dataA || dataA.shape === "rectangle") continue;
      for (let j = i + 1; j < len; j++) {
        const b = children[j] as Phaser.Physics.Arcade.Sprite;
        if (!b.active) continue;
        const dataB = b.getData("enemy") as EnemyData | undefined;
        if (!dataB || dataB.shape === "rectangle") continue;

        const minDist = this.minDistance(dataA.shape, dataB.shape);
        let dx = b.x - a.x;
        if (dx >= minDist || dx <= -minDist) continue;
        let dy = b.y - a.y;
        if (dy >= minDist || dy <= -minDist) continue;

        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq);
        const push = calculateSeparationPush(dist, minDist, strength, maxStep);
        if (push === 0) continue;

        if (dist < 0.001) {
          dx = 1;
          dy = 0;
        } else {
          dx /= dist;
          dy /= dist;
        }
        const aImmob = this.ctx.simTime < dataA.immobilizeUntil;
        const bImmob = this.ctx.simTime < dataB.immobilizeUntil;
        if (!aImmob) {
          a.x -= dx * push;
          a.y -= dy * push;
        }
        if (!bImmob) {
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
  }

  // Sinh quái do SpawnSystem gọi. Khi không truyền `x`, tự chọn chỗ trống trên mép trên (trả false nếu hết chỗ / hết pool).
  spawnEnemy(
    shape: EnemyShape,
    tier: EnemyTier,
    x?: number,
    y?: number,
    wrapEnabled = true,
    holdY?: number
  ): boolean {
    const c = this.ctx;
    const cfg = GAME_CONFIG.ENEMY;
    const beh = cfg.BEHAVIOR;
    const size = cfg.SIZE[shape];
    const spawnY = y ?? -size.HEIGHT / 2;
    const spawnX = x ?? this.pickFreeX(shape, spawnY, null);
    if (spawnX === null) return false;
    const texKey = enemyTextureKey(shape, tier);

    const enemy = this.group.get(spawnX, spawnY, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return false;

    enemy.setTexture(texKey);
    enemy.clearTint();
    enemy.setScale(1);
    enemy.setRotation(0);
    enemy.enableBody(true, spawnX, spawnY, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(size.WIDTH - 6, size.HEIGHT - 6, true);

    // Boss đang trên sân thì chưa tính là đã qua (khớp BossSystem.spawn và PlayerSystem.handleHit).
    const bossesPassed = c.bossSprite ? c.bossCount - 1 : c.bossCount;
    const endlessMultiplier =
      c.gameMode === "endless" ? calculateEndlessMultiplier(bossesPassed, c.isBossWave) : 1;
    // HP quái theo cấp thật của người chơi (GĐ4) và hệ số màn / Vô tận.
    const hp = calculateEnemyHp({
      shape,
      tier,
      minutesPlayed: c.runClockMs / GAME_CONFIG.ENEMY_HP.MS_PER_MINUTE,
      playerLevel: c.playerLevel,
      bossesPassed,
      stageDifficulty: STAGES[c.selectedStage].difficulty,
      bossWaveDifficulty: c.isBossWave ? GAME_CONFIG.SPAWN.BOSS_WAVE_DIFFICULTY : 1,
      endlessMultiplier,
      hpReduction: c.stats.stats.enemyHpReduction
    });

    const data: EnemyData = {
      spawnSeq: this.nextSpawnSeq++,
      shape,
      tier,
      hp,
      maxHp: hp,
      hitFlashUntil: 0,
      hitPunchStart: 0,
      shownHp: hp,
      phase: "enter",
      phaseStart: c.simTime,
      phaseMs: 0,
      holdY:
        holdY ??
        (shape === "rectangle"
          ? beh.RECTANGLE_WALL_Y_MIN + Math.random() * (beh.RECTANGLE_WALL_Y_MAX - beh.RECTANGLE_WALL_Y_MIN)
          : beh.HOLD_Y_MIN + Math.random() * (beh.HOLD_Y_MAX - beh.HOLD_Y_MIN)),
      misses: 0,
      dirX: 0,
      dirY: 1,
      heading: Math.PI / 2,
      zigzagDir: 1,
      nextZigzagAt: 0,
      hoverDir: 1,
      warnShown: false,
      centerDrift: false,
      wrapEnabled,
      immobilizeUntil: 0,
      slowUntil: 0,
      slowMultiplier: 1,
      appliedSpeedFactor: 1,
      ccTint: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      knockbackUntil: 0,
      knockbackDurationMs: 0
    };
    enemy.setData("enemy", data);
    // Quái nhắm trượt xuống hàng chờ; Tam giác/Vuông đi xuống ngay, không báo hiệu (§6.1).
    this.beginPhase(enemy, data, ENEMY_SPECS[shape].aimed ? "enter" : "dive", 0, 0);

    let label = this.hpLabels.get(enemy);
    if (!label) {
      label = this.scene.add
        .bitmapText(spawnX, spawnY, BITMAP_FONT_HP_KEY, "", cfg.HP_LABEL_FONT_PX)
        .setOrigin(0.5)
        .setDepth(6);
      this.hpLabels.set(enemy, label);
    }
    const labelTint = tier === "super" ? 0xfca5a5 : tier === "elite" ? 0xd8b4fe : 0xffffff;
    label.setTint(labelTint);
    label.setText(formatCompactNumber(hp));
    label.setScale(1);
    label.setPosition(spawnX, spawnY + cfg.HP_LABEL_OFFSET_Y[shape]);
    label.setVisible(true);
    return true;
  }
}
