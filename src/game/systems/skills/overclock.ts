import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import { calculateOverclockDamageBonus, type ResolvedSkillStats } from "../../formulas";
import type { SkillBehavior, SkillRuntime } from "./types";

const ACTIVATION_BURST_MS = 280;
const EDGE_FADE_IN_MS = 180;
const EDGE_FADE_OUT_MS = 320;

// Ép Xung (Lv1–6): tăng chỉ số Tăng sát thương thô trong thời gian hiệu lực.
// Hồi chiêu bắt đầu tính sau khi buff kết thúc (`isBusy() === true` khi đang bật).
// Lv6: Thuật Toán (+15% CDR chung khi bật, CD −15%), Bùng Nổ Ngắn (+40% Atk khi bật, CD −60%, TG −50%),
// Quá Nhiệt (×2 chỉ số tăng, CD +40%).
export class OverclockSkill implements SkillBehavior {
  private readonly auraGraphics: Phaser.GameObjects.Graphics;
  private readonly screenGraphics: Phaser.GameObjects.Graphics;
  private active = false;
  private activationElapsedMs = 0;
  private hasDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.auraGraphics = rt.scene.add
      .graphics()
      .setDepth(4.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.screenGraphics = rt.scene.add
      .graphics()
      .setDepth(18.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  isBusy(): boolean {
    return this.active;
  }

  reset(): void {
    this.clearBuffState(false);
    this.clearAura();
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    if (!this.active) return;
    if (!stats) {
      this.clearBuffState(true);
      this.clearAura();
      return;
    }
    this.syncActiveStats(stats);
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.active) return false;
    const cfg = GAME_CONFIG.SKILLS.OVERCLOCK;
    const c = this.rt.ctx;
    const owned = c.ownedSkills.get("overclock");
    const dmgBonus = owned ? calculateOverclockDamageBonus(owned) : cfg.BASE_DAMAGE_BONUS;
    const durationMs = Math.max(
      500,
      cfg.BASE_DURATION_MS * stats.durationMul + stats.durationAddSec * 1000
    );
    const isAlg = stats.attrs.has("algorithm");
    const isShort = stats.attrs.has("shortBurst");
    const isOverheat = stats.attrs.has("overheat");

    this.active = true;
    this.activationElapsedMs = 0;
    c.overclockUntil = c.simTime + durationMs;
    c.overclockDamageBonus = dmgBonus;
    c.overclockAtkActive = isShort;
    c.overclockCdrActive = isAlg;

    const cdrChanged = c.stats.setOverclockBoost(
      dmgBonus,
      isShort ? cfg.SHORT_BURST_ATK_BONUS : 0,
      isAlg ? cfg.ALGORITHM_CDR_RAW : 0
    );
    if (cdrChanged) {
      this.rt.onStatsRefreshNeeded?.();
    }

    const color = isOverheat
      ? cfg.OVERHEAT_COLOR
      : isShort
        ? cfg.SHORT_BURST_COLOR
        : isAlg
          ? cfg.ALGORITHM_COLOR
          : cfg.BASE_COLOR;
    const textHex = isOverheat
      ? "#fca5a5"
      : isShort
        ? "#fdba74"
        : isAlg
          ? "#67e8f9"
          : "#fde68a";
    const px = this.rt.player.sprite.x;
    const py = this.rt.player.sprite.y;
    this.rt.effects.spawnSkillBlast(px, py, 82, color, 260);
    this.rt.effects.addFloatingText(px, py - 42, "ÉP XUNG", textHex);
    c.soundMgr.playSkillOverclock(
      isOverheat ? "overheat" : isShort ? "shortBurst" : isAlg ? "algorithm" : "normal"
    );
    return true;
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const c = this.rt.ctx;
    if (!this.active) {
      this.clearAura();
      return;
    }
    if (!stats || c.simTime >= c.overclockUntil) {
      this.clearBuffState(true);
      this.clearAura();
      return;
    }

    this.activationElapsedMs += dtMs;

    const cfg = GAME_CONFIG.SKILLS.OVERCLOCK;
    const isOverheat = stats.attrs.has("overheat");
    const isShort = stats.attrs.has("shortBurst");
    const isAlg = stats.attrs.has("algorithm");
    const color = isOverheat
      ? cfg.OVERHEAT_COLOR
      : isShort
        ? cfg.SHORT_BURST_COLOR
        : isAlg
          ? cfg.ALGORITHM_COLOR
          : cfg.BASE_COLOR;
    const coreColor = isOverheat ? 0xfef08a : 0xffffff;

    const px = this.rt.player.sprite.x;
    const py = this.rt.player.sprite.y;
    const remainMs = Math.max(0, c.overclockUntil - c.simTime);
    const edgeIn = Math.min(1, this.activationElapsedMs / EDGE_FADE_IN_MS);
    const edgeOut = Math.min(1, remainMs / EDGE_FADE_OUT_MS);
    const env = Math.min(edgeIn, edgeOut);

    const pulseAmp = isOverheat ? 6.5 : 4.2;
    const pulseFreq = isOverheat ? 0.026 : isShort ? 0.022 : 0.015;
    const baseR = 52 + pulseAmp * Math.sin(c.simTime * pulseFreq);
    const rot = c.simTime * (isShort ? 0.0068 : isOverheat ? 0.0056 : 0.0044);

    const g = this.auraGraphics;
    g.clear();
    this.hasDrawn = true;

    // 1. Sóng kích hoạt kép bung rộng trong 280ms đầu.
    if (this.activationElapsedMs < ACTIVATION_BURST_MS) {
      const bt = this.activationElapsedMs / ACTIVATION_BURST_MS;
      const ease = 1 - (1 - bt) * (1 - bt);
      const fade = 1 - bt;
      g.lineStyle(5 * fade + 1.5, color, 0.9 * fade);
      g.strokeCircle(px, py, 32 + 128 * ease);
      g.lineStyle(2.4 * fade + 0.8, coreColor, 0.95 * fade);
      g.strokeCircle(px, py, 24 + 104 * ease);
    }

    // 2. Hào quang nền mềm + 2 vòng năng lượng xoay ngược chiều có lõi trắng sáng.
    g.fillStyle(color, (isOverheat ? 0.16 : 0.12) * env);
    g.fillCircle(px, py, baseR + 6);

    g.lineStyle(isShort ? 3.8 : 3.2, color, 0.88 * env);
    for (let i = 0; i < 3; i++) {
      const a0 = rot + (Math.PI * 2 * i) / 3;
      g.beginPath();
      g.arc(px, py, baseR, a0, a0 + 1.15);
      g.stroke();
    }
    g.lineStyle(1.8, coreColor, 0.78 * env);
    for (let i = 0; i < 3; i++) {
      const a0 = -rot * 1.35 + (Math.PI * 2 * i) / 3;
      g.beginPath();
      g.arc(px, py, baseR - 9, a0, a0 + 0.72);
      g.stroke();
    }

    // 3. Chi tiết riêng theo từng thuộc tính Lv 6.
    if (isAlg) {
      // 6 vạch đồng hồ kỹ thuật số xoay quanh vòng ngoài.
      g.lineStyle(2.2, coreColor, 0.76 * env);
      for (let i = 0; i < 6; i++) {
        const ang = rot * 0.65 + (Math.PI / 3) * i;
        const r0 = baseR + 5;
        const r1 = baseR + (i % 2 === 0 ? 17 : 12);
        g.beginPath();
        g.moveTo(px + Math.cos(ang) * r0, py + Math.sin(ang) * r0);
        g.lineTo(px + Math.cos(ang) * r1, py + Math.sin(ang) * r1);
        g.stroke();
      }
    } else if (isOverheat) {
      // 4 tia phóng nhiệt + viền rung quá tải.
      g.lineStyle(2.8, coreColor, 0.84 * env);
      for (let i = 0; i < 4; i++) {
        const ang = rot * 1.5 + (Math.PI / 2) * i;
        const spike = 12 + 8 * Math.sin(c.simTime * 0.032 + i * 1.7);
        const r0 = baseR - 4;
        const r1 = baseR + spike;
        g.beginPath();
        g.moveTo(px + Math.cos(ang) * r0, py + Math.sin(ang) * r0);
        g.lineTo(px + Math.cos(ang) * r1, py + Math.sin(ang) * r1);
        g.stroke();
      }
    }

    // 4. 3 mũi tên tăng tốc (^) trượt đều từ dưới thân tàu lên trên.
    const chevronSpeed = isShort ? 1.7 / 520 : 1 / 520;
    const chevronWidth = isShort ? 3.2 : 2.5;
    const chevronHalfSpan = isShort ? 19 : 15;
    for (let i = 0; i < 3; i++) {
      const p = (c.simTime * chevronSpeed + i / 3) % 1;
      const cy = py + 34 - p * 84;
      const alpha = Math.sin(p * Math.PI) * 0.88 * env;
      g.lineStyle(chevronWidth, coreColor, alpha * 0.9);
      g.beginPath();
      g.moveTo(px - chevronHalfSpan, cy + 7);
      g.lineTo(px, cy - 5);
      g.lineTo(px + chevronHalfSpan, cy + 7);
      g.stroke();
      g.lineStyle(chevronWidth + 1.8, color, alpha * 0.55);
      g.beginPath();
      g.moveTo(px - chevronHalfSpan, cy + 7);
      g.lineTo(px, cy - 5);
      g.lineTo(px + chevronHalfSpan, cy + 7);
      g.stroke();
    }

    // 5. Viền năng lượng màn hình (2 thanh dọc sát mép + 4 dấu ngoặc góc công nghệ).
    const sg = this.screenGraphics;
    sg.clear();
    const W = this.rt.scene.scale.width;
    const H = this.rt.scene.scale.height;
    const edgePulse = 0.72 + 0.28 * Math.sin(c.simTime * pulseFreq);
    const edgeAlpha = (isOverheat ? 0.52 : 0.4) * env * edgePulse;
    const railW = isOverheat ? 6 : 4;

    sg.fillStyle(color, edgeAlpha * 0.45);
    sg.fillRect(0, 0, railW + 10, H);
    sg.fillRect(W - railW - 10, 0, railW + 10, H);

    sg.fillStyle(color, edgeAlpha);
    sg.fillRect(0, 0, railW, H);
    sg.fillRect(W - railW, 0, railW, H);

    const bPad = 14;
    const bLen = 42;
    sg.lineStyle(2.6, coreColor, edgeAlpha * 0.92);
    sg.beginPath();
    // Góc trên-trái
    sg.moveTo(bPad, bPad + bLen);
    sg.lineTo(bPad, bPad);
    sg.lineTo(bPad + bLen, bPad);
    // Góc trên-phải
    sg.moveTo(W - bPad - bLen, bPad);
    sg.lineTo(W - bPad, bPad);
    sg.lineTo(W - bPad, bPad + bLen);
    // Góc dưới-trái
    sg.moveTo(bPad, H - bPad - bLen);
    sg.lineTo(bPad, H - bPad);
    sg.lineTo(bPad + bLen, H - bPad);
    // Góc dưới-phải
    sg.moveTo(W - bPad - bLen, H - bPad);
    sg.lineTo(W - bPad, H - bPad);
    sg.lineTo(W - bPad, H - bPad - bLen);
    sg.strokePath();
  }

  private syncActiveStats(stats: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.OVERCLOCK;
    const c = this.rt.ctx;
    const owned = c.ownedSkills.get("overclock");
    const dmgBonus = owned ? calculateOverclockDamageBonus(owned) : cfg.BASE_DAMAGE_BONUS;
    const isAlg = stats.attrs.has("algorithm");
    const isShort = stats.attrs.has("shortBurst");

    c.overclockDamageBonus = dmgBonus;
    c.overclockAtkActive = isShort;
    c.overclockCdrActive = isAlg;
    c.stats.setOverclockBoost(
      dmgBonus,
      isShort ? cfg.SHORT_BURST_ATK_BONUS : 0,
      isAlg ? cfg.ALGORITHM_CDR_RAW : 0
    );
  }

  private clearBuffState(notifyRefresh: boolean): void {
    const c = this.rt.ctx;
    this.active = false;
    this.activationElapsedMs = 0;
    c.overclockUntil = 0;
    c.overclockDamageBonus = 0;
    c.overclockAtkActive = false;
    c.overclockCdrActive = false;
    const cdrChanged = c.stats.setOverclockBoost(0, 0, 0);
    if (notifyRefresh && cdrChanged) {
      this.rt.onStatsRefreshNeeded?.();
    }
  }

  private clearAura(): void {
    if (this.hasDrawn) {
      this.auraGraphics.clear();
      this.screenGraphics.clear();
      this.hasDrawn = false;
    }
  }
}
