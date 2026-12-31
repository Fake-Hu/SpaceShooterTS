import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SPECS } from "../../data/enemies";
import type { EnemyTier } from "../../types";
import type { EnemySystem } from "./EnemySystem";
import type { EnemyData, GameContext } from "./GameContext";
import type { PlayerHitResult, PlayerHitSource } from "./PlayerSystem";

export interface CollisionTargets {
  playerSprite: Phaser.Physics.Arcade.Sprite;
  enemies: Phaser.Physics.Arcade.Group;
  enemySystem: EnemySystem;
  enemyBullets: Phaser.Physics.Arcade.Group;
}

export interface CollisionCallbacks {
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  // Hiệu ứng khi quái chết do va chạm tàu (Juice-1/3): cầu lửa cam vàng, sóng xung kích, tàn lửa, mảnh vỡ, rung theo bậc.
  onEnemyDeath: (tier: EnemyTier, x: number, y: number, colorHex?: string) => void;
  onPlayerHit: (source: PlayerHitSource) => PlayerHitResult;
}

export class CollisionSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly targets: CollisionTargets;
  private readonly callbacks: CollisionCallbacks;
  private bossColliders: Phaser.Physics.Arcade.Collider[] = [];
  // Nguồn đòn đánh dùng lại (overlap gọi callback mỗi frame khi đang chạm nhau, không tạo object mới mỗi lần).
  private readonly enemyContactSource: PlayerHitSource = {
    damageMul: 1,
    isBossWaveCollision: false,
    baseDamage: GAME_CONFIG.ENEMY_DAMAGE.BASE
  };
  private readonly bossContactSource: PlayerHitSource = {
    damageMul: GAME_CONFIG.ENEMY_DAMAGE.BOSS_DAMAGE_MUL,
    isBossWaveCollision: true,
    baseDamage: GAME_CONFIG.ENEMY_DAMAGE.BASE
  };
  private readonly bossBulletSource: PlayerHitSource = {
    damageMul: GAME_CONFIG.ENEMY_DAMAGE.BOSS_DAMAGE_MUL,
    isBossWaveCollision: false,
    baseDamage: GAME_CONFIG.ENEMY_DAMAGE.BULLET_BASE
  };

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
  }

  attachBoss(bossSprite: Phaser.Physics.Arcade.Sprite): void {
    this.detachBoss();
    this.bossColliders.push(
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

  // Quái chết nếu gây sát thương hoặc bị Khiên chặn (§2 mục 6): né hay bất tử thì quái vẫn sống.
  private onPlayerHitEnemy(
    _playerObj: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    enemyObj: Phaser.Types.Physics.Arcade.GameObjectWithBody
  ): void {
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || this.ctx.gameState !== "playing") return;
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data) return;

    const ex = enemy.x;
    const ey = enemy.y;
    const source = this.enemyContactSource;
    source.damageMul = ENEMY_SPECS[data.shape].damageMul;
    source.isBossWaveCollision = this.ctx.isBossWave;
    const hitResult = this.callbacks.onPlayerHit(source);
    if (hitResult === "damaged" || hitResult === "blocked") {
      this.targets.enemySystem.release(enemy);
      const shardColor =
        data.tier === "super"
          ? "#ef4444"
          : data.tier === "elite"
            ? "#c084fc"
            : ENEMY_SPECS[data.shape].color;
      this.callbacks.onEnemyDeath(data.tier, ex, ey, shardColor);
    }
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
    this.callbacks.onPlayerHit(this.bossBulletSource);
  }

  private onPlayerHitBoss(): void {
    if (this.ctx.gameState !== "playing" || !this.ctx.bossSprite) return;
    this.callbacks.onPlayerHit(this.bossContactSource);
  }
}
