import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SHAPES, ENEMY_SPECS } from "../../data/enemies";
import type { EnemyPhase, EnemyShape } from "../../types";
import {
  calculateEnemyHp,
  calculateEnemySpeedMultiplier,
  formatCompactNumber,
  turnToward
} from "../formulas";
import { enemyTextureKey, enemyWarnTextureKey } from "../textures";
import type { EnemyData, GameContext } from "./GameContext";

export class EnemySystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  readonly group: Phaser.Physics.Arcade.Group;
  // Nhãn HP: mỗi sprite trong pool giữ một Text suốt đời (tạo lần đầu sprite xuất hiện, sau đó tái sử dụng).
  private readonly hpLabels = new Map<Phaser.Physics.Arcade.Sprite, Phaser.GameObjects.Text>();
  private lastSpawnTime = 0;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;
    this.group = scene.physics.add.group();
  }

  reset(): void {
    this.lastSpawnTime = 0;
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) this.release(s);
    }
    for (const label of this.hpLabels.values()) label.setVisible(false);
  }

  // Các tham số vị trí người chơi và dtMs dùng cho hành vi (Tròn khóa mục tiêu, Máy bay giấy bám đuổi).
  update(onSpawnBoss: () => void, playerX: number, playerY: number, dtMs: number): void {
    const c = this.ctx;

    if (c.simTime >= c.nextBossAt && !c.bossSprite) {
      onSpawnBoss();
    }

    if (
      !c.bossSprite &&
      c.simTime - this.lastSpawnTime >= GAME_CONFIG.ENEMY.SPAWN_MS &&
      this.group.countActive(true) < GAME_CONFIG.ENEMY.TEMP_MAX_ALIVE
    ) {
      this.spawn(this.pickShape());
      this.lastSpawnTime = c.simTime;
    }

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

      this.stepBehavior(enemy, data, playerX, playerY, dtMs);

      if (data.hitFlashUntil > 0) {
        if (c.simTime >= data.hitFlashUntil) {
          data.hitFlashUntil = 0;
          data.warnShown = false;
          enemy.setTexture(enemyTextureKey(data.shape));
        }
      } else {
        // Telegraph: nhấp nháy giữa texture thường và texture cảnh báo. Chỉ đổi texture khi trạng thái đổi.
        const blinkMs = GAME_CONFIG.ENEMY.BEHAVIOR.TELEGRAPH_BLINK_MS;
        const blinkOn = Math.floor((c.simTime - data.phaseStart) / blinkMs) % 2 === 0;
        const warn = data.phase === "telegraph" && blinkOn;
        if (warn !== data.warnShown) {
          data.warnShown = warn;
          enemy.setTexture(warn ? enemyWarnTextureKey(data.shape) : enemyTextureKey(data.shape));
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
        label.setText(formatCompactNumber(data.hp));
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
    enemy.setTexture(enemyTextureKey(data.shape, true));
    return false;
  }

  // Trả quái về pool (tắt body, ẩn sprite và nhãn HP).
  release(enemy: Phaser.Physics.Arcade.Sprite): void {
    enemy.disableBody(true, true);
    this.hpLabels.get(enemy)?.setVisible(false);
  }

  // Hành vi theo pha (§6.1). enter: trượt vào hàng chờ; sau đó Tam giác/Vuông telegraph rồi lao, Tròn hover rồi
  // telegraph rồi khóa vị trí người chơi và lao, Máy bay giấy bám đuổi liên tục. Vận tốc chỉ gán lại khi đổi pha,
  // đổi hướng, lao trật (hoặc mỗi frame ở pha chase); không cấp phát mới trong vòng lặp.
  private stepBehavior(
    enemy: Phaser.Physics.Arcade.Sprite,
    data: EnemyData,
    playerX: number,
    playerY: number,
    dtMs: number
  ): void {
    const c = this.ctx;
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;

    switch (data.phase) {
      case "enter": {
        if (enemy.y >= data.holdY) {
          const next: EnemyPhase =
            data.shape === "circle"
              ? "hover"
              : data.shape === "paperPlane"
                ? "chase"
                : "telegraph";
          this.beginPhase(enemy, data, next, playerX, playerY);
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
          body.setVelocityX(data.hoverDir * beh.HOVER_SPEED_X * GAME_CONFIG.PHYSICS.FPS_SCALE);
        }
        break;
      }
      case "telegraph": {
        if (c.simTime - data.phaseStart >= data.phaseMs) {
          this.beginPhase(enemy, data, "dive", playerX, playerY);
        }
        break;
      }
      case "dive": {
        if (data.shape === "square" && c.simTime >= data.nextZigzagAt) {
          data.zigzagDir = data.zigzagDir < 0 ? 1 : -1;
          data.nextZigzagAt += beh.ZIGZAG_HALF_PERIOD_MS;
          this.applyVelocity(enemy, data);
        }
        this.wrapAtEdges(enemy, data);
        break;
      }
      case "chase": {
        const desired = Math.atan2(playerY - enemy.y, playerX - enemy.x);
        data.heading = turnToward(data.heading, desired, (beh.CHASE_TURN_RATE * dtMs) / 1000);
        // Sprite mũi xuống: xoay lệch PI/2 so với hướng bay.
        enemy.setRotation(data.heading - Math.PI / 2);
        this.applyVelocity(enemy, data);
        this.wrapAtEdges(enemy, data);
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
        body.setVelocity(data.hoverDir * beh.HOVER_SPEED_X * GAME_CONFIG.PHYSICS.FPS_SCALE, 0);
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
        this.applyVelocity(enemy, data);
        break;
      case "enter":
        break;
    }
  }

  // Đặt vận tốc theo pha dive/chase và hệ số tăng tốc hiện tại (số lần lao trật).
  private applyVelocity(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    const beh = GAME_CONFIG.ENEMY.BEHAVIOR;
    const fps = GAME_CONFIG.PHYSICS.FPS_SCALE;
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    const step = ENEMY_SPECS[data.shape].aimed
      ? beh.MISS_SPEED_STEP_AIMED
      : beh.MISS_SPEED_STEP_UNAIMED;
    const mul = calculateEnemySpeedMultiplier(data.misses, step, beh.MISS_SPEED_CAP);
    const speed = beh.MOVE_SPEED[data.shape] * fps * mul;

    if (data.phase === "chase") {
      body.setVelocity(Math.cos(data.heading) * speed, Math.sin(data.heading) * speed);
    } else if (data.shape === "square") {
      body.setVelocity(data.zigzagDir * beh.ZIGZAG_SPEED_X * fps * mul, speed);
    } else {
      body.setVelocity(data.dirX * speed, data.dirY * speed);
    }
  }

  // Screen wrap 4 cạnh (§6.1): quái ra hẳn khỏi mép nào thì xuất hiện lại ở mép đối diện. Mỗi lần vòng
  // là một lần lao trật: tăng tốc theo calculateEnemySpeedMultiplier.
  private wrapAtEdges(enemy: Phaser.Physics.Arcade.Sprite, data: EnemyData): void {
    const size = GAME_CONFIG.ENEMY.SIZE[data.shape];
    const halfW = size.WIDTH / 2;
    const halfH = size.HEIGHT / 2;
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    let wrapped = false;

    if (enemy.y - halfH > height) {
      enemy.y = -halfH;
      wrapped = true;
    } else if (enemy.y + halfH < 0) {
      enemy.y = height + halfH;
      wrapped = true;
    }
    if (enemy.x - halfW > width) {
      enemy.x = -halfW;
      wrapped = true;
    } else if (enemy.x + halfW < 0) {
      enemy.x = width + halfW;
      wrapped = true;
    }

    if (wrapped) {
      data.misses++;
      this.applyVelocity(enemy, data);
    }
  }

  private pickShape(): EnemyShape {
    const weights = GAME_CONFIG.ENEMY.TEMP_SPAWN_WEIGHTS;
    let total = 0;
    for (const shape of ENEMY_SHAPES) total += weights[shape];
    let roll = Math.random() * total;
    for (const shape of ENEMY_SHAPES) {
      roll -= weights[shape];
      if (roll < 0) return shape;
    }
    return ENEMY_SHAPES[0];
  }

  private spawn(shape: EnemyShape): void {
    const c = this.ctx;
    const cfg = GAME_CONFIG.ENEMY;
    const beh = cfg.BEHAVIOR;
    const size = cfg.SIZE[shape];
    const x = 20 + size.WIDTH / 2 + Math.random() * (this.scene.scale.width - size.WIDTH - 40);
    const y = -size.HEIGHT / 2;
    const texKey = enemyTextureKey(shape);

    const enemy = this.group.get(x, y, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return;

    enemy.setTexture(texKey);
    enemy.setScale(1);
    enemy.setRotation(0);
    enemy.enableBody(true, x, y, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(size.WIDTH - 6, size.HEIGHT - 6, true);
    body.setVelocity(0, beh.ENTER_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE);

    // Tạm thời (GĐ2a): chưa có EXP nên playerLevel = 1; GĐ4 lấy cấp thật.
    const hp = calculateEnemyHp({
      shape,
      tier: "normal",
      minutesPlayed: c.simTime / GAME_CONFIG.ENEMY_HP.MS_PER_MINUTE,
      playerLevel: 1,
      bossesPassed: c.bossCount,
      hpReduction: c.stats.stats.enemyHpReduction
    });

    const data: EnemyData = {
      shape,
      tier: "normal",
      hp,
      maxHp: hp,
      hitFlashUntil: 0,
      hitPunchStart: 0,
      shownHp: hp,
      phase: "enter",
      phaseStart: c.simTime,
      phaseMs: 0,
      holdY: beh.HOLD_Y_MIN + Math.random() * (beh.HOLD_Y_MAX - beh.HOLD_Y_MIN),
      misses: 0,
      dirX: 0,
      dirY: 1,
      heading: Math.PI / 2,
      zigzagDir: 1,
      nextZigzagAt: 0,
      hoverDir: 1,
      warnShown: false
    };
    enemy.setData("enemy", data);

    let label = this.hpLabels.get(enemy);
    if (!label) {
      label = this.scene.add
        .text(x, y, "", {
          fontFamily: GAME_CONFIG.FONT.NUMBER_CONDENSED,
          fontSize: `${cfg.HP_LABEL_FONT_PX}px`,
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#020617",
          strokeThickness: 3
        })
        .setOrigin(0.5)
        .setDepth(6);
      this.hpLabels.set(enemy, label);
    }
    label.setText(formatCompactNumber(hp));
    label.setScale(1);
    label.setPosition(x, y + cfg.HP_LABEL_OFFSET_Y[shape]);
    label.setVisible(true);
  }
}
