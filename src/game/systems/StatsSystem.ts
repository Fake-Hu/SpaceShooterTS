import { GAME_CONFIG } from "../../config";
import type { PlayerStats } from "../../types";
import { calculateDamage, calculateEffectiveAtk, clamp } from "../formulas";

function createBaseStats(): PlayerStats {
  return {
    maxHp: GAME_CONFIG.PLAYER.MAX_HP,
    baseAtk: GAME_CONFIG.STATS.BASE_ATK,
    atkBonus: 0,
    damageBonus: 0,
    critChance: GAME_CONFIG.STATS.BASE_CRIT_CHANCE,
    critDamage: GAME_CONFIG.STATS.BASE_CRIT_DAMAGE,
    enemyHpReduction: 0,
    expEfficiency: 0,
    damageReduction: 0,
    dodgeChance: GAME_CONFIG.STATS.BASE_DODGE_CHANCE
  };
}

// Giữ chỉ số thô của người chơi trong một ván (ROGUELITE_PLAN §3). Các nguồn (nâng cấp, power-up, Dev Mode)
// cộng thẳng vào `stats`; trần chỉ được áp dụng khi tính (xem các hàm dưới và `formulas.ts`).
// Được tạo trong GameContext (`ctx.stats`) và reset mỗi ván bởi GameScene.startNewGame.
export class StatsSystem {
  readonly stats: PlayerStats = createBaseStats();
  // Lần rollDamage gần nhất có chí mạng không (để hiển thị số chí mạng mà không cấp phát object mỗi lần trúng).
  lastRollWasCrit = false;

  reset(): void {
    Object.assign(this.stats, createBaseStats());
    this.lastRollWasCrit = false;
  }

  getEffectiveAtk(): number {
    return calculateEffectiveAtk(this.stats.baseAtk, this.stats.atkBonus);
  }

  // Sát thương một lần trúng của kỹ năng có bội số thực tế `skillMultiplier` (§4). `critRoll` thuộc [0, 1).
  // Làm tròn Math.round, tối thiểu 1 (chủ dự án duyệt ở GĐ2).
  rollDamage(skillMultiplier: number, critRoll: number): number {
    const critMultiplier = this.rollCritMultiplier(critRoll);
    this.lastRollWasCrit = critMultiplier > 1;
    const raw = calculateDamage(
      skillMultiplier,
      this.getEffectiveAtk(),
      this.stats.damageBonus,
      critMultiplier
    );
    return Math.max(1, Math.round(raw));
  }

  // `roll` thuộc [0, 1), do nơi gọi cấp (Math.random hoặc RNG của Phaser) để dễ test.
  // Trả về 1 + critDamage nếu chí mạng, ngược lại 1.
  rollCritMultiplier(roll: number): number {
    const chance = clamp(this.stats.critChance, 0, GAME_CONFIG.STATS.MAX_CRIT_CHANCE);
    return roll < chance ? 1 + this.stats.critDamage : 1;
  }

  // Né thành công thì không nhận sát thương và quái không tự chết khi va chạm (§2 mục 6).
  rollDodge(roll: number): boolean {
    const chance = clamp(this.stats.dodgeChance, 0, GAME_CONFIG.STATS.MAX_DODGE_CHANCE);
    return roll < chance;
  }
}
