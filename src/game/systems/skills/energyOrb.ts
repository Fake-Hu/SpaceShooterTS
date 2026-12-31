import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_ENERGY_ORB_CHARGED_KEY,
  SKILL_ENERGY_ORB_FLARE_KEY,
  SKILL_ENERGY_ORB_MAGNETIC_KEY,
  SKILL_ENERGY_ORB_TEXTURE_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import {
  applyAoeDamage,
  dealDamageToTarget,
  findNearestTarget,
  isBossFightable,
  isCircleHittingBoss,
  isCircleHittingEnemy,
  type TargetRef
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

const ZAP_BOLT_POINTS = 5;

interface ZapBoltSlot {
  active: boolean;
  ptsX: number[];
  ptsY: number[];
  elapsedMs: number;
  durationMs: number;
}

interface OrbSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  phase: "outward" | "returning" | "fading";
  x: number;
  y: number;
  vx: number;
  vy: number;
  returnSpeed: number;
  elapsedMs: number;
  zapElapsedMs: number;
  zapPulseMs: number;
  baseScale: number;
  durationMs: number;
  fadeStartAlpha: number;
  hitRadius: number;
  damageMul: number;
  color: number;
  magnetic: boolean;
  flare: boolean;
  flareRadius: number;
  charged: boolean;
  hitTargets: Set<object>;
  lastTickByTarget: Map<object, number>;
}

// Hạt Năng Lượng (Lv1–7): phóng chuỗi hạt tầm gần xuyên kẻ địch (ngắt nhịp 0,1s mỗi hạt, hết chuỗi mới hồi chiêu)
// rồi mờ dần 0,1s khi tắt; hỗ trợ Từ Trường (quay về tàu), Pháo Sáng (tỏa 85° phía trước và nổ ×2) và Hạt Tích Điện (tick 0,3s + giật điện địch gần nhất).
export class EnergyOrbSkill implements SkillBehavior {
  private readonly pool: OrbSlot[] = [];
  private readonly trailGraphics: Phaser.GameObjects.Graphics;
  private readonly zapGraphics: Phaser.GameObjects.Graphics;
  private readonly zapBolts: ZapBoltSlot[] = [];
  private readonly tmpTarget: TargetRef = {
    kind: "enemy",
    sprite: null as unknown as Phaser.Physics.Arcade.Sprite,
    x: 0,
    y: 0,
    distSq: 0
  };
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawnZap = false;
  private hasDrawnTrails = false;
  private burstIndex = 0;
  private burstTotal = 0;
  private burstTimerMs = 0;
  private burstStats: ResolvedSkillStats | null = null;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_ORB;
    this.trailGraphics = rt.scene.add.graphics().setDepth(4.1).setBlendMode(Phaser.BlendModes.ADD);
    this.zapGraphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < cfg.CHARGED_ZAP_BOLT_POOL_SIZE; i++) {
      const ptsX: number[] = [];
      const ptsY: number[] = [];
      for (let p = 0; p < ZAP_BOLT_POINTS; p++) {
        ptsX.push(0);
        ptsY.push(0);
      }
      this.zapBolts.push({
        active: false,
        ptsX,
        ptsY,
        elapsedMs: 0,
        durationMs: cfg.CHARGED_ZAP_BOLT_DURATION_MS
      });
    }

    for (let i = 0; i < cfg.POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_ENERGY_ORB_TEXTURE_KEY)
        .setDepth(5.1)
        .setBlendMode("ADD")
        .setVisible(false);
      this.pool.push({
        obj,
        active: false,
        phase: "outward",
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        returnSpeed: 0,
        elapsedMs: 0,
        zapElapsedMs: 0,
        zapPulseMs: 0,
        baseScale: 1,
        durationMs: cfg.BASE_DURATION_MS,
        fadeStartAlpha: 1,
        hitRadius: cfg.HIT_RADIUS,
        damageMul: 1,
        color: cfg.BASE_COLOR,
        magnetic: false,
        flare: false,
        flareRadius: cfg.FLARE_RADIUS_PX,
        charged: false,
        hitTargets: new Set<object>(),
        lastTickByTarget: new Map<object, number>()
      });
    }
  }

  isBusy(): boolean {
    return this.burstIndex < this.burstTotal;
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    if (!stats) {
      this.burstIndex = 0;
      this.burstTotal = 0;
      this.burstTimerMs = 0;
      this.burstStats = null;
      return;
    }
    this.burstStats = stats;
  }

  reset(): void {
    this.burstIndex = 0;
    this.burstTotal = 0;
    this.burstTimerMs = 0;
    this.burstStats = null;
    for (const bolt of this.zapBolts) bolt.active = false;
    if (this.hasDrawnZap) {
      this.zapGraphics.clear();
      this.hasDrawnZap = false;
    }
    if (this.hasDrawnTrails) {
      this.trailGraphics.clear();
      this.hasDrawnTrails = false;
    }
    for (const slot of this.pool) {
      slot.active = false;
      slot.hitTargets.clear();
      slot.lastTickByTarget.clear();
      slot.obj.setVisible(false);
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    this.burstStats = stats;
    this.burstTotal = Math.max(1, stats.quantity);
    this.burstIndex = 0;
    this.burstTimerMs = GAME_CONFIG.SKILLS.ENERGY_ORB.CHAIN_INTERVAL_MS;
    this.fireSingleOrb(stats, 0, this.burstTotal);
    this.burstIndex = 1;
    return true;
  }

  private fireSingleOrb(stats: ResolvedSkillStats, index: number, total: number): void {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_ORB;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const isMagnetic = stats.attrs.has("magneticField");
    const isFlare = stats.attrs.has("flare");
    const isCharged = stats.attrs.has("chargedOrb");
    const durationMs = Math.max(80, cfg.BASE_DURATION_MS + stats.durationAddSec * 1000);
    const baseSpeed = cfg.SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * stats.speedMul;
    const returnSpeed = Math.max(baseSpeed, cfg.RETURN_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE);
    const hitRadius = cfg.HIT_RADIUS * stats.sizeMul;
    const flareRadius = cfg.FLARE_RADIUS_PX * stats.rangeMul;
    const coneRad = Phaser.Math.DegToRad(cfg.CONE_DEG);
    const flareRad = Phaser.Math.DegToRad(cfg.FLARE_CONE_DEG);

    let angle: number;
    if (isFlare) {
      const ratio = total > 1 ? index / (total - 1) - 0.5 : 0;
      const jitter = (Math.random() - 0.5) * 0.08;
      angle = Phaser.Math.Clamp(-Math.PI / 2 + ratio * flareRad + jitter, -Math.PI, 0);
    } else {
      angle = -Math.PI / 2 + (Math.random() - 0.5) * coneRad;
    }
    const speedJitter = isFlare ? 1 : 0.85 + Math.random() * 0.3;

    this.spawnOrb(
      pose.muzzleX,
      pose.muzzleY,
      angle,
      baseSpeed * speedJitter,
      returnSpeed,
      durationMs,
      stats.sizeMul,
      hitRadius,
      stats.damageMultiplier,
      isMagnetic,
      isFlare,
      flareRadius,
      isCharged
    );
    this.rt.ctx.soundMgr.playSkillEnergyOrb();
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_ORB;
    if (this.isBusy()) {
      const activeStats = stats ?? this.burstStats;
      if (activeStats) {
        this.burstTimerMs -= dtMs;
        while (this.burstIndex < this.burstTotal && this.burstTimerMs <= 0) {
          this.fireSingleOrb(activeStats, this.burstIndex, this.burstTotal);
          this.burstIndex++;
          this.burstTimerMs += cfg.CHAIN_INTERVAL_MS;
        }
      }
    }

    this.stepZapBolts(dtMs);

    const dtSec = dtMs / 1000;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const now = this.rt.ctx.simTime;
    let drawnTrails = false;
    if (this.hasDrawnTrails) this.trailGraphics.clear();

    for (const slot of this.pool) {
      if (!slot.active) continue;

      let dirX = slot.vx;
      let dirY = slot.vy;

      if (slot.phase === "outward") {
        slot.elapsedMs += dtMs;
        slot.x += slot.vx * dtSec;
        slot.y += slot.vy * dtSec;

        if (slot.elapsedMs >= slot.durationMs) {
          if (slot.magnetic) {
            slot.phase = "returning";
            slot.color = cfg.MAGNETIC_RETURN_COLOR;
            slot.hitTargets.clear();
            slot.obj.setScale(slot.baseScale * 1.15);
          } else if (slot.flare) {
            const ox = slot.x;
            const oy = slot.y;
            const rad = slot.flareRadius;
            const dmg = slot.damageMul * cfg.FLARE_DAMAGE_MUL;
            this.releaseSlot(slot);
            this.rt.ctx.soundMgr.playSkillBlast("flare");
            this.rt.effects.spawnSkillBlast(ox, oy, rad, cfg.FLARE_COLOR, cfg.FLARE_RING_MS, 46);
            applyAoeDamage(this.rt, ox, oy, rad, dmg);
            continue;
          } else {
            slot.phase = "fading";
            slot.elapsedMs = 0;
            slot.fadeStartAlpha = slot.obj.alpha;
            slot.obj.setPosition(slot.x, slot.y);
            continue;
          }
        } else {
          if (!slot.magnetic) {
            const t = slot.elapsedMs / slot.durationMs;
            slot.obj.setAlpha(Math.max(0.55, 1 - t * 0.45));
          }
          if (slot.charged) {
            if (slot.zapPulseMs > 0) {
              slot.zapPulseMs = Math.max(0, slot.zapPulseMs - dtMs);
              slot.obj.setScale(slot.baseScale * (1 + 0.28 * (slot.zapPulseMs / 110)));
            }
            slot.zapElapsedMs += dtMs;
            if (slot.zapElapsedMs >= cfg.CHARGED_ZAP_INTERVAL_MS) {
              slot.zapElapsedMs -= cfg.CHARGED_ZAP_INTERVAL_MS;
              this.zapNearestTarget(slot, cfg);
            }
          }
        }
      } else if (slot.phase === "fading") {
        slot.elapsedMs += dtMs;
        const fadeT = Math.min(1, slot.elapsedMs / cfg.FADE_OUT_MS);
        const drift = 1 - fadeT;
        slot.x += slot.vx * drift * dtSec;
        slot.y += slot.vy * drift * dtSec;
        if (fadeT >= 1) {
          this.releaseSlot(slot);
          continue;
        }
        slot.obj.setPosition(slot.x, slot.y);
        slot.obj.rotation += 3.5 * dtSec;
        slot.obj.setAlpha(slot.fadeStartAlpha * (1 - fadeT));
        continue;
      } else if (slot.phase === "returning") {
        const dx = pose.x - slot.x;
        const dy = pose.y - slot.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= cfg.RETURN_CAPTURE_RADIUS_PX) {
          this.releaseSlot(slot);
          continue;
        }
        const step = slot.returnSpeed * dtSec;
        dirX = dx / dist;
        dirY = dy / dist;
        slot.x += dirX * step;
        slot.y += dirY * step;
        slot.obj.setScale(slot.baseScale * (1.15 + 0.08 * Math.sin(now * 0.02)));
        slot.obj.setAlpha(0.95);
      }

      slot.obj.setPosition(slot.x, slot.y);
      slot.obj.rotation += 3.5 * dtSec;

      const dLen = Math.hypot(dirX, dirY);
      if (dLen > 0.001) {
        const tailLen = (slot.phase === "returning" ? 26 : 18) * slot.baseScale;
        const nx = dirX / dLen;
        const ny = dirY / dLen;
        this.trailGraphics.lineStyle(5 * slot.baseScale, slot.color, slot.obj.alpha * 0.34);
        this.trailGraphics.lineBetween(slot.x, slot.y, slot.x - nx * tailLen, slot.y - ny * tailLen);
        drawnTrails = true;
      }

      this.applyOrbOverlapDamage(slot, now, cfg.CHARGED_TICK_MS);
    }

    this.hasDrawnTrails = drawnTrails;
    this.drawZapBolts(cfg.CHARGED_ZAP_BOLT_COLOR);
  }

  private zapNearestTarget(
    slot: OrbSlot,
    cfg: typeof GAME_CONFIG.SKILLS.ENERGY_ORB
  ): void {
    if (
      !findNearestTarget(
        this.rt,
        slot.x,
        slot.y,
        this.tmpTarget,
        undefined,
        cfg.CHARGED_ZAP_RANGE_PX
      )
    ) {
      return;
    }
    const tgt = this.tmpTarget;
    slot.zapPulseMs = 110;
    slot.obj.setScale(slot.baseScale * 1.28);
    this.spawnZapBolt(slot.x, slot.y, tgt.x, tgt.y, cfg.CHARGED_ZAP_BOLT_DURATION_MS);
    this.rt.effects.spawnSkillBlast(tgt.x, tgt.y, 18, cfg.CHARGED_ZAP_BOLT_COLOR, 100, 0);
    this.rt.ctx.soundMgr.playSkillElectric("miniZap");
    dealDamageToTarget(this.rt, tgt, slot.damageMul, tgt.x, tgt.y);
  }

  private spawnZapBolt(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    durationMs: number
  ): void {
    let slot: ZapBoltSlot | undefined;
    let oldest = this.zapBolts[0];
    for (const candidate of this.zapBolts) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    for (let i = 0; i < ZAP_BOLT_POINTS; i++) {
      const t = i / (ZAP_BOLT_POINTS - 1);
      const offset = i === 0 || i === ZAP_BOLT_POINTS - 1 ? 0 : (Math.random() - 0.5) * 20;
      slot.ptsX[i] = x1 + dx * t + nx * offset;
      slot.ptsY[i] = y1 + dy * t + ny * offset;
    }
  }

  private stepZapBolts(dtMs: number): void {
    for (const bolt of this.zapBolts) {
      if (!bolt.active) continue;
      bolt.elapsedMs += dtMs;
      if (bolt.elapsedMs >= bolt.durationMs) {
        bolt.active = false;
      }
    }
  }

  private drawZapBolts(color: number): void {
    let anyActive = false;
    for (const bolt of this.zapBolts) {
      if (bolt.active) {
        anyActive = true;
        break;
      }
    }

    if (!anyActive) {
      if (this.hasDrawnZap) {
        this.zapGraphics.clear();
        this.hasDrawnZap = false;
      }
      return;
    }

    this.zapGraphics.clear();
    for (const bolt of this.zapBolts) {
      if (!bolt.active) continue;
      const alpha = Math.max(0, 1 - bolt.elapsedMs / bolt.durationMs);
      this.drawZapPolyline(bolt, 7.5, color, alpha * 0.18);
      this.drawZapPolyline(bolt, 4.2, color, alpha * 0.5);
      this.drawZapPolyline(bolt, 1.8, 0xffffff, alpha * 0.96);
    }
    this.hasDrawnZap = true;
  }

  private drawZapPolyline(bolt: ZapBoltSlot, width: number, color: number, alpha: number): void {
    this.zapGraphics.lineStyle(width, color, alpha);
    this.zapGraphics.beginPath();
    this.zapGraphics.moveTo(bolt.ptsX[0], bolt.ptsY[0]);
    for (let i = 1; i < ZAP_BOLT_POINTS; i++) {
      this.zapGraphics.lineTo(bolt.ptsX[i], bolt.ptsY[i]);
    }
    this.zapGraphics.strokePath();
  }

  private applyOrbOverlapDamage(slot: OrbSlot, now: number, chargedTickMs: number): void {
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, slot.x, slot.y, slot.hitRadius)) continue;

      if (slot.charged) {
        const lastAt = slot.lastTickByTarget.get(enemy) ?? -Infinity;
        if (now - lastAt < chargedTickMs) continue;
        slot.lastTickByTarget.set(enemy, now);
      } else {
        if (slot.hitTargets.has(enemy)) continue;
        slot.hitTargets.add(enemy);
      }
      this.rt.damage.hitEnemy(enemy, slot.damageMul, slot.x, slot.y);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, slot.x, slot.y, slot.hitRadius)) {
        if (slot.charged) {
          const lastAt = slot.lastTickByTarget.get(boss) ?? -Infinity;
          if (now - lastAt >= chargedTickMs) {
            slot.lastTickByTarget.set(boss, now);
            this.rt.damage.hitBoss(slot.damageMul, slot.x, slot.y);
          }
        } else if (!slot.hitTargets.has(boss)) {
          slot.hitTargets.add(boss);
          this.rt.damage.hitBoss(slot.damageMul, slot.x, slot.y);
        }
      }
    }
  }

  private spawnOrb(
    x: number,
    y: number,
    angle: number,
    speed: number,
    returnSpeed: number,
    durationMs: number,
    scale: number,
    hitRadius: number,
    damageMul: number,
    magnetic: boolean,
    flare: boolean,
    flareRadius: number,
    charged: boolean
  ): void {
    let slot: OrbSlot | undefined;
    for (const candidate of this.pool) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    slot.active = true;
    slot.phase = "outward";
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.returnSpeed = returnSpeed;
    slot.elapsedMs = 0;
    slot.zapElapsedMs = 0;
    slot.zapPulseMs = 0;
    slot.baseScale = scale;
    slot.durationMs = durationMs;
    slot.fadeStartAlpha = 1;
    slot.hitRadius = hitRadius;
    slot.damageMul = damageMul;
    slot.magnetic = magnetic;
    slot.flare = flare;
    slot.flareRadius = flareRadius;
    slot.charged = charged;
    const cfg = GAME_CONFIG.SKILLS.ENERGY_ORB;
    slot.color = charged
      ? cfg.CHARGED_ORB_COLOR
      : flare
        ? cfg.FLARE_ORB_COLOR
        : magnetic
          ? cfg.MAGNETIC_COLOR
          : cfg.BASE_COLOR;
    slot.hitTargets.clear();
    slot.lastTickByTarget.clear();

    const orbTexKey = charged
      ? SKILL_ENERGY_ORB_CHARGED_KEY
      : flare
        ? SKILL_ENERGY_ORB_FLARE_KEY
        : magnetic
          ? SKILL_ENERGY_ORB_MAGNETIC_KEY
          : SKILL_ENERGY_ORB_TEXTURE_KEY;
    if (slot.obj.texture.key !== orbTexKey) slot.obj.setTexture(orbTexKey);
    slot.obj.clearTint();
    slot.obj.setPosition(x, y);
    slot.obj.setScale(scale);
    slot.obj.setRotation(angle + Math.PI / 2);
    slot.obj.setAlpha(1);
    slot.obj.setVisible(true);
  }

  private releaseSlot(slot: OrbSlot): void {
    slot.active = false;
    slot.hitTargets.clear();
    slot.lastTickByTarget.clear();
    slot.obj.setVisible(false);
  }
}
