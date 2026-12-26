import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_ARTILLERY_FIRE_ZONE_KEY,
  SKILL_ARTILLERY_MISSILE_KEY,
  SKILL_ARTILLERY_NAPALM_KEY,
  SKILL_ARTILLERY_RETICLE_KEY,
  SKILL_ZONE_WISP_KEY
} from "../../textures";
import { applyAoeDamage, collectNearestTargets, createTargetBuffer } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

interface ArtilleryStrikeSlot {
  active: boolean;
  reticleObj: Phaser.GameObjects.Image;
  missileObj: Phaser.GameObjects.Image;
  phase: "locking" | "falling";
  tx: number;
  ty: number;
  startY: number;
  y: number;
  elapsedMs: number;
  lockDelayMs: number;
  travelMs: number;
  blastRadius: number;
  damageMul: number;
  missileScale: number;
  color: number;
  isNapalm: boolean;
  isRapid: boolean;
  impactedOnSpawn: boolean;
}

const FIRE_ZONE_WISP_TINTS = [0xfde047, 0xfb923c, 0xef4444] as const;

interface FireZoneSlot {
  obj: Phaser.GameObjects.Image;
  wisps: Phaser.GameObjects.Image[];
  active: boolean;
  x: number;
  y: number;
  radius: number;
  baseScale: number;
  wispBaseScale: number;
  seed: number;
  pulseMs: number;
  elapsedMs: number;
  durationMs: number;
  tickLeftMs: number;
  tickDamageMul: number;
}

interface PendingArtilleryAction {
  active: boolean;
  delayLeftMs: number;
  damageMul: number;
  sizeMul: number;
  isRapid: boolean;
}

// Pháo Yểm Trợ (Lv1–7): khóa kẻ địch ngẫu nhiên (0,5s) rồi gọi tên lửa từ không gian giáng xuống nổ AoE.
// Hỗ trợ Pháo Thần Tốc (rơi tức thì + vùng lửa 3s 25% ST/giây), Mưa Tên Lửa (chuỗi ×3) và Bom Nalpal (hợp 1 quả).
export class ArtillerySupportSkill implements SkillBehavior {
  private readonly trailGraphics: Phaser.GameObjects.Graphics;
  private readonly strikes: ArtilleryStrikeSlot[] = [];
  private readonly fireZones: FireZoneSlot[] = [];
  private readonly pendingChain: PendingArtilleryAction[] = [];
  private readonly targets = createTargetBuffer();
  private hasDrawnTrails = false;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    this.trailGraphics = rt.scene.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD);

    for (let i = 0; i < cfg.POOL_SIZE; i++) {
      const reticleObj = rt.scene.add
        .image(0, 0, SKILL_ARTILLERY_RETICLE_KEY)
        .setDepth(4)
        .setBlendMode("ADD")
        .setVisible(false);
      const missileObj = rt.scene.add
        .image(0, 0, SKILL_ARTILLERY_MISSILE_KEY)
        .setDepth(9)
        .setBlendMode("ADD")
        .setVisible(false);
      this.strikes.push({
        active: false,
        reticleObj,
        missileObj,
        phase: "locking",
        tx: 0,
        ty: 0,
        startY: 0,
        y: 0,
        elapsedMs: 0,
        lockDelayMs: cfg.LOCK_DELAY_MS,
        travelMs: cfg.DROP_TRAVEL_MS,
        blastRadius: cfg.EXPLOSION_RADIUS_PX,
        damageMul: 1,
        missileScale: 1,
        color: cfg.BASE_COLOR,
        isNapalm: false,
        isRapid: false,
        impactedOnSpawn: false
      });
    }

    for (let i = 0; i < cfg.FIRE_ZONE_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_ARTILLERY_FIRE_ZONE_KEY)
        .setDepth(3)
        .setBlendMode("ADD")
        .setVisible(false);
      const wisps: Phaser.GameObjects.Image[] = [];
      for (let w = 0; w < FIRE_ZONE_WISP_TINTS.length; w++) {
        wisps.push(
          rt.scene.add
            .image(0, 0, SKILL_ZONE_WISP_KEY)
            .setDepth(3)
            .setBlendMode("ADD")
            .setTint(FIRE_ZONE_WISP_TINTS[w])
            .setVisible(false)
        );
      }
      this.fireZones.push({
        obj,
        wisps,
        active: false,
        x: 0,
        y: 0,
        radius: cfg.EXPLOSION_RADIUS_PX,
        baseScale: 1,
        wispBaseScale: 1,
        seed: 0,
        pulseMs: 0,
        elapsedMs: 0,
        durationMs: cfg.FIRE_ZONE_DURATION_MS,
        tickLeftMs: cfg.FIRE_ZONE_TICK_MS,
        tickDamageMul: 1
      });
    }

    for (let i = 0; i < cfg.PENDING_CHAIN_POOL_SIZE; i++) {
      this.pendingChain.push({
        active: false,
        delayLeftMs: 0,
        damageMul: 1,
        sizeMul: 1,
        isRapid: false
      });
    }
  }

  isBusy(): boolean {
    for (const item of this.pendingChain) {
      if (item.active) return true;
    }
    return false;
  }

  reset(): void {
    for (const strike of this.strikes) {
      strike.active = false;
      strike.reticleObj.setVisible(false);
      strike.missileObj.setVisible(false);
    }
    for (const zone of this.fireZones) {
      zone.active = false;
      zone.pulseMs = 0;
      zone.obj.setVisible(false);
      for (const wisp of zone.wisps) {
        wisp.setVisible(false);
      }
    }
    for (const item of this.pendingChain) {
      item.active = false;
    }
    if (this.hasDrawnTrails) {
      this.trailGraphics.clear();
      this.hasDrawnTrails = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const count = collectNearestTargets(this.rt, w / 2, h / 2, this.targets);
    if (count === 0) return false;

    const isRapid = stats.attrs.has("rapidArtillery");
    const isRain = stats.attrs.has("missileRain");
    const isNapalm = stats.attrs.has("napalmBomb");

    if (isNapalm) {
      const picked = this.targets[Math.floor(Math.random() * count)];
      this.spawnStrike(
        picked.x,
        picked.y,
        stats.damageMultiplier,
        stats.sizeMul,
        isRapid,
        true,
        false
      );
      if (!isRapid) this.rt.ctx.soundMgr.playSkillArtillery("lock");
      return true;
    }

    if (isRain) {
      const picked = this.targets[Math.floor(Math.random() * count)];
      this.spawnStrike(
        picked.x,
        picked.y,
        stats.damageMultiplier,
        stats.sizeMul,
        isRapid,
        false,
        true
      );
      for (let i = 1; i < stats.quantity; i++) {
        this.queueChainStrike(
          i * cfg.CHAIN_INTERVAL_MS,
          stats.damageMultiplier,
          stats.sizeMul,
          isRapid
        );
      }
      if (!isRapid) this.rt.ctx.soundMgr.playSkillArtillery("lock");
      return true;
    }

    for (let i = 0; i < stats.quantity; i++) {
      const picked = this.targets[Math.floor(Math.random() * count)];
      const spreadX = i > 0 && count === 1 ? (Math.random() - 0.5) * 44 : 0;
      const spreadY = i > 0 && count === 1 ? (Math.random() - 0.5) * 44 : 0;
      const tx = Phaser.Math.Clamp(picked.x + spreadX, 40, w - 40);
      const ty = Phaser.Math.Clamp(picked.y + spreadY, 56, h - 72);
      this.spawnStrike(
        tx,
        ty,
        stats.damageMultiplier,
        stats.sizeMul,
        isRapid,
        false,
        false
      );
    }
    if (!isRapid) this.rt.ctx.soundMgr.playSkillArtillery("lock");
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;

    for (const item of this.pendingChain) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;

      const count = collectNearestTargets(this.rt, w / 2, h / 2, this.targets);
      let tx: number;
      let ty: number;
      if (count > 0) {
        const picked = this.targets[Math.floor(Math.random() * count)];
        tx = picked.x;
        ty = picked.y;
      } else {
        tx = 84 + Math.random() * Math.max(40, w - 168);
        ty = 120 + Math.random() * Math.max(80, h - 320);
      }
      this.spawnStrike(tx, ty, item.damageMul, item.sizeMul, item.isRapid, false, true);
    }

    let drawnTrails = false;
    if (this.hasDrawnTrails) this.trailGraphics.clear();

    for (const strike of this.strikes) {
      if (!strike.active) continue;
      strike.elapsedMs += dtMs;

      if (strike.phase === "locking") {
        const p = Math.min(1, strike.elapsedMs / Math.max(1, strike.lockDelayMs));
        const reticleBaseScale = (strike.blastRadius * 0.65) / (cfg.RETICLE_TEX_PX * 0.45);
        strike.reticleObj.setScale(reticleBaseScale * (1.28 - 0.35 * p));
        strike.reticleObj.setRotation(p * 1.4);
        strike.reticleObj.setAlpha(0.5 + 0.45 * p);

        if (strike.elapsedMs >= strike.lockDelayMs) {
          strike.phase = "falling";
          strike.elapsedMs = 0;
          strike.missileObj.setPosition(strike.tx, strike.startY);
          strike.missileObj.setVisible(true);
        }
        continue;
      }

      const t = Math.min(1, strike.elapsedMs / Math.max(1, strike.travelMs));
      const eased = t * t;
      strike.y = strike.startY + (strike.ty - strike.startY) * eased;
      strike.missileObj.setPosition(strike.tx, strike.y);
      strike.reticleObj.setAlpha(Math.max(0, 1 - t));

      const tailTopY = Math.max(strike.startY, strike.y - 110 * strike.missileScale);
      this.trailGraphics.lineStyle(10 * strike.missileScale, strike.color, 0.28 * (1 - t * 0.4));
      this.trailGraphics.lineBetween(strike.tx, strike.y, strike.tx, tailTopY);
      this.trailGraphics.lineStyle(3.8 * strike.missileScale, 0xffffff, 0.72 * (1 - t * 0.3));
      this.trailGraphics.lineBetween(strike.tx, strike.y, strike.tx, (strike.y + tailTopY) * 0.5);
      drawnTrails = true;

      if (t >= 1) {
        strike.active = false;
        strike.reticleObj.setVisible(false);
        strike.missileObj.setVisible(false);
        if (!strike.impactedOnSpawn) {
          this.detonateStrike(strike);
        }
      }
    }

    this.hasDrawnTrails = drawnTrails;

    for (const zone of this.fireZones) {
      if (!zone.active) continue;
      zone.elapsedMs += dtMs;
      if (zone.elapsedMs >= zone.durationMs) {
        zone.active = false;
        zone.obj.setVisible(false);
        for (const wisp of zone.wisps) {
          wisp.setVisible(false);
        }
        continue;
      }

      zone.tickLeftMs -= dtMs;
      if (zone.tickLeftMs <= 0) {
        zone.tickLeftMs += cfg.FIRE_ZONE_TICK_MS;
        zone.pulseMs = 170;
        applyAoeDamage(this.rt, zone.x, zone.y, zone.radius, zone.tickDamageMul);
      }
      if (zone.pulseMs > 0) {
        zone.pulseMs = Math.max(0, zone.pulseMs - dtMs);
      }

      const leftMs = zone.durationMs - zone.elapsedMs;
      const fadeOut = leftMs < 400 ? Math.max(0, leftMs / 400) : 1;
      const tickFlash = zone.pulseMs > 0 ? 0.22 * (zone.pulseMs / 170) : 0;
      const shimmer = 0.64 + 0.14 * Math.sin(zone.elapsedMs * 0.011 + zone.seed) + tickFlash;
      zone.obj.setAlpha(Math.min(1, shimmer * fadeOut));

      const t = zone.elapsedMs * 0.001;
      for (let w = 0; w < zone.wisps.length; w++) {
        const wisp = zone.wisps[w];
        const orbitAngle = zone.seed + w * 2.0944 + t * (0.45 + w * 0.16);
        const drift = zone.radius * (0.2 + 0.08 * Math.sin(t * 1.4 + w * 1.9));
        wisp.setPosition(
          zone.x + Math.cos(orbitAngle) * drift,
          zone.y + Math.sin(orbitAngle) * drift
        );
        wisp.setRotation(orbitAngle * 0.6 + t * (w % 2 === 0 ? 0.35 : -0.3));
        const wispAlpha = (0.28 + 0.1 * Math.sin(t * 2.6 + w * 2.1) + tickFlash * 0.4) * fadeOut;
        wisp.setAlpha(Math.min(0.65, Math.max(0, wispAlpha)));
      }
    }
  }

  private spawnStrike(
    tx: number,
    ty: number,
    damageMul: number,
    sizeMul: number,
    isRapid: boolean,
    isNapalm: boolean,
    isRain: boolean
  ): void {
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    let slot: ArtilleryStrikeSlot | undefined;
    for (const candidate of this.strikes) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    const blastRadius = cfg.EXPLOSION_RADIUS_PX * sizeMul;
    const missileScale = (isNapalm ? 1.5 : 1.05) * Math.max(0.6, sizeMul);
    const color = isNapalm
      ? cfg.NAPALM_COLOR
      : isRain
        ? cfg.RAIN_COLOR
        : isRapid
          ? cfg.RAPID_COLOR
          : cfg.BASE_COLOR;
    const texKey = isNapalm ? SKILL_ARTILLERY_NAPALM_KEY : SKILL_ARTILLERY_MISSILE_KEY;

    slot.active = true;
    slot.tx = tx;
    slot.ty = ty;
    slot.startY = Math.min(-42, ty - cfg.DROP_START_OFFSET_Y);
    slot.y = slot.startY;
    slot.elapsedMs = 0;
    slot.lockDelayMs = isRapid ? 0 : cfg.LOCK_DELAY_MS;
    slot.travelMs = isRapid ? cfg.INSTANT_DROP_TRAVEL_MS : cfg.DROP_TRAVEL_MS;
    slot.blastRadius = blastRadius;
    slot.damageMul = damageMul;
    slot.missileScale = missileScale;
    slot.color = color;
    slot.isNapalm = isNapalm;
    slot.isRapid = isRapid;
    slot.impactedOnSpawn = isRapid;

    if (slot.missileObj.texture.key !== texKey) slot.missileObj.setTexture(texKey);
    slot.missileObj.setScale(missileScale);
    slot.reticleObj.setPosition(tx, ty);
    slot.reticleObj.setTint(isNapalm ? cfg.NAPALM_COLOR : cfg.LOCK_COLOR);

    if (isRapid) {
      // Pháo Thần Tốc: tên lửa đánh trúng ngay lập tức khi kích hoạt và để lại vùng lửa 3s.
      slot.phase = "falling";
      slot.reticleObj.setVisible(false);
      slot.missileObj.setPosition(tx, slot.startY);
      slot.missileObj.setVisible(true);
      this.detonateStrike(slot);
    } else {
      slot.phase = "locking";
      slot.missileObj.setVisible(false);
      slot.reticleObj.setVisible(true);
    }
  }

  private detonateStrike(strike: ArtilleryStrikeSlot): void {
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    const { tx, ty, blastRadius, damageMul, color, isNapalm, isRapid } = strike;

    this.rt.effects.spawnSkillBlast(
      tx,
      ty,
      blastRadius,
      color,
      isNapalm ? 340 : 280,
      Math.min(isNapalm ? 185 : 135, blastRadius * 0.65)
    );

    if (isNapalm) {
      this.rt.effects.spawnSkillBlast(tx, ty, blastRadius * 0.56, cfg.NAPALM_CORE_COLOR, 260, 0);
      this.rt.effects.spawnSkillBlast(tx, ty, blastRadius * 0.28, 0xffffff, 200, 0);
      this.rt.effects.triggerShake(4.2, 160);
      this.rt.ctx.soundMgr.playSkillArtillery("napalm");
    } else {
      this.rt.effects.triggerShake(isRapid ? 1.8 : 2.2, 95);
      this.rt.ctx.soundMgr.playSkillArtillery(isRapid ? "rapid" : "impact");
    }

    applyAoeDamage(this.rt, tx, ty, blastRadius, damageMul);

    if (isRapid) {
      this.spawnFireZone(
        tx,
        ty,
        blastRadius,
        cfg.FIRE_ZONE_DURATION_MS,
        damageMul * cfg.FIRE_ZONE_DAMAGE_RATIO_PER_TICK
      );
    }
  }

  private spawnFireZone(
    x: number,
    y: number,
    radius: number,
    durationMs: number,
    tickDamageMul: number
  ): void {
    const cfg = GAME_CONFIG.SKILLS.ARTILLERY_SUPPORT;
    let slot: FireZoneSlot | undefined;
    let oldest = this.fireZones[0];
    for (const candidate of this.fireZones) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.baseScale = (radius * 2) / (cfg.FIRE_ZONE_TEX_PX * 0.85);
    slot.wispBaseScale = (radius * 0.56) / 46;
    slot.seed = Math.random() * Math.PI * 2;
    slot.pulseMs = 0;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.tickLeftMs = cfg.FIRE_ZONE_TICK_MS;
    slot.tickDamageMul = tickDamageMul;

    slot.obj.setPosition(x, y);
    slot.obj.setScale(slot.baseScale);
    slot.obj.setAlpha(0.72);
    slot.obj.setVisible(true);

    for (let w = 0; w < slot.wisps.length; w++) {
      const wisp = slot.wisps[w];
      const orbitAngle = slot.seed + w * 2.0944;
      const drift = radius * 0.2;
      wisp.setPosition(x + Math.cos(orbitAngle) * drift, y + Math.sin(orbitAngle) * drift);
      wisp.setScale(slot.wispBaseScale);
      wisp.setRotation(orbitAngle * 0.6);
      wisp.setAlpha(0.32);
      wisp.setVisible(true);
    }
  }

  private queueChainStrike(
    delayMs: number,
    damageMul: number,
    sizeMul: number,
    isRapid: boolean
  ): void {
    for (const slot of this.pendingChain) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.damageMul = damageMul;
        slot.sizeMul = sizeMul;
        slot.isRapid = isRapid;
        return;
      }
    }
  }
}
