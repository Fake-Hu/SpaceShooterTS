import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SHAPES } from "../../data/enemies";
import type { EnemyShape } from "../../types";
import { calculateEnemyHp, formatCompactNumber } from "../formulas";
import { enemyTextureKey } from "../textures";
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

  update(onSpawnBoss: () => void): void {
    const c = this.ctx;

    if (c.simTime >= c.nextBossAt && !c.bossSprite) {
      onSpawnBoss();
    }

    if (!c.bossSprite && c.simTime - this.lastSpawnTime >= GAME_CONFIG.ENEMY.SPAWN_MS) {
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

      if (data.hitFlashUntil > 0 && c.simTime >= data.hitFlashUntil) {
        data.hitFlashUntil = 0;
        enemy.setTexture(enemyTextureKey(data.shape));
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
    enemy.setTexture(enemyTextureKey(data.shape, true));
    return false;
  }

  // Trả quái về pool (tắt body, ẩn sprite và nhãn HP).
  release(enemy: Phaser.Physics.Arcade.Sprite): void {
    enemy.disableBody(true, true);
    this.hpLabels.get(enemy)?.setVisible(false);
  }

  cleanupOffscreen(height: number): void {
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.y - s.displayHeight / 2 > height) {
        this.release(s);
      }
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
    const size = cfg.SIZE[shape];
    const x = 20 + size.WIDTH / 2 + Math.random() * (this.scene.scale.width - size.WIDTH - 40);
    const y = -size.HEIGHT / 2;
    const texKey = enemyTextureKey(shape);

    const enemy = this.group.get(x, y, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return;

    enemy.setTexture(texKey);
    enemy.enableBody(true, x, y, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(size.WIDTH - 6, size.HEIGHT - 6, true);
    body.setVelocity(0, cfg.TEMP_SPEED_Y * GAME_CONFIG.PHYSICS.FPS_SCALE);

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
      shownHp: hp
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
    label.setPosition(x, y + cfg.HP_LABEL_OFFSET_Y[shape]);
    label.setVisible(true);
  }
}
