import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { calculateEndlessCycle, getMaxTotalLevel } from "../formulas";
import type { ActiveBuffsView } from "../../ui/GameUI";
import { FX_LOW_HP_TEXTURE_KEY } from "../textures";
import type { GameContext } from "./GameContext";

export class HudOverlay {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;

  // Persistent Canvas HUD overlays (zero allocation per frame)
  private readonly bossHpGraphics: Phaser.GameObjects.Graphics;
  private readonly bossHpText: Phaser.GameObjects.Text;
  private lastBossHpRendered = -1;

  private readonly bossWarningGraphics: Phaser.GameObjects.Graphics;
  private readonly bossWarningText: Phaser.GameObjects.Text;
  private lastWarningVisible = false;

  // Viền đỏ nhạt cảnh báo khi HP thấp (J1c)
  private readonly lowHpVignette: Phaser.GameObjects.Image;
  private lastLowHpVisible = false;

  // DOM HUD dirty-check cache (avoid mutating DOM 60x/s when unchanged)
  private lastDomHp = -1;
  private lastDomMaxHp = -1;
  private lastDomClockSec = -1;
  private lastDomLevel = -1;
  private lastDomExp = -1;
  private lastDomExpToNext = -1;
  private lastDomBuffKey = "";
  private readonly buffView: ActiveBuffsView = {
    atkSec: 0,
    cdrSec: 0,
    critSec: 0,
    expSec: 0,
    invSec: 0,
    overclockSec: 0,
    overclockBonusPct: 0,
    barrierSec: 0,
    shieldLayers: 0,
    shieldMaxLayers: 0,
    devGodMode: false,
    isEndless: false,
    endlessCycle: 0
  };

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    const W = scene.scale.width;
    const H = scene.scale.height;
    const hud = GAME_CONFIG.HUD;

    this.bossHpGraphics = scene.add.graphics().setDepth(20);
    this.bossHpText = scene.add
      .text(W / 2, hud.BOSS_BAR_Y + 13, "", {
        fontFamily: GAME_CONFIG.FONT.TEXT,
        fontSize: "15px",
        fontStyle: "bold",
        color: "#fca5a5"
      })
      .setOrigin(0.5, 1)
      .setDepth(21)
      .setVisible(false);

    const warnY = H * hud.WARNING_TOP_RATIO;
    const warnW = W - hud.WARNING_MARGIN_X * 2;
    this.bossWarningGraphics = scene.add.graphics().setDepth(25).setVisible(false);
    this.bossWarningGraphics.fillStyle(0x7f1d1d, 0.86);
    this.bossWarningGraphics.fillRect(hud.WARNING_MARGIN_X, warnY, warnW, hud.WARNING_HEIGHT);
    this.bossWarningGraphics.lineStyle(2.5, 0xf87171, 1);
    this.bossWarningGraphics.strokeRect(hud.WARNING_MARGIN_X, warnY, warnW, hud.WARNING_HEIGHT);

    this.bossWarningText = scene.add
      .text(W / 2, warnY + hud.WARNING_HEIGHT / 2, "CẢNH BÁO: BOSS SẮP XUẤT HIỆN!", {
        fontFamily: GAME_CONFIG.FONT.TEXT,
        fontSize: "21px",
        fontStyle: "bold",
        color: "#fef08a"
      })
      .setOrigin(0.5)
      .setDepth(26)
      .setVisible(false);

    this.lowHpVignette = scene.add
      .image(W / 2, H / 2, FX_LOW_HP_TEXTURE_KEY)
      .setDisplaySize(W, H)
      .setScrollFactor(0)
      .setDepth(19)
      .setVisible(false);
  }

  reset(): void {
    this.bossHpGraphics.clear();
    this.bossHpText.setVisible(false);
    this.lastBossHpRendered = -1;

    this.bossWarningGraphics.setVisible(false);
    this.bossWarningText.setVisible(false);
    this.lastWarningVisible = false;

    this.lowHpVignette.setVisible(false);
    this.lastLowHpVisible = false;
    this.lastDomClockSec = -1;
    this.lastDomLevel = -1;
    this.lastDomExp = -1;
    this.lastDomExpToNext = -1;
    this.lastDomBuffKey = "";
  }

  invalidateBossHp(): void {
    this.lastBossHpRendered = -1;
  }

  syncDomHUD(force: boolean): void {
    const c = this.ctx;
    if (force || c.playerHp !== this.lastDomHp || c.playerMaxHp !== this.lastDomMaxHp) {
      this.lastDomHp = c.playerHp;
      this.lastDomMaxHp = c.playerMaxHp;
      c.ui.updateHUD(c.playerHp, c.playerMaxHp);
    }
    const clockSec = Math.floor(c.runClockMs / 1000);
    if (force || clockSec !== this.lastDomClockSec) {
      this.lastDomClockSec = clockSec;
      c.ui.updateRunClock(c.runClockMs);
    }
    if (
      force ||
      c.playerLevel !== this.lastDomLevel ||
      c.playerExp !== this.lastDomExp ||
      c.expToNext !== this.lastDomExpToNext
    ) {
      this.lastDomLevel = c.playerLevel;
      this.lastDomExp = c.playerExp;
      this.lastDomExpToNext = c.expToNext;
      c.ui.updateExpHUD(
        c.playerLevel,
        c.playerExp,
        c.expToNext,
        c.playerLevel >= getMaxTotalLevel()
      );
    }

    const atkSec = Math.max(0, Math.ceil((c.atkBoostUntil - c.simTime) / 1000));
    const cdrSec = Math.max(0, Math.ceil((c.cdrBoostUntil - c.simTime) / 1000));
    const critSec = Math.max(0, Math.ceil((c.critBoostUntil - c.simTime) / 1000));
    const expSec = Math.max(0, Math.ceil((c.expBoostUntil - c.simTime) / 1000));
    const invSec = Math.max(0, Math.ceil((c.powerupInvincibleUntil - c.simTime) / 1000));
    const overclockSec = Math.max(0, Math.ceil((c.overclockUntil - c.simTime) / 1000));
    const overclockBonusPct = overclockSec > 0 ? Math.round(c.overclockDamageBonus * 100) : 0;
    const barrierSec = Math.max(0, Math.ceil((c.shieldBarrierUntil - c.simTime) / 1000));
    const shieldLayers = c.shieldLayers;
    const shieldMaxLayers = c.shieldMaxLayers;
    const isEndless = c.gameMode === "endless";
    const bossesPassed = c.bossSprite ? c.bossCount - 1 : c.bossCount;
    const endlessCycle = isEndless ? calculateEndlessCycle(bossesPassed) : 0;
    const buffKey = `${atkSec}|${cdrSec}|${critSec}|${expSec}|${invSec}|${overclockSec}|${overclockBonusPct}|${barrierSec}|${shieldLayers}/${shieldMaxLayers}|${c.devGodMode ? 1 : 0}|${isEndless ? 1 : 0}|${endlessCycle}`;
    if (force || buffKey !== this.lastDomBuffKey) {
      this.lastDomBuffKey = buffKey;
      const bv = this.buffView;
      bv.atkSec = atkSec;
      bv.cdrSec = cdrSec;
      bv.critSec = critSec;
      bv.expSec = expSec;
      bv.invSec = invSec;
      bv.overclockSec = overclockSec;
      bv.overclockBonusPct = overclockBonusPct;
      bv.barrierSec = barrierSec;
      bv.shieldLayers = shieldLayers;
      bv.shieldMaxLayers = shieldMaxLayers;
      bv.devGodMode = c.devGodMode;
      bv.isEndless = isEndless;
      bv.endlessCycle = endlessCycle;
      c.ui.updateBuffHUD(bv);
    }
  }

  updateCanvasOverlays(): void {
    const W = this.scene.scale.width;
    const c = this.ctx;
    const hud = GAME_CONFIG.HUD;

    // 1. Thanh máu Boss (chỉ vẽ lại khi HP thay đổi)
    if (c.bossData && c.bossSprite) {
      const b = c.bossData;
      if (b.hp !== this.lastBossHpRendered) {
        this.lastBossHpRendered = b.hp;
        const enraged = b.hp <= b.maxHp * GAME_CONFIG.BOSS.ENRAGED_HP_RATIO;
        const barW = Math.min(hud.BOSS_BAR_MAX_WIDTH, W * hud.BOSS_BAR_WIDTH_RATIO);
        const barH = hud.BOSS_BAR_HEIGHT;
        const barX = (W - barW) / 2;
        const barY = hud.BOSS_BAR_Y;
        const ratio = Math.max(0, b.hp / b.maxHp);

        this.bossHpGraphics.clear();
        this.bossHpGraphics.fillStyle(0x020617, 0.85);
        this.bossHpGraphics.fillRect(barX - 8, barY - 6, barW + 16, barH + 30);
        this.bossHpGraphics.lineStyle(1.5, 0xf87171, 0.5);
        this.bossHpGraphics.strokeRect(barX - 8, barY - 6, barW + 16, barH + 30);

        this.bossHpGraphics.fillStyle(0x1e293b, 1);
        this.bossHpGraphics.fillRect(barX, barY + 15, barW, barH - 4);
        this.bossHpGraphics.fillStyle(enraged ? 0xef4444 : 0xf97316, 1);
        this.bossHpGraphics.fillRect(barX, barY + 15, barW * ratio, barH - 4);

        this.bossHpText.setText(`BOSS ${b.bossIndex} (${b.hp}/${b.maxHp})`);
        this.bossHpText.setPosition(W / 2, barY + 13);
        this.bossHpText.setVisible(true);
      }
    } else if (this.lastBossHpRendered !== -1) {
      this.bossHpGraphics.clear();
      this.bossHpText.setVisible(false);
      this.lastBossHpRendered = -1;
    }

    // 2. Cảnh báo Boss (chỉ toggle visibility khi trạng thái nhấp nháy đổi)
    const warningVisible =
      c.simTime < c.bossWarningUntil && Math.floor(c.simTime / 180) % 2 !== 0;
    if (warningVisible !== this.lastWarningVisible) {
      this.lastWarningVisible = warningVisible;
      this.bossWarningGraphics.setVisible(warningVisible);
      this.bossWarningText.setVisible(warningVisible);
    }

    // 3. Viền đỏ cảnh báo khi HP thấp (chỉ bật khi đang chơi và HP <= ngưỡng)
    const low = GAME_CONFIG.JUICE.LOW_HP;
    const hpRatio = c.playerMaxHp > 0 ? c.playerHp / c.playerMaxHp : 1;
    const lowHpVisible =
      c.gameState === "playing" && low.THRESHOLD > 0 && c.playerHp > 0 && hpRatio <= low.THRESHOLD;
    if (lowHpVisible !== this.lastLowHpVisible) {
      this.lastLowHpVisible = lowHpVisible;
      this.lowHpVignette.setVisible(lowHpVisible);
    }
    if (lowHpVisible) {
      const speedMul = hpRatio <= low.CRITICAL_THRESHOLD ? 1.8 : 1;
      const pulse = 0.5 + 0.5 * Math.sin(c.simTime * low.PULSE_SPEED * speedMul);
      const baseAlpha = low.MIN_ALPHA + (low.MAX_ALPHA - low.MIN_ALPHA) * pulse;
      this.lowHpVignette.setAlpha(hpRatio <= low.CRITICAL_THRESHOLD ? baseAlpha * 1.15 : baseAlpha);
    }
  }
}
