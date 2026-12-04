import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_FLASH_AURA_KEY,
  SKILL_FLASH_SPLATTER_KEY,
  SKILL_FLASH_STAR_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import {
  collectNearestTargets,
  createTargetBuffer,
  getEnemyHitRadius,
  isBossFightable
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type FlashVariant = "normal" | "horizon" | "obliterate" | "heavenFall";
type FlashSparkKind = "star" | "splatter";

interface FlashBeamSlot {
  active: boolean;
  variant: FlashVariant;
  startX: number;
  startY: number;
  dirX: number;
  dirY: number;
  length: number;
  halfWidth: number;
  elapsedMs: number;
  durationMs: number;
  prevSweepDist: number;
  damageMul: number;
  nextSparkDist: number;
  seed: number;
  auraSprite: Phaser.GameObjects.Image;
  centerAuraSprite: Phaser.GameObjects.Image;
  hitSet: Set<object>;
}

interface FlashStarSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  kind: FlashSparkKind;
  elapsedMs: number;
  durationMs: number;
  peakScale: number;
  rotSpeed: number;
}

interface PendingFlashAction {
  active: boolean;
  delayLeftMs: number;
  variant: FlashVariant;
  damageMul: number;
  sizeMul: number;
}

const STEP_WIDTH_RATIOS = [0.65, 1.45, 2.35, 1.05, 1.95, 0.72, 2.6, 1.2, 0.55];
const TAIL_SPINE_DASHES = 16;
const TAIL_SIDE_DASHES = 14;
const HEAD_SWEEP_END_T = 0.42;
const TAIL_CHASE_START_T = 0.08;
const TAIL_CHASE_SPAN_T = 0.64;

function beamHash(seed: number, index: number): number {
  const raw = Math.sin((seed + 1) * 12.9898 + index * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

// Ánh Chớp (Lv1–7): tia sáng xoẹt qua trong 0,4s rồi rút đuôi để lại các tàn nét đứt đoạn ở đuôi vệt sáng,
// áp dụng đồng nhất cho cả bản thường, Chân Trời, Xoá Sổ và Đoạ Thiên.
export class FlashShockSkill implements SkillBehavior {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly darkGraphics: Phaser.GameObjects.Graphics;
  private readonly beams: FlashBeamSlot[] = [];
  private readonly stars: FlashStarSlot[] = [];
  private readonly pending: PendingFlashAction[] = [];
  private readonly targets = createTargetBuffer();
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private hasDrawn = false;
  private hasDrawnDark = false;
  private heavenFallCycle = 0;
  private lastHeavenX = GAME_CONFIG.CANVAS_WIDTH / 2;
  private lastHeavenY = GAME_CONFIG.CANVAS_HEIGHT * 0.4;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    this.graphics = rt.scene.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    // Lớp Normal blend riêng ở depth cao hơn để vẽ lõi đen tuyền viền trắng sắc nét cho Đoạ Thiên.
    this.darkGraphics = rt.scene.add.graphics().setDepth(8).setBlendMode(Phaser.BlendModes.NORMAL);

    for (let i = 0; i < cfg.BEAM_POOL_SIZE; i++) {
      const auraSprite = rt.scene.add
        .image(0, 0, SKILL_FLASH_AURA_KEY)
        .setDepth(6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setOrigin(0.5, 1)
        .setVisible(false);
      const centerAuraSprite = rt.scene.add
        .image(0, 0, SKILL_FLASH_AURA_KEY)
        .setDepth(6.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setOrigin(0.5, 1)
        .setVisible(false);

      this.beams.push({
        active: false,
        variant: "normal",
        startX: 0,
        startY: 0,
        dirX: 0,
        dirY: -1,
        length: 0,
        halfWidth: cfg.BASE_WIDTH_PX / 2,
        elapsedMs: 0,
        durationMs: cfg.SWEEP_DURATION_MS,
        prevSweepDist: 0,
        damageMul: 1,
        nextSparkDist: 60,
        seed: i,
        auraSprite,
        centerAuraSprite,
        hitSet: new Set<object>()
      });
    }

    for (let i = 0; i < cfg.STAR_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_FLASH_SPLATTER_KEY)
        .setDepth(9)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.stars.push({
        obj,
        active: false,
        kind: "splatter",
        elapsedMs: 0,
        durationMs: 240,
        peakScale: 1,
        rotSpeed: 0.45
      });
    }

    for (let i = 0; i < cfg.PENDING_CHAIN_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        variant: "obliterate",
        damageMul: 1,
        sizeMul: 1
      });
    }
  }

  isBusy(): boolean {
    for (const item of this.pending) {
      if (item.active) return true;
    }
    return false;
  }

  reset(): void {
    this.heavenFallCycle = 0;
    this.lastHeavenX = this.rt.scene.scale.width / 2;
    this.lastHeavenY = this.rt.scene.scale.height * 0.4;
    for (const beam of this.beams) {
      beam.active = false;
      beam.hitSet.clear();
      beam.auraSprite.setVisible(false);
      beam.centerAuraSprite.setVisible(false);
    }
    for (const star of this.stars) {
      star.active = false;
      star.obj.setVisible(false);
    }
    for (const item of this.pending) {
      item.active = false;
    }
    if (this.hasDrawn) {
      this.graphics.clear();
      this.hasDrawn = false;
    }
    if (this.hasDrawnDark) {
      this.darkGraphics.clear();
      this.hasDrawnDark = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;

    if (stats.attrs.has("heavenFall")) {
      const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
      if (count === 0) return false;

      const extraSlashes = this.heavenFallCycle % cfg.HEAVEN_FALL_CYCLE_LIMIT;
      this.heavenFallCycle = (this.heavenFallCycle + 1) % cfg.HEAVEN_FALL_CYCLE_LIMIT;
      const totalSlashes = stats.quantity + extraSlashes;

      this.fireHeavenFallSlash(stats.damageMultiplier, stats.sizeMul, count);
      for (let i = 1; i < totalSlashes; i++) {
        this.queueAction(
          i * cfg.HEAVEN_FALL_CHAIN_INTERVAL_MS,
          "heavenFall",
          stats.damageMultiplier,
          stats.sizeMul
        );
      }
      return true;
    }

    if (stats.attrs.has("obliterate")) {
      this.fireObliterateSweep(stats.damageMultiplier, stats.sizeMul);
      for (let i = 1; i < stats.quantity; i++) {
        this.queueAction(
          i * cfg.OBLITERATE_CHAIN_INTERVAL_MS,
          "obliterate",
          stats.damageMultiplier,
          stats.sizeMul
        );
      }
      return true;
    }

    const variant: FlashVariant = stats.attrs.has("horizon") ? "horizon" : "normal";
    const halfW = (cfg.BASE_WIDTH_PX * stats.sizeMul) / 2;
    const margin = Math.min(w * 0.42, halfW * 0.45);
    const minX = margin;
    const maxX = Math.max(minX, w - margin);
    const length = h + 110;

    for (let i = 0; i < stats.quantity; i++) {
      let cx: number;
      if (stats.quantity === 1) {
        cx = Phaser.Math.Clamp(pose.x, minX, maxX);
      } else {
        const span = Math.max(0, maxX - minX);
        cx = minX + (span * i) / (stats.quantity - 1);
      }
      this.spawnBeam(
        variant,
        cx,
        h + 50,
        0,
        -1,
        length,
        halfW,
        cfg.SWEEP_DURATION_MS,
        stats.damageMultiplier
      );
    }

    this.rt.ctx.soundMgr.playSkillFlashShock(variant);
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;

    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      if (item.variant === "obliterate") {
        this.fireObliterateSweep(item.damageMul, item.sizeMul);
      } else if (item.variant === "heavenFall") {
        const pose = this.rt.player.getShipPose(this.shipPose);
        const count = collectNearestTargets(this.rt, pose.x, pose.y, this.targets);
        this.fireHeavenFallSlash(item.damageMul, item.sizeMul, count);
      }
    }

    for (const star of this.stars) {
      if (!star.active) continue;
      star.elapsedMs += dtMs;
      const t = star.elapsedMs / Math.max(1, star.durationMs);
      if (t >= 1) {
        star.active = false;
        star.obj.setVisible(false);
        continue;
      }
      const peakPhase = star.kind === "splatter" ? 0.16 : 0.24;
      const scaleCurve = t < peakPhase ? t / peakPhase : 1 - (t - peakPhase) / (1 - peakPhase);
      star.obj.setScale(star.peakScale * (0.42 + 0.58 * scaleCurve));
      star.obj.setAlpha(Math.max(0, 1 - t * t));
      star.obj.rotation += star.rotSpeed * (dtMs / 1000);
    }

    let anyAddDrawn = false;
    let anyDarkDrawn = false;
    for (const beam of this.beams) {
      if (!beam.active) continue;
      beam.elapsedMs += dtMs;
      const rawT = clamp01(beam.elapsedMs / Math.max(1, beam.durationMs));
      const headProgress = clamp01(rawT / HEAD_SWEEP_END_T);
      const headEase = 1 - Math.pow(1 - headProgress, 2.3);
      const nextDist = beam.length * headEase;

      if (nextDist > beam.prevSweepDist) {
        this.damageBeamSlice(beam, beam.prevSweepDist, nextDist);
        this.spawnSparksAlongSweep(beam, nextDist, cfg);
        beam.prevSweepDist = nextDist;
      }

      anyAddDrawn = true;
      if (beam.variant === "heavenFall") anyDarkDrawn = true;

      if (beam.elapsedMs >= beam.durationMs) {
        beam.active = false;
        beam.auraSprite.setVisible(false);
        beam.centerAuraSprite.setVisible(false);
      }
    }

    if (!anyAddDrawn) {
      if (this.hasDrawn) {
        this.graphics.clear();
        this.hasDrawn = false;
      }
    } else {
      this.graphics.clear();
      for (const beam of this.beams) {
        if (!beam.active) continue;
        this.drawBeamAddLayer(beam);
      }
      this.hasDrawn = true;
    }

    if (!anyDarkDrawn) {
      if (this.hasDrawnDark) {
        this.darkGraphics.clear();
        this.hasDrawnDark = false;
      }
    } else {
      this.darkGraphics.clear();
      for (const beam of this.beams) {
        if (!beam.active || beam.variant !== "heavenFall") continue;
        this.drawHeavenFallDarkLayer(beam);
      }
      this.hasDrawnDark = true;
    }
  }

  private computeSweepRange(beam: FlashBeamSlot, t: number): { frontDist: number; tailDist: number } {
    const headProgress = clamp01(t / HEAD_SWEEP_END_T);
    const headEase = 1 - Math.pow(1 - headProgress, 2.3);
    const frontDist = beam.length * headEase;

    const tailProgress = clamp01((t - TAIL_CHASE_START_T) / TAIL_CHASE_SPAN_T);
    const tailEase = Math.pow(tailProgress, 1.35);
    const tailDist = Math.min(frontDist, beam.length * 0.96 * tailEase);
    return { frontDist, tailDist };
  }

  private spawnSparksAlongSweep(
    beam: FlashBeamSlot,
    nextDist: number,
    cfg: typeof GAME_CONFIG.SKILLS.FLASH_SHOCK
  ): void {
    const nX = -beam.dirY;
    const nY = beam.dirX;
    const stepBase = beam.variant === "horizon" ? cfg.STAR_STEP_PX * 0.72 : cfg.STAR_STEP_PX;

    while (beam.nextSparkDist <= nextDist && beam.nextSparkDist <= beam.length - 12) {
      const along = beam.nextSparkDist;
      const latSign = Math.random() < 0.5 ? -1 : 1;
      const spreadScale = beam.variant === "heavenFall" ? 0.48 : 0.88;
      const lat = Math.pow(Math.random(), 1.35) * beam.halfWidth * spreadScale * latSign;
      const sx = beam.startX + beam.dirX * along + nX * lat;
      const sy = beam.startY + beam.dirY * along + nY * lat;

      if (beam.variant === "horizon") {
        if (Math.random() < 0.62) {
          this.spawnSpark(
            sx,
            sy,
            "star",
            0.72 + Math.random() * 0.72,
            cfg.HORIZON_STAR_COLOR,
            280
          );
        } else {
          this.spawnSpark(
            sx,
            sy,
            "splatter",
            0.5 + Math.random() * 0.62,
            cfg.HORIZON_COLOR,
            240
          );
        }
      } else if (beam.variant === "obliterate") {
        this.spawnSpark(
          sx,
          sy,
          "splatter",
          0.48 + Math.random() * 0.64,
          Math.random() < 0.55 ? cfg.OBLITERATE_COLOR : cfg.OBLITERATE_AURA_COLOR,
          220 + Math.random() * 60
        );
      } else {
        this.spawnSpark(
          sx,
          sy,
          "splatter",
          0.44 + Math.random() * 0.66,
          0xffffff,
          220 + Math.random() * 60
        );
      }

      beam.nextSparkDist += stepBase * (0.72 + Math.random() * 0.56);
    }
  }

  private fireObliterateSweep(damageMul: number, sizeMul: number): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const cx = 110 + Math.random() * Math.max(40, w - 220);
    const cy = 160 + Math.random() * Math.max(80, h - 320);
    const angle = Math.random() * Math.PI * 2;
    const uX = Math.cos(angle);
    const uY = Math.sin(angle);
    const sweepLen = Math.hypot(w, h) + 180;
    const startX = cx - uX * (sweepLen / 2);
    const startY = cy - uY * (sweepLen / 2);
    const halfW = (cfg.BASE_WIDTH_PX * sizeMul) / 2;

    this.spawnBeam(
      "obliterate",
      startX,
      startY,
      uX,
      uY,
      sweepLen,
      halfW,
      cfg.OBLITERATE_SWEEP_MS,
      damageMul
    );
    this.rt.ctx.soundMgr.playSkillFlashShock("obliterate");
  }

  private fireHeavenFallSlash(damageMul: number, sizeMul: number, targetCount: number): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    let tx = this.lastHeavenX;
    let ty = this.lastHeavenY;
    if (targetCount > 0) {
      const picked = this.targets[Math.floor(Math.random() * targetCount)];
      tx = picked.x;
      ty = picked.y;
      this.lastHeavenX = tx;
      this.lastHeavenY = ty;
    }

    const angle = Math.random() * Math.PI * 2;
    const uX = Math.cos(angle);
    const uY = Math.sin(angle);
    const len = cfg.HEAVEN_FALL_LENGTH_PX;
    const startX = tx - uX * (len / 2);
    const startY = ty - uY * (len / 2);
    const halfW = (cfg.BASE_WIDTH_PX * sizeMul) / 2;

    this.spawnBeam(
      "heavenFall",
      startX,
      startY,
      uX,
      uY,
      len,
      halfW,
      cfg.HEAVEN_FALL_SLASH_MS,
      damageMul
    );
    this.rt.effects.triggerShake(2.2, 85);
    this.rt.ctx.soundMgr.playSkillFlashShock("heavenFall");
  }

  private damageBeamSlice(beam: FlashBeamSlot, prevDist: number, nextDist: number): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;
    const isHorizon = beam.variant === "horizon";
    const centerHalfW = beam.halfWidth * cfg.HORIZON_CENTER_RATIO;

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || beam.hitSet.has(enemy)) continue;

      const dx = enemy.x - beam.startX;
      const dy = enemy.y - beam.startY;
      const projU = dx * uX + dy * uY;
      const perpN = Math.abs(dx * nX + dy * nY);
      const r = getEnemyHitRadius(enemy);

      if (projU < prevDist - r || projU > nextDist + r) continue;
      if (perpN > beam.halfWidth + r) continue;

      beam.hitSet.add(enemy);
      const mul =
        isHorizon && perpN <= centerHalfW + r * 0.5
          ? beam.damageMul * cfg.HORIZON_CENTER_DAMAGE_MUL
          : beam.damageMul;
      this.rt.damage.hitEnemy(enemy, mul, enemy.x, enemy.y);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!beam.hitSet.has(boss)) {
        const hw = (GAME_CONFIG.BOSS.WIDTH - 12) / 2;
        const hh = (GAME_CONFIG.BOSS.HEIGHT - 12) / 2;
        const extentU = hw * Math.abs(uX) + hh * Math.abs(uY);
        const extentN = hw * Math.abs(nX) + hh * Math.abs(nY);

        const dx = boss.x - beam.startX;
        const dy = boss.y - beam.startY;
        const bossU = dx * uX + dy * uY;
        const bossN = Math.abs(dx * nX + dy * nY);

        if (
          bossU >= prevDist - extentU &&
          bossU <= nextDist + extentU &&
          bossN <= beam.halfWidth + extentN
        ) {
          beam.hitSet.add(boss);
          const mul =
            isHorizon && bossN <= centerHalfW + extentN * 0.5
              ? beam.damageMul * cfg.HORIZON_CENTER_DAMAGE_MUL
              : beam.damageMul;
          this.rt.damage.hitBoss(mul, boss.x, boss.y);
        }
      }
    }
  }

  private drawBeamAddLayer(beam: FlashBeamSlot): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    const t = clamp01(beam.elapsedMs / Math.max(1, beam.durationMs));
    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;
    const rot = Math.atan2(uY, uX) + Math.PI / 2;
    const { frontDist, tailDist } = this.computeSweepRange(beam, t);

    if (beam.variant === "heavenFall") {
      const auraStart = tailDist * 0.55;
      const auraLen = Math.max(12, frontDist - auraStart);
      const auraFade = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
      beam.auraSprite
        .setPosition(beam.startX + uX * auraStart, beam.startY + uY * auraStart)
        .setRotation(rot)
        .setDisplaySize(beam.halfWidth * 2, auraLen)
        .setTint(cfg.HEAVEN_FALL_EDGE_COLOR)
        .setAlpha(auraFade * 0.24)
        .setVisible(auraFade > 0.01);
      beam.centerAuraSprite.setVisible(false);

      // Tàn nét trắng đứt đoạn mỏng ở đuôi vệt chém Đoạ Thiên để bắt bloom nhẹ.
      this.drawBrokenTailDashes(
        beam,
        t,
        frontDist,
        tailDist,
        cfg.RAY_CORE_HALF_WIDTH_PX * 0.72,
        cfg.HEAVEN_FALL_EDGE_COLOR,
        0xffffff,
        0.58
      );
      return;
    }

    const isHorizon = beam.variant === "horizon";
    const isObliterate = beam.variant === "obliterate";
    const auraColor = isObliterate
      ? cfg.OBLITERATE_AURA_COLOR
      : isHorizon
        ? cfg.HORIZON_COLOR
        : cfg.AURA_COLOR;
    const mainColor = isObliterate ? cfg.OBLITERATE_COLOR : cfg.BASE_COLOR;

    const bodyFade = t < 0.2 ? 1 : Math.max(0, 1 - (t - 0.2) / 0.62);
    const auraStart = tailDist * 0.55;
    const auraLen = Math.max(12, frontDist - auraStart);
    const auraAlpha = isObliterate ? 0.52 : isHorizon ? 0.52 : 0.44;
    const auraFade = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.88);
    beam.auraSprite
      .setPosition(beam.startX + uX * auraStart, beam.startY + uY * auraStart)
      .setRotation(rot)
      .setDisplaySize(beam.halfWidth * 2, auraLen)
      .setTint(auraColor)
      .setAlpha(auraFade * auraAlpha)
      .setVisible(auraFade > 0.01);

    if (isHorizon) {
      const centerW = beam.halfWidth * cfg.HORIZON_CENTER_RATIO * 2.3;
      beam.centerAuraSprite
        .setPosition(beam.startX + uX * auraStart, beam.startY + uY * auraStart)
        .setRotation(rot)
        .setDisplaySize(centerW, auraLen)
        .setTint(0xffffff)
        .setAlpha(auraFade * 0.72)
        .setVisible(auraFade > 0.01);
    } else {
      beam.centerAuraSprite.setVisible(false);
    }

    const coreHalf = cfg.RAY_CORE_HALF_WIDTH_PX * (isHorizon ? 1.32 : isObliterate ? 1.15 : 1);
    const widthDecay = t < 0.25 ? 1 : Math.max(0.28, 1 - (t - 0.25) * 0.9);
    const activeLen = frontDist - tailDist;

    // 1. Thân tia sáng chính đang xoẹt qua giữa [tailDist, frontDist].
    if (activeLen > 4 && bodyFade > 0.01) {
      const segCount = STEP_WIDTH_RATIOS.length;
      const bodyStartX = beam.startX + uX * tailDist;
      const bodyStartY = beam.startY + uY * tailDist;
      const bodyEndX = beam.startX + uX * frontDist;
      const bodyEndY = beam.startY + uY * frontDist;

      this.drawTaperedSegment(
        bodyStartX,
        bodyStartY,
        bodyEndX,
        bodyEndY,
        nX,
        nY,
        coreHalf * 1.45 * widthDecay,
        coreHalf * 2.35 * widthDecay,
        mainColor,
        bodyFade * 0.36
      );

      for (let i = 0; i < segCount; i++) {
        const s0 = (beam.length * i) / segCount;
        const s1 = (beam.length * (i + 1)) / segCount;
        if (s1 <= tailDist || s0 >= frontDist) continue;
        const segStart = Math.max(tailDist, s0);
        const segEnd = Math.min(frontDist, s1);
        const segRatioStart = clamp01((segStart - tailDist) / Math.max(1, activeLen));
        const tailTaper = segRatioStart < 0.16 ? 0.3 + 0.7 * (segRatioStart / 0.16) : 1;

        const ratioIdx = (i + beam.seed) % segCount;
        const nextRatioIdx = (i + 1 + beam.seed) % segCount;
        const hw = coreHalf * STEP_WIDTH_RATIOS[ratioIdx] * widthDecay * tailTaper;
        const endMul =
          segEnd >= frontDist - 2
            ? 0.22
            : 0.72 + 0.28 * (STEP_WIDTH_RATIOS[nextRatioIdx] / STEP_WIDTH_RATIOS[ratioIdx]);

        this.drawTaperedSegment(
          beam.startX + uX * segStart,
          beam.startY + uY * segStart,
          beam.startX + uX * segEnd,
          beam.startY + uY * segEnd,
          nX,
          nY,
          hw,
          Math.max(0.9, hw * endMul),
          0xffffff,
          bodyFade * 0.96
        );
      }

      if (isHorizon) {
        const innerHalf = Math.max(2.0, beam.halfWidth * cfg.HORIZON_CENTER_RATIO * 0.24 * widthDecay);
        this.drawTaperedSegment(
          bodyStartX,
          bodyStartY,
          bodyEndX,
          bodyEndY,
          nX,
          nY,
          innerHalf * 0.4,
          innerHalf,
          0xffffff,
          bodyFade * 0.9
        );
      }
    }

    // 2. Tàn nét đứt đoạn lưu lại ở đuôi vệt sáng và mờ dần tới hết 0,4s.
    this.drawBrokenTailDashes(
      beam,
      t,
      frontDist,
      tailDist,
      coreHalf,
      auraColor,
      0xffffff,
      isHorizon ? 0.98 : isObliterate ? 0.94 : 0.9
    );
  }

  private drawBrokenTailDashes(
    beam: FlashBeamSlot,
    t: number,
    frontDist: number,
    tailDist: number,
    coreHalf: number,
    haloColor: number,
    coreColor: number,
    intensity: number
  ): void {
    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;

    // Nhóm 1: tàn nét đứt đoạn dọc theo trục chính sau đuôi tia sáng.
    for (let i = 0; i < TAIL_SPINE_DASHES; i++) {
      const r0 = beamHash(beam.seed, i * 7 + 1);
      const r1 = beamHash(beam.seed, i * 7 + 2);
      const r2 = beamHash(beam.seed, i * 7 + 3);
      const r3 = beamHash(beam.seed, i * 7 + 4);

      const centerRatio = (i + 0.18 + r0 * 0.64) / TAIL_SPINE_DASHES;
      const centerDist = centerRatio * beam.length;
      if (frontDist <= centerDist || tailDist <= centerDist - 26) continue;

      const appearT = clamp01((tailDist - (centerDist - 26)) / 40);
      const wakeStartT = 0.08 + centerRatio * 0.42;
      const wakeEndT = 0.7 + centerRatio * 0.3;
      const wakeFade = 1 - clamp01((t - wakeStartT) / Math.max(0.05, wakeEndT - wakeStartT));
      const alpha = appearT * wakeFade * wakeFade * intensity;
      if (alpha <= 0.015) continue;

      const segLen = (beam.length / TAIL_SPINE_DASHES) * (0.28 + r1 * 0.42) * (0.35 + 0.65 * wakeFade);
      const halfSeg = segLen * 0.5;
      const startD = Math.max(0, centerDist - halfSeg);
      const endD = Math.min(frontDist, centerDist + halfSeg);
      if (endD - startD < 4) continue;

      const lat = (r2 - 0.5) * coreHalf * 1.6;
      const dashHalf = Math.max(0.75, coreHalf * (0.45 + 0.8 * r3) * (0.28 + 0.72 * wakeFade));

      const ax = beam.startX + uX * startD + nX * lat;
      const ay = beam.startY + uY * startD + nY * lat;
      const bx = beam.startX + uX * endD + nX * lat;
      const by = beam.startY + uY * endD + nY * lat;

      this.drawTaperedSegment(ax, ay, bx, by, nX, nY, dashHalf * 2.1, dashHalf * 0.85, haloColor, alpha * 0.38);
      this.drawTaperedSegment(ax, ay, bx, by, nX, nY, dashHalf, dashHalf * 0.25, coreColor, alpha * 0.92);
    }

    // Nhóm 2: tàn tia phụ mảnh rải lệch hai bên vùng quét.
    for (let i = 0; i < TAIL_SIDE_DASHES; i++) {
      const r0 = beamHash(beam.seed + 37, i * 5 + 1);
      const r1 = beamHash(beam.seed + 37, i * 5 + 2);
      const r2 = beamHash(beam.seed + 37, i * 5 + 3);
      const r3 = beamHash(beam.seed + 37, i * 5 + 4);

      const centerRatio = (i + 0.15 + r0 * 0.7) / TAIL_SIDE_DASHES;
      const centerDist = centerRatio * beam.length;
      if (frontDist <= centerDist || tailDist <= centerDist - 12) continue;

      const appearT = clamp01((tailDist - (centerDist - 12)) / 36);
      const wakeStartT = 0.12 + centerRatio * 0.4;
      const wakeEndT = 0.68 + centerRatio * 0.32;
      const wakeFade = 1 - clamp01((t - wakeStartT) / Math.max(0.05, wakeEndT - wakeStartT));
      const alpha = appearT * wakeFade * wakeFade * intensity * 0.76;
      if (alpha <= 0.015) continue;

      const segLen = (beam.length / TAIL_SIDE_DASHES) * (0.22 + r1 * 0.36) * (0.35 + 0.65 * wakeFade);
      const halfSeg = segLen * 0.5;
      const startD = Math.max(0, centerDist - halfSeg);
      const endD = Math.min(frontDist, centerDist + halfSeg);
      if (endD - startD < 4) continue;

      const sideSign = i % 2 === 0 ? 1 : -1;
      const lat = sideSign * (0.14 + 0.44 * r2) * beam.halfWidth;
      const dashHalf = Math.max(0.55, coreHalf * (0.28 + 0.42 * r3) * (0.25 + 0.75 * wakeFade));

      const ax = beam.startX + uX * startD + nX * lat;
      const ay = beam.startY + uY * startD + nY * lat;
      const bx = beam.startX + uX * endD + nX * lat;
      const by = beam.startY + uY * endD + nY * lat;

      this.drawTaperedSegment(ax, ay, bx, by, nX, nY, dashHalf * 1.9, dashHalf * 0.7, haloColor, alpha * 0.34);
      this.drawTaperedSegment(ax, ay, bx, by, nX, nY, dashHalf, dashHalf * 0.2, coreColor, alpha * 0.85);
    }
  }

  private drawTaperedSegment(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    nX: number,
    nY: number,
    halfStart: number,
    halfEnd: number,
    color: number,
    alpha: number
  ): void {
    if (alpha <= 0.005) return;
    this.graphics.fillStyle(color, alpha);
    this.graphics.beginPath();
    this.graphics.moveTo(ax - nX * halfStart, ay - nY * halfStart);
    this.graphics.lineTo(ax + nX * halfStart, ay + nY * halfStart);
    this.graphics.lineTo(bx + nX * halfEnd, by + nY * halfEnd);
    this.graphics.lineTo(bx - nX * halfEnd, by - nY * halfEnd);
    this.graphics.closePath();
    this.graphics.fillPath();
  }

  private drawHeavenFallDarkLayer(beam: FlashBeamSlot): void {
    const cfg = GAME_CONFIG.SKILLS.FLASH_SHOCK;
    const t = clamp01(beam.elapsedMs / Math.max(1, beam.durationMs));
    const { frontDist, tailDist } = this.computeSweepRange(beam, t);

    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;

    // 1. Lưỡi chém Đoạ Thiên đang xoẹt qua giữa [tailDist, frontDist].
    const activeLen = frontDist - tailDist;
    const bodyFade = t < 0.2 ? 1 : Math.max(0, 1 - (t - 0.2) / 0.62);
    if (activeLen > 8 && bodyFade > 0.01) {
      const widthScale = t < 0.35 ? 0.65 + 0.35 * (t / 0.35) : Math.max(0.28, 1 - (t - 0.35) / 0.65);
      const midDist = tailDist + activeLen * 0.56;
      const startX = beam.startX + uX * tailDist;
      const startY = beam.startY + uY * tailDist;
      const midX = beam.startX + uX * midDist;
      const midY = beam.startY + uY * midDist;
      const endX = beam.startX + uX * frontDist;
      const endY = beam.startY + uY * frontDist;

      const whiteHalfW = Math.max(4, beam.halfWidth * 0.34 * widthScale);
      const blackHalfW = Math.max(2.4, whiteHalfW * 0.58);

      this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_EDGE_COLOR, bodyFade * 0.96);
      this.darkGraphics.beginPath();
      this.darkGraphics.moveTo(startX, startY);
      this.darkGraphics.lineTo(midX + nX * whiteHalfW, midY + nY * whiteHalfW);
      this.darkGraphics.lineTo(endX, endY);
      this.darkGraphics.lineTo(midX - nX * whiteHalfW, midY - nY * whiteHalfW);
      this.darkGraphics.closePath();
      this.darkGraphics.fillPath();

      const corePad = Math.min(12, activeLen * 0.14);
      this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_CORE_COLOR, Math.min(1, bodyFade * 1.15));
      this.darkGraphics.beginPath();
      this.darkGraphics.moveTo(startX + uX * corePad, startY + uY * corePad);
      this.darkGraphics.lineTo(midX + nX * blackHalfW, midY + nY * blackHalfW);
      this.darkGraphics.lineTo(endX - uX * corePad, endY - uY * corePad);
      this.darkGraphics.lineTo(midX - nX * blackHalfW, midY - nY * blackHalfW);
      this.darkGraphics.closePath();
      this.darkGraphics.fillPath();
    }

    // 2. Tàn nét cắt đứt đoạn lõi đen viền trắng lưu lại ở đuôi nhát chém trong 0,4s.
    for (let i = 0; i < TAIL_SPINE_DASHES; i++) {
      const r0 = beamHash(beam.seed, i * 7 + 1);
      const r1 = beamHash(beam.seed, i * 7 + 2);
      const r2 = beamHash(beam.seed, i * 7 + 3);
      const r3 = beamHash(beam.seed, i * 7 + 4);

      const centerRatio = (i + 0.18 + r0 * 0.64) / TAIL_SPINE_DASHES;
      const centerDist = centerRatio * beam.length;
      if (frontDist <= centerDist || tailDist <= centerDist - 26) continue;

      const appearT = clamp01((tailDist - (centerDist - 26)) / 40);
      const wakeStartT = 0.08 + centerRatio * 0.42;
      const wakeEndT = 0.7 + centerRatio * 0.3;
      const wakeFade = 1 - clamp01((t - wakeStartT) / Math.max(0.05, wakeEndT - wakeStartT));
      const alpha = appearT * wakeFade * wakeFade;
      if (alpha <= 0.02) continue;

      const segLen = (beam.length / TAIL_SPINE_DASHES) * (0.28 + r1 * 0.42) * (0.35 + 0.65 * wakeFade);
      const halfSeg = segLen * 0.5;
      const startD = Math.max(0, centerDist - halfSeg);
      const endD = Math.min(frontDist, centerDist + halfSeg);
      if (endD - startD < 6) continue;

      const lat = (r2 - 0.5) * beam.halfWidth * 0.16;
      const midD = (startD + endD) * 0.5;
      const whiteW = Math.max(1.8, beam.halfWidth * (0.09 + 0.12 * r3) * (0.25 + 0.75 * wakeFade));
      const blackW = Math.max(0.9, whiteW * 0.54);

      const ax = beam.startX + uX * startD + nX * lat;
      const ay = beam.startY + uY * startD + nY * lat;
      const mx = beam.startX + uX * midD + nX * lat;
      const my = beam.startY + uY * midD + nY * lat;
      const bx = beam.startX + uX * endD + nX * lat;
      const by = beam.startY + uY * endD + nY * lat;

      this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_EDGE_COLOR, alpha * 0.92);
      this.darkGraphics.beginPath();
      this.darkGraphics.moveTo(ax, ay);
      this.darkGraphics.lineTo(mx + nX * whiteW, my + nY * whiteW);
      this.darkGraphics.lineTo(bx, by);
      this.darkGraphics.lineTo(mx - nX * whiteW, my - nY * whiteW);
      this.darkGraphics.closePath();
      this.darkGraphics.fillPath();

      const innerPad = Math.min(6, (endD - startD) * 0.18);
      this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_CORE_COLOR, Math.min(1, alpha * 1.1));
      this.darkGraphics.beginPath();
      this.darkGraphics.moveTo(ax + uX * innerPad, ay + uY * innerPad);
      this.darkGraphics.lineTo(mx + nX * blackW, my + nY * blackW);
      this.darkGraphics.lineTo(bx - uX * innerPad, by - uY * innerPad);
      this.darkGraphics.lineTo(mx - nX * blackW, my - nY * blackW);
      this.darkGraphics.closePath();
      this.darkGraphics.fillPath();
    }
  }

  private spawnBeam(
    variant: FlashVariant,
    startX: number,
    startY: number,
    dirX: number,
    dirY: number,
    length: number,
    halfWidth: number,
    durationMs: number,
    damageMul: number
  ): void {
    let slot: FlashBeamSlot | undefined;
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
    slot.variant = variant;
    slot.startX = startX;
    slot.startY = startY;
    slot.dirX = dirX;
    slot.dirY = dirY;
    slot.length = length;
    slot.halfWidth = halfWidth;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.prevSweepDist = 0;
    slot.damageMul = damageMul;
    slot.nextSparkDist = 42 + Math.random() * 45;
    slot.seed = Math.floor(Math.random() * 997);
    slot.auraSprite.setVisible(false);
    slot.centerAuraSprite.setVisible(false);
    slot.hitSet.clear();
  }

  private spawnSpark(
    x: number,
    y: number,
    kind: FlashSparkKind,
    peakScale: number,
    tint: number,
    durationMs: number
  ): void {
    let slot: FlashStarSlot | undefined;
    let oldest = this.stars[0];
    for (const candidate of this.stars) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.elapsedMs > oldest.elapsedMs) oldest = candidate;
    }
    slot ??= oldest;

    slot.active = true;
    slot.kind = kind;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.peakScale = peakScale;
    slot.rotSpeed = kind === "star" ? 2.2 : 0.4;
    slot.obj.setTexture(kind === "star" ? SKILL_FLASH_STAR_KEY : SKILL_FLASH_SPLATTER_KEY);
    slot.obj.setPosition(x, y);
    slot.obj.setRotation(Math.random() * Math.PI * 2);
    slot.obj.setScale(peakScale * 0.42);
    slot.obj.setAlpha(1);
    slot.obj.setTint(tint);
    slot.obj.setVisible(true);
  }

  private queueAction(
    delayMs: number,
    variant: FlashVariant,
    damageMul: number,
    sizeMul: number
  ): void {
    for (const slot of this.pending) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.variant = variant;
        slot.damageMul = damageMul;
        slot.sizeMul = sizeMul;
        return;
      }
    }
  }
}
