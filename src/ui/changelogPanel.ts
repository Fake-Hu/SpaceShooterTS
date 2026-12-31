import { STORAGE_KEYS, getString, setString } from "../core/storage";
import {
  CHANGELOG_ENTRIES,
  CURRENT_APP_VERSION,
  getLatestChangelog,
  type ChangelogEntry
} from "../data/changelog";
import type { ScreenState } from "../types";
import { getOptionalElement } from "./dom";

export class ChangelogManager {
  private readonly openBtn = getOptionalElement<HTMLButtonElement>("changelogOpenBtn");
  private readonly closeBtn = getOptionalElement<HTMLButtonElement>("changelogCloseBtn");
  private readonly list = getOptionalElement<HTMLElement>("changelogList");
  private readonly sidebarList = getOptionalElement<HTMLElement>("changelogSidebarList");
  private readonly updatePopup = getOptionalElement<HTMLElement>("updatePopup");
  private readonly updatePopupVersion = getOptionalElement<HTMLElement>("updatePopupVersion");
  private readonly updatePopupBody = getOptionalElement<HTMLElement>("updatePopupBody");
  private readonly updatePopupAcknowledgeBtn = getOptionalElement<HTMLButtonElement>("updatePopupAcknowledgeBtn");
  private readonly updatePopupViewAllBtn = getOptionalElement<HTMLButtonElement>("updatePopupViewAllBtn");

  private readonly showScreen: (state: ScreenState, inMatch?: boolean) => void;
  private rendered = false;
  private tocButtons: Map<string, HTMLButtonElement> = new Map();
  private entryCards: Array<{ version: string; el: HTMLElement }> = [];
  private activeVersion = "";
  private scrollRafId: number | null = null;
  private suppressScrollSyncUntil = 0;

  constructor(showScreen: (state: ScreenState, inMatch?: boolean) => void) {
    this.showScreen = showScreen;

    this.openBtn?.addEventListener("click", () => {
      this.render();
      this.showScreen("changelog", false);
      this.openBtn?.blur();
    });

    this.closeBtn?.addEventListener("click", () => {
      this.showScreen("start", false);
      this.closeBtn?.blur();
    });

    this.updatePopupAcknowledgeBtn?.addEventListener("click", () => {
      this.acknowledgeLatest();
      if (this.updatePopup) this.updatePopup.hidden = true;
      this.updatePopupAcknowledgeBtn?.blur();
    });

    this.updatePopupViewAllBtn?.addEventListener("click", () => {
      this.acknowledgeLatest();
      if (this.updatePopup) this.updatePopup.hidden = true;
      this.render();
      this.showScreen("changelog", false);
      this.updatePopupViewAllBtn?.blur();
    });

    this.list?.addEventListener(
      "scroll",
      () => {
        if (performance.now() < this.suppressScrollSyncUntil) return;
        if (this.scrollRafId !== null) return;
        this.scrollRafId = requestAnimationFrame(() => {
          this.scrollRafId = null;
          this.syncActiveTocOnScroll();
        });
      },
      { passive: true }
    );

    this.sidebarList?.addEventListener(
      "wheel",
      (e) => {
        if (!this.sidebarList || e.deltaY === 0) return;
        e.preventDefault();
        this.sidebarList.scrollLeft += e.deltaY;
      },
      { passive: false }
    );
  }

  acknowledgeLatest(): void {
    setString(STORAGE_KEYS.CHANGELOG_SEEN_VERSION, CURRENT_APP_VERSION);
  }

  /**
   * Kiểm tra phiên bản hiện tại so với phiên bản đã xem trong storage.
   * Nếu có phiên bản mới chưa xem, hiển thị pop up thông báo một lần.
   */
  checkAndShowUpdatePopup(): void {
    if (!this.updatePopup) return;
    const lastSeen = getString(STORAGE_KEYS.CHANGELOG_SEEN_VERSION);
    if (lastSeen === CURRENT_APP_VERSION) return;

    const latest = getLatestChangelog();
    if (this.updatePopupVersion) {
      this.updatePopupVersion.textContent = latest.version;
    }
    if (this.updatePopupBody) {
      this.renderEntryBody(this.updatePopupBody, latest);
    }
    this.updatePopup.hidden = false;
  }

  private renderEntryBody(container: HTMLElement, entry: ChangelogEntry): void {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    if (!entry.sections || entry.sections.length === 0) {
      container.classList.remove("is-structured");
      container.textContent = entry.content;
      return;
    }

    container.classList.add("is-structured");

    if (entry.highlights && entry.highlights.length > 0) {
      const strip = document.createElement("div");
      strip.className = "cl-highlights";
      for (const h of entry.highlights) {
        const stat = document.createElement("div");
        stat.className = "cl-highlight-item";

        const val = document.createElement("span");
        val.className = "cl-highlight-value";
        val.textContent = h.value;

        const lbl = document.createElement("span");
        lbl.className = "cl-highlight-label";
        lbl.textContent = h.label;

        stat.append(val, lbl);
        strip.appendChild(stat);
      }
      container.appendChild(strip);
    }

    const sectionsWrap = document.createElement("div");
    sectionsWrap.className = "cl-sections";

    for (const sec of entry.sections) {
      const sectionEl = document.createElement("section");
      sectionEl.className = `cl-section cl-cat-${sec.category}`;

      const secHeader = document.createElement("div");
      secHeader.className = "cl-section-header";

      const badge = document.createElement("span");
      badge.className = "cl-section-badge";
      badge.textContent = sec.badge;

      const title = document.createElement("h4");
      title.className = "cl-section-title";
      title.textContent = sec.title;

      secHeader.append(badge, title);
      sectionEl.appendChild(secHeader);

      if (sec.summary) {
        const summary = document.createElement("p");
        summary.className = "cl-section-summary";
        summary.textContent = sec.summary;
        sectionEl.appendChild(summary);
      }

      if (sec.chips && sec.chips.length > 0) {
        const grid = document.createElement("div");
        grid.className = "cl-chip-grid";
        for (const chip of sec.chips) {
          const chipEl = document.createElement("div");
          chipEl.className = "cl-chip";

          const name = document.createElement("span");
          name.className = "cl-chip-name";
          name.textContent = chip.name;
          chipEl.appendChild(name);

          if (chip.tag) {
            const tag = document.createElement("span");
            tag.className = "cl-chip-tag";
            tag.textContent = chip.tag;
            chipEl.appendChild(tag);
          }

          grid.appendChild(chipEl);
        }
        sectionEl.appendChild(grid);
      }

      if (sec.items && sec.items.length > 0) {
        const list = document.createElement("ul");
        list.className = "cl-item-list";
        for (const item of sec.items) {
          const li = document.createElement("li");
          li.className = "cl-item";

          if (item.label) {
            const strong = document.createElement("strong");
            strong.className = "cl-item-label";
            strong.textContent = `${item.label}: `;
            li.appendChild(strong);
          }

          const span = document.createElement("span");
          span.textContent = item.text;
          li.appendChild(span);

          list.appendChild(li);
        }
        sectionEl.appendChild(list);
      }

      sectionsWrap.appendChild(sectionEl);
    }

    container.appendChild(sectionsWrap);
  }

  isUpdatePopupOpen(): boolean {
    return Boolean(this.updatePopup && !this.updatePopup.hidden);
  }

  closeUpdatePopup(): void {
    if (!this.isUpdatePopupOpen()) return;
    this.acknowledgeLatest();
    if (this.updatePopup) this.updatePopup.hidden = true;
  }

  private scrollTocButtonIntoView(btn: HTMLButtonElement, smooth: boolean): void {
    const bar = this.sidebarList;
    if (!bar) return;
    const targetLeft = btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2;
    const maxLeft = Math.max(0, bar.scrollWidth - bar.clientWidth);
    const clamped = Math.max(0, Math.min(maxLeft, targetLeft));
    bar.scrollTo({ left: clamped, behavior: smooth ? "smooth" : "auto" });
  }

  private setActiveTocButton(version: string, smooth: boolean): void {
    if (this.activeVersion === version) return;
    this.activeVersion = version;
    for (const [v, btn] of this.tocButtons) {
      const active = v === version;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      if (active) {
        this.scrollTocButtonIntoView(btn, smooth);
      }
    }
  }

  selectVersion(version: string, scroll = false): void {
    this.setActiveTocButton(version, scroll);

    if (scroll && this.list) {
      const card = this.entryCards.find((item) => item.version === version)?.el;
      if (card) {
        this.suppressScrollSyncUntil = performance.now() + 450;
        const targetTop = Math.max(
          0,
          this.list.scrollTop + (card.getBoundingClientRect().top - this.list.getBoundingClientRect().top) - 10
        );
        this.list.scrollTo({ top: targetTop, behavior: "smooth" });
      }
    }
  }

  private syncActiveTocOnScroll(): void {
    if (!this.list || this.entryCards.length === 0) return;
    if (performance.now() < this.suppressScrollSyncUntil) return;

    let currentVersion = this.entryCards[0].version;
    const atBottom = this.list.scrollTop + this.list.clientHeight >= this.list.scrollHeight - 4;
    if (atBottom) {
      currentVersion = this.entryCards[this.entryCards.length - 1].version;
    } else {
      const listTop = this.list.getBoundingClientRect().top;
      for (const item of this.entryCards) {
        const rect = item.el.getBoundingClientRect();
        if (rect.top - listTop <= 60) {
          currentVersion = item.version;
        }
      }
    }

    this.setActiveTocButton(currentVersion, true);
  }

  render(force = false): void {
    if (!this.list) return;
    if (this.rendered && !force) return;
    this.rendered = true;
    this.activeVersion = "";

    while (this.list.firstChild) {
      this.list.removeChild(this.list.firstChild);
    }
    if (this.sidebarList) {
      while (this.sidebarList.firstChild) {
        this.sidebarList.removeChild(this.sidebarList.firstChild);
      }
    }
    this.tocButtons.clear();
    this.entryCards = [];

    for (const entry of CHANGELOG_ENTRIES) {
      // 1. Tạo mục trên thanh bên mục lục
      if (this.sidebarList) {
        const tocBtn = document.createElement("button");
        tocBtn.className = "changelog-toc-btn";
        tocBtn.type = "button";
        tocBtn.setAttribute("data-version", entry.version);
        tocBtn.setAttribute("role", "tab");

        const verText = document.createElement("span");
        verText.textContent = entry.version;
        tocBtn.appendChild(verText);

        if (entry.isLatest) {
          const badge = document.createElement("span");
          badge.className = "changelog-toc-badge";
          badge.textContent = "MỚI";
          tocBtn.appendChild(badge);
        }

        tocBtn.addEventListener("click", () => {
          this.selectVersion(entry.version, true);
          tocBtn.blur();
        });

        this.sidebarList.appendChild(tocBtn);
        this.tocButtons.set(entry.version, tocBtn);
      }

      // 2. Tạo card chi tiết phiên bản trong khu vực nội dung
      const card = document.createElement("article");
      card.className = "changelog-card" + (entry.isLatest ? " is-latest" : "");
      card.id = `changelog-entry-${entry.version}`;

      const header = document.createElement("div");
      header.className = "changelog-card-header";

      const verGroup = document.createElement("div");
      verGroup.className = "changelog-card-version-group";

      const verBadge = document.createElement("span");
      verBadge.className = "changelog-version-badge";
      verBadge.textContent = entry.version;
      verGroup.appendChild(verBadge);

      if (entry.isLatest) {
        const latestTag = document.createElement("span");
        latestTag.className = "changelog-latest-tag";
        latestTag.textContent = "MỚI NHẤT";
        verGroup.appendChild(latestTag);
      }

      header.appendChild(verGroup);

      if (entry.title) {
        const title = document.createElement("span");
        title.className = "changelog-card-title";
        title.textContent = entry.title;
        header.appendChild(title);
      }

      const content = document.createElement("div");
      content.className = "changelog-card-content";
      this.renderEntryBody(content, entry);

      card.append(header, content);
      this.list.appendChild(card);
      this.entryCards.push({ version: entry.version, el: card });
    }

    if (CHANGELOG_ENTRIES.length > 0) {
      this.selectVersion(CHANGELOG_ENTRIES[0].version, false);
    }
  }
}
