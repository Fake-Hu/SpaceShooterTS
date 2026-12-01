import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import { GAME_CANVAS_FONT, type GameContext } from "./GameContext";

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

  // DOM HUD dirty-check cache (avoid mutating DOM 60x/s when unchanged)
  private lastDomHp = -1;
  private lastDomMaxHp = -1;

  constructor(scene: Phaser.Scene, ctx: GameContext) {
    this.scene = scene;
    this.ctx = ctx;

    const W = scene.scale.width;
    const H = scene.scale.height;
    const hud = GAME_CONFIG.HUD;

    this.bossHpGraphics = scene.add.graphics().setDepth(20);
    this.bossHpText = scene.add
      .text(W / 2, hud.BOSS_BAR_Y + 13, "", {
        fontFamily: GAME_CANVAS_FONT,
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
        fontFamily: GAME_CANVAS_FONT,
        fontSize: "21px",
        fontStyle: "bold",
        color: "#fef08a"
      })
      .setOrigin(0.5)
      .setDepth(26)
      .setVisible(false);
  }

  reset(): void {
    this.bossHpGraphics.clear();
    this.bossHpText.setVisible(false);
    this.lastBossHpRendered = -1;

    this.bossWarningGraphics.setVisible(false);
    this.bossWarningText.setVisible(false);
    this.lastWarningVisible = false;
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
  }
}
