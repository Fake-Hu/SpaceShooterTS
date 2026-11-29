import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { EnemyType } from "../../types";
import type { EnemyData, GameContext } from "./GameContext";

export class EnemySystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  readonly group: Phaser.Physics.Arcade.Group;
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
      if (s.active) s.disableBody(true, true);
    }
  }

  update(dtFactor: number, onSpawnBoss: () => void): void {
    const c = this.ctx;
    c.wave = Math.floor(c.score / 100) + 1;

    if (c.wave >= c.nextBossWave && !c.bossSprite) {
      onSpawnBoss();
    }

    if (!c.bossSprite) {
      const baseInterval = Math.max(
        GAME_CONFIG.ENEMY.MIN_SPAWN_MS,
        GAME_CONFIG.ENEMY.BASE_SPAWN_MS - (c.wave - 1) * 85
      );
      const spawnInterval = baseInterval * c.currentDifficulty.spawnRateMul;

      if (c.simTime - this.lastSpawnTime >= spawnInterval) {
        const zigzagChance = Math.min(0.45, 0.12 + (c.wave - 1) * 0.05);
        const type: EnemyType = Math.random() < zigzagChance ? "zigzag" : "basic";
        this.spawn(type);
        this.lastSpawnTime = c.simTime;
      }
    }

    for (const child of this.group.getChildren()) {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const data = enemy.getData("enemy") as EnemyData | undefined;
      if (!data || data.type !== "zigzag") continue;

      data.angle += 0.06 * dtFactor;
      const halfW = enemy.width / 2;
      enemy.x = Phaser.Math.Clamp(
        data.baseX + Math.sin(data.angle) * 68,
        12 + halfW,
        this.scene.scale.width - 12 - halfW
      );
    }
  }

  spawn(type: EnemyType): void {
    const c = this.ctx;
    const w = type === "zigzag" ? 58 : 52;
    const h = type === "zigzag" ? 56 : 50;
    const x = 20 + w / 2 + Math.random() * (this.scene.scale.width - w - 40);
    const y = -h / 2;

    const waveBonus = Math.min(3.2, (c.wave - 1) * 0.28);
    const speedY = ((type === "zigzag" ? 3.8 : 4.4) + waveBonus) * c.currentDifficulty.enemySpeedMul;
    const baseHp = type === "zigzag" ? 2 : 1;
    const hp = Math.max(1, Math.round(baseHp * c.currentDifficulty.enemyHpMul));
    const baseScore = type === "zigzag" ? 20 : GAME_CONFIG.ENEMY.SCORE_PER_KILL;
    const scoreValue = Math.max(5, Math.round(baseScore * c.currentDifficulty.scoreMul));

    const texKey = type === "zigzag" ? "enemy_zigzag" : "enemy_basic";
    const enemy = this.group.get(x, y, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return;

    enemy.setTexture(texKey);
    enemy.enableBody(true, x, y, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(w - 6, h - 6, true);
    body.setVelocity(0, speedY * 60);

    const data: EnemyData = {
      type,
      hp,
      maxHp: hp,
      speedY,
      scoreValue,
      baseX: x,
      angle: Math.random() * Math.PI * 2
    };
    enemy.setData("enemy", data);
  }

  cleanupOffscreen(height: number): void {
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.y > height + 40) {
        s.disableBody(true, true);
      }
    }
  }
}
