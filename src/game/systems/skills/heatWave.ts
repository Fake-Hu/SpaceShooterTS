import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_HEAT_FROST_STRIP_KEY,
  SKILL_HEAT_WAVE_CREST_KEY,
  SKILL_HEAT_WAVE_KEY
} from "../../textures";
import { getEnemyHitRadius, isBossFightable } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type HeatWaveVariant = "normal" | "frost" | "radiation" | "solarWind";

interface WaveSlot {
  active: boolean;
  bodyObj: Phaser.GameObjects.Image;
  crestObj: Phaser.GameObjects.Image;
  laneOffsetN: number;
  halfWidth: number;
  visualHalfLen: number;
  hitHalfLen: number;
  s: number;
  prevS: number;
  startS: number;
  endS: number;
  elapsedMs: number;
  travelMs: number;
  damageMul: number;
  variant: HeatWaveVariant;
  drivesFrost: boolean;
  hitSet: Set<object>;
}

interface PendingWave {
  active: boolean;
  delayLeftMs: number;
  damageMul: number;
  sizeMul: number;
  variant: HeatWaveVariant;
}

// Sóng Nhiệt (Lv1–7): phóng nối tiếp chuỗi sóng trào chạy chéo từ mép phải (cao hơn 1/3 đáy)
// sang mép trái (thấp xuống ~1/3 đỉnh) trong vùng chéo ẩn.
// Hỗ trợ Hàn Băng (dải khí lạnh 3,5s làm chậm 25%), Bức Xạ Nhiệt (100%-170% SL, giãn cách ×2) và Gió Mặt Trời (hợp nhất vượt biên).
export class HeatWaveSkill implements SkillBehavior {
  private readonly frostSprite: Phaser.GameObjects.Image;
  private readonly waves: WaveSlot[] = [];
  private readonly pending: PendingWave[] = [];

  // Hệ trục đường chéo ẩn cache lại theo kích thước màn hình.
  private baseX = 0;
  private baseY = 0;
  private uX = 0;
  private uY = -1;
  private nX = 1;
  private nY = 0;
  private corridorLen = 0;
  private corridorW = 0;
  private frostStartS = 0;
  private frostMaxS = 0;
  private frostWidth = 0;
  private frostHalfExtra = 0;
  private waveRot = 0;

  // Trạng thái dải khí lạnh Hàn Băng.
  private frostActive = false;
  private frostElapsedMs = 0;
  private frostRevealedS = 0;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.HEAT_WAVE;
    this.frostSprite = rt.scene.add
      .image(0, 0, SKILL_HEAT_FROST_STRIP_KEY)
      .setDepth(3.2)
      .setBlendMode(Phaser.BlendModes.NORMAL)
      .setOrigin(0.5, 1)
      .setVisible(false);

    for (let i = 0; i < cfg.WAVE_POOL_SIZE; i++) {
      const bodyObj = rt.scene.add
        .image(0, 0, SKILL_HEAT_WAVE_KEY)
        .setDepth(6.6)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setVisible(false);
      const crestObj = rt.scene.add
        .image(0, 0, SKILL_HEAT_WAVE_CREST_KEY)
        .setDepth(6.9)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setVisible(false);
      this.waves.push({
        active: false,
        bodyObj,
        crestObj,
        laneOffsetN: 0,
        halfWidth: cfg.BASE_WAVE_HALF_WIDTH_PX,
        visualHalfLen: cfg.BASE_WAVE_VISUAL_HALF_LEN_PX,
        hitHalfLen: cfg.BASE_WAVE_HIT_HALF_LEN_PX,
        s: 0,
        prevS: 0,
        startS: 0,
        endS: 0,
        elapsedMs: 0,
        travelMs: cfg.WAVE_TRAVEL_MS,
        damageMul: 1,
        variant: "normal",
        drivesFrost: false,
        hitSet: new Set<object>()
      });
    }

    for (let i = 0; i < cfg.PENDING_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        damageMul: 1,
        sizeMul: 1,
        variant: "normal"
      });
    }

    this.updateCorridorGeometry();
  }

  isBusy(): boolean {
    for (const item of this.pending) {
      if (item.active) return true;
    }
    return false;
  }

  reset(): void {
    this.frostActive = false;
    this.frostElapsedMs = 0;
    this.frostRevealedS = this.frostStartS;
    this.frostSprite.setVisible(false);
    for (const wave of this.waves) {
      wave.active = false;
      wave.drivesFrost = false;
      wave.hitSet.clear();
      wave.bodyObj.setVisible(false);
      wave.crestObj.setVisible(false);
    }
    for (const item of this.pending) {
      item.active = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    this.updateCorridorGeometry();
    const cfg = GAME_CONFIG.SKILLS.HEAT_WAVE;
    const isFrost = stats.attrs.has("frost");
    const isRadiation = stats.attrs.has("thermalRadiation");
    const isSolarWind = stats.attrs.has("solarWind");

    const variant: HeatWaveVariant = isSolarWind
      ? "solarWind"
      : isFrost
        ? "frost"
        : isRadiation
          ? "radiation"
          : "normal";

    if (isSolarWind) {
      this.spawnWave(stats.damageMultiplier, stats.sizeMul, "solarWind", false);
      this.rt.effects.triggerShake(2.8, 130);
      this.rt.ctx.soundMgr.playSkillHeatWave("solarWind");
      return true;
    }

    if (isFrost) {
      this.frostActive = true;
      this.frostElapsedMs = 0;
      this.frostRevealedS = this.frostStartS;
      const startMidX = this.baseX + this.uX * this.frostStartS + this.nX * (this.corridorW * 0.5);
      const startMidY = this.baseY + this.uY * this.frostStartS + this.nY * (this.corridorW * 0.5);
      this.frostSprite
        .setPosition(startMidX, startMidY)
        .setRotation(this.waveRot)
        .setDisplaySize(this.frostWidth, 8)
        .setAlpha(0.7)
        .setVisible(true);
    }

    const totalWaves = isRadiation
      ? Math.max(
          1,
          Math.round(
            stats.quantity *
              (cfg.RADIATION_MIN_RATIO +
                Math.random() * (cfg.RADIATION_MAX_RATIO - cfg.RADIATION_MIN_RATIO))
          )
        )
      : stats.quantity;

    const chainIntervalMs = isRadiation
      ? cfg.CHAIN_INTERVAL_MS * cfg.RADIATION_CHAIN_MUL
      : cfg.CHAIN_INTERVAL_MS;
    this.spawnWave(stats.damageMultiplier, stats.sizeMul, variant, isFrost);
    for (let i = 1; i < totalWaves; i++) {
      this.queueWave(i * chainIntervalMs, stats.damageMultiplier, stats.sizeMul, variant);
    }
    this.rt.ctx.soundMgr.playSkillHeatWave(variant);
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.HEAT_WAVE;

    for (const item of this.pending) {
      if (!item.active) continue;
      item.delayLeftMs -= dtMs;
      if (item.delayLeftMs > 0) continue;
      item.active = false;
      this.spawnWave(item.damageMul, item.sizeMul, item.variant, false);
      this.rt.ctx.soundMgr.playSkillHeatWave(item.variant);
    }

    for (const wave of this.waves) {
      if (!wave.active) continue;
      wave.elapsedMs += dtMs;
      const t = Math.min(1, wave.elapsedMs / Math.max(1, wave.travelMs));
      wave.prevS = wave.s;
      wave.s = wave.startS + (wave.endS - wave.startS) * t;

      const wx = this.baseX + this.uX * wave.s + this.nX * wave.laneOffsetN;
      const wy = this.baseY + this.uY * wave.s + this.nY * wave.laneOffsetN;
      wave.bodyObj.setPosition(wx, wy);
      wave.crestObj.setPosition(wx, wy);

      const fade = t < 0.08 ? t / 0.08 : t > 0.85 ? Math.max(0, (1 - t) / 0.15) : 1;
      const bodyPeak =
        wave.variant === "solarWind"
          ? 0.84
          : wave.variant === "radiation"
            ? 0.52
            : 0.78;
      const crestPeak =
        wave.variant === "solarWind"
          ? 0.94
          : wave.variant === "radiation"
            ? 0.62
            : 0.9;
      wave.bodyObj.setAlpha(bodyPeak * fade);
      wave.crestObj.setAlpha(crestPeak * fade);

      if (wave.drivesFrost) {
        const revealed = Math.min(
          this.frostMaxS,
          Math.max(this.frostStartS, wave.s + wave.visualHalfLen * 0.45)
        );
        if (revealed > this.frostRevealedS) this.frostRevealedS = revealed;
      }

      this.damageWaveSlice(wave);

      if (t >= 1) {
        wave.active = false;
        wave.drivesFrost = false;
        wave.hitSet.clear();
        wave.bodyObj.setVisible(false);
        wave.crestObj.setVisible(false);
      }
    }

    if (this.frostActive) {
      this.frostElapsedMs += dtMs;
      if (this.frostElapsedMs >= cfg.FROST_DURATION_MS) {
        this.frostActive = false;
        this.frostSprite.setVisible(false);
      } else {
        const stripLen = Math.max(8, this.frostRevealedS - this.frostStartS);
        const leftMs = cfg.FROST_DURATION_MS - this.frostElapsedMs;
        const fadeOut = leftMs < 450 ? Math.max(0, leftMs / 450) : 1;
        const shimmer = 0.44 + 0.06 * Math.sin(this.frostElapsedMs * 0.008);
        this.frostSprite.setDisplaySize(this.frostWidth, stripLen);
        this.frostSprite.setAlpha(shimmer * fadeOut);
        this.applyFrostSlow(cfg);
      }
    }
  }

  private updateCorridorGeometry(): void {
    const cfg = GAME_CONFIG.SKILLS.HEAT_WAVE;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const p1StartX = cfg.BORDER1_START_X * w;
    const p1StartY = cfg.BORDER1_START_Y * h;
    const p1EndX = cfg.BORDER1_END_X * w;
    const p1EndY = cfg.BORDER1_END_Y * h;
    const p2StartX = cfg.BORDER2_START_X * w;
    const p2StartY = cfg.BORDER2_START_Y * h;

    const dx = p1EndX - p1StartX;
    const dy = p1EndY - p1StartY;
    this.corridorLen = Math.hypot(dx, dy) || 1;
    this.uX = dx / this.corridorLen;
    this.uY = dy / this.corridorLen;

    let nX = -this.uY;
    let nY = this.uX;
    let rawW = (p2StartX - p1StartX) * nX + (p2StartY - p1StartY) * nY;
    if (rawW < 0) {
      nX = -nX;
      nY = -nY;
      rawW = -rawW;
    }
    this.nX = nX;
    this.nY = nY;
    this.corridorW = rawW;
    this.baseX = p1StartX;
    this.baseY = p1StartY;

    // Bù góc để dải phủ kín hoàn toàn từ mép phải sang mép trái màn hình.
    const cornerShift =
      Math.abs((p2StartX - p1StartX) * this.uX + (p2StartY - p1StartY) * this.uY) + 18;
    this.frostStartS = -cornerShift;
    this.frostMaxS = this.corridorLen + cornerShift;
    this.frostHalfExtra = cfg.BASE_WAVE_HALF_WIDTH_PX * 0.65;
    this.frostWidth = this.corridorW + this.frostHalfExtra * 2;
    this.waveRot = Math.atan2(this.uY, this.uX) + Math.PI / 2;
  }

  private spawnWave(
    damageMul: number,
    sizeMul: number,
    variant: HeatWaveVariant,
    drivesFrost: boolean
  ): void {
    const cfg = GAME_CONFIG.SKILLS.HEAT_WAVE;
    let slot: WaveSlot | undefined;
    for (const candidate of this.waves) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    const isSolar = variant === "solarWind";
    const halfWidth = cfg.BASE_WAVE_HALF_WIDTH_PX * sizeMul;
    const visualHalfLen =
      cfg.BASE_WAVE_VISUAL_HALF_LEN_PX * (isSolar ? 1.32 : Math.max(0.9, Math.min(1.2, sizeMul)));
    const hitHalfLen = cfg.BASE_WAVE_HIT_HALF_LEN_PX * (isSolar ? 1.3 : 1);
    const laneOffsetN = isSolar
      ? this.corridorW * 0.5
      : this.corridorW * (0.1 + Math.random() * 0.8);

    const startS = this.frostStartS - visualHalfLen * 0.55;
    const endS = this.frostMaxS + visualHalfLen * 0.85;

    let bodyColor = cfg.BASE_COLOR;
    let crestColor = cfg.BASE_CREST_COLOR;
    if (variant === "frost") {
      bodyColor = cfg.FROST_COLOR;
      crestColor = cfg.FROST_CREST_COLOR;
    } else if (variant === "solarWind") {
      bodyColor = cfg.SOLAR_WIND_COLOR;
      crestColor = cfg.SOLAR_WIND_CREST_COLOR;
    } else if (variant === "radiation") {
      bodyColor = cfg.RADIATION_COLOR;
      crestColor = cfg.RADIATION_CREST_COLOR;
    }

    slot.active = true;
    slot.laneOffsetN = laneOffsetN;
    slot.halfWidth = halfWidth;
    slot.visualHalfLen = visualHalfLen;
    slot.hitHalfLen = hitHalfLen;
    slot.s = startS;
    slot.prevS = startS;
    slot.startS = startS;
    slot.endS = endS;
    slot.elapsedMs = 0;
    slot.travelMs = isSolar ? Math.round(cfg.WAVE_TRAVEL_MS * 1.15) : cfg.WAVE_TRAVEL_MS;
    slot.damageMul = damageMul;
    slot.variant = variant;
    slot.drivesFrost = drivesFrost;
    slot.hitSet.clear();

    const wx = this.baseX + this.uX * startS + this.nX * laneOffsetN;
    const wy = this.baseY + this.uY * startS + this.nY * laneOffsetN;
    slot.bodyObj
      .setPosition(wx, wy)
      .setRotation(this.waveRot)
      .setDisplaySize(halfWidth * 2, visualHalfLen * 2)
      .setTint(bodyColor)
      .setAlpha(0)
      .setVisible(true);
    slot.crestObj
      .setPosition(wx, wy)
      .setRotation(this.waveRot)
      .setDisplaySize(halfWidth * 2, visualHalfLen * 2)
      .setTint(crestColor)
      .setAlpha(0)
      .setVisible(true);
  }

  private damageWaveSlice(wave: WaveSlot): void {
    const sMin = Math.min(wave.prevS, wave.s) - wave.hitHalfLen * 0.55;
    const sMax = Math.max(wave.prevS, wave.s) + wave.hitHalfLen * 0.72;
    const nMin = wave.laneOffsetN - wave.halfWidth * 0.9;
    const nMax = wave.laneOffsetN + wave.halfWidth * 0.9;

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || wave.hitSet.has(enemy)) continue;
      const dx = enemy.x - this.baseX;
      const dy = enemy.y - this.baseY;
      const projS = dx * this.uX + dy * this.uY;
      const projN = dx * this.nX + dy * this.nY;
      const r = getEnemyHitRadius(enemy);
      if (projS < sMin - r || projS > sMax + r) continue;
      if (projN < nMin - r || projN > nMax + r) continue;

      wave.hitSet.add(enemy);
      this.rt.damage.hitEnemy(enemy, wave.damageMul, enemy.x, enemy.y);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!wave.hitSet.has(boss)) {
        const hw = (GAME_CONFIG.BOSS.WIDTH - 12) / 2;
        const hh = (GAME_CONFIG.BOSS.HEIGHT - 12) / 2;
        const extS = hw * Math.abs(this.uX) + hh * Math.abs(this.uY);
        const extN = hw * Math.abs(this.nX) + hh * Math.abs(this.nY);
        const dx = boss.x - this.baseX;
        const dy = boss.y - this.baseY;
        const projS = dx * this.uX + dy * this.uY;
        const projN = dx * this.nX + dy * this.nY;
        if (projS >= sMin - extS && projS <= sMax + extS && projN >= nMin - extN && projN <= nMax + extN) {
          wave.hitSet.add(boss);
          this.rt.damage.hitBoss(wave.damageMul, boss.x, boss.y);
        }
      }
    }
  }

  private applyFrostSlow(cfg: typeof GAME_CONFIG.SKILLS.HEAT_WAVE): void {
    const nMin = -this.frostHalfExtra;
    const nMax = this.corridorW + this.frostHalfExtra;
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const dx = enemy.x - this.baseX;
      const dy = enemy.y - this.baseY;
      const projS = dx * this.uX + dy * this.uY;
      const projN = dx * this.nX + dy * this.nY;
      const r = getEnemyHitRadius(enemy);
      if (projS < this.frostStartS - r || projS > this.frostRevealedS + r) continue;
      if (projN < nMin - r || projN > nMax + r) continue;
      this.rt.enemies.applySlow(enemy, cfg.FROST_SLOW_REFRESH_MS, cfg.FROST_SLOW_MULTIPLIER);
    }
  }

  private queueWave(
    delayMs: number,
    damageMul: number,
    sizeMul: number,
    variant: HeatWaveVariant
  ): void {
    for (const slot of this.pending) {
      if (!slot.active) {
        slot.active = true;
        slot.delayLeftMs = delayMs;
        slot.damageMul = damageMul;
        slot.sizeMul = sizeMul;
        slot.variant = variant;
        return;
      }
    }
  }
}
