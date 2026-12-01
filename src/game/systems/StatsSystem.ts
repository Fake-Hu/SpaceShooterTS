import { GAME_CONFIG } from "../../config";
import type { PlayerStats } from "../../types";
import { calculateEffectiveAtk, clamp } from "../formulas";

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
// Chưa được nối vào GameScene (GĐ1 chỉ có công thức thuần); GĐ2 trở đi sẽ tạo và reset system này theo ván.
export class StatsSystem {
  readonly stats: PlayerStats = createBaseStats();

  reset(): void {
    Object.assign(this.stats, createBaseStats());
  }

  getEffectiveAtk(): number {
    return calculateEffectiveAtk(this.stats.baseAtk, this.stats.atkBonus);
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
