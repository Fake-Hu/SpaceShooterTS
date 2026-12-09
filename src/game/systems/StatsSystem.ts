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

// Giữ chỉ số thô của người chơi trong một ván (ROGUELITE_PLAN §3). Các nguồn (nâng cấp, Dev Mode)
// cộng thẳng vào `stats` và `sharedCdrRaw`; buff tạm từ Power-up tách riêng để tắt sạch khi hết hạn.
export class StatsSystem {
  readonly stats: PlayerStats = createBaseStats();
  // Điểm hồi chiêu thô X dùng chung cho mọi kỹ năng (Dev Mode + nguồn chung).
  sharedCdrRaw = 0;
  private atkBoostActive = false;
  // Lần rollDamage gần nhất có chí mạng không (để hiển thị số chí mạng mà không cấp phát object mỗi lần trúng).
  lastRollWasCrit = false;

  reset(): void {
    Object.assign(this.stats, createBaseStats());
    this.sharedCdrRaw = 0;
    this.atkBoostActive = false;
    this.lastRollWasCrit = false;
  }

  setAtkBoostActive(active: boolean): boolean {
    if (this.atkBoostActive === active) return false;
    this.atkBoostActive = active;
    return true;
  }

  isAtkBoostActive(): boolean {
    return this.atkBoostActive;
  }

  getEffectiveAtkBonus(): number {
    return this.stats.atkBonus + (this.atkBoostActive ? GAME_CONFIG.POWERUPS.ATK_BOOST_BONUS : 0);
  }

  getEffectiveSharedCdrRaw(): number {
    return (
      this.sharedCdrRaw + (this.atkBoostActive ? GAME_CONFIG.POWERUPS.ATK_BOOST_CDR_RAW : 0)
    );
  }

  getEffectiveAtk(): number {
    return calculateEffectiveAtk(this.stats.baseAtk, this.getEffectiveAtkBonus());
  }

  // Ở 4 cấp đầu nhận thêm +200% hiệu suất EXP (tổng ×3 EXP gốc) để qua các cấp đầu nhanh hơn.
  getEffectiveExpEfficiency(playerLevel: number): number {
    return (
      this.stats.expEfficiency +
      (playerLevel <= GAME_CONFIG.EXP.EARLY_LEVELS_MAX ? GAME_CONFIG.EXP.EARLY_LEVELS_BONUS : 0)
    );
  }

  // Phần Atk cộng thêm = Atk thực tế - Atk cơ bản (§3: hiện khi bấm vào Atk trong menu tạm dừng).
  getAddedAtk(): number {
    return this.getEffectiveAtk() - this.stats.baseAtk;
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
