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

// Ánh Chớp (Lv1–7): tia bạch quang sắc nét quét nhanh trong 0,2s (chiều rộng hitbox 290px), kèm vầng sáng tỏa mờ dần và chùm tia lóe trắng.
// Hỗ trợ Chân Trời (tia tâm 1/5 ×8 ST + chớp sao 4 cánh), Xoá Sổ (chuỗi vàng sáng đa hướng) và Đoạ Thiên (550px lõi đen viền trắng).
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
        durationMs: 220,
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
      const rawT = Math.min(1, beam.elapsedMs / Math.max(1, beam.durationMs));

      if (beam.variant === "heavenFall") {
        // Đoạ Thiên cắt dứt khoát trong nửa đầu thời lượng 0,2s rồi giữ hình và mờ dần.
        const slashT = Math.min(1, rawT / 0.42);
        const nextDist = beam.length * slashT;
        if (nextDist > beam.prevSweepDist) {
          this.damageBeamSlice(beam, beam.prevSweepDist, nextDist);
          this.spawnSparksAlongSweep(beam, nextDist, cfg);
          beam.prevSweepDist = nextDist;
        }
        anyDarkDrawn = true;
        anyAddDrawn = true;
      } else {
        // Quét cực nhanh trong ~58% đầu của 0,2s (~116ms), phần còn lại cho vầng sáng hòa tan mượt.
        const sweepT = Math.min(1, rawT / 0.58);
        const easeT = 1 - (1 - sweepT) * (1 - sweepT);
        const nextDist = beam.length * easeT;
        if (nextDist > beam.prevSweepDist) {
          this.damageBeamSlice(beam, beam.prevSweepDist, nextDist);
          this.spawnSparksAlongSweep(beam, nextDist, cfg);
          beam.prevSweepDist = nextDist;
        }
        anyAddDrawn = true;
      }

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
      // Tập trung nhiều quanh lõi tia sáng và thưa dần ra hai biên của vầng sáng.
      const lat = Math.pow(Math.random(), 1.35) * beam.halfWidth * spreadScale * latSign;
      const sx = beam.startX + beam.dirX * along + nX * lat;
      const sy = beam.startY + beam.dirY * along + nY * lat;

      if (beam.variant === "horizon") {
        const useFourPoint = Math.random() < 0.62;
        if (useFourPoint) {
          this.spawnSpark(
            sx,
            sy,
            "star",
            0.72 + Math.random() * 0.72,
            cfg.HORIZON_STAR_COLOR,
            245
          );
        } else {
          this.spawnSpark(
            sx,
            sy,
            "splatter",
            0.5 + Math.random() * 0.62,
            cfg.HORIZON_COLOR,
            210
          );
        }
      } else if (beam.variant === "obliterate") {
        this.spawnSpark(
          sx,
          sy,
          "splatter",
          0.48 + Math.random() * 0.64,
          Math.random() < 0.55 ? cfg.OBLITERATE_COLOR : cfg.OBLITERATE_AURA_COLOR,
          190 + Math.random() * 50
        );
      } else {
        this.spawnSpark(
          sx,
          sy,
          "splatter",
          0.44 + Math.random() * 0.66,
          0xffffff,
          190 + Math.random() * 55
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
    const t = Math.min(1, beam.elapsedMs / Math.max(1, beam.durationMs));
    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;
    const rot = Math.atan2(uY, uX) + Math.PI / 2;

    if (beam.variant === "heavenFall") {
      // Vầng sáng mượt mờ dần quanh quỹ đạo giúp cảm nhận chính xác bề rộng nhát chém Đoạ Thiên.
      const fade = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.82);
      beam.auraSprite
        .setPosition(beam.startX, beam.startY)
        .setRotation(rot)
        .setDisplaySize(beam.halfWidth * 2, beam.length)
        .setTint(cfg.HEAVEN_FALL_EDGE_COLOR)
        .setAlpha(fade * 0.3)
        .setVisible(fade > 0.01);
      beam.centerAuraSprite.setVisible(false);
      return;
    }

    const sweepT = Math.min(1, t / 0.58);
    const easeT = 1 - (1 - sweepT) * (1 - sweepT);
    const frontDist = Math.max(12, beam.length * easeT);
    const fade = t < 0.28 ? 1 : Math.max(0, 1 - (t - 0.28) / 0.72);

    const isHorizon = beam.variant === "horizon";
    const isObliterate = beam.variant === "obliterate";
    const auraColor = isObliterate
      ? cfg.OBLITERATE_AURA_COLOR
      : isHorizon
        ? cfg.HORIZON_COLOR
        : cfg.AURA_COLOR;
    const mainColor = isObliterate ? cfg.OBLITERATE_COLOR : cfg.BASE_COLOR;

    // 1. Vầng sáng mượt phát ra từ tia sáng, mờ dần tự nhiên ra hai biên đúng bằng bề rộng hitbox.
    const auraAlpha = isObliterate ? 0.56 : isHorizon ? 0.54 : 0.46;
    beam.auraSprite
      .setPosition(beam.startX, beam.startY)
      .setRotation(rot)
      .setDisplaySize(beam.halfWidth * 2, frontDist)
      .setTint(auraColor)
      .setAlpha(fade * auraAlpha)
      .setVisible(fade > 0.01);

    // 2. Chân Trời: tăng cường vầng sáng tập trung cho dải lõi 1/5 bề rộng gây ×8 sát thương.
    if (isHorizon) {
      const centerW = beam.halfWidth * cfg.HORIZON_CENTER_RATIO * 2.3;
      beam.centerAuraSprite
        .setPosition(beam.startX, beam.startY)
        .setRotation(rot)
        .setDisplaySize(centerW, frontDist)
        .setTint(0xffffff)
        .setAlpha(fade * 0.78)
        .setVisible(fade > 0.01);
    } else {
      beam.centerAuraSprite.setVisible(false);
    }

    // 3. Tia sáng trắng sắc nét chạy dọc theo đường quét, độ dày biến thiên theo từng đoạn như nhát cắt ánh sáng.
    const coreHalf = cfg.RAY_CORE_HALF_WIDTH_PX * (isHorizon ? 1.32 : isObliterate ? 1.15 : 1);
    const widthDecay = t < 0.35 ? 1 : Math.max(0.35, 1 - (t - 0.35) * 0.85);
    const segCount = STEP_WIDTH_RATIOS.length;

    // Vỏ sáng mịn ôm sát quanh trục tia sáng.
    this.drawTaperedSegment(
      beam.startX,
      beam.startY,
      beam.startX + uX * frontDist,
      beam.startY + uY * frontDist,
      nX,
      nY,
      coreHalf * 2.2 * widthDecay,
      coreHalf * 1.4 * widthDecay,
      mainColor,
      fade * 0.34
    );

    // Trục tia trắng rực dạng các đoạn dày/mảnh xen kẽ sắc lẹm.
    for (let i = 0; i < segCount; i++) {
      const segStart = (beam.length * i) / segCount;
      if (segStart >= frontDist) break;
      const segEnd = Math.min(frontDist, (beam.length * (i + 1)) / segCount);
      const ratioIdx = (i + beam.seed) % segCount;
      const hw = coreHalf * STEP_WIDTH_RATIOS[ratioIdx] * widthDecay;
      const nextRatioIdx = (i + 1 + beam.seed) % segCount;
      const endMul = segEnd >= frontDist - 2 ? 0.35 : 0.72 + 0.28 * (STEP_WIDTH_RATIOS[nextRatioIdx] / STEP_WIDTH_RATIOS[ratioIdx]);

      const ax = beam.startX + uX * segStart;
      const ay = beam.startY + uY * segStart;
      const bx = beam.startX + uX * segEnd;
      const by = beam.startY + uY * segEnd;

      this.drawTaperedSegment(
        ax,
        ay,
        bx,
        by,
        nX,
        nY,
        hw,
        Math.max(1.1, hw * endMul),
        0xffffff,
        fade * 0.96
      );
    }

    // Chân Trời: thêm lõi sáng mảnh sắc cực gắt nhấn mạnh vùng trung tâm ×8 ST.
    if (isHorizon) {
      const innerHalf = Math.max(2.2, beam.halfWidth * cfg.HORIZON_CENTER_RATIO * 0.24 * widthDecay);
      this.drawTaperedSegment(
        beam.startX,
        beam.startY,
        beam.startX + uX * frontDist,
        beam.startY + uY * frontDist,
        nX,
        nY,
        innerHalf,
        innerHalf * 0.55,
        0xffffff,
        fade * 0.92
      );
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
    const t = Math.min(1, beam.elapsedMs / Math.max(1, beam.durationMs));
    const slashProgress = Math.min(1, t / 0.42);
    const fade = t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 0.55);
    const widthScale = t < 0.42 ? 0.55 + 0.45 * slashProgress : 1 - (t - 0.42) / 0.65;

    const uX = beam.dirX;
    const uY = beam.dirY;
    const nX = -uY;
    const nY = uX;

    const curLen = beam.length * slashProgress;
    const midX = beam.startX + uX * (curLen * 0.5);
    const midY = beam.startY + uY * (curLen * 0.5);
    const endX = beam.startX + uX * curLen;
    const endY = beam.startY + uY * curLen;

    const whiteHalfW = Math.max(5, beam.halfWidth * 0.34 * widthScale);
    const blackHalfW = Math.max(3, whiteHalfW * 0.58);

    // Viền trắng sáng rực bọc ngoài nhát chém (Normal blend để tương phản hoàn hảo với lõi đen).
    this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_EDGE_COLOR, fade * 0.96);
    this.darkGraphics.beginPath();
    this.darkGraphics.moveTo(beam.startX, beam.startY);
    this.darkGraphics.lineTo(midX + nX * whiteHalfW, midY + nY * whiteHalfW);
    this.darkGraphics.lineTo(endX, endY);
    this.darkGraphics.lineTo(midX - nX * whiteHalfW, midY - nY * whiteHalfW);
    this.darkGraphics.closePath();
    this.darkGraphics.fillPath();

    // Lõi đen tuyền sắc lẹm kiểu nhát chém Sukuna nằm gọn bên trong viền trắng.
    this.darkGraphics.fillStyle(cfg.HEAVEN_FALL_CORE_COLOR, Math.min(1, fade * 1.15));
    this.darkGraphics.beginPath();
    this.darkGraphics.moveTo(beam.startX + uX * 14, beam.startY + uY * 14);
    this.darkGraphics.lineTo(midX + nX * blackHalfW, midY + nY * blackHalfW);
    this.darkGraphics.lineTo(endX - uX * 14, endY - uY * 14);
    this.darkGraphics.lineTo(midX - nX * blackHalfW, midY - nY * blackHalfW);
    this.darkGraphics.closePath();
    this.darkGraphics.fillPath();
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
    slot.seed = Math.floor(Math.random() * STEP_WIDTH_RATIOS.length);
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
