import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import type { ShipPose } from "../PlayerSystem";
import {
  collectNearestTargets,
  createTargetBuffer,
  distSqPointToSegment,
  findNearestTarget,
  getEnemyHitRadius,
  isBossFightable,
  isSegmentHittingBoss,
  type TargetRef
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

const DEFAULT_BOLT_POINTS = 10;
const LONG_BOLT_POINTS = 14;
const MAX_BOLT_POINTS = LONG_BOLT_POINTS;

interface LightningSlot {
  active: boolean;
  pointCount: number;
  ptsX: number[];
  ptsY: number[];
  elapsedMs: number;
  extendMs: number;
  fadeMs: number;
  width: number;
  color: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  prevProgress: number;
  halfWidth: number;
  damageMul: number;
  remainingBounces: number;
  isChain: boolean;
  sparkSpawned: boolean;
  hitTargets: Set<object>;
  chainExclude: Set<object>;
}

// Sốc Điện (Lv1–7): phóng tia điện ra trong 0,2s xuyên toàn bộ kẻ địch; hỗ trợ Điện Cảm (nảy chuỗi 1–3 địch
// lân cận, mỗi tia phóng trong 0,2s), Siêu Dẫn (giữ nguyên hình ảnh xuất hiện tức thì theo chuỗi 0,1s xuyên hết màn hình,
// sát thương ×3, kích cỡ ×2, hồi chiêu +40%) và Công Suất Lớn (50% tỉ lệ ×2 sát thương từng dòng, hồi chiêu −15%).
export class ElectricShockSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly bolts: LightningSlot[] = [];
  private readonly targets = createTargetBuffer();
  private readonly tmpTarget: TargetRef = this.targets[0];
  private readonly boltHitSet = new Set<object>();
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawn = false;
  private tipX = 0;
  private tipY = 0;
  private burstStats: ResolvedSkillStats | null = null;
  private burstIndex = 0;
  private burstTotal = 0;
  private burstTimerMs = 0;
  private lockedX = 0;
  private lockedY = 0;
  private lockedFallbackAngle = -Math.PI / 2;

  constructor(private readonly rt: SkillRuntime) {
    this.graphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.BOLT_POOL_SIZE; i++) {
      const ptsX: number[] = [];
      const ptsY: number[] = [];
      for (let p = 0; p < MAX_BOLT_POINTS; p++) {
        ptsX.push(0);
        ptsY.push(0);
      }
      this.bolts.push({
        active: false,
        pointCount: DEFAULT_BOLT_POINTS,
        ptsX,
        ptsY,
        elapsedMs: 0,
        extendMs: GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.EXTEND_DURATION_MS,
        fadeMs: GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.FADE_DURATION_MS,
        width: 3,
        color: GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.COLOR,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        prevProgress: 0,
        halfWidth: 14,
        damageMul: 1,
        remainingBounces: 0,
        isChain: false,
        sparkSpawned: false,
        hitTargets: new Set<object>(),
        chainExclude: new Set<object>()
      });
    }
  }

  isBusy(): boolean {
    return this.burstIndex < this.burstTotal;
  }

  reset(): void {
    for (const bolt of this.bolts) {
      bolt.active = false;
      bolt.hitTargets.clear();
      bolt.chainExclude.clear();
    }
    this.boltHitSet.clear();
    this.burstIndex = 0;
    this.burstTotal = 0;
    this.burstStats = null;
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const halfWidth = cfg.BASE_HALF_WIDTH_PX * stats.sizeMul;

    if (stats.attrs.has("superconductor")) {
      if (!findNearestTarget(this.rt, pose.x, pose.y, this.tmpTarget)) return false;

      this.burstStats = stats;
      this.burstTotal = stats.quantity;
      this.burstIndex = 0;
      this.burstTimerMs = cfg.SUPERCONDUCTOR_CHAIN_INTERVAL_MS;

      // Khóa cố định tọa độ mục tiêu tại thời điểm kích hoạt cho cả chuỗi sét.
      this.lockedX = this.tmpTarget.x;
      this.lockedY = this.tmpTarget.y;
      const dx = this.lockedX - pose.muzzleX;
      const dy = this.lockedY - pose.muzzleY;
      this.lockedFallbackAngle = Math.hypot(dx, dy) > 4 ? Math.atan2(dy, dx) : -Math.PI / 2;

      this.fireSuperconductorStep(stats);
      this.burstIndex = 1;
      return true;
    }

    const length = cfg.BASE_LENGTH_PX * stats.rangeMul;
    const isInduction = stats.attrs.has("induction");
    const isHighVoltage = stats.attrs.has("highVoltage");
    const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
    const fallbackSpreadRad = Phaser.Math.DegToRad(cfg.CONE_FALLBACK_DEG);

    for (let i = 0; i < stats.quantity; i++) {
      let angle: number;
      if (count > 0) {
        const tgt = this.targets[i % count];
        const baseAngle = Math.atan2(tgt.y - pose.muzzleY, tgt.x - pose.muzzleX);
        const dupIndex = Math.floor(i / count);
        const jitter = dupIndex === 0 ? 0 : (Math.random() - 0.5) * 0.16;
        angle = baseAngle + jitter;
      } else {
        const ratio = stats.quantity > 1 ? i / (stats.quantity - 1) - 0.5 : 0;
        angle = -Math.PI / 2 + ratio * fallbackSpreadRad;
      }

      const x1 = pose.muzzleX;
      const y1 = pose.muzzleY;
      const x2 = x1 + Math.cos(angle) * length;
      const y2 = y1 + Math.sin(angle) * length;

      // Công Suất Lớn: 50% tỉ lệ ×2 sát thương tính riêng theo từng dòng điện.
      const isOvercharged = isHighVoltage && Math.random() < cfg.HIGH_VOLTAGE_PROC_CHANCE;
      const boltDamageMul = isOvercharged
        ? stats.damageMultiplier * cfg.HIGH_VOLTAGE_DAMAGE_MUL
        : stats.damageMultiplier;
      const boltColor = isOvercharged
        ? cfg.HIGH_VOLTAGE_COLOR
        : isInduction
          ? cfg.INDUCTION_COLOR
          : cfg.COLOR;
      const boltWidth = (isOvercharged ? 4.2 : 3) * stats.sizeMul;
      const jitterPx = isOvercharged ? 16 : 12;
      const bounces = isInduction
        ? cfg.INDUCTION_CHAIN_MIN +
          Math.floor(Math.random() * (cfg.INDUCTION_CHAIN_MAX - cfg.INDUCTION_CHAIN_MIN + 1))
        : 0;

      this.spawnBolt(
        x1,
        y1,
        x2,
        y2,
        boltWidth,
        boltColor,
        jitterPx,
        DEFAULT_BOLT_POINTS,
        cfg.EXTEND_DURATION_MS,
        cfg.FADE_DURATION_MS,
        halfWidth,
        boltDamageMul,
        bounces,
        false
      );
    }

    const elecVariant = isHighVoltage ? "highVoltage" : isInduction ? "induction" : "normal";
    this.rt.ctx.soundMgr.playSkillElectric(elecVariant);
    return true;
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    if (this.isBusy()) {
      const activeStats = stats ?? this.burstStats;
      if (activeStats) {
        this.burstTimerMs -= dtMs;
        while (this.burstIndex < this.burstTotal && this.burstTimerMs <= 0) {
          this.fireSuperconductorStep(activeStats);
          this.burstIndex++;
          this.burstTimerMs += cfg.SUPERCONDUCTOR_CHAIN_INTERVAL_MS;
        }
      }
    }

    let anyActive = false;
    for (let i = 0; i < this.bolts.length; i++) {
      const bolt = this.bolts[i];
      if (!bolt.active) continue;
      bolt.elapsedMs += dtMs;

      if (bolt.extendMs > 0 && bolt.prevProgress < 1) {
        const nextProgress = Math.min(1, bolt.elapsedMs / bolt.extendMs);
        const ax = bolt.x1 + (bolt.x2 - bolt.x1) * bolt.prevProgress;
        const ay = bolt.y1 + (bolt.y2 - bolt.y1) * bolt.prevProgress;
        const bx = bolt.x1 + (bolt.x2 - bolt.x1) * nextProgress;
        const by = bolt.y1 + (bolt.y2 - bolt.y1) * nextProgress;
        bolt.prevProgress = nextProgress;

        const firstHit = this.damageAlongSegment(
          ax,
          ay,
          bx,
          by,
          bolt.halfWidth,
          bolt.damageMul,
          bolt.hitTargets
        );

        if (!bolt.isChain) {
          if (firstHit && !bolt.sparkSpawned && bolt.remainingBounces === 0) {
            bolt.sparkSpawned = true;
            this.rt.effects.spawnSkillBlast(firstHit.x, firstHit.y, 18, bolt.color, 100, 0);
          } else if (firstHit && bolt.remainingBounces > 0) {
            const hitX = firstHit.x;
            const hitY = firstHit.y;
            const hitSprite = firstHit.sprite;
            const bouncesLeft = bolt.remainingBounces;
            bolt.remainingBounces = 0;
            bolt.chainExclude.clear();
            bolt.chainExclude.add(hitSprite);
            this.spawnNextInductionChain(hitX, hitY, bolt, bouncesLeft, cfg);
          }
        } else if (nextProgress >= 1) {
          this.rt.effects.spawnSkillBlast(
            bolt.x2,
            bolt.y2,
            cfg.INDUCTION_SPARK_RING_PX,
            cfg.INDUCTION_CHAIN_COLOR,
            110,
            0
          );
          if (bolt.remainingBounces > 0) {
            const bouncesLeft = bolt.remainingBounces;
            bolt.remainingBounces = 0;
            this.spawnNextInductionChain(bolt.x2, bolt.y2, bolt, bouncesLeft, cfg);
          }
        }
      }

      if (bolt.elapsedMs >= bolt.extendMs + bolt.fadeMs) {
        bolt.active = false;
      } else {
        anyActive = true;
      }
    }

    if (!anyActive) {
      if (this.hasDrawn) {
        this.graphics.clear();
        this.hasDrawn = false;
      }
      return;
    }

    this.graphics.clear();
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      const progress = bolt.extendMs > 0 ? Math.min(1, bolt.elapsedMs / bolt.extendMs) : 1;
      const alpha =
        bolt.elapsedMs <= bolt.extendMs
          ? 1
          : Math.max(0, 1 - (bolt.elapsedMs - bolt.extendMs) / Math.max(1, bolt.fadeMs));

      this.graphics.fillStyle(bolt.color, alpha * 0.36);
      this.graphics.fillCircle(bolt.ptsX[0], bolt.ptsY[0], bolt.width * 2.1);
      this.graphics.fillStyle(0xffffff, alpha * 0.85);
      this.graphics.fillCircle(bolt.ptsX[0], bolt.ptsY[0], bolt.width * 0.85);

      this.drawPartialPolyline(bolt, progress, bolt.width * 4.2, bolt.color, alpha * 0.16);
      this.drawPartialPolyline(bolt, progress, bolt.width * 2.1, bolt.color, alpha * 0.48);
      this.drawPartialPolyline(
        bolt,
        progress,
        Math.max(1.6, bolt.width * 0.72),
        0xffffff,
        alpha * 0.96
      );

      if (progress < 1) {
        this.graphics.fillStyle(bolt.color, 0.55);
        this.graphics.fillCircle(this.tipX, this.tipY, bolt.width * 2.3);
        this.graphics.fillStyle(0xffffff, 0.95);
        this.graphics.fillCircle(this.tipX, this.tipY, bolt.width * 0.95);
      }
    }
    if (this.isBusy()) {
      const pulse = 0.45 + 0.35 * Math.sin(this.rt.ctx.simTime * 0.03);
      this.graphics.lineStyle(2, cfg.SUPERCONDUCTOR_COLOR, pulse);
      this.graphics.strokeCircle(this.lockedX, this.lockedY, cfg.SUPERCONDUCTOR_HIT_RING_PX * 0.75);
    }
    this.hasDrawn = true;
  }

  private fireSuperconductorStep(stats: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const halfWidth = cfg.BASE_HALF_WIDTH_PX * stats.sizeMul;

    // Siêu Dẫn giữ nguyên: nhắm qua vị trí đã khóa, xuất hiện tức thì xuyên hết màn hình.
    const dx = this.lockedX - pose.muzzleX;
    const dy = this.lockedY - pose.muzzleY;
    const angle = Math.hypot(dx, dy) > 4 ? Math.atan2(dy, dx) : this.lockedFallbackAngle;
    const x1 = pose.muzzleX;
    const y1 = pose.muzzleY;
    const x2 = x1 + Math.cos(angle) * cfg.SUPERCONDUCTOR_BEAM_LENGTH_PX;
    const y2 = y1 + Math.sin(angle) * cfg.SUPERCONDUCTOR_BEAM_LENGTH_PX;

    const boltWidth = cfg.SUPERCONDUCTOR_WIDTH_PX * stats.sizeMul;
    this.spawnBolt(
      x1,
      y1,
      x2,
      y2,
      boltWidth,
      cfg.SUPERCONDUCTOR_COLOR,
      cfg.SUPERCONDUCTOR_JITTER_PX,
      LONG_BOLT_POINTS,
      0,
      cfg.BOLT_DURATION_MS,
      halfWidth,
      stats.damageMultiplier,
      0,
      false
    );
    this.boltHitSet.clear();
    this.damageAlongSegment(x1, y1, x2, y2, halfWidth, stats.damageMultiplier, this.boltHitSet);
    this.rt.effects.spawnSkillBlast(
      this.lockedX,
      this.lockedY,
      cfg.SUPERCONDUCTOR_HIT_RING_PX * 0.7 * stats.sizeMul,
      cfg.SUPERCONDUCTOR_COLOR,
      130,
      0
    );
    this.rt.effects.triggerShake(1.8, 90);
    this.rt.ctx.soundMgr.playSkillElectric("superconductor");
  }

  private spawnNextInductionChain(
    fromX: number,
    fromY: number,
    sourceBolt: LightningSlot,
    bouncesLeft: number,
    cfg: typeof GAME_CONFIG.SKILLS.ELECTRIC_SHOCK
  ): void {
    if (
      !findNearestTarget(
        this.rt,
        fromX,
        fromY,
        this.tmpTarget,
        sourceBolt.chainExclude,
        cfg.INDUCTION_CHAIN_RANGE_PX
      )
    ) {
      return;
    }

    const nx = this.tmpTarget.sprite.x;
    const ny = this.tmpTarget.sprite.y;
    const nextSprite = this.tmpTarget.sprite;

    const child = this.spawnBolt(
      fromX,
      fromY,
      nx,
      ny,
      2.8,
      cfg.INDUCTION_CHAIN_COLOR,
      10,
      DEFAULT_BOLT_POINTS,
      cfg.EXTEND_DURATION_MS,
      cfg.FADE_DURATION_MS,
      sourceBolt.halfWidth,
      sourceBolt.damageMul,
      bouncesLeft - 1,
      true
    );
    if (!child) return;

    child.chainExclude.clear();
    for (const excluded of sourceBolt.chainExclude) {
      child.chainExclude.add(excluded);
    }
    child.chainExclude.add(nextSprite);
    this.rt.ctx.soundMgr.playSkillElectric("miniZap");
  }

  // Đánh trúng toàn bộ kẻ địch chạm đoạn tia (trừ các mục tiêu đã trúng bởi chính tia này) và trả về mục tiêu gần gốc nhất.
  private damageAlongSegment(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfWidth: number,
    damageMul: number,
    hitSet: Set<object>
  ): TargetRef | null {
    let firstSprite: Phaser.Physics.Arcade.Sprite | null = null;
    let firstKind: "enemy" | "boss" = "enemy";
    let firstX = 0;
    let firstY = 0;
    let bestDistSq = Number.POSITIVE_INFINITY;

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || hitSet.has(enemy)) continue;
      const r = halfWidth + getEnemyHitRadius(enemy);
      if (distSqPointToSegment(enemy.x, enemy.y, ax, ay, bx, by) > r * r) continue;
      hitSet.add(enemy);

      const ex = enemy.x;
      const ey = enemy.y;
      const dSq = (ex - ax) * (ex - ax) + (ey - ay) * (ey - ay);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        firstSprite = enemy;
        firstKind = "enemy";
        firstX = ex;
        firstY = ey;
      }
      this.rt.damage.hitEnemy(enemy, damageMul, ex, ey);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!hitSet.has(boss) && isSegmentHittingBoss(boss, ax, ay, bx, by, halfWidth)) {
        hitSet.add(boss);
        const dSq = (boss.x - ax) * (boss.x - ax) + (boss.y - ay) * (boss.y - ay);
        if (dSq < bestDistSq) {
          firstSprite = boss;
          firstKind = "boss";
          firstX = boss.x;
          firstY = boss.y;
        }
        this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
      }
    }

    if (!firstSprite) return null;
    this.tmpTarget.kind = firstKind;
    this.tmpTarget.sprite = firstSprite;
    this.tmpTarget.x = firstX;
    this.tmpTarget.y = firstY;
    return this.tmpTarget;
  }

  private spawnBolt(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    color: number,
    jitterPx: number,
    pointCount: number,
    extendMs: number,
    fadeMs: number,
    halfWidth: number,
    damageMul: number,
    remainingBounces: number,
    isChain: boolean
  ): LightningSlot | undefined {
    let slot: LightningSlot | undefined;
    let oldest = this.bolts[0];
    for (const candidate of this.bolts) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    const ptsCount = Math.min(MAX_BOLT_POINTS, Math.max(2, pointCount));
    slot.active = true;
    slot.pointCount = ptsCount;
    slot.elapsedMs = 0;
    slot.extendMs = extendMs;
    slot.fadeMs = fadeMs;
    slot.width = width;
    slot.color = color;
    slot.x1 = x1;
    slot.y1 = y1;
    slot.x2 = x2;
    slot.y2 = y2;
    slot.prevProgress = extendMs > 0 ? 0 : 1;
    slot.halfWidth = halfWidth;
    slot.damageMul = damageMul;
    slot.remainingBounces = remainingBounces;
    slot.isChain = isChain;
    slot.sparkSpawned = false;
    slot.hitTargets.clear();
    slot.chainExclude.clear();

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    for (let i = 0; i < ptsCount; i++) {
      const t = i / (ptsCount - 1);
      const sign = i % 2 === 1 ? 1 : -1;
      const offset = i === 0 || i === ptsCount - 1 ? 0 : sign * (0.6 + Math.random() * 0.4) * jitterPx;
      slot.ptsX[i] = x1 + dx * t + nx * offset;
      slot.ptsY[i] = y1 + dy * t + ny * offset;
    }
    return slot;
  }

  private drawPartialPolyline(
    bolt: LightningSlot,
    progress: number,
    width: number,
    color: number,
    alpha: number
  ): void {
    this.graphics.lineStyle(width, color, alpha);
    this.graphics.beginPath();
    this.graphics.moveTo(bolt.ptsX[0], bolt.ptsY[0]);

    if (progress >= 1) {
      for (let i = 1; i < bolt.pointCount; i++) {
        this.graphics.lineTo(bolt.ptsX[i], bolt.ptsY[i]);
      }
      this.tipX = bolt.ptsX[bolt.pointCount - 1];
      this.tipY = bolt.ptsY[bolt.pointCount - 1];
    } else {
      const segTotal = bolt.pointCount - 1;
      const scaled = Math.max(0, progress) * segTotal;
      const wholeSegs = Math.min(segTotal, Math.floor(scaled));
      const frac = scaled - wholeSegs;
      for (let i = 1; i <= wholeSegs; i++) {
        this.graphics.lineTo(bolt.ptsX[i], bolt.ptsY[i]);
      }
      if (wholeSegs < segTotal) {
        this.tipX = bolt.ptsX[wholeSegs] + (bolt.ptsX[wholeSegs + 1] - bolt.ptsX[wholeSegs]) * frac;
        this.tipY = bolt.ptsY[wholeSegs] + (bolt.ptsY[wholeSegs + 1] - bolt.ptsY[wholeSegs]) * frac;
        this.graphics.lineTo(this.tipX, this.tipY);
      } else {
        this.tipX = bolt.ptsX[bolt.pointCount - 1];
        this.tipY = bolt.ptsY[bolt.pointCount - 1];
      }
    }

    this.graphics.strokePath();
  }
}
