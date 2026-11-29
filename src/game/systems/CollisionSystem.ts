import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { PowerUpType } from "../../types";
import type { EnemyData, GameContext } from "./GameContext";

export interface CollisionTargets {
  playerSprite: Phaser.Physics.Arcade.Sprite;
  playerBullets: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  enemyBullets: Phaser.Physics.Arcade.Group;
  powerUps: Phaser.Physics.Arcade.Group;
}

export interface CollisionCallbacks {
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onShake: (intensity: number, durationMs: number) => void;
  onAddScore: (points: number) => void;
  onMaybeDropPowerUp: (x: number, y: number) => void;
  onSpawnPowerUp: (x: number, y: number, type: PowerUpType) => void;
  onCollectPowerUp: (item: Phaser.Physics.Arcade.Sprite) => void;
  onPlayerHit: () => void;
  onBossKilled: () => void;
}

export class CollisionSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly targets: CollisionTargets;
  private readonly callbacks: CollisionCallbacks;
  private bossColliders: Phaser.Physics.Arcade.Collider[] = [];

  constructor(
    scene: Phaser.Scene,
    ctx: GameContext,
    targets: CollisionTargets,
    callbacks: CollisionCallbacks
  ) {
    this.scene = scene;
    this.ctx = ctx;
    this.targets = targets;
    this.callbacks = callbacks;

    scene.physics.add.overlap(
      targets.playerBullets,
      targets.enemies,
      this.onBulletHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    scene.physics.add.overlap(
      targets.playerSprite,
      targets.enemies,
      this.onPlayerHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    scene.physics.add.overlap(
      targets.playerSprite,
      targets.enemyBullets,
      this.onPlayerHitEnemyBullet as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
    scene.physics.add.overlap(
      targets.playerSprite,
      targets.powerUps,
      this.onPlayerCollectPowerUp as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );
  }

  attachBoss(bossSprite: Phaser.Physics.Arcade.Sprite): void {
    this.detachBoss();
    this.bossColliders.push(
      this.scene.physics.add.overlap(
        bossSprite,
        this.targets.playerBullets,
        this.onBulletHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
        undefined,
        this
      ),
      this.scene.physics.add.overlap(
        this.targets.playerSprite,
        bossSprite,
        this.onPlayerHitBoss as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
        undefined,
        this
      )
    );
  }

  detachBoss(): void {
    for (const collider of this.bossColliders) {
      collider.destroy();
    }
    this.bossColliders = [];
  }

  private onBulletHitEnemy(
    bulletObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    enemyObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active || !enemy.active) return;

    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;

    const bx = bullet.x;
    const by = bullet.y;
    bullet.disableBody(true, true);
    data.hp -= 1;

    if (data.hp <= 0) {
      const ex = enemy.x;
      const ey = enemy.y;
      enemy.disableBody(true, true);

      this.ctx.ui.achievements.notify("kill");
      this.callbacks.onAddScore(data.scoreValue);

      const color = data.type === "zigzag" ? "#c084fc" : "#f97316";
      this.callbacks.onExplosion(ex, ey, color, 12);
      this.ctx.soundMgr.playExplosion(false);
      this.callbacks.onFloatingText(ex, ey - 8, `+${data.scoreValue}`, "#fde047");
      this.callbacks.onMaybeDropPowerUp(ex, ey);
    } else {
      enemy.setTexture(data.type === "zigzag" ? "enemy_zigzag_hit" : "enemy_basic_hit");
      this.callbacks.onExplosion(bx, by, "#fde047", 4);
      this.ctx.soundMgr.playHit();
    }
  }

  private onBulletHitBoss(
    bossObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    bulletObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const c = this.ctx;
    const boss = bossObj as Phaser.Physics.Arcade.Sprite;
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    if (
      boss !== c.bossSprite ||
      !bullet.active ||
      !boss.active ||
      !c.bossData ||
      c.bossData.state !== "fighting"
    ) {
      return;
    }

    const btx = bullet.x;
    const bty = bullet.y;
    bullet.disableBody(true, true);
    c.bossData.hp -= 1;
    c.bossData.hitFlashUntil = c.simTime + GAME_CONFIG.BOSS.HIT_FLASH_MS;

    if (c.bossData.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;
      const reward = c.bossData.scoreValue;

      this.detachBoss();
      this.callbacks.onBossKilled();

      c.ui.achievements.notify("boss_kill");
      this.callbacks.onShake(9, 500);
      this.callbacks.onAddScore(reward);
      c.nextBossWave += GAME_CONFIG.BOSS.EVERY_WAVES;

      this.callbacks.onExplosion(bx, by, "#f97316", 28);
      this.callbacks.onExplosion(bx, by, "#fde047", 18);
      c.soundMgr.playExplosion(true);
      this.callbacks.onFloatingText(bx, by, `BOSS +${reward}`, "#facc15");

      this.callbacks.onSpawnPowerUp(bx - 24, by, "heal");
      this.callbacks.onSpawnPowerUp(bx + 24, by, Math.random() < 0.5 ? "weapon" : "shield");
      c.soundMgr.setBossMusic(false);
    } else {
      this.callbacks.onExplosion(btx, bty, "#fde047", 3);
      c.soundMgr.playHit();
    }
  }

  private onPlayerHitEnemy(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    enemyObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || this.ctx.gameState !== "playing") return;
    const ex = enemy.x;
    const ey = enemy.y;
    enemy.disableBody(true, true);
    this.callbacks.onExplosion(ex, ey, "#ef4444", 12);
    this.callbacks.onPlayerHit();
  }

  private onPlayerHitEnemyBullet(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    ebObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const eb = ebObj as Phaser.Physics.Arcade.Sprite;
    if (!eb.active || this.ctx.gameState !== "playing") return;
    const color = (eb.getData("color") as string) || "#fb7185";
    const bx = eb.x;
    const by = eb.y;
    eb.disableBody(true, true);
    this.callbacks.onExplosion(bx, by, color, 6);
    this.callbacks.onPlayerHit();
  }

  private onPlayerHitBoss(): void {
    if (this.ctx.gameState !== "playing" || !this.ctx.bossSprite) return;
    this.callbacks.onPlayerHit();
  }

  private onPlayerCollectPowerUp(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    itemObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    this.callbacks.onCollectPowerUp(itemObj as Phaser.Physics.Arcade.Sprite);
  }
}
