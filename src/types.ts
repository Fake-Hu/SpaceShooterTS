export interface MusicTrack {
  id: string;
  title: string;
  normalSrc: string;
  underscoreSrc: string;
}

// Hình dạng và bậc quái theo ROGUELITE_PLAN §6.
export type EnemyShape = "triangle" | "square" | "circle" | "paperPlane" | "rectangle";
export type EnemyTier = "normal" | "elite" | "super" | "boss";

// Pha hành vi của quái (§6.1): enter = quái nhắm trượt xuống hàng chờ phía trên, hover = Tròn bay lảng vảng,
// hold = Máy bay giấy đứng yên, telegraph = khựng báo hiệu (chỉ quái nhắm), dive = lao xuống (Tam giác, Vuông,
// Chữ nhật đi xuống ngay từ lúc xuất hiện), chase = Máy bay giấy bám đuổi người chơi, wall = Chữ nhật đứng chắn giữa map.
export type EnemyPhase = "enter" | "hover" | "hold" | "telegraph" | "dive" | "chase" | "wall";

// Đầu vào công thức HP quái (§6.2). Tỉ lệ dùng phân số: 0.1 = 10%.
export interface EnemyHpInput {
  shape: EnemyShape;
  tier: EnemyTier;
  minutesPlayed: number;
  playerLevel: number;
  bossesPassed: number;
  hpReduction: number;
  // ĐộKhóMàn, mặc định 1.
  stageDifficulty?: number;
  // ĐộKhóBoss (chỉ trong Boss Wave), mặc định 1.
  bossWaveDifficulty?: number;
  // Hệ số chế độ Vô tận (§6.2), mặc định 1.
  endlessMultiplier?: number;
}

// Chỉ số của người chơi (§3). Tỉ lệ dùng phân số: 0.05 = 5%. Giá trị thô, trần áp dụng khi tính.
export interface PlayerStats {
  maxHp: number;
  baseAtk: number;
  // %tăng Atk
  atkBonus: number;
  // %tăng sát thương chung
  damageBonus: number;
  critChance: number;
  // 0.5 nghĩa là sát thương chí mạng = ×(1 + 0.5)
  critDamage: number;
  enemyHpReduction: number;
  expEfficiency: number;
  damageReduction: number;
  dodgeChance: number;
}

export type GameState = "start" | "playing" | "paused" | "gameover" | "victory";
export type StageId = "galaxy_sea" | "drifting_starlight";
export type GameMode = "normal" | "endless";

export interface StageSpec {
  id: StageId;
  name: string;
  subtitle: string;
  desc: string;
  difficulty: number;
  durationMs: number;
  bossIntervalMs: number;
}

export interface StageRecord {
  cleared: boolean;
  bestTimeMs: number;
  bestKills: number;
  bestLevel: number;
  bestEndlessCycle: number;
}

export type ScreenState =
  | "start"
  | "stageSelect"
  | "guide"
  | "achievements"
  | "playing"
  | "paused"
  | "levelUp"
  | "settings"
  | "devTools"
  | "gameover"
  | "victory"
  | "music"
  | "shipList"
  | "changelog";

export type ShipId =
  | "vanguard"
  | "carrier"
  | "inferno"
  | "prism"
  | "volt"
  | "railgun"
  | "bomber"
  | "lumina";

export type PowerUpKind =
  | "heal"
  | "cdrBoost"
  | "atkBoost"
  | "critBoost"
  | "expBoost"
  | "invincible";

// GĐ4 (ROGUELITE_PLAN §8, §9): Hạt EXP, cấp độ và khung thẻ kỹ năng.
export type ExpOrbSize = "small" | "medium" | "large";

export type SkillId =
  | "energyBolt"
  | "wingman"
  | "fireBomb"
  | "energyOrb"
  | "electricShock"
  | "sniperShot"
  | "artillerySupport"
  | "flashShock"
  | "celestialBody"
  | "heatWave"
  | "scorchFlame"
  | "arcaneBeam"
  | "satellite"
  | "emField"
  | "magneticWave"
  | "voidRift"
  | "overclock"
  | "shield";

export type PassiveSkillId =
  | "attack_up"
  | "crit_chance_up"
  | "max_hp_up"
  | "crit_damage_up"
  | "dodge_up"
  | "cooldown_reduction";

export interface PassiveSkillSpec {
  id: PassiveSkillId;
  name: string;
  desc: string;
  maxLevel: number;
  perLevelText: string;
}

export type OverlevelPassiveId =
  | "ol_attack_up"
  | "ol_crit_chance_up"
  | "ol_max_hp_up"
  | "ol_crit_damage_up"
  | "ol_dodge_up"
  | "ol_cooldown_reduction";

export interface OverlevelPassiveSpec {
  id: OverlevelPassiveId;
  name: string;
  desc: string;
  maxLevel: number;
  perLevelText: string;
}

export interface ShipSpec {
  id: ShipId;
  name: string;
  role: string;
  desc: string;
  skillId: SkillId;
  accentColor: string;
  glowColor: string;
  hullLight: string;
  hullDark: string;
  accentHex: number;
}

export type PendingCardMode = "cards" | "attributes" | "dual";

// Hiệu ứng số của một nâng cấp kỹ năng (GĐ5, docs/SKILLS.md "Quy ước đọc"). Tỉ lệ dùng phân số: 0.5 = +50%.
// Muốn thêm loại hiệu ứng mới (ví dụ thời lượng) thì thêm trường ở đây và đọc nó trong `resolveSkillStats`.
export interface SkillEffect {
  // Cộng vào `damageBonus` của kỹ năng ("Sát thương +X%"; "Sát thương −X%" là số âm).
  damageBonus?: number;
  // Một thừa số duy nhất nhân vào bội số thực tế ("Sát thương xN lần", §2 mục 22).
  damageFactor?: number;
  // "Số lượng +N" và "Số lượng xN".
  quantityAdd?: number;
  quantityMul?: number;
  // Cộng vào điểm hồi chiêu thô X của kỹ năng ("Hồi chiêu −N%" là +X, luôn ≥ 0 và qua soft lock, §2 mục 5 & §5).
  cdrRaw?: number;
  // Cộng dồn vào hệ số làm chậm hồi chiêu ("Hồi chiêu +N%", vd +50% → 0.5), nhân (1 + tổng) tách riêng khỏi X (§2 mục 21).
  cooldownSlow?: number;
  // Chỉnh thẳng hồi chiêu gốc theo giây, không qua X ("Hồi chiêu gốc −0.075s" là -0.075).
  cooldownAddSec?: number;
  // Cộng % vào hệ số riêng của kích cỡ, phạm vi nổ, tốc độ bay.
  sizeBonus?: number;
  rangeBonus?: number;
  speedBonus?: number;
  // Chỉnh thẳng thời lượng hiệu ứng theo giây ("Thời lượng +0.5s" là 0.5).
  durationAddSec?: number;
  // Cộng % vào hệ số thời lượng hiệu ứng ("Thời lượng +25%" là 0.25).
  durationBonus?: number;
}

type SkillAttrTone = "mechanic" | "buff" | "debuff";

export interface SkillAttrDetailLine {
  text: string;
  tone: SkillAttrTone;
}

export interface SkillAttrOption {
  id: string;
  name: string;
  desc: string;
  lines?: readonly SkillAttrDetailLine[];
  effect?: SkillEffect;
}

export interface SkillLevelChoice {
  kind: "upgrade" | "new" | "milestone" | "dualChoice" | "passive";
  skillId?: SkillId;
  passiveId?: PassiveSkillId;
  overlevelPassiveId?: OverlevelPassiveId;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  nextLevel: number;
  isMilestone: boolean;
  isPassive?: boolean;
  isOverlevel?: boolean;
  dualOptions?: readonly SkillAttrOption[];
  attrChoices?: readonly SkillAttrOption[];
}

export interface OwnedSkillState {
  level: number;
  chosenAttrs: Record<number, string>;
  dualPicks: Record<number, number>;
}

export interface DevSkillGrant {
  id: SkillId;
  level: number;
  chosenAttrs?: Record<number, string>;
  dualPicks?: Record<number, number>;
}

// GĐ3 (ROGUELITE_PLAN §7): Spawner 3 tầng (Túi ngẫu nhiên, Format Wave, Boss Wave).
export interface EnemyBagEntry {
  shape: EnemyShape;
  tier: EnemyTier;
  count: number;
}

export interface EnemyBagStage {
  id: string;
  label: string;
  // Mốc đồng hồ trận (ms) bắt đầu áp dụng bộ quái này.
  fromMs: number;
  entries: readonly EnemyBagEntry[];
}

export type FormationKind = "line" | "vee" | "column" | "ring";

export interface FormationOffset {
  dx: number;
  dy: number;
}

export interface FormatWaveSpec {
  id: string;
  kind: FormationKind;
  shape: EnemyShape;
  tier: EnemyTier;
  count: number;
  spacingX: number;
  spacingY: number;
  offsets: readonly FormationOffset[];
}

export interface BossWaveSpec {
  bossIndex: number;
  triggerAtMs: number;
  guardCount: number;
  guardShapes: readonly EnemyShape[];
  guardTier: EnemyTier;
  bossWaveDifficulty: number;
  isFinal: boolean;
}

export interface AchievementStats {
  kills: number;
  bosses: number;
  powerups: number;
  games: number;
  dodges: number;
  milestones: number;
  victories: number;
}

export interface AchievementRunState {
  level: number;
  runClockMs: number;
  menuIdleMs: number;
  hit: boolean;
  bossKilled: boolean;
  victory: boolean;
}

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  desc: string;
  test: (stats: AchievementStats, run: AchievementRunState) => boolean;
}

export type RawStatField = keyof PlayerStats | "sharedCdrRaw";

export interface OwnedSkillSummary {
  id: SkillId;
  name: string;
  level: number;
  maxLevel: number;
  damageMultiplier: number;
  quantity: number;
  cooldownSec: number;
  totalDamage: number;
  utilityMeta?: string;
  chosenAttrNames: string[];
  dualPickLabels: string[];
}

export interface RunSnapshot {
  selectedShip: ShipId;
  stageId: StageId;
  gameMode: GameMode;
  endlessCycle: number;
  runClockMs: number;
  runKills: number;
  bossCount: number;
  playerLevel: number;
  levelUpQueue: number;
  playerHp: number;
  playerMaxHp: number;
  stats: PlayerStats;
  effectiveExpEfficiency: number;
  effectiveAtk: number;
  addedAtk: number;
  effectiveDamageBonus: number;
  effectiveCritChance: number;
  effectiveCritDamage: number;
  atkBoostRemainingSec: number;
  cdrBoostRemainingSec: number;
  critBoostRemainingSec: number;
  expBoostRemainingSec: number;
  invincibleRemainingSec: number;
  overclockRemainingSec: number;
  overclockDamageBonus: number;
  shieldLayers: number;
  shieldMaxLayers: number;
  barrierRemainingSec: number;
  sharedCdrRaw: number;
  effectiveSharedCdrRaw: number;
  devGodMode: boolean;
  devNoLevelUp: boolean;
  totalSkillDamage: number;
  skills: OwnedSkillSummary[];
  passives: Array<{
    id: PassiveSkillId;
    name: string;
    level: number;
    maxLevel: number;
    desc: string;
  }>;
  overlevelPassives: Array<{
    id: OverlevelPassiveId;
    name: string;
    level: number;
    maxLevel: number;
    desc: string;
  }>;
}
