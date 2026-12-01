import { GAME_CONFIG } from "../config";
import type { EnemyHpInput, EnemyType } from "../types";

export function calculateBossMaxHp(bossCount: number): number {
  const rawHp =
    GAME_CONFIG.BOSS.BASE_HP + (bossCount - 1) * GAME_CONFIG.BOSS.HP_PER_APPEARANCE;
  return Math.max(GAME_CONFIG.BOSS.MIN_HP, Math.round(rawHp));
}

export function calculateEnemyStats(type: EnemyType): {
  width: number;
  height: number;
  speedY: number;
  hp: number;
} {
  const spec = type === "zigzag" ? GAME_CONFIG.ENEMY.ZIGZAG : GAME_CONFIG.ENEMY.BASIC;
  return {
    width: spec.WIDTH,
    height: spec.HEIGHT,
    speedY: spec.SPEED_Y,
    hp: spec.HP
  };
}

// ===== GĐ1: công thức thuần theo ROGUELITE_PLAN. Tỉ lệ dùng phân số (0.1 = 10%). =====

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Atk thực tế = Atk cơ bản × (1 + %tăng Atk) (§4).
export function calculateEffectiveAtk(baseAtk: number, atkBonus: number): number {
  return baseAtk * (1 + atkBonus);
}

const NO_FACTORS: readonly number[] = [];

// Bội số thực tế = Bội số gốc × (1 + damageBonus) × mọi thừa số "xN lần" (§4, §2 mục 4 và 22).
// Mỗi "xN lần" là một thừa số duy nhất trong `factors`; dạng "×k mỗi số lượng" phải do nơi gọi đổi
// thành 1 + (k - 1) * n trước khi truyền vào.
export function calculateSkillMultiplier(
  baseMultiplier: number,
  damageBonus: number,
  factors: readonly number[] = NO_FACTORS
): number {
  let result = baseMultiplier * (1 + damageBonus);
  for (const factor of factors) result *= factor;
  return result;
}

// Sát thương = Bội số thực tế × Atk thực tế × (1 + %tăng sát thương) × hệ số chí mạng (1 nếu không chí mạng).
// Chưa làm tròn: nơi gọi quyết định (GĐ2).
export function calculateDamage(
  skillMultiplier: number,
  effectiveAtk: number,
  damageBonus: number,
  critMultiplier = 1
): number {
  return skillMultiplier * effectiveAtk * (1 + damageBonus) * critMultiplier;
}

// §5: đổi điểm hồi chiêu thô X (dương) sang CDR thực qua từng bậc 10% CDR, trần MAX_CDR.
// Mỗi bậc tốn BAND_SIZE / hiệu_suất điểm X; X dư ở bậc hiện tại được nhân hiệu suất của bậc đó.
export function cdrFromRaw(rawX: number): number {
  const { MAX_CDR, BAND_SIZE, BAND_EFFICIENCY } = GAME_CONFIG.COOLDOWN;
  if (rawX <= 0) return 0;
  let remaining = rawX;
  for (let i = 0; i < BAND_EFFICIENCY.length; i++) {
    const efficiency = BAND_EFFICIENCY[i];
    const bandCost = BAND_SIZE / efficiency;
    if (remaining <= bandCost) return Math.min(MAX_CDR, i * BAND_SIZE + remaining * efficiency);
    remaining -= bandCost;
  }
  return MAX_CDR;
}

// Hệ số nhân vào hồi chiêu gốc. X dương: qua soft lock. X âm (làm chậm, §2 mục 21): cộng thẳng,
// ví dụ X = -0.5 → ×1.5, X = -5 → ×6.
function cooldownMultiplier(rawX: number): number {
  return rawX >= 0 ? 1 - cdrFromRaw(rawX) : 1 - rawX;
}

export function calculateCooldown(baseCooldown: number, rawX: number): number {
  return baseCooldown * cooldownMultiplier(rawX);
}

// §8.2: EXP cần để lên từ `level` lên `level + 1`. Epsilon tránh floor() lệch do sai số số thực.
const EXP_QUAD_EPSILON = 1e-9;

export function expToNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  const stages = GAME_CONFIG.EXP.STAGES;
  let stage = stages[0];
  for (const candidate of stages) {
    if (lv >= candidate.FROM_LEVEL) stage = candidate;
  }
  const d = lv - stage.OFFSET;
  return stage.BASE + stage.LINEAR * d + Math.floor(stage.QUAD * d * d + EXP_QUAD_EPSILON);
}

// §6.2, §6.3: ĐộKhóTrongTrận = 1 + 0.25 × số Boss đã qua.
export function calculateRunDifficulty(bossesPassed: number): number {
  return 1 + GAME_CONFIG.RUN_DIFFICULTY.PER_BOSS_PASSED * Math.max(0, bossesPassed);
}

// §6.2: HP quái (chưa có hệ số Endless, làm ở giai đoạn sau cùng). Math.round, tối thiểu 1.
export function calculateEnemyHp(input: EnemyHpInput): number {
  const cfg = GAME_CONFIG.ENEMY_HP;
  const timeFactor = Math.pow(cfg.TIME_GROWTH_PER_MINUTE, Math.max(0, input.minutesPlayed));
  const levelFactor =
    1 + cfg.LEVEL_STEP * clamp(input.playerLevel, 0, cfg.LEVEL_SCALE_CAP);
  const reductionFactor = 1 - clamp(input.hpReduction, 0, cfg.MAX_REDUCTION);
  const hp =
    cfg.BASE_HP[input.shape] *
    cfg.GLOBAL_MUL *
    cfg.TIER_MUL[input.tier] *
    (input.stageDifficulty ?? 1) *
    timeFactor *
    levelFactor *
    calculateRunDifficulty(input.bossesPassed) *
    (input.bossWaveDifficulty ?? 1) *
    reductionFactor;
  return Math.max(1, Math.round(hp));
}

// §6.3: sát thương người chơi nhận mỗi đòn (chưa tính né: nếu né thì không gọi hàm này).
// Math.round, tối thiểu 1, chặn tối đa 49% HP tối đa cho một đòn.
export function calculateEnemyHitDamage(
  bossesPassed: number,
  enemyDamageMul: number,
  isBossWaveCollision: boolean,
  damageReduction: number,
  playerMaxHp: number
): number {
  const cfg = GAME_CONFIG.ENEMY_DAMAGE;
  const reduction = clamp(damageReduction, 0, GAME_CONFIG.STATS.MAX_DAMAGE_REDUCTION);
  const raw =
    cfg.BASE *
    calculateRunDifficulty(bossesPassed) *
    enemyDamageMul *
    (isBossWaveCollision ? cfg.BOSS_WAVE_COLLISION_MUL : 1) *
    (1 - reduction);
  const cap = Math.max(1, Math.floor(playerMaxHp * cfg.MAX_HP_RATIO_PER_HIT));
  return Math.min(cap, Math.max(1, Math.round(raw)));
}

// §4: rút gọn số hiển thị tối đa 4 ký tự, dấu phẩy thập phân: 850, 4k, 8,5k, 12k, 1M.
// Làm tròn xuống phần rút gọn (không hiển thị nhiều hơn giá trị thật). Trên 999T hiển thị "999T".
const COMPACT_SUFFIXES = ["k", "M", "B", "T"];

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const n = Math.round(value);
  if (n < 1000) return String(n);

  let divisor = 1000;
  let tier = 0;
  while (n >= divisor * 1000 && tier < COMPACT_SUFFIXES.length - 1) {
    divisor *= 1000;
    tier++;
  }
  const suffix = COMPACT_SUFFIXES[tier];
  const whole = Math.floor(n / divisor);
  if (whole >= 10) return `${Math.min(whole, 999)}${suffix}`;

  const tenth = Math.floor((n % divisor) / (divisor / 10));
  return tenth > 0 ? `${whole},${tenth}${suffix}` : `${whole}${suffix}`;
}
