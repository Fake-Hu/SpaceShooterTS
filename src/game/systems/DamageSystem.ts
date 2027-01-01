import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { ENEMY_SPECS } from "../../data/enemies";
import type { EnemyTier } from "../../types";
import type { EnemySystem } from "./EnemySystem";
import type { EnemyData, GameContext } from "./GameContext";

export interface DamageCallbacks {
  // Đòn trúng nhưng chưa hạ được mục tiêu: tia lửa nhỏ tại điểm trúng.
  onHit: (x: number, y: number) => void;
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
  // Hiệu ứng khi quái chết (Juice-1/3): cầu lửa cam vàng, sóng xung kích, tàn lửa, mảnh vỡ, rung theo bậc.
  onEnemyDeath: (tier: EnemyTier, x: number, y: number, colorHex?: string) => void;
  // Quái bị người chơi hạ (không gọi khi quái chết do va chạm tàu): nơi rơi hạt EXP.
  onEnemyKilled: (tier: EnemyTier, x: number, y: number) => void;
  onBossDeath: (x: number, y: number) => void;
  // Boss bị hạ: nơi gỡ collider của Boss và dọn Boss khỏi sân.
  onBossKilled: () => void;
}

// GĐ5: nơi **duy nhất** người chơi gây sát thương lên quái và Boss (đạn, nổ AoE, tia, DoT của mọi kỹ năng đều gọi
// vào đây). Một đòn = bội số thực tế của kỹ năng (đã gồm damageBonus và các thừa số xN, §4) nhân Atk, % sát thương
// và chí mạng (`StatsSystem.rollDamage`), rồi hiện số nhảy, trừ HP, xử lý chết. Không có trạng thái riêng.
export class DamageSystem {
  private readonly flameNumberAt = new WeakMap<object, number>();
  private lastFlameGlobalNumberAt = -Infinity;

  constructor(
    private readonly ctx: GameContext,
    private readonly enemySystem: EnemySystem,
    private readonly callbacks: DamageCallbacks
  ) {}

  private shouldShowDamageNumber(target: object, isCrit: boolean): boolean {
    const c = this.ctx;
    if (c.activeSkillId !== "scorchFlame" || isCrit) return true;
    const now = c.simTime;
    const cfg = GAME_CONFIG.SKILLS.SCORCH_FLAME;
    const lastTargetAt = this.flameNumberAt.get(target) ?? -Infinity;
    if (now >= lastTargetAt && now - lastTargetAt < cfg.DAMAGE_NUMBER_TARGET_GAP_MS) {
      return false;
    }
    if (
      now >= this.lastFlameGlobalNumberAt &&
      now - this.lastFlameGlobalNumberAt < cfg.DAMAGE_NUMBER_GLOBAL_GAP_MS
    ) {
      return false;
    }
    this.flameNumberAt.set(target, now);
    this.lastFlameGlobalNumberAt = now;
    return true;
  }

  // Gây một đòn lên quái tại điểm trúng (x, y). Trả về true nếu quái chết (đã được trả về pool).
  hitEnemy(
    enemy: Phaser.Physics.Arcade.Sprite,
    multiplier: number,
    x: number,
    y: number
  ): boolean {
    const data = enemy.getData("enemy") as EnemyData | undefined;
    if (!data || !enemy.active) return false;

    const c = this.ctx;
    const damage = c.stats.rollDamage(multiplier, Math.random());
    this.recordSkillDamage(damage);
    const isCrit = c.stats.lastRollWasCrit;
    const damageRatio = damage / c.stats.getEffectiveAtk();
    if (this.shouldShowDamageNumber(enemy, isCrit)) {
      this.callbacks.onDamageNumber(x, y, damage, isCrit, damageRatio);
    }

    const ex = enemy.x;
    const ey = enemy.y;
    if (this.enemySystem.damage(enemy, damage)) {
      c.runKills += 1;
      c.ui.achievements.notify("kill");

      const shardColor =
        data.tier === "super"
          ? "#ef4444"
          : data.tier === "elite"
            ? "#c084fc"
            : ENEMY_SPECS[data.shape].color;
      this.callbacks.onEnemyDeath(data.tier, ex, ey, shardColor);
      this.callbacks.onEnemyKilled(data.tier, ex, ey);
      c.soundMgr.playEnemyDeath(data.tier);
      return true;
    }
    if (c.activeSkillId !== "scorchFlame") {
      this.callbacks.onHit(x, y);
      c.soundMgr.playHit(damageRatio);
    }
    return false;
  }

  // Gây một đòn lên Boss tại điểm trúng (x, y). Boss chỉ nhận đòn khi đang `fighting` (không nhận lúc đang bay vào).
  // Trả về true nếu Boss bị hạ.
  hitBoss(multiplier: number, x: number, y: number): boolean {
    const c = this.ctx;
    const boss = c.bossSprite;
    const bossData = c.bossData;
    if (!boss || !bossData || !boss.active || bossData.state !== "fighting") return false;

    const damage = c.stats.rollDamage(multiplier, Math.random());
    this.recordSkillDamage(damage);
    const isCrit = c.stats.lastRollWasCrit;
    const damageRatio = damage / c.stats.getEffectiveAtk();
    if (this.shouldShowDamageNumber(bossData, isCrit)) {
      this.callbacks.onDamageNumber(x, y, damage, isCrit, damageRatio);
    }
    bossData.hp = Math.max(0, bossData.hp - damage);
    bossData.hitFlashUntil = c.simTime + GAME_CONFIG.BOSS.HIT_FLASH_MS;
    bossData.hitPunchStart = c.simTime;

    if (bossData.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;

      this.callbacks.onBossKilled();

      c.ui.achievements.notify("boss_kill");
      this.callbacks.onHitStop(GAME_CONFIG.JUICE.HIT_STOP.BOSS_KILL_MS);

      this.callbacks.onBossDeath(bx, by);
      c.soundMgr.playEnemyDeath("boss");
      this.callbacks.onFloatingText(bx, by, "BOSS BỊ HẠ!", "#facc15");
      const nextTrack = c.soundMgr.advanceRunTrack();
      if (nextTrack?.title) {
        c.ui.showNowPlaying(nextTrack.title, GAME_CONFIG.MUSIC.NOW_PLAYING_DURATION_MS || 3000);
      }
      return true;
    }
    if (c.activeSkillId !== "scorchFlame") {
      this.callbacks.onHit(x, y);
      c.soundMgr.playHit(damageRatio);
    }
    return false;
  }

  // Cộng tổng sát thương gây ra (gồm cả overkill) cho kỹ năng đang thực thi.
  private recordSkillDamage(damage: number): void {
    const skillId = this.ctx.activeSkillId;
    if (!skillId || damage <= 0) return;
    const totals = this.ctx.skillDamageTotals;
    totals.set(skillId, (totals.get(skillId) ?? 0) + damage);
  }
}
