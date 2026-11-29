import { ACHIEVEMENTS } from "../data/achievements";
import type { Achievement } from "../types";
import type { AchievementManager } from "./AchievementManager";
import { requireElement } from "./dom";

export class AchievementsPanel {
  readonly screen = requireElement<HTMLElement>("achievementsScreen");
  private readonly list = requireElement<HTMLUListElement>("achList");
  private readonly countText = requireElement<HTMLElement>("achCountText");
  private readonly toast = requireElement<HTMLElement>("achToast");
  private readonly openBtn = requireElement<HTMLButtonElement>("achOpenBtn");
  private readonly closeBtn = requireElement<HTMLButtonElement>("achCloseBtn");
  private readonly startScreen = requireElement<HTMLElement>("startScreen");

  private readonly achievements: AchievementManager;
  private toastQueue: Achievement[] = [];
  private toastBusy = false;

  constructor(achievements: AchievementManager) {
    this.achievements = achievements;

    this.openBtn.addEventListener("click", () => {
      this.render();
      this.startScreen.classList.remove("active");
      this.screen.classList.add("active");
      this.openBtn.blur();
    });

    this.closeBtn.addEventListener("click", () => {
      this.screen.classList.remove("active");
      this.startScreen.classList.add("active");
    });

    this.updateButtonLabel();
  }

  updateButtonLabel(): void {
    this.openBtn.textContent = `🏆 Thành tựu (${this.achievements.count()}/${ACHIEVEMENTS.length})`;
  }

  render(): void {
    while (this.list.firstChild) this.list.removeChild(this.list.firstChild);
    this.countText.textContent = `${this.achievements.count()}/${ACHIEVEMENTS.length} đã mở khóa`;

    for (const a of ACHIEVEMENTS) {
      const done = Boolean(this.achievements.unlocked[a.id]);
      const row = document.createElement("li");
      row.className = "ach-row" + (done ? " done" : "");

      const icon = document.createElement("span");
      icon.className = "ach-icon";
      icon.textContent = done ? a.icon : "🔒";

      const text = document.createElement("span");
      text.className = "ach-text";
      const title = document.createElement("strong");
      title.textContent = a.title;
      const desc = document.createElement("small");
      desc.textContent = a.desc;
      text.append(title, desc);

      row.append(icon, text);
      this.list.appendChild(row);
    }
  }

  queueToast(achievement: Achievement): void {
    this.toastQueue.push(achievement);
    this.updateButtonLabel();
    if (!this.toastBusy) this.showNextToast();
  }

  clearQueue(): void {
    this.toastQueue = [];
  }

  private showNextToast(): void {
    const next = this.toastQueue.shift();
    if (!next) {
      this.toastBusy = false;
      return;
    }
    this.toastBusy = true;
    this.toast.textContent = `${next.icon} Thành tựu mới: ${next.title}`;
    this.toast.classList.add("show");
    window.setTimeout(() => {
      this.toast.classList.remove("show");
      window.setTimeout(() => this.showNextToast(), 350);
    }, 2600);
  }
}
