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

// GĐ5+: điều phối toàn bộ 18 kỹ năng. Giữ chỉ số đã tính (`resolveSkillStats`) của từng kỹ năng đang có,
// đếm hồi chiêu riêng theo `ctx.simTime` và gọi hành vi tương ứng trong `systems/skills/`.
export class SkillSystem {
  private readonly ctx: GameContext;
  private readonly behaviors: Record<SkillId, SkillBehavior>;
  private readonly stats = new Map<SkillId, ResolvedSkillStats>();
  // Mốc simTime kỹ năng được thi triển lần tiếp theo; chưa có mục = thi triển ngay.
  private readonly nextFireAt = new Map<SkillId, number>();

  constructor(runtime: SkillRuntime) {
    this.ctx = runtime.ctx;
    this.behaviors = {
      energyBolt: new EnergyBoltSkill(runtime),
      wingman: new WingmanSkill(runtime),
      fireBomb: new FireBombSkill(runtime),
      energyOrb: new EnergyOrbSkill(runtime),
      electricShock: new ElectricShockSkill(runtime),
      sniperShot: new SniperShotSkill(runtime),
      artillerySupport: new ArtillerySupportSkill(runtime),
      flashShock: new FlashShockSkill(runtime),
      celestialBody: new CelestialBodySkill(runtime),
      heatWave: new HeatWaveSkill(runtime),
      scorchFlame: new ScorchFlameSkill(runtime),
      arcaneBeam: new ArcaneBeamSkill(runtime),
      satellite: new SatelliteSkill(runtime),
      emField: new EmFieldSkill(runtime),
      magneticWave: new MagneticWaveSkill(runtime),
      voidRift: new VoidRiftSkill(runtime),
      overclock: new OverclockSkill(runtime),
      shield: new ShieldSkill(runtime)
    };
    this.refresh();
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
      if (resolved) this.stats.set(id, resolved);
      this.behaviors[id].onStatsChanged?.(resolved);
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
      this.behaviors[id].reset();
    }
    this.refresh();
  }

  // Gọi mỗi khung hình đang chơi (tự động bắn luôn bật).
  update(dtMs: number): void {
    const now = this.ctx.simTime;
    for (const id of SKILL_IDS) {
      const resolved = this.stats.get(id);
      const behavior = this.behaviors[id];
      if (!resolved) continue;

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
