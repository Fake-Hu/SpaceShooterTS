import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SPECS } from "../../data/enemies";
import type { EnemyTier } from "../../types";
import type { EnemySystem } from "./EnemySystem";
import type { EnemyData, GameContext } from "./GameContext";
import type { PlayerHitResult, PlayerHitSource } from "./PlayerSystem";

export interface CollisionTargets {
  playerSprite: Phaser.Physics.Arcade.Sprite;
  playerBullets: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  enemySystem: EnemySystem;
  enemyBullets: Phaser.Physics.Arcade.Group;
  // Bội số sát thương của viên đạn người chơi (tạm: Đạn Năng Lượng theo thẻ đã chọn, GĐ5 thay bằng SkillSystem).
  getBulletMultiplier: () => number;
}

export interface CollisionCallbacks {
  onExplosion: (x: number, y: number, color: string, count: number) => void;
  onBulletHit: (x: number, y: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  // damageRatio = sát thương / Atk thực tế (chọn cỡ số theo mốc, Juice-1).
  onDamageNumber: (
    x: number,
    y: number,
    damage: number,
    isCrit: boolean,
    damageRatio: number
  ) => void;
  // Khựng hình ảnh `ms` mili giây thời gian thật (Juice-1).
  onHitStop: (ms: number) => void;
  // Hiệu ứng khi quái / Boss chết (Juice-1): cầu lửa cam vàng, sóng xung kích, tàn lửa, rung theo bậc.
  onEnemyDeath: (tier: EnemyTier, x: number, y: number) => void;
  // Quái bị đạn hạ (không gọi khi quái chết do va chạm tàu): nơi rơi hạt EXP.
  onEnemyKilled: (tier: EnemyTier, x: number, y: number) => void;
  onBossDeath: (x: number, y: number) => void;
  onPlayerHit: (source: PlayerHitSource) => PlayerHitResult;
  onBossKilled: () => void;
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
    isBossWaveCollision: false
  };
  private readonly bossContactSource: PlayerHitSource = {
    damageMul: GAME_CONFIG.ENEMY_DAMAGE.BOSS_DAMAGE_MUL,
    isBossWaveCollision: true
  };
  private readonly bossBulletSource: PlayerHitSource = {
    damageMul: GAME_CONFIG.ENEMY_DAMAGE.BOSS_DAMAGE_MUL,
    isBossWaveCollision: false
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

    const stats = this.ctx.stats;
    const damage = stats.rollDamage(this.targets.getBulletMultiplier(), Math.random());
    const isCrit = stats.lastRollWasCrit;
    this.callbacks.onDamageNumber(bx, by, damage, isCrit, damage / stats.getEffectiveAtk());

    const ex = enemy.x;
    const ey = enemy.y;
    if (this.targets.enemySystem.damage(enemy, damage)) {
      this.ctx.ui.achievements.notify("kill");

      this.callbacks.onEnemyDeath(data.tier, ex, ey);
      this.callbacks.onEnemyKilled(data.tier, ex, ey);
      this.ctx.soundMgr.playExplosion(false);
    } else {
      this.callbacks.onBulletHit(bx, by);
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
    const damage = c.stats.rollDamage(this.targets.getBulletMultiplier(), Math.random());
    const isCrit = c.stats.lastRollWasCrit;
    this.callbacks.onDamageNumber(btx, bty, damage, isCrit, damage / c.stats.getEffectiveAtk());
    c.bossData.hp = Math.max(0, c.bossData.hp - damage);
    c.bossData.hitFlashUntil = c.simTime + GAME_CONFIG.BOSS.HIT_FLASH_MS;
    c.bossData.hitPunchStart = c.simTime;

    if (c.bossData.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;

      this.detachBoss();
      this.callbacks.onBossKilled();

      c.ui.achievements.notify("boss_kill");
      this.callbacks.onHitStop(GAME_CONFIG.JUICE.HIT_STOP.BOSS_KILL_MS);

      this.callbacks.onBossDeath(bx, by);
      c.soundMgr.playExplosion(true);
      this.callbacks.onFloatingText(bx, by, "BOSS BỊ HẠ!", "#facc15");
      c.soundMgr.setBossMusic(false);
    } else {
      this.callbacks.onBulletHit(btx, bty);
      c.soundMgr.playHit();
    }
  }

  // Quái chỉ chết nếu thật sự gây sát thương (§2 mục 6): né hay bất tử thì quái vẫn sống.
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
    if (this.callbacks.onPlayerHit(source) === "damaged") {
      this.targets.enemySystem.release(enemy);
      this.callbacks.onEnemyDeath(data.tier, ex, ey);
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
