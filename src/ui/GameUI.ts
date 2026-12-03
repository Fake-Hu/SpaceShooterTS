import type { SoundManager } from "../audio/sound";
import { STORAGE_KEYS, getString } from "../core/storage";
import { formatRunClock } from "../game/formulas";
import type { ScreenState } from "../types";
import { AchievementManager } from "./AchievementManager";
import { AchievementsPanel } from "./achievementsPanel";
import { getOptionalElement, requireElement } from "./dom";
import { ScreenRouter } from "./screens";

export interface LevelUpCardView {
  title: string;
  badge: string;
  desc: string;
  isMilestone: boolean;
  isUpgrade?: boolean;
}

export class GameUI {
  private sound?: SoundManager;

  private readonly hpBarFill = requireElement<HTMLElement>("hpBarFill");
  private readonly hpText = requireElement<HTMLElement>("hpText");
  private readonly runClockText = getOptionalElement<HTMLElement>("runClockText");
  private readonly levelText = getOptionalElement<HTMLElement>("levelText");
  private readonly expBarFill = getOptionalElement<HTMLElement>("expBarFill");
  private readonly levelUpTitle = getOptionalElement<HTMLElement>("levelUpTitle");
  private readonly levelUpSubtitle = getOptionalElement<HTMLElement>("levelUpSubtitle");
  private readonly levelUpCards = getOptionalElement<HTMLElement>("levelUpCards");
  private readonly victorySummary = getOptionalElement<HTMLElement>("victorySummary");

  private readonly musicToast = getOptionalElement<HTMLElement>("musicToast");
  private musicToastTimer: number | null = null;

  private readonly sideTrackName = getOptionalElement<HTMLElement>("sideTrackName");

  readonly achievements: AchievementManager;
  private readonly achPanel: AchievementsPanel;
  private readonly router: ScreenRouter;
  readonly shakeEnabled: boolean;

  constructor(sound?: SoundManager) {
    this.sound = sound;
    this.shakeEnabled = getString(STORAGE_KEYS.SHAKE) !== "off";
    this.achievements = new AchievementManager((a) => this.achPanel.queueToast(a));
    this.achPanel = new AchievementsPanel(this.achievements);
    this.router = new ScreenRouter(this.achievements);

    this.bindModalButtons();
    this.bindUISoundEffects();
  }

  attachSound(sound: SoundManager): void {
    this.sound = sound;
  }

  private bindUISoundEffects(): void {
    const buttons = document.querySelectorAll<HTMLButtonElement>("button");
    for (const btn of buttons) {
      btn.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse" && !btn.disabled) {
          this.sound?.playUIHover();
        }
      });
      btn.addEventListener("click", () => {
        const isBack =
          btn.id.includes("Close") ||
          btn.id.includes("Back") ||
          btn.id.includes("mainMenu");
        if (isBack) {
          this.sound?.playUIBack();
        } else {
          this.sound?.playUIClick();
        }
      });
    }
  }

  private bindModalButtons(): void {
    const guideOpenBtn = getOptionalElement<HTMLButtonElement>("guideOpenBtn");
    if (guideOpenBtn && this.router.guideScreen) {
      guideOpenBtn.addEventListener("click", () => {
        this.router.startScreen.classList.remove("active");
        this.router.guideScreen?.classList.add("active");
        guideOpenBtn.blur();
      });
      getOptionalElement("guideCloseBtn")?.addEventListener("click", () => {
        this.router.guideScreen?.classList.remove("active");
        this.router.startScreen.classList.add("active");
      });
    }

    const resetProgressBtn = getOptionalElement<HTMLButtonElement>("resetProgressBtn");
    if (resetProgressBtn) {
      resetProgressBtn.addEventListener("click", () => {
        if (window.confirm("Bạn có chắc muốn xóa toàn bộ thành tựu?")) {
          this.resetProgress();
        }
        resetProgressBtn.blur();
      });
    }

    const keepProgressBtn = getOptionalElement<HTMLButtonElement>("keepProgressBtn");
    if (keepProgressBtn) {
      keepProgressBtn.addEventListener("click", () => {
        this.showScreen("start");
        keepProgressBtn.blur();
      });
    }

    const confirmResetBtn = getOptionalElement<HTMLButtonElement>("confirmResetBtn");
    if (confirmResetBtn) {
      confirmResetBtn.addEventListener("click", () => {
        this.resetProgress();
        this.showScreen("start");
        confirmResetBtn.blur();
      });
    }
  }

  shake(intensity = 6, durationMs = 300): void {
    const container = this.router.canvasContainer;
    if (!this.shakeEnabled || !container || !container.animate) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const steps = 9;
    const frames: Keyframe[] = [];
    for (let i = 0; i < steps; i++) {
      const decay = 1 - i / steps;
      const dx = (Math.random() * 2 - 1) * intensity * decay;
      const dy = (Math.random() * 2 - 1) * intensity * decay;
      frames.push({ transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` });
    }
    frames.push({ transform: "translate(0px, 0px)" });
    container.animate(frames, { duration: durationMs, easing: "linear" });
  }

  // Chỉ xóa thành tựu. Dữ liệu điểm cao / bảng xếp hạng cũ trong localStorage được giữ nguyên (không còn dùng).
  resetProgress(): void {
    this.achievements.reset();
    this.achPanel.clearQueue();
    this.achPanel.updateButtonLabel();
    this.achPanel.render();
  }

  playIntroSplash(durationMs = 1800): void {
    this.router.playIntroSplash(durationMs);
  }

  showNowPlaying(trackTitle: string, durationMs = 3000): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = trackTitle.toUpperCase();
    }
    if (!this.musicToast || !trackTitle) return;
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast.textContent = `🎵 Đang phát: ${trackTitle}`;
    this.musicToast.classList.add("show");
    this.musicToastTimer = window.setTimeout(() => {
      this.musicToast?.classList.remove("show");
      this.musicToastTimer = null;
    }, durationMs);
  }

  hideNowPlaying(): void {
    if (this.sideTrackName) {
      this.sideTrackName.textContent = "CHỜ KHỞI HÀNH";
    }
    if (this.musicToastTimer !== null) {
      clearTimeout(this.musicToastTimer);
      this.musicToastTimer = null;
    }
    this.musicToast?.classList.remove("show");
  }

  updateHUD(hp: number, maxHp: number): void {
    const percent = Math.max(0, (hp / maxHp) * 100);
    this.hpBarFill.style.width = `${percent}%`;
    this.hpText.textContent = `${hp}/${maxHp}`;

    if (percent > 60) {
      this.hpBarFill.style.background = "linear-gradient(90deg, #06b6d4, #22d3ee)";
    } else if (percent > 30) {
      this.hpBarFill.style.background = "linear-gradient(90deg, #eab308, #facc15)";
    } else {
      this.hpBarFill.style.background = "linear-gradient(90deg, #dc2626, #f87171)";
    }
  }

  updateRunClock(runClockMs: number): void {
    if (this.runClockText) {
      this.runClockText.textContent = formatRunClock(runClockMs);
    }
  }

  updateExpHUD(level: number, exp: number, expToNext: number, isMaxLevel: boolean): void {
    if (this.levelText) {
      this.levelText.textContent = isMaxLevel ? `LV ${level} MAX` : `LV ${level}`;
    }
    if (this.expBarFill) {
      const percent = isMaxLevel ? 100 : Math.min(100, Math.max(0, (exp / Math.max(1, expToNext)) * 100));
      this.expBarFill.style.width = `${percent}%`;
    }
  }

  showLevelUpCards(
    title: string,
    subtitle: string,
    cards: LevelUpCardView[],
    onSelect: (index: number) => void
  ): void {
    if (this.levelUpTitle) {
      this.levelUpTitle.textContent = title;
    }
    if (this.levelUpSubtitle) {
      this.levelUpSubtitle.textContent = subtitle;
    }
    if (this.levelUpCards) {
      this.levelUpCards.replaceChildren();
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = card.isMilestone
          ? "skill-card is-milestone"
          : card.isUpgrade
            ? "skill-card is-upgrade"
            : "skill-card";

        const badgeEl = document.createElement("span");
        badgeEl.className = "skill-card-badge";
        badgeEl.textContent = card.badge;

        const keyEl = document.createElement("span");
        keyEl.className = "skill-card-key";
        keyEl.textContent = `[${i + 1}]`;

        const titleEl = document.createElement("span");
        titleEl.className = "skill-card-title";
        titleEl.textContent = card.title;

        const descEl = document.createElement("span");
        descEl.className = "skill-card-desc";
        descEl.textContent = card.desc;

        btn.append(badgeEl, keyEl, titleEl, descEl);
        btn.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "mouse" && !btn.disabled) {
            this.sound?.playUIHover();
          }
        });
        const cardIndex = i;
        btn.addEventListener("click", () => {
          this.sound?.playUIClick();
          btn.blur();
          onSelect(cardIndex);
        });
        this.levelUpCards.appendChild(btn);
      }
    }
    this.showScreen("levelUp");
  }

  isLevelUpOpen(): boolean {
    return this.router.levelUpScreen?.classList.contains("active") ?? false;
  }

  triggerLevelUpHotkey(index: number): void {
    if (!this.isLevelUpOpen() || !this.levelUpCards) return;
    const target = this.levelUpCards.children.item(index);
    if (target instanceof HTMLButtonElement && !target.disabled) {
      target.click();
    }
  }

  showVictory(runClockMs: number, bossCount: number): void {
    if (this.victorySummary) {
      this.victorySummary.textContent = `Thời gian: ${formatRunClock(runClockMs)} • Boss đã hạ: ${bossCount}`;
    }
    this.showScreen("victory");
  }

  showScreen(state: ScreenState): void {
    this.router.showScreen(state);
  }
}
