import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import type { ShipPose } from "../PlayerSystem";
import {
  distSqPointToSegment,
  findNearestTarget,
  getEnemyHitRadius,
  isBossFightable,
  isSegmentHittingBoss,
  type TargetRef
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type BeamVariant = "normal" | "reflection" | "sweep" | "disintegration";

interface ArcaneBeamSlot {
  active: boolean;
  variant: BeamVariant;
  attached: boolean;
  fixedX: number;
  fixedY: number;
  angle: number;
  sweepStart: number;
  sweepEnd: number;
  elapsedMs: number;
  durationMs: number;
  tickAccumMs: number;
  tickIntervalMs: number;
  halfWidth: number;
  damageMul: number;
  maxBounces: number;
  segCount: number;
  ptsX: number[];
  ptsY: number[];
}

interface PendingBeamSlot {
  active: boolean;
  delayLeftMs: number;
  durationMs: number;
  tickIntervalMs: number;
  halfWidth: number;
  damageMul: number;
}

const EPS = 0.5;
const MAX_DIR_LEN = 2200;

// Tia Bí Ẩn (Lv1–7): bắn tia laser xuyên mọi kẻ địch phía trước, gây sát thương định kỳ 0,25s.
// Hỗ trợ Phản Quang (khóa góc mục tiêu lúc bắn, bám tàu và cập nhật nảy tối đa 2 lần ở rìa màn hình),
// Quét Laser (xoay quét 1 lượt nón 85° trong suốt thời lượng, giãn cách −50%) và Tia Phân Rã (chuỗi 0,3s cố định vị trí).
export class ArcaneBeamSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly beams: ArcaneBeamSlot[] = [];
  private readonly pending: PendingBeamSlot[] = [];
  private readonly tickHitSet = new Set<object>();
  private readonly tmpTarget: TargetRef = {
    kind: "enemy",
    sprite: null as unknown as Phaser.Physics.Arcade.Sprite,
    x: 0,
    y: 0,
    distSq: 0
  };
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawn = false;
  private sweepDir: 1 | -1 = 1;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.ARCANE_BEAM;
    this.graphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);

    for (let i = 0; i < cfg.BEAM_POOL_SIZE; i++) {
      this.beams.push({
        active: false,
        variant: "normal",
        attached: true,
        fixedX: 0,
        fixedY: 0,
        angle: -Math.PI / 2,
        sweepStart: -Math.PI / 2,
        sweepEnd: -Math.PI / 2,
        elapsedMs: 0,
        durationMs: cfg.BASE_DURATION_MS,
        tickAccumMs: 0,
        tickIntervalMs: cfg.BASE_TICK_MS,
        halfWidth: cfg.BASE_HALF_WIDTH_PX,
        damageMul: 1,
        maxBounces: 0,
        segCount: 1,
        ptsX: [0, 0, 0, 0],
        ptsY: [0, 0, 0, 0]
      });
    }

    for (let i = 0; i < cfg.PENDING_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        durationMs: cfg.BASE_DURATION_MS,
        tickIntervalMs: cfg.BASE_TICK_MS,
        halfWidth: cfg.BASE_HALF_WIDTH_PX,
        damageMul: 1
      });
    }
  }

  isBusy(): boolean {
    for (let i = 0; i < this.pending.length; i++) {
      if (this.pending[i].active) return true;
    }
    for (let i = 0; i < this.beams.length; i++) {
      if (this.beams[i].active && this.beams[i].attached) return true;
    }
    return false;
  }

  reset(): void {
    for (const beam of this.beams) beam.active = false;
    for (const slot of this.pending) slot.active = false;
    this.tickHitSet.clear();
    this.sweepDir = 1;
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.ARCANE_BEAM;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const durationMs = cfg.BASE_DURATION_MS * stats.durationMul;
    const halfWidth = cfg.BASE_HALF_WIDTH_PX * stats.sizeMul;

    if (stats.attrs.has("disintegrationBeam")) {
      const qty = Math.max(1, stats.quantity);
      this.spawnBeam(
        "disintegration",
        false,
        pose.muzzleX,
        pose.muzzleY,
        -Math.PI / 2,
        -Math.PI / 2,
        -Math.PI / 2,
        durationMs,
        cfg.BASE_TICK_MS,
        halfWidth,
        stats.damageMultiplier,
        0
      );
      for (let i = 1; i < qty; i++) {
        this.queuePending(
          i * cfg.DISINTEGRATION_CHAIN_INTERVAL_MS,
          durationMs,
          cfg.BASE_TICK_MS,
          halfWidth,
          stats.damageMultiplier
        );
      }
      this.rt.ctx.soundMgr.playSkillArcaneBeam("disintegration");
      return true;
    }

    if (stats.attrs.has("laserSweep")) {
      const halfCone = Phaser.Math.DegToRad(cfg.SWEEP_CONE_DEG * 0.5);
      const startAng = -Math.PI / 2 - halfCone * this.sweepDir;
      const endAng = -Math.PI / 2 + halfCone * this.sweepDir;
      this.sweepDir = this.sweepDir === 1 ? -1 : 1;
      const tickMs = cfg.BASE_TICK_MS * cfg.SWEEP_TICK_MUL;
      this.spawnBeam(
        "sweep",
        true,
        pose.muzzleX,
        pose.muzzleY,
        startAng,
        startAng,
        endAng,
        durationMs,
        tickMs,
        halfWidth,
        stats.damageMultiplier,
        0
      );
      this.rt.ctx.soundMgr.playSkillArcaneBeam("sweep");
      return true;
    }

    if (stats.attrs.has("reflection")) {
      let lockedAngle = -Math.PI / 2;
      if (findNearestTarget(this.rt, pose.muzzleX, pose.muzzleY, this.tmpTarget)) {
        const dx = this.tmpTarget.x - pose.muzzleX;
        const dy = this.tmpTarget.y - pose.muzzleY;
        if (dx * dx + dy * dy > 16) {
          lockedAngle = Math.atan2(dy, dx);
        }
      }
      this.spawnBeam(
        "reflection",
        true,
        pose.muzzleX,
        pose.muzzleY,
        lockedAngle,
        lockedAngle,
        lockedAngle,
        durationMs,
        cfg.BASE_TICK_MS,
        halfWidth,
        stats.damageMultiplier,
        cfg.REFLECTION_MAX_BOUNCES
      );
      this.rt.ctx.soundMgr.playSkillArcaneBeam("reflection");
      return true;
    }

    this.spawnBeam(
      "normal",
      true,
      pose.muzzleX,
      pose.muzzleY,
      -Math.PI / 2,
      -Math.PI / 2,
      -Math.PI / 2,
      durationMs,
      cfg.BASE_TICK_MS,
      halfWidth,
      stats.damageMultiplier,
      0
    );
    this.rt.ctx.soundMgr.playSkillArcaneBeam("normal");
    return true;
  }

  update(dtMs: number): void {
    const pose = this.rt.player.getShipPose(this.shipPose);
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;

    for (let i = 0; i < this.pending.length; i++) {
      const slot = this.pending[i];
      if (!slot.active) continue;
      slot.delayLeftMs -= dtMs;
      if (slot.delayLeftMs > 0) continue;
      slot.active = false;
      this.spawnBeam(
        "disintegration",
        false,
        pose.muzzleX,
        pose.muzzleY,
        -Math.PI / 2,
        -Math.PI / 2,
        -Math.PI / 2,
        slot.durationMs,
        slot.tickIntervalMs,
        slot.halfWidth,
        slot.damageMul,
        0
      );
      this.rt.ctx.soundMgr.playSkillArcaneBeam("disintegration");
    }

    let anyActive = false;
    for (let i = 0; i < this.beams.length; i++) {
      const beam = this.beams[i];
      if (!beam.active) continue;

      beam.elapsedMs += dtMs;
      if (beam.elapsedMs >= beam.durationMs) {
        beam.active = false;
        continue;
      }
      anyActive = true;

      if (beam.variant === "sweep") {
        const t = Math.min(1, beam.elapsedMs / Math.max(1, beam.durationMs));
        beam.angle = beam.sweepStart + (beam.sweepEnd - beam.sweepStart) * t;
      }

      const ox = beam.attached ? pose.muzzleX : beam.fixedX;
      const oy = beam.attached ? pose.muzzleY : beam.fixedY;
      this.computeSegments(beam, ox, oy, beam.angle, w, h);

      beam.tickAccumMs += dtMs;
      while (beam.tickAccumMs >= beam.tickIntervalMs) {
        beam.tickAccumMs -= beam.tickIntervalMs;
        this.applyBeamDamage(beam);
      }
    }

    if (!anyActive) {
      if (this.hasDrawn) {
        this.graphics.clear();
        this.hasDrawn = false;
      }
      return;
    }

    this.drawBeams();
  }

  private queuePending(
    delayMs: number,
    durationMs: number,
    tickIntervalMs: number,
    halfWidth: number,
    damageMul: number
  ): void {
    for (let i = 0; i < this.pending.length; i++) {
      const slot = this.pending[i];
      if (slot.active) continue;
      slot.active = true;
      slot.delayLeftMs = delayMs;
      slot.durationMs = durationMs;
      slot.tickIntervalMs = tickIntervalMs;
      slot.halfWidth = halfWidth;
      slot.damageMul = damageMul;
      return;
    }
  }

  private spawnBeam(
    variant: BeamVariant,
    attached: boolean,
    x: number,
    y: number,
    angle: number,
    sweepStart: number,
    sweepEnd: number,
    durationMs: number,
    tickIntervalMs: number,
    halfWidth: number,
    damageMul: number,
    maxBounces: number
  ): void {
    for (let i = 0; i < this.beams.length; i++) {
      const beam = this.beams[i];
      if (beam.active) continue;
      beam.active = true;
      beam.variant = variant;
      beam.attached = attached;
      beam.fixedX = x;
      beam.fixedY = y;
      beam.angle = angle;
      beam.sweepStart = sweepStart;
      beam.sweepEnd = sweepEnd;
      beam.elapsedMs = 0;
      beam.durationMs = Math.max(100, durationMs);
      beam.tickAccumMs = 0;
      beam.tickIntervalMs = Math.max(40, tickIntervalMs);
      beam.halfWidth = halfWidth;
      beam.damageMul = damageMul;
      beam.maxBounces = maxBounces;

      this.computeSegments(beam, x, y, angle, this.rt.scene.scale.width, this.rt.scene.scale.height);
      this.applyBeamDamage(beam);
      return;
    }
  }

  private computeSegments(
    beam: ArcaneBeamSlot,
    startX: number,
    startY: number,
    angle: number,
    w: number,
    h: number
  ): void {
    let x = startX;
    let y = startY;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    beam.ptsX[0] = x;
    beam.ptsY[0] = y;
    let segs = 0;

    for (let bounce = 0; bounce <= beam.maxBounces; bounce++) {
      if (beam.maxBounces === 0) {
        beam.ptsX[1] = x + dx * MAX_DIR_LEN;
        beam.ptsY[1] = y + dy * MAX_DIR_LEN;
        segs = 1;
        break;
      }

      let bestT = MAX_DIR_LEN;
      let hitVertical = false;
      let hitHorizontal = false;

      if (dx < -1e-6) {
        const t = (0 - x) / dx;
        if (t > EPS && t < bestT) {
          bestT = t;
          hitVertical = true;
          hitHorizontal = false;
        }
      } else if (dx > 1e-6) {
        const t = (w - x) / dx;
        if (t > EPS && t < bestT) {
          bestT = t;
          hitVertical = true;
          hitHorizontal = false;
        }
      }

      if (dy < -1e-6) {
        const t = (0 - y) / dy;
        if (t > EPS && t < bestT) {
          bestT = t;
          hitVertical = false;
          hitHorizontal = true;
        } else if (Math.abs(t - bestT) <= 0.01 && hitVertical) {
          hitHorizontal = true;
        }
      } else if (dy > 1e-6) {
        const t = (h - y) / dy;
        if (t > EPS && t < bestT) {
          bestT = t;
          hitVertical = false;
          hitHorizontal = true;
        } else if (Math.abs(t - bestT) <= 0.01 && hitVertical) {
          hitHorizontal = true;
        }
      }

      const nx = x + dx * bestT;
      const ny = y + dy * bestT;
      segs++;
      beam.ptsX[segs] = nx;
      beam.ptsY[segs] = ny;

      if (!hitVertical && !hitHorizontal) break;
      if (bounce === beam.maxBounces) break;

      if (hitVertical) dx = -dx;
      if (hitHorizontal) dy = -dy;
      x = Math.max(EPS, Math.min(w - EPS, nx + dx * EPS));
      y = Math.max(EPS, Math.min(h - EPS, ny + dy * EPS));
    }

    beam.segCount = segs;
  }

  private applyBeamDamage(beam: ArcaneBeamSlot): void {
    this.tickHitSet.clear();
    const children = this.rt.enemies.group.getChildren();

    for (let s = 0; s < beam.segCount; s++) {
      const ax = beam.ptsX[s];
      const ay = beam.ptsY[s];
      const bx = beam.ptsX[s + 1];
      const by = beam.ptsY[s + 1];

      for (let i = 0; i < children.length; i++) {
        const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active || this.tickHitSet.has(enemy)) continue;
        const r = beam.halfWidth + getEnemyHitRadius(enemy);
        if (distSqPointToSegment(enemy.x, enemy.y, ax, ay, bx, by) <= r * r) {
          this.tickHitSet.add(enemy);
          this.rt.damage.hitEnemy(enemy, beam.damageMul, enemy.x, enemy.y);
        }
      }

      if (isBossFightable(this.rt.ctx)) {
        const boss = this.rt.ctx.bossSprite;
        if (!this.tickHitSet.has(boss) && isSegmentHittingBoss(boss, ax, ay, bx, by, beam.halfWidth)) {
          this.tickHitSet.add(boss);
          this.rt.damage.hitBoss(beam.damageMul, boss.x, boss.y);
        }
      }
    }
  }

  private drawBeams(): void {
    const cfg = GAME_CONFIG.SKILLS.ARCANE_BEAM;
    const g = this.graphics;
    g.clear();
    this.hasDrawn = true;

    const pulse = 0.92 + 0.08 * Math.sin(this.rt.ctx.simTime * 0.055);
    for (let i = 0; i < this.beams.length; i++) {
      const beam = this.beams[i];
      if (!beam.active) continue;

      const remain = Math.max(0, 1 - beam.elapsedMs / Math.max(1, beam.durationMs));
      const fade = remain < 0.16 ? remain / 0.16 : 1;
      const color =
        beam.variant === "reflection"
          ? cfg.REFLECTION_COLOR
          : beam.variant === "sweep"
            ? cfg.SWEEP_COLOR
            : beam.variant === "disintegration"
              ? cfg.DISINTEGRATION_COLOR
              : cfg.BASE_COLOR;

      const outerW = beam.halfWidth * 2.2 * pulse;
      const midW = beam.halfWidth * 1.15 * pulse;
      const coreW = Math.max(3, Math.min(beam.halfWidth * 0.6, cfg.CORE_HALF_WIDTH_PX * 2)) * pulse;

      // Vẽ 3 lớp đường cộng sáng: hào quang ngoài -> thân neon -> lõi trắng sáng.
      g.lineStyle(outerW, color, 0.24 * fade);
      g.beginPath();
      g.moveTo(beam.ptsX[0], beam.ptsY[0]);
      for (let s = 1; s <= beam.segCount; s++) g.lineTo(beam.ptsX[s], beam.ptsY[s]);
      g.strokePath();

      g.lineStyle(midW, color, 0.72 * fade);
      g.beginPath();
      g.moveTo(beam.ptsX[0], beam.ptsY[0]);
      for (let s = 1; s <= beam.segCount; s++) g.lineTo(beam.ptsX[s], beam.ptsY[s]);
      g.strokePath();

      g.lineStyle(coreW, cfg.BASE_CORE_COLOR, 0.94 * fade);
      g.beginPath();
      g.moveTo(beam.ptsX[0], beam.ptsY[0]);
      for (let s = 1; s <= beam.segCount; s++) g.lineTo(beam.ptsX[s], beam.ptsY[s]);
      g.strokePath();

      // Điểm lóe tại nòng phát và các điểm nảy rìa màn hình.
      g.fillStyle(color, 0.48 * fade);
      g.fillCircle(beam.ptsX[0], beam.ptsY[0], beam.halfWidth * 1.15 * pulse);
      g.fillStyle(0xffffff, 0.92 * fade);
      g.fillCircle(beam.ptsX[0], beam.ptsY[0], beam.halfWidth * 0.48 * pulse);

      if (beam.maxBounces > 0) {
        for (let s = 1; s < beam.segCount; s++) {
          g.fillStyle(color, 0.55 * fade);
          g.fillCircle(beam.ptsX[s], beam.ptsY[s], beam.halfWidth * 0.95);
          g.fillStyle(0xffffff, 0.9 * fade);
          g.fillCircle(beam.ptsX[s], beam.ptsY[s], beam.halfWidth * 0.36);
        }
      }
    }
  }
}
