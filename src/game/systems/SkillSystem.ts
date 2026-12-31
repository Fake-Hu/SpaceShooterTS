import { GAME_CONFIG } from "../../config";
import { SHIPS } from "../../data/ships";
import { SKILL_IDS, SKILL_SPECS } from "../../data/skills";
import type { SkillId } from "../../types";
import { resolveSkillStats, type ResolvedSkillStats } from "../formulas";
import type { GameContext } from "./GameContext";
import { ArcaneBeamSkill } from "./skills/arcaneBeam";
import { ArtillerySupportSkill } from "./skills/artillerySupport";
import { CelestialBodySkill } from "./skills/celestialBody";
import { ElectricShockSkill } from "./skills/electricShock";
import { EmFieldSkill } from "./skills/emField";
import { EnergyBoltSkill } from "./skills/energyBolt";
import { EnergyOrbSkill } from "./skills/energyOrb";
import { FireBombSkill } from "./skills/fireBomb";
import { FlashShockSkill } from "./skills/flashShock";
import { HeatWaveSkill } from "./skills/heatWave";
import { MagneticWaveSkill } from "./skills/magneticWave";
import { OverclockSkill } from "./skills/overclock";
import { SatelliteSkill } from "./skills/satellite";
import { ScorchFlameSkill } from "./skills/scorchFlame";
import { ShieldSkill } from "./skills/shield";
import { SniperShotSkill } from "./skills/sniperShot";
import type { SkillBehavior, SkillRuntime } from "./skills/types";
import { VoidRiftSkill } from "./skills/voidRift";
import { WingmanSkill } from "./skills/wingman";

const SKILL_FACTORIES: Record<SkillId, (rt: SkillRuntime) => SkillBehavior> = {
  energyBolt: (rt) => new EnergyBoltSkill(rt),
  wingman: (rt) => new WingmanSkill(rt),
  fireBomb: (rt) => new FireBombSkill(rt),
  energyOrb: (rt) => new EnergyOrbSkill(rt),
  electricShock: (rt) => new ElectricShockSkill(rt),
  sniperShot: (rt) => new SniperShotSkill(rt),
  artillerySupport: (rt) => new ArtillerySupportSkill(rt),
  flashShock: (rt) => new FlashShockSkill(rt),
  celestialBody: (rt) => new CelestialBodySkill(rt),
  heatWave: (rt) => new HeatWaveSkill(rt),
  scorchFlame: (rt) => new ScorchFlameSkill(rt),
  arcaneBeam: (rt) => new ArcaneBeamSkill(rt),
  satellite: (rt) => new SatelliteSkill(rt),
  emField: (rt) => new EmFieldSkill(rt),
  magneticWave: (rt) => new MagneticWaveSkill(rt),
  voidRift: (rt) => new VoidRiftSkill(rt),
  overclock: (rt) => new OverclockSkill(rt),
  shield: (rt) => new ShieldSkill(rt)
};

// GĐ5+: điều phối toàn bộ 18 kỹ năng. Giữ chỉ số đã tính (`resolveSkillStats`) của từng kỹ năng đang có,
// khởi tạo lười (lazy-init) pool hình ảnh chỉ khi người chơi thực sự sở hữu kỹ năng để giữ DisplayList gọn nhẹ,
// đếm hồi chiêu riêng theo `ctx.simTime` và gọi hành vi tương ứng trong `systems/skills/`.
export class SkillSystem {
  private readonly runtime: SkillRuntime;
  private readonly ctx: GameContext;
  private readonly behaviors: Partial<Record<SkillId, SkillBehavior>> = {};
  private readonly stats = new Map<SkillId, ResolvedSkillStats>();
  // Mốc simTime kỹ năng được thi triển lần tiếp theo; chưa có mục = thi triển ngay.
  private readonly nextFireAt = new Map<SkillId, number>();

  constructor(runtime: SkillRuntime) {
    this.runtime = runtime;
    this.ctx = runtime.ctx;
    this.refresh();
  }

  private getOrCreateBehavior(id: SkillId): SkillBehavior {
    let behavior = this.behaviors[id];
    if (!behavior) {
      behavior = SKILL_FACTORIES[id](this.runtime);
      this.behaviors[id] = behavior;
    }
    return behavior;
  }

  // Tính lại chỉ số mọi kỹ năng đang có (gọi sau khi chọn thẻ, khi buff/Dev thay đổi và khi bắt đầu/kết thúc ván).
  refresh(): void {
    const sharedCdrRaw = this.ctx.stats.getEffectiveSharedCdrRaw();
    const shipSkillId = SHIPS[this.ctx.selectedShip].skillId;
    this.stats.clear();
    for (const id of SKILL_IDS) {
      const owned = this.ctx.ownedSkills.get(id);
      const shipFactor = id === shipSkillId ? GAME_CONFIG.PLAYER.SHIP_SKILL_DAMAGE_FACTOR : 1;
      const resolved = owned
        ? resolveSkillStats(SKILL_SPECS[id], owned, sharedCdrRaw, shipFactor)
        : undefined;
      if (resolved) {
        this.stats.set(id, resolved);
        this.getOrCreateBehavior(id).onStatsChanged?.(resolved);
      } else {
        this.behaviors[id]?.onStatsChanged?.(undefined);
      }
    }
  }

  getResolvedStats(id: SkillId): ResolvedSkillStats | undefined {
    return this.stats.get(id);
  }

  // Gọi sau `CardSystem.reset()` để đọc đúng kỹ năng của ván mới (kể cả DEV_GRANT_SKILLS).
  reset(): void {
    this.nextFireAt.clear();
    this.ctx.activeSkillId = null;
    this.ctx.skillDamageTotals.clear();
    for (const id of SKILL_IDS) {
      this.behaviors[id]?.reset();
    }
    this.refresh();
  }

  // Gọi mỗi khung hình đang chơi (tự động bắn luôn bật).
  update(dtMs: number): void {
    const now = this.ctx.simTime;
    for (const id of SKILL_IDS) {
      const resolved = this.stats.get(id);
      if (!resolved) continue;
      const behavior = this.getOrCreateBehavior(id);

      this.ctx.activeSkillId = id;
      try {
        const wasBusy = behavior.isBusy?.() ?? false;
        behavior.update?.(dtMs, resolved);
        const isBusy = behavior.isBusy?.() ?? false;
        if (wasBusy && !isBusy) {
          const latest = this.stats.get(id) ?? resolved;
          this.nextFireAt.set(id, now + latest.cooldownMs);
        }

        if (isBusy) continue;

        const readyAt = this.nextFireAt.get(id) ?? 0;
        if (now < readyAt) continue;
        if (behavior.fire(resolved) && !(behavior.isBusy?.() ?? false)) {
          this.nextFireAt.set(id, now + resolved.cooldownMs);
        }
      } finally {
        this.ctx.activeSkillId = null;
      }
    }
  }
}
