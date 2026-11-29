import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { EnemyType } from "../../types";
import { calculateEnemyStats, calculateWaveFromScore } from "../formulas";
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
    const cfg = GAME_CONFIG.ENEMY;
    c.wave = calculateWaveFromScore(c.score);

    if (c.wave >= c.nextBossWave && !c.bossSprite) {
      onSpawnBoss();
    }

    if (!c.bossSprite) {
      const baseInterval = Math.max(
        cfg.MIN_SPAWN_MS,
        cfg.BASE_SPAWN_MS - (c.wave - 1) * cfg.SPAWN_DECAY_PER_WAVE_MS
      );
      const spawnInterval = baseInterval * c.currentDifficulty.spawnRateMul;

      if (c.simTime - this.lastSpawnTime >= spawnInterval) {
        const zigzagChance = Math.min(
          cfg.ZIGZAG_CHANCE_MAX,
          cfg.ZIGZAG_CHANCE_BASE + (c.wave - 1) * cfg.ZIGZAG_CHANCE_PER_WAVE
        );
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

      data.angle += cfg.ZIGZAG_ANGULAR_SPEED * dtFactor;
      const halfW = enemy.width / 2;
      enemy.x = Phaser.Math.Clamp(
        data.baseX + Math.sin(data.angle) * cfg.ZIGZAG_AMPLITUDE,
        12 + halfW,
        this.scene.scale.width - 12 - halfW
      );
    }
  }

  spawn(type: EnemyType): void {
    const c = this.ctx;
    const stats = calculateEnemyStats(type, c.wave, c.currentDifficulty);
    const x = 20 + stats.width / 2 + Math.random() * (this.scene.scale.width - stats.width - 40);
    const y = -stats.height / 2;

    const texKey = type === "zigzag" ? "enemy_zigzag" : "enemy_basic";
    const enemy = this.group.get(x, y, texKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return;

    enemy.setTexture(texKey);
    enemy.enableBody(true, x, y, true, true);
    enemy.setDepth(4);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setSize(stats.width - 6, stats.height - 6, true);
    body.setVelocity(0, stats.speedY * GAME_CONFIG.PHYSICS.FPS_SCALE);

    const data: EnemyData = {
      type,
      hp: stats.hp,
      maxHp: stats.hp,
      speedY: stats.speedY,
      scoreValue: stats.scoreValue,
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
