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
  private cdrBoostActive = false;
  private critBoostActive = false;
  private expBoostActive = false;
  private overclockDamageBonus = 0;
  private overclockAtkBonus = 0;
  private overclockCdrRaw = 0;
  // Lần rollDamage gần nhất có chí mạng không (để hiển thị số chí mạng mà không cấp phát object mỗi lần trúng).
  lastRollWasCrit = false;

  reset(): void {
    Object.assign(this.stats, createBaseStats());
    this.sharedCdrRaw = 0;
    this.atkBoostActive = false;
    this.cdrBoostActive = false;
    this.critBoostActive = false;
    this.expBoostActive = false;
    this.overclockDamageBonus = 0;
    this.overclockAtkBonus = 0;
    this.overclockCdrRaw = 0;
    this.lastRollWasCrit = false;
  }

  // Cập nhật buff từ kỹ năng Ép Xung. Trả về true nếu hồi chiêu chung thay đổi để SkillSystem refresh.
  setOverclockBoost(damageBonus: number, atkBonus: number, cdrRaw: number): boolean {
    const cdrChanged = this.overclockCdrRaw !== cdrRaw;
    this.overclockDamageBonus = damageBonus;
    this.overclockAtkBonus = atkBonus;
    this.overclockCdrRaw = cdrRaw;
    return cdrChanged;
  }

  setAtkBoostActive(active: boolean): boolean {
    if (this.atkBoostActive === active) return false;
    this.atkBoostActive = active;
    return true;
  }

  setCdrBoostActive(active: boolean): boolean {
    if (this.cdrBoostActive === active) return false;
    this.cdrBoostActive = active;
    return true;
  }

  setCritBoostActive(active: boolean): boolean {
    if (this.critBoostActive === active) return false;
    this.critBoostActive = active;
    return true;
  }

  setExpBoostActive(active: boolean): boolean {
    if (this.expBoostActive === active) return false;
    this.expBoostActive = active;
    return true;
  }

  getEffectiveAtkBonus(): number {
    return (
      this.stats.atkBonus +
      (this.atkBoostActive ? GAME_CONFIG.POWERUPS.ATK_BOOST_BONUS : 0) +
      this.overclockAtkBonus
    );
  }

  getEffectiveDamageBonus(): number {
    return this.stats.damageBonus + this.overclockDamageBonus;
  }

  getEffectiveSharedCdrRaw(): number {
    return (
      this.sharedCdrRaw +
      (this.cdrBoostActive ? GAME_CONFIG.POWERUPS.CDR_BOOST_RAW : 0) +
      this.overclockCdrRaw
    );
  }

  getEffectiveCritChance(): number {
    const bonus = this.critBoostActive ? GAME_CONFIG.POWERUPS.CRIT_BOOST_CHANCE : 0;
    return clamp(this.stats.critChance + bonus, 0, GAME_CONFIG.STATS.MAX_CRIT_CHANCE);
  }

  getEffectiveCritDamage(): number {
    return this.stats.critDamage + (this.critBoostActive ? GAME_CONFIG.POWERUPS.CRIT_BOOST_DAMAGE : 0);
  }

  getEffectiveAtk(): number {
    return calculateEffectiveAtk(this.stats.baseAtk, this.getEffectiveAtkBonus());
  }

  // Ở 2 cấp đầu nhận thêm +200% hiệu suất EXP; cộng thêm buff EXP từ power-up (không gồm biến ẩn EXP độ khó).
  getEffectiveExpEfficiency(playerLevel: number): number {
    return (
      this.stats.expEfficiency +
      (playerLevel <= GAME_CONFIG.EXP.EARLY_LEVELS_MAX ? GAME_CONFIG.EXP.EARLY_LEVELS_BONUS : 0) +
      (this.expBoostActive ? GAME_CONFIG.POWERUPS.EXP_BOOST_BONUS : 0)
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
      this.getEffectiveDamageBonus(),
      critMultiplier
    );
    return Math.max(1, Math.round(raw));
  }

  // `roll` thuộc [0, 1), do nơi gọi cấp (Math.random hoặc RNG của Phaser) để dễ test.
  // Trả về 1 + critDamage nếu chí mạng, ngược lại 1.
  rollCritMultiplier(roll: number): number {
    const chance = this.getEffectiveCritChance();
    return roll < chance ? 1 + this.getEffectiveCritDamage() : 1;
  }

  // Né thành công thì không nhận sát thương và quái không tự chết khi va chạm (§2 mục 6).
  rollDodge(roll: number): boolean {
    const chance = clamp(this.stats.dodgeChance, 0, GAME_CONFIG.STATS.MAX_DODGE_CHANCE);
    return roll < chance;
  }
}
