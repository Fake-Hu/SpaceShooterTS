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

const BOLT_POINTS = 6;

interface LightningSlot {
  active: boolean;
  ptsX: number[];
  ptsY: number[];
  elapsedMs: number;
  durationMs: number;
  width: number;
  color: number;
}

// Sốc Điện (Lv1–7): phóng tia điện ngắn xuyên toàn bộ kẻ địch; hỗ trợ Điện Cảm (nảy chuỗi 1–3 địch lân cận),
// Siêu Dẫn (phóng trực tiếp vào địch gần nhất bỏ giới hạn dài, kích cỡ ×2, sát thương ×3) và Công Suất Lớn (dài ×4).
export class ElectricShockSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly bolts: LightningSlot[] = [];
  private readonly targets = createTargetBuffer();
  private readonly tmpTarget: TargetRef = this.targets[0];
  private readonly chainExclude = new Set<object>();
  private readonly boltHitSet = new Set<object>();
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.graphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.BOLT_POOL_SIZE; i++) {
      const ptsX: number[] = [];
      const ptsY: number[] = [];
      for (let p = 0; p < BOLT_POINTS; p++) {
        ptsX.push(0);
        ptsY.push(0);
      }
      this.bolts.push({
        active: false,
        ptsX,
        ptsY,
        elapsedMs: 0,
        durationMs: GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.BOLT_DURATION_MS,
        width: 3,
        color: GAME_CONFIG.SKILLS.ELECTRIC_SHOCK.COLOR
      });
    }
  }

  reset(): void {
    for (const bolt of this.bolts) bolt.active = false;
    this.chainExclude.clear();
    this.boltHitSet.clear();
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const halfWidth = cfg.BASE_HALF_WIDTH_PX * stats.sizeMul;

    if (stats.attrs.has("superconductor")) {
      return this.fireSuperconductor(pose, stats, halfWidth);
    }

    const length = cfg.BASE_LENGTH_PX * stats.rangeMul;
    const isInduction = stats.attrs.has("induction");
    const isHighVoltage = stats.attrs.has("highVoltage");
    const boltColor = isHighVoltage
      ? cfg.HIGH_VOLTAGE_COLOR
      : isInduction
        ? cfg.INDUCTION_COLOR
        : cfg.COLOR;
    const boltWidth = (isHighVoltage ? 3.6 : 3) * stats.sizeMul;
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

      // Giữ hiệu ứng sét răng cưa; khi chưa nâng cấp Điện Cảm chỉ gây sát thương dọc tia thẳng như laser.
      this.spawnBoltGraphic(x1, y1, x2, y2, boltWidth, boltColor, 12);
      const firstHit = this.damageAlongSegment(x1, y1, x2, y2, halfWidth, stats.damageMultiplier);

      if (isInduction && firstHit) {
        this.runInductionChains(firstHit, stats.damageMultiplier, halfWidth);
      }
    }

    this.rt.ctx.soundMgr.playShoot();
    return true;
  }

  update(dtMs: number): void {
    let anyActive = false;
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.elapsedMs += dtMs;
      if (bolt.elapsedMs >= bolt.durationMs) {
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
      const alpha = Math.max(0, 1 - bolt.elapsedMs / bolt.durationMs);
      this.drawPolyline(bolt, bolt.width * 4.2, bolt.color, alpha * 0.16);
      this.drawPolyline(bolt, bolt.width * 2.1, bolt.color, alpha * 0.48);
      this.drawPolyline(bolt, Math.max(1.6, bolt.width * 0.72), 0xffffff, alpha * 0.96);
    }
    this.hasDrawn = true;
  }

  private fireSuperconductor(
    pose: ShipPose,
    stats: ResolvedSkillStats,
    halfWidth: number
  ): boolean {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
    if (count === 0) return false;

    for (let i = 0; i < stats.quantity; i++) {
      let target = this.targets[i % count];
      if (!target.sprite.active) {
        if (!findNearestTarget(this.rt, pose.muzzleX, pose.muzzleY, this.tmpTarget)) break;
        target = this.tmpTarget;
      }

      const tx = target.sprite.x;
      const ty = target.sprite.y;
      this.spawnBoltGraphic(
        pose.muzzleX,
        pose.muzzleY,
        tx,
        ty,
        3.4 * stats.sizeMul,
        cfg.SUPERCONDUCTOR_COLOR,
        14
      );
      // Sát thương dọc theo tia phóng trực tiếp của Siêu Dẫn (bỏ giới hạn dài, kích cỡ ×2).
      this.damageAlongSegment(pose.muzzleX, pose.muzzleY, tx, ty, halfWidth, stats.damageMultiplier);
      this.rt.effects.spawnSkillBlast(
        tx,
        ty,
        cfg.SUPERCONDUCTOR_HIT_RING_PX * stats.sizeMul,
        cfg.SUPERCONDUCTOR_COLOR,
        130,
        0
      );
    }

    this.rt.ctx.soundMgr.playShoot();
    return true;
  }

  private runInductionChains(firstHit: TargetRef, damageMul: number, halfWidth: number): void {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
    const bounces =
      cfg.INDUCTION_CHAIN_MIN +
      Math.floor(Math.random() * (cfg.INDUCTION_CHAIN_MAX - cfg.INDUCTION_CHAIN_MIN + 1));

    this.chainExclude.clear();
    this.chainExclude.add(firstHit.sprite);
    let curX = firstHit.x;
    let curY = firstHit.y;

    for (let b = 0; b < bounces; b++) {
      if (
        !findNearestTarget(
          this.rt,
          curX,
          curY,
          this.tmpTarget,
          this.chainExclude,
          cfg.INDUCTION_CHAIN_RANGE_PX
        )
      ) {
        break;
      }
      const next = this.tmpTarget;
      const nx = next.sprite.x;
      const ny = next.sprite.y;
      this.chainExclude.add(next.sprite);

      this.spawnBoltGraphic(curX, curY, nx, ny, 2.8, cfg.INDUCTION_CHAIN_COLOR, 10);
      this.rt.effects.spawnSkillBlast(
        nx,
        ny,
        cfg.INDUCTION_SPARK_RING_PX,
        cfg.INDUCTION_CHAIN_COLOR,
        110,
        0
      );
      this.damageAlongSegment(curX, curY, nx, ny, halfWidth, damageMul);
      curX = nx;
      curY = ny;
    }
  }

  // Đánh trúng toàn bộ kẻ địch chạm tia và trả về mục tiêu đầu tiên (gần gốc tia nhất) cho Điện Cảm.
  private damageAlongSegment(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfWidth: number,
    damageMul: number
  ): TargetRef | null {
    this.boltHitSet.clear();
    let firstSprite: Phaser.Physics.Arcade.Sprite | null = null;
    let firstKind: "enemy" | "boss" = "enemy";
    let firstX = 0;
    let firstY = 0;
    let bestDistSq = Number.POSITIVE_INFINITY;

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || this.boltHitSet.has(enemy)) continue;
      const r = halfWidth + getEnemyHitRadius(enemy);
      if (distSqPointToSegment(enemy.x, enemy.y, ax, ay, bx, by) > r * r) continue;
      this.boltHitSet.add(enemy);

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
      if (!this.boltHitSet.has(boss) && isSegmentHittingBoss(boss, ax, ay, bx, by, halfWidth)) {
        this.boltHitSet.add(boss);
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

  private spawnBoltGraphic(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    color: number,
    jitterPx: number
  ): void {
    const cfg = GAME_CONFIG.SKILLS.ELECTRIC_SHOCK;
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

    slot.active = true;
    slot.elapsedMs = 0;
    slot.durationMs = cfg.BOLT_DURATION_MS;
    slot.width = width;
    slot.color = color;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    for (let i = 0; i < BOLT_POINTS; i++) {
      const t = i / (BOLT_POINTS - 1);
      const offset = i === 0 || i === BOLT_POINTS - 1 ? 0 : (Math.random() - 0.5) * 2 * jitterPx;
      slot.ptsX[i] = x1 + dx * t + nx * offset;
      slot.ptsY[i] = y1 + dy * t + ny * offset;
    }
  }

  private drawPolyline(bolt: LightningSlot, width: number, color: number, alpha: number): void {
    this.graphics.lineStyle(width, color, alpha);
    this.graphics.beginPath();
    this.graphics.moveTo(bolt.ptsX[0], bolt.ptsY[0]);
    for (let i = 1; i < BOLT_POINTS; i++) {
      this.graphics.lineTo(bolt.ptsX[i], bolt.ptsY[i]);
    }
    this.graphics.strokePath();
  }
}
