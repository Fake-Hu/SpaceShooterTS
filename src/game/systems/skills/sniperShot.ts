import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import type { ShipPose } from "../PlayerSystem";
import {
  applyAoeDamage,
  collectNearestTargets,
  createTargetBuffer,
  dealDamageToTarget
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

interface BeamSlot {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  elapsedMs: number;
  durationMs: number;
  width: number;
  color: number;
}

interface PendingSniperAction {
  active: boolean;
  delayLeftMs: number;
  kind: "burst" | "carpet";
  isStardust: boolean;
  quantity: number;
  damageMul: number;
  rangeMul: number;
}

const MAX_PENDING_SNIPER = 24;

// Đạn Bắn Tỉa (Lv1–7): bắn tức thì vào [số lượng] kẻ địch gần nhất; hỗ trợ Bụi Sao (1–3 đợt liên tiếp),
// Rải Bom (bắn tuần tự hình nón 85° kèm nổ vùng) và Khai Phá (hợp toàn bộ thành 1 phát nổ cực đại).
export class SniperShotSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly beams: BeamSlot[] = [];
  private readonly pending: PendingSniperAction[] = [];
  private readonly targets = createTargetBuffer();
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawn = false;
  private stardustColorIdx = 0;

  constructor(private readonly rt: SkillRuntime) {
    this.graphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < GAME_CONFIG.SKILLS.SNIPER_SHOT.BEAM_POOL_SIZE; i++) {
      this.beams.push({
        active: false,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        elapsedMs: 0,
        durationMs: GAME_CONFIG.SKILLS.SNIPER_SHOT.BEAM_DURATION_MS,
        width: GAME_CONFIG.SKILLS.SNIPER_SHOT.BEAM_WIDTH_PX,
        color: GAME_CONFIG.SKILLS.SNIPER_SHOT.BEAM_COLOR
      });
    }
    for (let i = 0; i < MAX_PENDING_SNIPER; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        kind: "burst",
        isStardust: false,
        quantity: 1,
        damageMul: 1,
        rangeMul: 1
      });
    }
  }

  reset(): void {
    this.stardustColorIdx = 0;
    for (const beam of this.beams) beam.active = false;
    for (const item of this.pending) item.active = false;
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.SNIPER_SHOT;
    const pose = this.rt.player.getShipPose(this.shipPose);

    if (stats.attrs.has("carpetBomb")) {
      this.fireCarpetStrike(pose, stats.damageMultiplier, stats.rangeMul);
      for (let i = 1; i < stats.quantity; i++) {
        this.queueAction(
          i * cfg.CARPET_SHOT_INTERVAL_MS,
          "carpet",
          false,
          1,
          stats.damageMultiplier,
          stats.rangeMul
        );
      }
      return true;
    }

    if (stats.attrs.has("excavate")) {
      const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
      if (count === 0) return false;
      const primary = this.targets[0];
      const tx = primary.x;
      const ty = primary.y;
      const radius =
        cfg.CARPET_RADIUS_PX *
        stats.rangeMul *
        (cfg.EXCAVATE_BASE_RADIUS_MUL + cfg.EXCAVATE_RADIUS_PER_QTY * stats.quantity);
      this.addBeam(pose.muzzleX, pose.muzzleY, tx, ty, cfg.BEAM_WIDTH_PX * 2.5, cfg.EXCAVATE_COLOR);
      this.rt.effects.spawnSkillBlast(tx, ty, radius, cfg.EXCAVATE_COLOR, cfg.EXCAVATE_RING_MS, 96);
      this.rt.effects.spawnSkillBlast(
        tx,
        ty,
        radius * cfg.EXCAVATE_CORE_RATIO,
        cfg.EXCAVATE_CORE_RING_COLOR,
        cfg.EXCAVATE_RING_MS,
        0
      );
      this.rt.effects.triggerShake(4.5, 170);
      applyAoeDamage(
        this.rt,
        tx,
        ty,
        radius,
        stats.damageMultiplier,
        cfg.EXCAVATE_CORE_RATIO,
        stats.damageMultiplier * cfg.EXCAVATE_OUTER_DAMAGE_RATIO
      );
      this.rt.ctx.soundMgr.playSkillSniper("excavate");
      return true;
    }

    const isStardust = stats.attrs.has("stardust");
    const fired = this.fireNearestBurst(pose, stats.quantity, stats.damageMultiplier, isStardust);
    if (!fired) return false;

    if (isStardust) {
      const bursts =
        cfg.STARDUST_MIN_BURSTS +
        Math.floor(Math.random() * (cfg.STARDUST_MAX_BURSTS - cfg.STARDUST_MIN_BURSTS + 1));
      for (let b = 1; b < bursts; b++) {
        this.queueAction(
          b * cfg.STARDUST_BURST_INTERVAL_MS,
          "burst",
          true,
          stats.quantity,
          stats.damageMultiplier,
          stats.rangeMul
        );
      }
    }
    return true;
  }

  update(dtMs: number): void {
    const pose = this.rt.player.getShipPose(this.shipPose);
    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      if (item.kind === "carpet") {
        this.fireCarpetStrike(pose, item.damageMul, item.rangeMul);
      } else {
        this.fireNearestBurst(pose, item.quantity, item.damageMul, item.isStardust);
      }
    }

    let anyActive = false;
    for (const beam of this.beams) {
      if (!beam.active) continue;
      beam.elapsedMs += dtMs;
      if (beam.elapsedMs >= beam.durationMs) {
        beam.active = false;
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
    for (const beam of this.beams) {
      if (!beam.active) continue;
      const alpha = Math.max(0, 1 - beam.elapsedMs / beam.durationMs);
      this.graphics.fillStyle(beam.color, alpha * 0.42);
      this.graphics.fillCircle(beam.x1, beam.y1, beam.width * 2);
      this.graphics.fillStyle(0xffffff, alpha * 0.85);
      this.graphics.fillCircle(beam.x1, beam.y1, beam.width * 0.9);
      this.graphics.lineStyle(beam.width * 4.4, beam.color, alpha * 0.16);
      this.graphics.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);
      this.graphics.lineStyle(beam.width * 2.2, beam.color, alpha * 0.48);
      this.graphics.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);
      this.graphics.lineStyle(beam.width * 0.8, 0xffffff, alpha * 0.96);
      this.graphics.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);
    }
    this.hasDrawn = true;
  }

  private fireNearestBurst(
    pose: ShipPose,
    quantity: number,
    damageMul: number,
    isStardust: boolean
  ): boolean {
    const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
    if (count === 0) return false;

    const cfg = GAME_CONFIG.SKILLS.SNIPER_SHOT;
    const shots = Math.min(quantity, count);
    for (let i = 0; i < shots; i++) {
      const picked = this.targets[i];
      if (!picked.sprite.active) continue;
      const tx = picked.sprite.x;
      const ty = picked.sprite.y;
      const color = isStardust
        ? cfg.STARDUST_COLORS[this.stardustColorIdx++ % cfg.STARDUST_COLORS.length]
        : cfg.BEAM_COLOR;
      const width = isStardust ? cfg.BEAM_WIDTH_PX * 1.15 : cfg.BEAM_WIDTH_PX;
      this.addBeam(pose.muzzleX, pose.muzzleY, tx, ty, width, color);
      if (isStardust) {
        this.rt.effects.spawnSkillBlast(tx, ty, 24, color, 120, 0);
      } else {
        this.rt.effects.spawnSkillBlast(tx, ty, 20, cfg.BEAM_COLOR, 105, 0);
      }
      dealDamageToTarget(this.rt, picked, damageMul, tx, ty);
    }
    this.rt.ctx.soundMgr.playSkillSniper(isStardust ? "stardust" : "normal");
    return true;
  }

  private fireCarpetStrike(pose: ShipPose, damageMul: number, rangeMul: number): void {
    const cfg = GAME_CONFIG.SKILLS.SNIPER_SHOT;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const coneRad = Phaser.Math.DegToRad(cfg.CARPET_CONE_DEG);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * coneRad;
    const maxDist = Math.min(cfg.CARPET_MAX_RANGE_PX, h * 0.78);
    const dist = cfg.CARPET_MIN_RANGE_PX + Math.random() * Math.max(40, maxDist - cfg.CARPET_MIN_RANGE_PX);
    const tx = Phaser.Math.Clamp(pose.muzzleX + Math.cos(angle) * dist, 42, w - 42);
    const ty = Phaser.Math.Clamp(pose.muzzleY + Math.sin(angle) * dist, 56, h - 90);
    const radius = cfg.CARPET_RADIUS_PX * rangeMul;

    this.addBeam(pose.muzzleX, pose.muzzleY, tx, ty, cfg.BEAM_WIDTH_PX * 1.4, cfg.CARPET_COLOR);
    this.rt.effects.spawnSkillBlast(tx, ty, radius, cfg.CARPET_RING_COLOR, 240, 56);
    applyAoeDamage(this.rt, tx, ty, radius, damageMul);
    this.rt.ctx.soundMgr.playSkillSniper("carpet");
  }

  private queueAction(
    delayMs: number,
    kind: "burst" | "carpet",
    isStardust: boolean,
    quantity: number,
    damageMul: number,
    rangeMul: number
  ): void {
    for (const slot of this.pending) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.kind = kind;
        slot.isStardust = isStardust;
        slot.quantity = quantity;
        slot.damageMul = damageMul;
        slot.rangeMul = rangeMul;
        return;
      }
    }
  }

  private addBeam(x1: number, y1: number, x2: number, y2: number, width: number, color: number): void {
    const cfg = GAME_CONFIG.SKILLS.SNIPER_SHOT;
    let slot: BeamSlot | undefined;
    let oldest = this.beams[0];
    for (const candidate of this.beams) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.x1 = x1;
    slot.y1 = y1;
    slot.x2 = x2;
    slot.y2 = y2;
    slot.elapsedMs = 0;
    slot.durationMs = cfg.BEAM_DURATION_MS;
    slot.width = width;
    slot.color = color;
  }
}
