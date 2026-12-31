import { GAME_CONFIG } from "../config";
import type { SkillLevelDef, SkillSpec } from "../data/skills";
import type {
  EnemyBagEntry,
  EnemyBagStage,
  EnemyHpInput,
  EnemyShape,
  EnemyTier,
  FormationKind,
  FormationOffset,
  OwnedSkillState,
  SkillEffect,
  StageId
} from "../types";

// ===== GĐ1: công thức thuần theo ROGUELITE_PLAN. Tỉ lệ dùng phân số (0.1 = 10%). =====

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Atk thực tế = Atk cơ bản × (1 + %tăng Atk) (§4).
export function calculateEffectiveAtk(baseAtk: number, atkBonus: number): number {
  return baseAtk * (1 + atkBonus);
}

const NO_FACTORS: readonly number[] = [];

// Bội số thực tế = Bội số gốc × (1 + upgradeDamageBonus) × (1 + attrDamageBonus) × mọi thừa số "xN lần".
// Mỗi "xN lần" là một thừa số duy nhất trong `factors`; dạng "×k mỗi số lượng" phải do nơi gọi đổi
// thành 1 + (k - 1) * n trước khi truyền vào.
export function calculateSkillMultiplier(
  baseMultiplier: number,
  upgradeDamageBonus: number,
  factors: readonly number[] = NO_FACTORS,
  attrDamageBonus = 0
): number {
  let result =
    baseMultiplier *
    Math.max(0, 1 + upgradeDamageBonus) *
    Math.max(0, 1 + attrDamageBonus);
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

// §5, §2 mục 21: Cooldown thực tế = Cooldown gốc × (1 − CDR_thực(X)) × (1 + tổng làm chậm).
// X dương qua soft lock; phần làm chậm tách riêng nên không triệt tiêu X dương và không qua soft lock.
export function calculateCooldown(
  baseCooldown: number,
  rawX: number,
  cooldownSlow = 0
): number {
  const cdrMul = 1 - cdrFromRaw(rawX);
  const slowMul = 1 + Math.max(0, cooldownSlow);
  return baseCooldown * cdrMul * slowMul;
}

// ===== GĐ5: chỉ số thực tế của một kỹ năng đang có (docs/SKILLS.md "Quy ước đọc"). =====

export interface ResolvedSkillStats {
  // Bội số thực tế (§4): bội số gốc × (1 + damageBonus) × mọi thừa số xN. Chưa nhân Atk, chí mạng.
  damageMultiplier: number;
  quantity: number;
  // Hồi chiêu thực tế (ms) sau soft lock (§5); có thể bằng 0 nếu hồi chiêu gốc bị chỉnh xuống ≤0.
  cooldownMs: number;
  sizeMul: number;
  rangeMul: number;
  speedMul: number;
  durationMul: number;
  durationAddSec: number;
  // Id các thuộc tính (thẻ mốc) đã chọn, để hành vi kỹ năng rẽ nhánh.
  attrs: ReadonlySet<string>;
}

interface SkillEffectTotals {
  upgradeDamageBonus: number;
  attrDamageBonus: number;
  factors: number[];
  quantityAdd: number;
  quantityMul: number;
  cdrRaw: number;
  cooldownSlow: number;
  cooldownAddSec: number;
  sizeBonus: number;
  rangeBonus: number;
  speedBonus: number;
  durationBonus: number;
  durationAddSec: number;
}

function addSkillEffect(
  totals: SkillEffectTotals,
  effect: SkillEffect | undefined,
  isAttribute = false
): void {
  if (!effect) return;
  if (isAttribute) {
    totals.attrDamageBonus += effect.damageBonus ?? 0;
  } else {
    totals.upgradeDamageBonus += effect.damageBonus ?? 0;
  }
  if (effect.damageFactor !== undefined) totals.factors.push(effect.damageFactor);
  totals.quantityAdd += effect.quantityAdd ?? 0;
  totals.quantityMul *= effect.quantityMul ?? 1;
  totals.cdrRaw += effect.cdrRaw ?? 0;
  totals.cooldownSlow += effect.cooldownSlow ?? 0;
  totals.cooldownAddSec += effect.cooldownAddSec ?? 0;
  totals.sizeBonus += effect.sizeBonus ?? 0;
  totals.rangeBonus += effect.rangeBonus ?? 0;
  totals.speedBonus += effect.speedBonus ?? 0;
  totals.durationBonus += effect.durationBonus ?? 0;
  totals.durationAddSec += effect.durationAddSec ?? 0;
}

// Gom hiệu ứng từ Lv2 đến `state.level` (mỗi cấp: hiệu ứng cấp + thuộc tính đã chọn + lựa chọn 1/2 đã chọn). Cấp
// mới đạt mà chưa chọn thuộc tính thì chưa có hiệu ứng phần đó. Sát thương nâng cấp và sát thương thuộc tính tách
// riêng: gốc × (1 + upgradeDamageBonus) × (1 + attrDamageBonus) × tích các "xN". Chỉ gọi khi đổi kỹ năng.
export function resolveSkillStats(
  spec: SkillSpec,
  state: OwnedSkillState,
  extraCdrRaw = 0,
  extraDamageFactor = 1
): ResolvedSkillStats {
  const totals: SkillEffectTotals = {
    upgradeDamageBonus: 0,
    attrDamageBonus: 0,
    factors: extraDamageFactor !== 1 ? [extraDamageFactor] : [],
    quantityAdd: 0,
    quantityMul: 1,
    cdrRaw: extraCdrRaw,
    cooldownSlow: 0,
    cooldownAddSec: 0,
    sizeBonus: 0,
    rangeBonus: 0,
    speedBonus: 0,
    durationBonus: 0,
    durationAddSec: 0
  };
  const attrs = new Set<string>();

  for (let level = 2; level <= state.level; level++) {
    const def: SkillLevelDef | undefined = spec.levels[level];
    addSkillEffect(totals, def?.effect, false);

    const attrId: string | undefined = state.chosenAttrs[level];
    if (attrId !== undefined) {
      attrs.add(attrId);
      addSkillEffect(
        totals,
        def?.milestoneAttrs?.find((option) => option.id === attrId)?.effect,
        true
      );
    }

    const dualPick: number | undefined = state.dualPicks[level];
    if (dualPick !== undefined) addSkillEffect(totals, def?.dualOptions?.[dualPick]?.effect, false);
  }

  let quantity = Math.max(
    1,
    Math.round((spec.baseQuantity + totals.quantityAdd) * totals.quantityMul)
  );
  let sizeMul = Math.max(0.1, 1 + totals.sizeBonus);
  if (spec.id === "artillerySupport" && attrs.has("napalmBomb")) {
    totals.factors.push(1 + GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT.NAPALM_DAMAGE_PER_QTY * quantity);
  }
  if (spec.id === "heatWave" && attrs.has("solarWind")) {
    totals.factors.push(1 + GAME_CONFIG.SKILLS.HEAT_WAVE.SOLAR_WIND_DAMAGE_PER_QTY * quantity);
  }
  if (spec.id === "scorchFlame" && attrs.has("ragingFire")) {
    const fixedQty = GAME_CONFIG.SKILLS.SCORCH_FLAME.RAGING_FIXED_QTY;
    const overflow = Math.max(0, quantity - fixedQty);
    quantity = fixedQty;
    if (overflow > 0) {
      sizeMul *= 1 + GAME_CONFIG.SKILLS.SCORCH_FLAME.RAGING_SIZE_PER_OVERFLOW * overflow;
    }
  }
  if (spec.id === "satellite" && attrs.has("nova")) {
    const novaFactor = 1 + GAME_CONFIG.SKILLS.SATELLITE.NOVA_PER_QTY * quantity;
    totals.factors.push(novaFactor);
    sizeMul *= novaFactor;
  }
  if (spec.id === "voidRift" && attrs.has("fracture")) {
    sizeMul *= 1 + GAME_CONFIG.SKILLS.VOID_RIFT.FRACTURE_SIZE_PER_QTY * quantity;
  }
  const legionReductionSec =
    spec.id === "wingman" && attrs.has("legion")
      ? quantity * GAME_CONFIG.SKILLS.WINGMAN.LEGION_COOLDOWN_REDUCTION_PER_QTY_SEC
      : 0;
  const baseCooldownSec = Math.max(
    0,
    spec.baseCooldownSec + totals.cooldownAddSec - legionReductionSec
  );
  return {
    damageMultiplier: calculateSkillMultiplier(
      spec.baseDamageMul,
      totals.upgradeDamageBonus,
      totals.factors,
      totals.attrDamageBonus
    ),
    quantity,
    cooldownMs: calculateCooldown(baseCooldownSec, totals.cdrRaw, totals.cooldownSlow) * 1000,
    sizeMul,
    rangeMul: Math.max(0.1, 1 + totals.rangeBonus),
    speedMul: Math.max(0.1, 1 + totals.speedBonus),
    durationMul: Math.max(0.1, 1 + totals.durationBonus),
    durationAddSec: totals.durationAddSec,
    attrs
  };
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

// §8.2, §2 mục 8: cộng `gain` EXP vào (level, exp); có thể lên nhiều cấp một lần, EXP dư sang thanh mới.
// Chạm `levelCap` thì ngừng lên cấp và EXP về 0 (thanh EXP không tiếp tục). `gain` không hợp lệ (<= 0, NaN) thì giữ nguyên.
export function applyExpGain(
  level: number,
  exp: number,
  gain: number,
  levelCap: number
): { level: number; exp: number; levelsGained: number } {
  let lv = Math.max(1, Math.floor(level));
  let current = Math.max(0, exp);
  if (lv >= levelCap) return { level: lv, exp: 0, levelsGained: 0 };
  if (Number.isFinite(gain) && gain > 0) current += gain;
  let levelsGained = 0;
  while (lv < levelCap) {
    const need = expToNextLevel(lv);
    if (current < need) break;
    current -= need;
    lv++;
    levelsGained++;
  }
  return { level: lv, exp: lv >= levelCap ? 0 : current, levelsGained };
}

// §6.2, §6.3: Trong 10s đầu ĐộKhóTrongTrận luôn là 0,5; sau đó = 1 + 0,2 × số Boss đã qua.
export function calculateRunDifficulty(
  bossesPassed: number,
  runClockMs = GAME_CONFIG.RUN_DIFFICULTY.EARLY_DURATION_MS
): number {
  const cfg = GAME_CONFIG.RUN_DIFFICULTY;
  const elapsedMs = Number.isFinite(runClockMs) ? Math.max(0, runClockMs) : cfg.EARLY_DURATION_MS;
  if (elapsedMs < cfg.EARLY_DURATION_MS) return cfg.EARLY_MULTIPLIER;
  return 1 + cfg.PER_BOSS_PASSED * Math.max(0, bossesPassed);
}

// §6.2: Chu kỳ Vô tận (0 cho 0..2 Boss đã qua; 1 cho 3..5; 2 cho 6..8...).
export function calculateEndlessCycle(bossesPassed: number): number {
  return Math.floor(Math.max(0, bossesPassed) / 3);
}

// §6.2: Hệ số HP chế độ Vô tận: chu kỳ 1 ×2 (×3 ở Boss Wave); chu kỳ 2 ×4 (×6); chu kỳ 3 ×6 (×9)...
export function calculateEndlessMultiplier(bossesPassed: number, isBossWave: boolean): number {
  const cycle = calculateEndlessCycle(bossesPassed);
  return cycle === 0 ? 1 : cycle * (isBossWave ? 3 : 2);
}

// §6.2: HP quái & Boss (công thức chính thức, không nhân hệ số Endless). Boss dùng BOSS_BASE_HP (6000) và không nhân bậc.
// Độ khó màn trong HP: 0,8 + ĐộKhóMàn / 5.
// Thời gian: 0,25 × (0,9 + ĐộKhóMàn / 10) × Số phút + (1,11 + ĐộKhóMàn / 50) ^ Số phút.
// Level: 1 + (0,03 + ĐộKhóMàn / 100) × min(Lv, 100).
export function calculateEnemyHp(input: EnemyHpInput): number {
  const cfg = GAME_CONFIG.ENEMY_HP;
  const minutes = Math.max(0, input.minutesPlayed);
  const runClockMs = minutes * cfg.MS_PER_MINUTE;
  const stageDifficulty = input.stageDifficulty ?? 1;
  const baseHp = input.tier === "boss" ? cfg.BOSS_BASE_HP : cfg.BASE_HP[input.shape];
  const stageHpMultiplier =
    cfg.STAGE_DIFFICULTY_BASE + stageDifficulty / cfg.STAGE_DIFFICULTY_DIVISOR;
  const timeLinearRate =
    cfg.TIME_LINEAR_COEFF *
    (cfg.TIME_LINEAR_STAGE_BASE + stageDifficulty / cfg.TIME_LINEAR_STAGE_DIVISOR);
  const timeGrowthBase = cfg.TIME_GROWTH_BASE + stageDifficulty / cfg.TIME_GROWTH_STAGE_DIVISOR;
  const timeFactor = timeLinearRate * minutes + Math.pow(timeGrowthBase, minutes);
  const levelStep = cfg.LEVEL_STEP_BASE + stageDifficulty / cfg.LEVEL_STEP_STAGE_DIVISOR;
  const levelFactor = 1 + levelStep * clamp(input.playerLevel, 0, cfg.LEVEL_SCALE_CAP);
  const reductionFactor = 1 - clamp(input.hpReduction, 0, cfg.MAX_REDUCTION);
  const tierMultiplier = input.tier === "boss" ? 1 : cfg.TIER_MUL[input.tier];
  const hp =
    baseHp *
    tierMultiplier *
    stageHpMultiplier *
    timeFactor *
    levelFactor *
    calculateRunDifficulty(input.bossesPassed, runClockMs) *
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
  playerMaxHp: number,
  baseDamage = GAME_CONFIG.ENEMY_DAMAGE.BASE,
  runClockMs = GAME_CONFIG.RUN_DIFFICULTY.EARLY_DURATION_MS
): number {
  const cfg = GAME_CONFIG.ENEMY_DAMAGE;
  const reduction = clamp(damageReduction, 0, GAME_CONFIG.STATS.MAX_DAMAGE_REDUCTION);
  const raw =
    baseDamage *
    calculateRunDifficulty(bossesPassed, runClockMs) *
    enemyDamageMul *
    (isBossWaveCollision ? cfg.BOSS_WAVE_COLLISION_MUL : 1) *
    (1 - reduction);
  const cap = Math.max(1, Math.floor(playerMaxHp * cfg.MAX_HP_RATIO_PER_HIT));
  return Math.min(cap, Math.max(1, Math.round(raw)));
}

// §6.1: hệ số tốc độ sau `misses` lần trật. Cộng tuyến tính (không nhân lũy tiến), trần `cap` lần tốc độ gốc.
// Hiện tại: quái nhắm perMiss 0.25 trần 1.5 (chạm trần ở lần 2); quái không nhắm perMiss 0.05 trần 1.25 (chạm trần ở lần 5).
export function calculateEnemySpeedMultiplier(misses: number, perMiss: number, cap: number): number {
  return Math.min(cap, 1 + perMiss * Math.max(0, misses));
}

// GĐ2: chu kỳ sinh quái (ms) theo số quái đang sống. Bậc đầu tiên có MAX_ALIVE >= aliveCount quy định MS;
// đạt MAX_ALIVE của bậc cuối thì trả null (ngừng sinh).
export function calculateSpawnInterval(
  aliveCount: number,
  tiers: ReadonlyArray<{ MAX_ALIVE: number; MS: number }>
): number | null {
  if (tiers.length === 0 || aliveCount >= tiers[tiers.length - 1].MAX_ALIVE) return null;
  for (const tier of tiers) {
    if (aliveCount <= tier.MAX_ALIVE) return tier.MS;
  }
  return null;
}

// GĐ2: đoạn (px) mỗi trong hai quái bị đẩy ra khi cách nhau `distance` < `minDistance`. Bằng phần chồng * strength,
// tối đa maxStep; 0 nếu không chồng. Người gọi tự nhân strength/maxStep theo dtFactor.
export function calculateSeparationPush(
  distance: number,
  minDistance: number,
  strength: number,
  maxStep: number
): number {
  if (distance >= minDistance) return 0;
  return Math.min(maxStep, (minDistance - distance) * strength);
}

// Quay góc `current` về phía `target` (radian) tối đa `maxStep`, đi theo chiều ngắn nhất qua mốc ±PI.
// Dùng cho Máy bay giấy bám đuổi. Kết quả không được chuẩn hóa về [-PI, PI].
export function turnToward(current: number, target: number, maxStep: number): number {
  const twoPi = Math.PI * 2;
  let diff = (target - current) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  else if (diff < -Math.PI) diff += twoPi;
  return current + clamp(diff, -maxStep, maxStep);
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

// ===== GĐ3: hàm thuần cho đồng hồ trận và Spawner 3 tầng (§7). =====

// Định dạng đồng hồ trận (ms) thành chuỗi "MM:SS". Giá trị âm hoặc không hợp lệ -> "00:00".
export function formatRunClock(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function roundOffset(value: number): number {
  const rounded = Math.round(value);
  return rounded === 0 ? 0 : rounded;
}

// Tính danh sách offset (px) quanh tâm (0, 0) cho 4 kiểu đội hình Format Wave.
// Hàng ngang ("line"), chữ V hướng xuống ("vee"), cột dọc ("column"), vòng tròn ("ring").
export function getFormationOffsets(
  kind: FormationKind,
  count: number,
  spacingX: number,
  spacingY: number
): FormationOffset[] {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return [];

  const offsets: FormationOffset[] = [];
  if (kind === "line") {
    const center = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      offsets.push({ dx: roundOffset((i - center) * spacingX), dy: 0 });
    }
    return offsets;
  }

  if (kind === "column") {
    const center = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      offsets.push({ dx: 0, dy: roundOffset((i - center) * spacingY) });
    }
    return offsets;
  }

  if (kind === "vee") {
    const maxRank = Math.ceil((n - 1) / 2);
    const centerShiftY = (maxRank * spacingY) / 2;
    offsets.push({ dx: 0, dy: roundOffset(centerShiftY) });
    for (let i = 1; i < n; i++) {
      const rank = Math.ceil(i / 2);
      const side = i % 2 === 1 ? -1 : 1;
      offsets.push({
        dx: roundOffset(side * rank * spacingX),
        dy: roundOffset(centerShiftY - rank * spacingY)
      });
    }
    return offsets;
  }

  // "ring": chia đều góc quanh vòng tròn/ellipse, bắt đầu từ đỉnh (-PI/2).
  for (let i = 0; i < n; i++) {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    offsets.push({
      dx: roundOffset(Math.cos(angle) * spacingX),
      dy: roundOffset(Math.sin(angle) * spacingY)
    });
  }
  return offsets;
}

// Chọn bộ quái (Túi) đang hiệu lực tại mốc `runClockMs` (ms). `stages` cần sắp xếp theo `fromMs` tăng dần.
export function pickBagStage(
  runClockMs: number,
  stages: readonly EnemyBagStage[]
): EnemyBagStage | null {
  if (stages.length === 0) return null;
  const elapsed = Math.max(0, runClockMs);
  let chosen = stages[0];
  for (const stage of stages) {
    if (elapsed >= stage.fromMs) chosen = stage;
  }
  return chosen;
}

// Trải danh sách EnemyBagEntry thành mảng phẳng để Spawner xáo trộn / bốc dần.
export function expandBagEntries(
  entries: readonly EnemyBagEntry[]
): Array<{ shape: EnemyShape; tier: EnemyTier }> {
  const list: Array<{ shape: EnemyShape; tier: EnemyTier }> = [];
  for (const entry of entries) {
    const count = Math.max(0, Math.floor(entry.count));
    for (let i = 0; i < count; i++) {
      list.push({ shape: entry.shape, tier: entry.tier });
    }
  }
  return list;
}

// Chọn `count` bài nhạc không trùng nhau ngay khi vào trận (ưu tiên bài đầu khác `avoidFirstId` của ván trước nếu đủ bài).
export function pickRunTracks<T extends { id: string }>(
  tracks: readonly T[],
  count: number,
  avoidFirstId: string | null = null,
  rng: () => number = Math.random
): T[] {
  const pool = [...tracks];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const pickedCount = Math.min(Math.max(0, Math.floor(count)), pool.length);
  if (pickedCount > 0 && avoidFirstId && pool.length > 1 && pool[0].id === avoidFirstId) {
    const swapIdx = pool.length > pickedCount ? pickedCount : 1;
    const tmp = pool[0];
    pool[0] = pool[swapIdx];
    pool[swapIdx] = tmp;
  }
  return pool.slice(0, pickedCount);
}

// GĐ4 (§2 mục 7): Mỗi lần nâng cấp chỉ xuất hiện tối đa 1 phép bị động (trừ khi thiếu bài mới thêm vào).
export function canPickPassiveCard(
  passivesChosen: number,
  hasActiveSkillsAvailable: boolean,
  maxPassivesPerRoll = GAME_CONFIG.CARDS.MAX_PASSIVES_PER_ROLL
): boolean {
  if (!hasActiveSkillsAvailable) return true;
  return passivesChosen < maxPassivesPerRoll;
}

// GĐ4 (§2 mục 7): Chọn chỉ số theo trọng số dương (`roll` thuộc [0, 1)).
// Ví dụ weights = [3, 5, 3] (tổng 11) -> xác suất từng phần tử là 3/11, 5/11, 3/11.
export function pickWeightedIndex(weights: readonly number[], roll: number): number {
  if (weights.length === 0) return -1;
  let total = 0;
  let lastPositiveIndex = -1;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i];
    if (Number.isFinite(w) && w > 0) {
      total += w;
      lastPositiveIndex = i;
    }
  }
  const clampedRoll = Number.isFinite(roll) ? clamp(roll, 0, 1) : 0;
  if (total <= 0) {
    return Math.min(weights.length - 1, Math.floor(clampedRoll * weights.length));
  }
  const target = clampedRoll * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i];
    if (!Number.isFinite(w) || w <= 0) continue;
    acc += w;
    if (target < acc) return i;
  }
  return lastPositiveIndex;
}

export function isStageUnlocked(
  stageId: StageId,
  isStage1Cleared: boolean,
  devMode = false
): boolean {
  if (devMode || stageId === "galaxy_sea") return true;
  return isStage1Cleared;
}

/**
 * Tính thời lượng hiển thị của số sát thương theo Lv người chơi:
 * Cứ mỗi 2 Lv của người chơi sẽ khiến thời lượng tồn tại của các số hiển thị sát thương giảm 1% (tối đa 30%).
 */
export function calculateDamageNumberDuration(
  baseDurationMs: number,
  playerLevel: number,
  reductionPerTwoLevels = GAME_CONFIG.DAMAGE_NUMBER.LEVEL_REDUCTION_PER_TWO_LEVELS,
  maxReduction = GAME_CONFIG.DAMAGE_NUMBER.MAX_LEVEL_REDUCTION
): number {
  const lv = Math.max(1, Math.floor(playerLevel));
  const reduction = Math.min(maxReduction, Math.floor(lv / 2) * reductionPerTwoLevels);
  return Math.max(50, Math.round(baseDurationMs * (1 - reduction)));
}

export function getMaxTotalLevel(): number {
  return GAME_CONFIG.MAX_LEVEL + GAME_CONFIG.OVERLEVEL_MAX;
}

export function isOverlevel(level: number): boolean {
  return level > GAME_CONFIG.MAX_LEVEL;
}

export function formatPlayerLevel(level: number, isMax = false): string {
  const suffix = isMax ? " MAX" : "";
  if (level > GAME_CONFIG.MAX_LEVEL) {
    return `LV ${GAME_CONFIG.MAX_LEVEL} +${level - GAME_CONFIG.MAX_LEVEL}${suffix}`;
  }
  return `LV ${level}${suffix}`;
}

// Biến ẩn EXP độ khó: từ mốc 1.0, mỗi +0.5 độ khó tăng thêm +10% EXP nhận được.
export function calculateDifficultyExpBonus(stageDifficulty: number): number {
  const { DIFFICULTY_BASE, DIFFICULTY_STEP, DIFFICULTY_BONUS_PER_STEP } = GAME_CONFIG.EXP;
  if (!Number.isFinite(stageDifficulty) || stageDifficulty <= DIFFICULTY_BASE) return 0;
  return ((stageDifficulty - DIFFICULTY_BASE) / DIFFICULTY_STEP) * DIFFICULTY_BONUS_PER_STEP;
}

export function calculateExpGainAmount(
  baseAmount: number,
  expEfficiency: number,
  difficultyExpBonus: number
): number {
  return Math.max(1, Math.round(baseAmount * (1 + expEfficiency) * (1 + difficultyExpBonus)));
}

// Tính phần trăm Tăng sát thương thô từ kỹ năng Ép Xung (Lv1: +20%, Lv2-5: +4%/cấp, Quá Nhiệt: ×2).
export function calculateOverclockDamageBonus(state: OwnedSkillState): number {
  const cfg = GAME_CONFIG.SKILLS.OVERCLOCK;
  const upgrades = clamp(state.level - 1, 0, cfg.MAX_BONUS_UPGRADES);
  const base = cfg.BASE_DAMAGE_BONUS + upgrades * cfg.PER_LEVEL_DAMAGE_BONUS;
  return state.chosenAttrs[6] === "overheat" ? base * cfg.OVERHEAT_BONUS_MUL : base;
}

// Tính số lớp khiên tối đa và số lớp nạp mỗi chu kỳ theo thuộc tính Khiên.
export function calculateShieldLayerSpec(attrs: ReadonlySet<string>): {
  maxLayers: number;
  rechargeLayers: number;
} {
  const cfg = GAME_CONFIG.SKILLS.SHIELD;
  if (attrs.has("regenerate")) {
    return {
      maxLayers: cfg.BASE_MAX_LAYERS + cfg.REGEN_EXTRA_MAX_LAYERS,
      rechargeLayers: cfg.BASE_RECHARGE_LAYERS + cfg.REGEN_EXTRA_RECHARGE_LAYERS
    };
  }
  if (attrs.has("multiLayer")) {
    return {
      maxLayers: cfg.BASE_MAX_LAYERS + cfg.MULTI_LAYER_EXTRA_MAX_LAYERS,
      rechargeLayers: cfg.BASE_RECHARGE_LAYERS
    };
  }
  return {
    maxLayers: cfg.BASE_MAX_LAYERS,
    rechargeLayers: cfg.BASE_RECHARGE_LAYERS
  };
}

