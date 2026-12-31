import type { SoundManager } from "../audio/sound";
import { GAME_CONFIG } from "../config";
import { getStageRecord } from "../core/storage";
import { DEFAULT_SHIP_ID, SHIPS, SHIP_IDS } from "../data/ships";
import { SKILL_IDS, SKILL_SPECS } from "../data/skills";
import { DEFAULT_STAGE_ID, STAGES, STAGE_IDS } from "../data/stages";
import type { GameScene } from "../game/GameScene";
import { cdrFromRaw, formatRunClock } from "../game/formulas";
import { drawShipShape } from "../game/shipShape";
import type { GameMode, RawStatField, ShipId, SkillId, StageId } from "../types";
import { getOptionalElement, requireElement } from "./dom";
import type { GameUI } from "./GameUI";

export interface MenuControlsHandle {
  syncSettingsUI: () => void;
  toggleSound: () => void;
  handlePauseOrEscape: (isEscape: boolean) => void;
}

const RAW_STAT_BUTTONS: ReadonlyArray<{ label: string; field: RawStatField; delta: number }> = [
  { label: "Max HP +50", field: "maxHp", delta: 50 },
  { label: "Atk gốc +50", field: "baseAtk", delta: 50 },
  { label: "% Atk +25%", field: "atkBonus", delta: 0.25 },
  { label: "% ST chung +25%", field: "damageBonus", delta: 0.25 },
  { label: "Chí mạng +10%", field: "critChance", delta: 0.1 },
  { label: "ST chí mạng +50%", field: "critDamage", delta: 0.5 },
  { label: "Giảm HP địch +10%", field: "enemyHpReduction", delta: 0.1 },
  { label: "Hiệu suất EXP +25%", field: "expEfficiency", delta: 0.25 },
  { label: "Giảm ST nhận +10%", field: "damageReduction", delta: 0.1 },
  { label: "Tỉ lệ né +10%", field: "dodgeChance", delta: 0.1 },
  { label: "Giảm hồi chiêu +20%", field: "sharedCdrRaw", delta: 0.2 }
];

export function setupMenuControls(
  sound: SoundManager,
  ui: GameUI,
  gameScene: GameScene
): MenuControlsHandle {
  const pauseMenuBtn = requireElement<HTMLButtonElement>("pauseMenuBtn");
  const startMenuToggleBtn = getOptionalElement<HTMLButtonElement>("startMenuToggleBtn");
  const startCornerDropdown = getOptionalElement<HTMLElement>("startCornerDropdown");
  const startSettingsBtn = getOptionalElement<HTMLButtonElement>("startSettingsBtn");
  const openSettingsBtn = requireElement<HTMLButtonElement>("openSettingsBtn");
  const openDevToolsBtn = getOptionalElement<HTMLButtonElement>("openDevToolsBtn");
  const mainMenuFromPauseBtn = requireElement<HTMLButtonElement>("mainMenuFromPauseBtn");
  const mainMenuFromGameOverBtn = requireElement<HTMLButtonElement>("mainMenuFromGameOverBtn");
  const mainMenuFromVictoryBtn = getOptionalElement<HTMLButtonElement>("mainMenuFromVictoryBtn");

  const volumeSlider = getOptionalElement<HTMLInputElement>("volumeSlider");
  const volumeValueText = getOptionalElement<HTMLElement>("volumeValueText");
  const musicVolumeSlider = getOptionalElement<HTMLInputElement>("musicVolumeSlider");
  const musicVolumeValueText = getOptionalElement<HTMLElement>("musicVolumeValueText");
  const sfxVolumeSlider = getOptionalElement<HTMLInputElement>("sfxVolumeSlider");
  const sfxVolumeValueText = getOptionalElement<HTMLElement>("sfxVolumeValueText");
  const settingsMuteBtn = getOptionalElement<HTMLButtonElement>("settingsMuteBtn");
  const settingsBloomBtn = getOptionalElement<HTMLButtonElement>("settingsBloomBtn");
  const settingsAdvancedFxBtn = getOptionalElement<HTMLButtonElement>("settingsAdvancedFxBtn");
  const settingsShakeBtn = getOptionalElement<HTMLButtonElement>("settingsShakeBtn");
  const settingsDevModeBtn = getOptionalElement<HTMLButtonElement>("settingsDevModeBtn");
  const settingsBackBtn = requireElement<HTMLButtonElement>("settingsBackBtn");

  // Hangar chọn tàu ở Menu chính
  const shipHangarEl = document.querySelector<HTMLElement>(".ship-hangar");
  const shipRoleTag = getOptionalElement<HTMLElement>("shipRoleTag");
  const shipDots = getOptionalElement<HTMLElement>("shipDots");
  const shipPrevBtn = getOptionalElement<HTMLButtonElement>("shipPrevBtn");
  const shipNextBtn = getOptionalElement<HTMLButtonElement>("shipNextBtn");
  const shipPreviewCanvas = getOptionalElement<HTMLCanvasElement>("shipPreviewCanvas");
  const shipNameText = getOptionalElement<HTMLElement>("shipNameText");
  const shipSkillTag = getOptionalElement<HTMLElement>("shipSkillTag");
  const shipDescText = getOptionalElement<HTMLElement>("shipDescText");

  // Chọn màn chơi & chế độ
  const stageSwitcher = getOptionalElement<HTMLElement>("stageSwitcher");
  const stageCard = getOptionalElement<HTMLElement>("stageCard");
  const stageTagText = getOptionalElement<HTMLElement>("stageTagText");
  const stageNameText = getOptionalElement<HTMLElement>("stageNameText");
  const stageClearedBadge = getOptionalElement<HTMLElement>("stageClearedBadge");
  const stageDescText = getOptionalElement<HTMLElement>("stageDescText");
  const stageLockNotice = getOptionalElement<HTMLElement>("stageLockNotice");
  const stageRecordGrid = getOptionalElement<HTMLElement>("stageRecordGrid");
  const modeNormalBtn = getOptionalElement<HTMLButtonElement>("modeNormalBtn");
  const modeNormalHint = getOptionalElement<HTMLElement>("modeNormalHint");
  const modeEndlessBtn = getOptionalElement<HTMLButtonElement>("modeEndlessBtn");
  const modeEndlessHint = getOptionalElement<HTMLElement>("modeEndlessHint");
  const launchStageBtn = getOptionalElement<HTMLButtonElement>("launchStageBtn");
  const stageSelectBackBtn = getOptionalElement<HTMLButtonElement>("stageSelectBackBtn");
  const victoryEndlessBtn = getOptionalElement<HTMLButtonElement>("victoryEndlessBtn");

  // Dev Tools
  const devGodModeBtn = getOptionalElement<HTMLButtonElement>("devGodModeBtn");
  const devNoLevelUpBtn = getOptionalElement<HTMLButtonElement>("devNoLevelUpBtn");
  const devLevelUpBtn = getOptionalElement<HTMLButtonElement>("devLevelUpBtn");
  const devSpawnBossBtn = getOptionalElement<HTMLButtonElement>("devSpawnBossBtn");
  const devStatusLine = getOptionalElement<HTMLElement>("devStatusLine");
  const devJumpMinuteInput = getOptionalElement<HTMLInputElement>("devJumpMinuteInput");
  const devJumpMinuteBtn = getOptionalElement<HTMLButtonElement>("devJumpMinuteBtn");
  const devMinutePresets = document.querySelectorAll<HTMLButtonElement>(".dev-minute-preset");
  const devSkillSelect = getOptionalElement<HTMLSelectElement>("devSkillSelect");
  const devSkillLevelInput = getOptionalElement<HTMLInputElement>("devSkillLevelInput");
  const devSkillOptionsBox = getOptionalElement<HTMLElement>("devSkillOptionsBox");
  const devApplySkillBtn = getOptionalElement<HTMLButtonElement>("devApplySkillBtn");
  const devRawStatsGrid = getOptionalElement<HTMLElement>("devRawStatsGrid");
  const devBackToPauseBtn = getOptionalElement<HTMLButtonElement>("devBackToPauseBtn");
  const devResumeGameBtn = getOptionalElement<HTMLButtonElement>("devResumeGameBtn");

  let settingsReturnTo: "start" | "paused" = "start";
  const shipDotButtons: Partial<Record<ShipId, HTMLButtonElement>> = {};
  const stageTabButtons: Partial<Record<StageId, HTMLButtonElement>> = {};
  const devAttrSelects = new Map<number, HTMLSelectElement>();
  const devDualSelects = new Map<number, HTMLSelectElement>();

  function renderShipPreview(shipId: ShipId): void {
    if (!shipPreviewCanvas) return;
    const logicalSize = 96;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(logicalSize * dpr);
    if (shipPreviewCanvas.width !== targetPx || shipPreviewCanvas.height !== targetPx) {
      shipPreviewCanvas.width = targetPx;
      shipPreviewCanvas.height = targetPx;
    }
    const ctx = shipPreviewCanvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logicalSize, logicalSize);

    const w = GAME_CONFIG.PLAYER.BASE_WIDTH;
    const h = GAME_CONFIG.PLAYER.BASE_HEIGHT;
    const x = (logicalSize - w) / 2;
    const y = (logicalSize - h) / 2;
    drawShipShape(ctx, x, y, w, h, shipId);
  }

  function renderShipHangar(shipId: ShipId): void {
    const spec = SHIPS[shipId];
    const skill = SKILL_SPECS[spec.skillId];
    shipHangarEl?.style.setProperty("--ship-accent", spec.accentColor);
    if (shipRoleTag) shipRoleTag.textContent = spec.role.toUpperCase();
    if (shipNameText) shipNameText.textContent = spec.name;
    const dmgFactorStr = String(GAME_CONFIG.PLAYER.SHIP_SKILL_DAMAGE_FACTOR).replace(".", ",");
    if (shipSkillTag) {
      shipSkillTag.textContent = `${skill.name} • Lv ${GAME_CONFIG.PLAYER.SHIP_START_SKILL_LEVEL} • ×${dmgFactorStr} ST`;
    }
    if (shipDescText) shipDescText.textContent = spec.desc;

    for (const id of SHIP_IDS) {
      const dot = shipDotButtons[id];
      if (!dot) continue;
      const active = id === shipId;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", active ? "true" : "false");
    }
    renderShipPreview(shipId);
  }

  function selectShip(shipId: ShipId): void {
    const applied = gameScene.setSelectedShip(shipId);
    renderShipHangar(applied);
  }

  function stepShip(offset: number): void {
    const current = gameScene.getSelectedShip();
    const idx = SHIP_IDS.indexOf(current);
    const nextIdx = (idx + offset + SHIP_IDS.length) % SHIP_IDS.length;
    selectShip(SHIP_IDS[nextIdx]);
  }

  if (shipDots) {
    shipDots.replaceChildren();
    for (const id of SHIP_IDS) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "ship-dot";
      dot.setAttribute("role", "tab");
      dot.title = SHIPS[id].name;
      dot.setAttribute("aria-label", `Chọn tàu ${SHIPS[id].name}`);
      ui.bindDynamicButtonSound(dot);
      dot.addEventListener("click", () => {
        selectShip(id);
        dot.blur();
      });
      shipDotButtons[id] = dot;
      shipDots.appendChild(dot);
    }
  }
  shipPrevBtn?.addEventListener("click", () => {
    stepShip(-1);
    shipPrevBtn.blur();
  });
  shipNextBtn?.addEventListener("click", () => {
    stepShip(1);
    shipNextBtn.blur();
  });
  renderShipHangar(gameScene.getSelectedShip());

  function renderStageSwitcher(selectedId: StageId): void {
    if (!stageSwitcher) return;
    if (stageSwitcher.childElementCount !== STAGE_IDS.length) {
      stageSwitcher.replaceChildren();
      for (let i = 0; i < STAGE_IDS.length; i++) {
        const id = STAGE_IDS[i];
        const spec = STAGES[id];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "stage-tab-btn";
        btn.setAttribute("role", "tab");

        const top = document.createElement("div");
        top.className = "stage-tab-top";
        const num = document.createElement("span");
        num.className = "stage-tab-num";
        num.textContent = `MÀN ${String(i + 1).padStart(2, "0")}`;
        const lock = document.createElement("span");
        lock.className = "stage-tab-lock";
        top.append(num, lock);

        const title = document.createElement("span");
        title.className = "stage-tab-name";
        title.textContent = spec.name.replace(/^Màn\s+\d+:\s*/i, "");

        btn.append(top, title);
        ui.bindDynamicButtonSound(btn);
        btn.addEventListener("click", () => {
          gameScene.setSelectedStage(id);
          renderStageSelect();
          btn.blur();
        });
        stageTabButtons[id] = btn;
        stageSwitcher.appendChild(btn);
      }
    }

    for (const id of STAGE_IDS) {
      const btn = stageTabButtons[id];
      if (!btn) continue;
      const unlocked = gameScene.isStageUnlocked(id);
      const active = id === selectedId;
      btn.classList.toggle("is-active", active);
      btn.classList.toggle("is-locked", !unlocked);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      const lockEl = btn.querySelector<HTMLElement>(".stage-tab-lock");
      if (lockEl) {
        lockEl.textContent = unlocked ? "" : "KHÓA";
      }
    }
  }

  function renderStageSelect(): void {
    const stageId = gameScene.getSelectedStage();
    renderStageSwitcher(stageId);

    const spec = STAGES[stageId];
    const stageIdx = Math.max(1, STAGE_IDS.indexOf(stageId) + 1);
    const unlocked = gameScene.isStageUnlocked(stageId);
    const record = getStageRecord(stageId);
    const canEndless = unlocked && (record.cleared || gameScene.isDevMode());
    const mode = gameScene.setGameMode(gameScene.getGameMode());
    const bossEveryMin = Math.max(1, Math.round(spec.bossIntervalMs / 60000));

    stageCard?.classList.toggle("is-locked", !unlocked);

    if (stageTagText) {
      const diffText = String(spec.difficulty).replace(".", ",");
      stageTagText.textContent = `MÀN ${String(stageIdx).padStart(2, "0")} • ĐỘ KHÓ ×${diffText}`;
    }
    if (stageNameText) stageNameText.textContent = spec.name;
    if (stageDescText) stageDescText.textContent = spec.desc;
    if (stageLockNotice) {
      stageLockNotice.hidden = unlocked;
      stageLockNotice.textContent = unlocked
        ? ""
        : "Hoàn thành Màn 1: Biển Ngân Hà hoặc bật Chế độ Dev trong Cài đặt để mở khóa.";
    }
    if (stageClearedBadge) {
      stageClearedBadge.textContent = !unlocked
        ? "ĐÃ KHÓA"
        : record.cleared
          ? "ĐÃ CHINH PHỤC"
          : "CHƯA QUA";
      stageClearedBadge.classList.toggle("is-cleared", unlocked && record.cleared);
      stageClearedBadge.classList.toggle("is-locked", !unlocked);
    }

    if (stageRecordGrid) {
      const items: Array<[string, string]> = [
        ["THỜI GIAN CAO NHẤT", record.bestTimeMs > 0 ? formatRunClock(record.bestTimeMs) : "--:--"],
        ["KẺ ĐỊCH HẠ CAO NHẤT", record.bestKills > 0 ? String(record.bestKills) : "0"],
        ["CẤP ĐỘ CAO NHẤT", record.bestLevel > 0 ? `LV ${record.bestLevel}` : "--"],
        [
          "VÔ TẬN CAO NHẤT",
          record.bestEndlessCycle > 0 ? `Chu kỳ ${record.bestEndlessCycle}` : canEndless ? "Chưa lập" : "Khóa"
        ]
      ];
      const nodes: HTMLElement[] = [];
      for (const [label, value] of items) {
        const cell = document.createElement("div");
        cell.className = "stage-record-item";
        const l = document.createElement("span");
        l.textContent = label;
        const v = document.createElement("strong");
        v.textContent = value;
        cell.append(l, v);
        nodes.push(cell);
      }
      stageRecordGrid.replaceChildren(...nodes);
    }

    if (modeNormalBtn) {
      modeNormalBtn.disabled = !unlocked;
      modeNormalBtn.classList.toggle("is-active", unlocked && mode === "normal");
    }
    if (modeNormalHint) {
      modeNormalHint.textContent = `Giới hạn ${formatRunClock(spec.durationMs)}`;
    }
    if (modeEndlessBtn) {
      modeEndlessBtn.disabled = !canEndless;
      modeEndlessBtn.classList.toggle("is-active", unlocked && mode === "endless" && canEndless);
    }
    if (modeEndlessHint) {
      modeEndlessHint.textContent = !unlocked
        ? "Mở khóa màn để mở"
        : record.cleared
          ? `Chạy vô tận • Boss mỗi ${bossEveryMin}p`
          : gameScene.isDevMode()
            ? "Mở thử (Dev Mode)"
            : "Thắng lần đầu để mở";
    }
    if (launchStageBtn) {
      launchStageBtn.disabled = !unlocked;
      launchStageBtn.textContent = unlocked ? "XUẤT KÍCH" : "CHƯA MỞ KHÓA";
    }
  }

  function syncSlider(
    slider: HTMLInputElement | null,
    valueEl: HTMLElement | null,
    vol01: number
  ): void {
    const percent = sound.muted ? 0 : Math.round(vol01 * 100);
    if (slider) {
      slider.value = String(percent);
      slider.disabled = sound.muted;
    }
    if (valueEl) valueEl.textContent = `${percent}%`;
  }

  function syncSettingsUI(): void {
    syncSlider(volumeSlider, volumeValueText, sound.masterVolume);
    syncSlider(musicVolumeSlider, musicVolumeValueText, sound.musicVolume);
    syncSlider(sfxVolumeSlider, sfxVolumeValueText, sound.sfxVolume);
    if (settingsMuteBtn) {
      settingsMuteBtn.textContent = sound.muted ? "BẬT" : "TẮT";
      settingsMuteBtn.classList.toggle("active", sound.muted);
    }
    if (settingsBloomBtn) {
      const bloom = gameScene.isBloomEnabled();
      settingsBloomBtn.textContent = bloom ? "BẬT" : "TẮT";
      settingsBloomBtn.classList.toggle("active", bloom);
    }
    if (settingsAdvancedFxBtn) {
      const advancedFx = gameScene.isAdvancedFxEnabled();
      settingsAdvancedFxBtn.textContent = advancedFx ? "CAO" : "TIẾT KIỆM";
      settingsAdvancedFxBtn.classList.toggle("active", advancedFx);
    }
    if (settingsShakeBtn) {
      const shake = ui.shakeEnabled;
      settingsShakeBtn.textContent = shake ? "BẬT" : "TẮT";
      settingsShakeBtn.classList.toggle("active", shake);
    }
    if (settingsDevModeBtn) {
      const devMode = gameScene.isDevMode();
      settingsDevModeBtn.textContent = devMode ? "BẬT" : "TẮT";
      settingsDevModeBtn.classList.toggle("active", devMode);
    }
  }

  function setDevStatus(message: string): void {
    if (devStatusLine) {
      devStatusLine.textContent = message;
    }
  }

  function syncDevStatusSummary(): void {
    const snap = gameScene.getRunSnapshot();
    if (devGodModeBtn) {
      devGodModeBtn.textContent = snap.devGodMode ? "Bất tử: BẬT" : "Bất tử: TẮT";
      devGodModeBtn.classList.toggle("active", snap.devGodMode);
    }
    if (devNoLevelUpBtn) {
      devNoLevelUpBtn.textContent = snap.devNoLevelUp ? "Không lên cấp: BẬT" : "Không lên cấp: TẮT";
      devNoLevelUpBtn.classList.toggle("active", snap.devNoLevelUp);
    }
    const cdrPct = Math.round(cdrFromRaw(snap.effectiveSharedCdrRaw) * 1000) / 10;
    const cdrText = `${Number.isInteger(cdrPct) ? cdrPct.toFixed(0) : cdrPct.toFixed(1).replace(".", ",")}%`;
    setDevStatus(
      `Lv ${snap.playerLevel} (chờ +${snap.levelUpQueue}) • HP ${snap.playerHp}/${snap.playerMaxHp} • Atk ${Math.round(snap.effectiveAtk)} • Giảm hồi chiêu ${cdrText}`
    );
  }

  function renderDevSkillOptions(): void {
    if (!devSkillSelect || !devSkillLevelInput || !devSkillOptionsBox) return;
    const skillId = (devSkillSelect.value || SKILL_IDS[0]) as SkillId;
    const spec = SKILL_SPECS[skillId];
    const maxLv = spec.maxLevel;
    devSkillLevelInput.max = String(maxLv);
    const parsedLv = Number.parseInt(devSkillLevelInput.value || "1", 10);
    const targetLv = Math.min(maxLv, Math.max(1, Number.isFinite(parsedLv) ? parsedLv : 1));
    if (String(targetLv) !== devSkillLevelInput.value) {
      devSkillLevelInput.value = String(targetLv);
    }

    devAttrSelects.clear();
    devDualSelects.clear();
    const rows: HTMLElement[] = [];

    for (let lv = 2; lv <= targetLv; lv++) {
      const def = spec.levels[lv];
      if (!def) continue;

      if (def.milestoneAttrs && def.milestoneAttrs.length > 0) {
        const row = document.createElement("label");
        row.className = "dev-opt-row";
        const span = document.createElement("span");
        span.textContent = `Thuộc tính Lv ${lv}:`;
        const select = document.createElement("select");
        select.className = "dev-select";
        for (const attr of def.milestoneAttrs) {
          const opt = document.createElement("option");
          opt.value = attr.id;
          opt.textContent = attr.name;
          select.appendChild(opt);
        }
        row.append(span, select);
        rows.push(row);
        devAttrSelects.set(lv, select);
      }

      if (def.dualOptions && def.dualOptions.length > 0) {
        const row = document.createElement("label");
        row.className = "dev-opt-row";
        const span = document.createElement("span");
        span.textContent = `Chọn 1/2 Lv ${lv}:`;
        const select = document.createElement("select");
        select.className = "dev-select";
        for (let idx = 0; idx < def.dualOptions.length; idx++) {
          const opt = document.createElement("option");
          opt.value = String(idx);
          opt.textContent = def.dualOptions[idx].name;
          select.appendChild(opt);
        }
        row.append(span, select);
        rows.push(row);
        devDualSelects.set(lv, select);
      }
    }

    devSkillOptionsBox.replaceChildren(...rows);
  }

  function setupDevTools(): void {
    if (devSkillSelect) {
      devSkillSelect.replaceChildren();
      for (const id of SKILL_IDS) {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = `${SKILL_SPECS[id].name} (Max ${SKILL_SPECS[id].maxLevel})`;
        devSkillSelect.appendChild(opt);
      }
      devSkillSelect.addEventListener("change", renderDevSkillOptions);
    }
    devSkillLevelInput?.addEventListener("input", renderDevSkillOptions);
    renderDevSkillOptions();

    if (devRawStatsGrid) {
      devRawStatsGrid.replaceChildren();
      for (const item of RAW_STAT_BUTTONS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-hud";
        btn.textContent = item.label;
        ui.bindDynamicButtonSound(btn);
        btn.addEventListener("click", () => {
          gameScene.devAddRawStat(item.field, item.delta);
          syncDevStatusSummary();
          setDevStatus(`Đã cộng: ${item.label}`);
          btn.blur();
        });
        devRawStatsGrid.appendChild(btn);
      }
    }

    devGodModeBtn?.addEventListener("click", () => {
      gameScene.toggleDevGodMode();
      syncDevStatusSummary();
      devGodModeBtn.blur();
    });

    devNoLevelUpBtn?.addEventListener("click", () => {
      gameScene.toggleDevNoLevelUp();
      syncDevStatusSummary();
      devNoLevelUpBtn.blur();
    });

    devLevelUpBtn?.addEventListener("click", () => {
      const q = gameScene.devLevelUp();
      syncDevStatusSummary();
      setDevStatus(`Đã +1 cấp (hàng đợi chọn thẻ: ${q}). Tiếp tục chơi để chọn.`);
      devLevelUpBtn.blur();
    });

    devSpawnBossBtn?.addEventListener("click", () => {
      const spawned = gameScene.devSpawnBoss();
      syncDevStatusSummary();
      setDevStatus(spawned ? "Đã gọi Boss Wave! Tiếp tục chơi để chiến đấu." : "Đang ở Boss Wave hoặc không thể gọi.");
      devSpawnBossBtn.blur();
    });

    const jumpToMinute = (minutes: number): void => {
      const clamped = Math.max(0, Math.min(60, Math.floor(minutes)));
      if (devJumpMinuteInput) devJumpMinuteInput.value = String(clamped);
      gameScene.devJumpToMinute(clamped);
      syncDevStatusSummary();
      setDevStatus(`Đã nhảy đồng hồ trận tới phút ${clamped}.`);
    };

    devJumpMinuteBtn?.addEventListener("click", () => {
      const val = Number(devJumpMinuteInput?.value ?? "0");
      jumpToMinute(Number.isFinite(val) ? val : 0);
      devJumpMinuteBtn.blur();
    });

    for (const presetBtn of devMinutePresets) {
      presetBtn.addEventListener("click", () => {
        const min = Number(presetBtn.dataset.min ?? "0");
        jumpToMinute(min);
        presetBtn.blur();
      });
    }

    devApplySkillBtn?.addEventListener("click", () => {
      if (!devSkillSelect || !devSkillLevelInput) return;
      const skillId = devSkillSelect.value as SkillId;
      const spec = SKILL_SPECS[skillId];
      const lv = Math.min(spec.maxLevel, Math.max(1, Number.parseInt(devSkillLevelInput.value || "1", 10) || 1));
      const chosenAttrs: Record<number, string> = {};
      const dualPicks: Record<number, number> = {};
      for (const [mLv, select] of devAttrSelects) {
        if (select.value) chosenAttrs[mLv] = select.value;
      }
      for (const [dLv, select] of devDualSelects) {
        const idx = Number.parseInt(select.value, 10);
        if (Number.isFinite(idx)) dualPicks[dLv] = idx;
      }
      gameScene.devGrantSkill(skillId, lv, chosenAttrs, dualPicks);
      syncDevStatusSummary();
      setDevStatus(`Đã áp dụng ${spec.name} Lv ${lv}.`);
      devApplySkillBtn.blur();
    });

    devBackToPauseBtn?.addEventListener("click", () => {
      ui.renderPauseInspection(gameScene.getRunSnapshot(), gameScene.isDevMode());
      ui.showScreen("paused", true);
      devBackToPauseBtn.blur();
    });

    devResumeGameBtn?.addEventListener("click", () => {
      gameScene.resumeGame(true);
      devResumeGameBtn.blur();
    });
  }

  setupDevTools();

  function toggleSound(): void {
    sound.toggleMute();
    syncSettingsUI();
  }

  function closeSettingsToPrevious(): void {
    if (settingsReturnTo === "paused") {
      ui.renderPauseInspection(gameScene.getRunSnapshot(), gameScene.isDevMode());
      ui.showScreen("paused", true);
    } else {
      ui.showScreen("start", false);
    }
  }

  let matchStarting = false;

  function handlePauseOrEscape(isEscape: boolean): void {
    if (ui.isBootLoading() || matchStarting) return;
    if (isEscape && ui.isUpdatePopupOpen()) {
      ui.closeUpdatePopup();
      sound.playUIBack();
      return;
    }

    if (isEscape && startCornerDropdown && !startCornerDropdown.hidden) {
      setCornerMenuOpen(false);
      sound.playUIBack();
      return;
    }

    const state = gameScene.getGameState();
    const activeScreen = ui.getActiveScreen();

    if (state === "playing") {
      gameScene.pauseGame();
      return;
    }

    if (state === "paused") {
      if (ui.isLevelUpOpen()) return;
      if (activeScreen === "settings") {
        closeSettingsToPrevious();
        sound.playUIBack();
        return;
      }
      if (activeScreen === "devTools") {
        ui.renderPauseInspection(gameScene.getRunSnapshot(), gameScene.isDevMode());
        ui.showScreen("paused", true);
        sound.playUIBack();
        return;
      }
      if (activeScreen === "paused") {
        gameScene.resumeGame();
      }
      return;
    }

    if (!isEscape) return;

    if (activeScreen === "settings") {
      closeSettingsToPrevious();
      sound.playUIBack();
    } else if (activeScreen === "music") {
      ui.showScreen("start", false);
      const track = sound.startMenuMusic();
      ui.setSideTrackName(track.title);
      sound.playUIBack();
    } else if (
      activeScreen === "changelog" ||
      activeScreen === "guide" ||
      activeScreen === "achievements" ||
      activeScreen === "shipList" ||
      activeScreen === "stageSelect"
    ) {
      ui.showScreen("start", false);
      sound.playUIBack();
    }
  }

  function startNewGame(mode?: GameMode): void {
    if (matchStarting || ui.isBootLoading() || !gameScene.isReady()) return;
    matchStarting = true;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const stageId = gameScene.getSelectedStage();
    ui.showMatchLoading("ĐANG XUẤT KÍCH...");
    window.requestAnimationFrame(() => {
      gameScene.startNewGame(stageId, mode);
      window.requestAnimationFrame(() => {
        ui.hideMatchLoading();
        matchStarting = false;
      });
    });
  }

  function openStageSelect(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    sound.warmRunMusic();
    renderStageSelect();
    ui.showScreen("stageSelect", false);
  }

  function setCornerMenuOpen(open: boolean): void {
    if (!startCornerDropdown || !startMenuToggleBtn) return;
    startCornerDropdown.hidden = !open;
    startMenuToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    startMenuToggleBtn.classList.toggle("is-open", open);
  }

  startMenuToggleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = startCornerDropdown ? !startCornerDropdown.hidden : false;
    setCornerMenuOpen(!isOpen);
    startMenuToggleBtn.blur();
  });

  startCornerDropdown?.addEventListener("click", (e) => {
    if (e.target instanceof HTMLElement && e.target.closest("button")) {
      setCornerMenuOpen(false);
    }
  });

  document.addEventListener("pointerdown", (e) => {
    if (!startCornerDropdown || startCornerDropdown.hidden) return;
    const target = e.target;
    if (
      target instanceof Node &&
      !startCornerDropdown.contains(target) &&
      !startMenuToggleBtn?.contains(target)
    ) {
      setCornerMenuOpen(false);
    }
  });

  pauseMenuBtn.addEventListener("click", () => {
    const state = gameScene.getGameState();
    if (state === "playing") {
      gameScene.pauseGame();
    } else if (state === "paused") {
      handlePauseOrEscape(false);
    }
    pauseMenuBtn.blur();
  });

  startSettingsBtn?.addEventListener("click", () => {
    setCornerMenuOpen(false);
    settingsReturnTo = "start";
    syncSettingsUI();
    ui.showScreen("settings", false);
    startSettingsBtn.blur();
  });

  openSettingsBtn.addEventListener("click", () => {
    settingsReturnTo = "paused";
    syncSettingsUI();
    ui.showScreen("settings", true);
    openSettingsBtn.blur();
  });

  settingsBackBtn.addEventListener("click", () => {
    closeSettingsToPrevious();
    settingsBackBtn.blur();
  });

  openDevToolsBtn?.addEventListener("click", () => {
    if (!gameScene.isDevMode()) return;
    syncDevStatusSummary();
    renderDevSkillOptions();
    ui.showScreen("devTools", true);
    openDevToolsBtn.blur();
  });

  function bindVolumeSlider(
    slider: HTMLInputElement | null,
    valueEl: HTMLElement | null,
    apply: (val01: number) => void,
    previewOnChange = false
  ): void {
    if (!slider) return;
    slider.addEventListener("input", () => {
      if (sound.muted) {
        slider.value = "0";
        if (valueEl) valueEl.textContent = "0%";
        return;
      }
      const val = Number(slider.value) / 100;
      apply(val);
      if (valueEl) valueEl.textContent = `${Math.round(val * 100)}%`;
    });
    if (previewOnChange) {
      slider.addEventListener("change", () => {
        if (!sound.muted) sound.playUIClick();
      });
    }
  }

  bindVolumeSlider(volumeSlider, volumeValueText, (v) => sound.setMasterVolume(v));
  bindVolumeSlider(musicVolumeSlider, musicVolumeValueText, (v) => sound.setMusicVolume(v));
  bindVolumeSlider(sfxVolumeSlider, sfxVolumeValueText, (v) => sound.setSfxVolume(v), true);
  settingsMuteBtn?.addEventListener("click", () => {
    toggleSound();
    settingsMuteBtn.blur();
  });
  settingsBloomBtn?.addEventListener("click", () => {
    gameScene.toggleBloom();
    syncSettingsUI();
    settingsBloomBtn.blur();
  });
  settingsAdvancedFxBtn?.addEventListener("click", () => {
    gameScene.toggleAdvancedFx();
    syncSettingsUI();
    settingsAdvancedFxBtn.blur();
  });
  settingsShakeBtn?.addEventListener("click", () => {
    ui.toggleShake();
    syncSettingsUI();
    settingsShakeBtn.blur();
  });
  settingsDevModeBtn?.addEventListener("click", () => {
    gameScene.toggleDevMode();
    syncSettingsUI();
    settingsDevModeBtn.blur();
  });
  mainMenuFromPauseBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  mainMenuFromGameOverBtn.addEventListener("click", () => gameScene.returnToMainMenu());
  mainMenuFromVictoryBtn?.addEventListener("click", () => gameScene.returnToMainMenu());

  document.getElementById("startBtn")?.addEventListener("click", openStageSelect);
  modeNormalBtn?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) return;
    gameScene.setGameMode("normal");
    renderStageSelect();
    modeNormalBtn.blur();
  });
  modeEndlessBtn?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) return;
    gameScene.setGameMode("endless");
    renderStageSelect();
    modeEndlessBtn.blur();
  });
  launchStageBtn?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) return;
    startNewGame();
  });
  stageSelectBackBtn?.addEventListener("click", () => {
    ui.showScreen("start", false);
    stageSelectBackBtn.blur();
  });
  document.getElementById("resumeBtn")?.addEventListener("click", () => {
    gameScene.resumeGame();
  });
  document.getElementById("restartBtn")?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) {
      openStageSelect();
      return;
    }
    startNewGame();
  });
  document.getElementById("victoryRestartBtn")?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) {
      openStageSelect();
      return;
    }
    startNewGame("normal");
  });
  victoryEndlessBtn?.addEventListener("click", () => {
    if (!gameScene.isStageUnlocked()) {
      openStageSelect();
      return;
    }
    startNewGame("endless");
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat || !ui.isLevelUpOpen()) return;
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      e.preventDefault();
      ui.triggerLevelUpHotkey(Number(e.key) - 1);
    }
  });

  // Ship List Screen
  const shipListOpenBtn = getOptionalElement<HTMLButtonElement>("shipListOpenBtn");
  const shipListContainer = getOptionalElement<HTMLElement>("shipListContainer");
  const shipListCloseBtn = getOptionalElement<HTMLButtonElement>("shipListCloseBtn");

  function renderShipIcon(canvas: HTMLCanvasElement, shipId: ShipId): void {
    const logicalSize = 56;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(logicalSize * dpr);
    canvas.width = targetPx;
    canvas.height = targetPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const baseW = GAME_CONFIG.PLAYER.BASE_WIDTH;
    const baseH = GAME_CONFIG.PLAYER.BASE_HEIGHT;
    const scale = (logicalSize - 10) / Math.max(baseW, baseH);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, logicalSize / scale, logicalSize / scale);
    const drawX = (logicalSize / scale - baseW) / 2;
    const drawY = (logicalSize / scale - baseH) / 2;
    drawShipShape(ctx, drawX, drawY, baseW, baseH, shipId);
  }

  function renderShipList(): void {
    if (!shipListContainer) return;
    const selectedShip = gameScene.getSelectedShip();
    const dmgFactorStr = String(GAME_CONFIG.PLAYER.SHIP_SKILL_DAMAGE_FACTOR).replace(".", ",");
    const nodes: HTMLElement[] = [];
    for (const id of SHIP_IDS) {
      const spec = SHIPS[id];
      const skill = SKILL_SPECS[spec.skillId];
      const isSelected = selectedShip === id;
      const item = document.createElement("div");
      item.className = isSelected ? "ship-list-item is-selected" : "ship-list-item";
      item.style.setProperty("--ship-accent", spec.accentColor);

      const iconWrap = document.createElement("div");
      iconWrap.className = "ship-list-icon-wrap";
      const iconCanvas = document.createElement("canvas");
      iconCanvas.className = "ship-list-icon";
      renderShipIcon(iconCanvas, id);
      iconWrap.appendChild(iconCanvas);

      const info = document.createElement("div");
      info.className = "ship-list-info";
      const nameEl = document.createElement("span");
      nameEl.className = "ship-list-name";
      nameEl.textContent = spec.name;
      const skillEl = document.createElement("div");
      skillEl.className = "ship-list-skill";
      skillEl.textContent = `${skill.name} • Lv ${GAME_CONFIG.PLAYER.SHIP_START_SKILL_LEVEL} • ×${dmgFactorStr} ST`;
      info.append(nameEl, skillEl);

      const selectBtn = document.createElement("button");
      selectBtn.className = isSelected
        ? "btn-secondary btn-compact ship-list-select-btn"
        : "btn-primary btn-compact ship-list-select-btn";
      selectBtn.type = "button";
      selectBtn.textContent = isSelected ? "ĐANG CHỌN" : "CHỌN";
      ui.bindDynamicButtonSound(selectBtn);
      selectBtn.addEventListener("click", () => {
        selectShip(id);
        ui.showScreen("start", false);
        selectBtn.blur();
      });

      item.append(iconWrap, info, selectBtn);
      nodes.push(item);
    }
    shipListContainer.replaceChildren(...nodes);
  }

  shipListOpenBtn?.addEventListener("click", () => {
    setCornerMenuOpen(false);
    renderShipList();
    ui.showScreen("shipList", false);
    shipListOpenBtn.blur();
  });
  shipListCloseBtn?.addEventListener("click", () => {
    ui.showScreen("start", false);
    shipListCloseBtn.blur();
  });

  // Music Screen
  const musicOpenBtn = getOptionalElement<HTMLButtonElement>("musicOpenBtn");
  const musicCloseBtn = getOptionalElement<HTMLButtonElement>("musicCloseBtn");
  const musicTabMenuBtn = getOptionalElement<HTMLButtonElement>("musicTabMenuBtn");
  const musicTabGameBtn = getOptionalElement<HTMLButtonElement>("musicTabGameBtn");
  const musicMenuList = getOptionalElement<HTMLElement>("musicMenuList");
  const musicGameList = getOptionalElement<HTMLElement>("musicGameList");
  const musicModeRepeatBtn = getOptionalElement<HTMLButtonElement>("musicModeRepeatBtn");
  const musicModeSeqBtn = getOptionalElement<HTMLButtonElement>("musicModeSeqBtn");
  const menuNowPlayingBar = getOptionalElement<HTMLButtonElement>("menuNowPlayingBar");

  function syncPlaybackModeUI(): void {
    const mode = sound.getPlaybackMode();
    musicModeRepeatBtn?.classList.toggle("is-active", mode === "repeat");
    musicModeSeqBtn?.classList.toggle("is-active", mode === "sequential");
  }

  musicModeRepeatBtn?.addEventListener("click", () => {
    sound.setPlaybackMode("repeat");
    syncPlaybackModeUI();
    renderMusicLists();
    ui.showToast("🎵 Chế độ phát: Lặp lại");
    musicModeRepeatBtn.blur();
  });

  musicModeSeqBtn?.addEventListener("click", () => {
    sound.setPlaybackMode("sequential");
    syncPlaybackModeUI();
    renderMusicLists();
    ui.showToast("🎵 Chế độ phát: Theo trình tự");
    musicModeSeqBtn.blur();
  });

  menuNowPlayingBar?.addEventListener("click", () => {
    setCornerMenuOpen(false);
    renderMusicLists();
    ui.showScreen("music", false);
    menuNowPlayingBar.blur();
  });

  function switchMusicTab(tab: "menu" | "game"): void {
    const isMenu = tab === "menu";
    musicTabMenuBtn?.classList.toggle("is-active", isMenu);
    musicTabMenuBtn?.setAttribute("aria-selected", isMenu ? "true" : "false");
    musicTabGameBtn?.classList.toggle("is-active", !isMenu);
    musicTabGameBtn?.setAttribute("aria-selected", !isMenu ? "true" : "false");
    if (musicMenuList) musicMenuList.hidden = !isMenu;
    if (musicGameList) musicGameList.hidden = isMenu;
  }

  musicTabMenuBtn?.addEventListener("click", () => {
    switchMusicTab("menu");
    musicTabMenuBtn.blur();
  });
  musicTabGameBtn?.addEventListener("click", () => {
    switchMusicTab("game");
    musicTabGameBtn.blur();
  });

  let previewBossVariant = true;

  function renderMusicLists(): void {
    syncPlaybackModeUI();
    const playbackMode = sound.getPlaybackMode();
    const playingTrackId = sound.getCurrentTrackId();

    if (musicMenuList) {
      const menuTracks = sound.getMenuTracks();
      const nodes: HTMLElement[] = [];

      for (const t of menuTracks) {
        const isPlaying = t.id === playingTrackId;
        const row = document.createElement("div");
        row.className = isPlaying ? "music-track-row is-current" : "music-track-row";

        const titleEl = document.createElement("span");
        if (isPlaying) {
          const modeLabel = playbackMode === "repeat" ? "Đang phát • Lặp lại" : "Đang phát";
          titleEl.textContent = `${t.title} (${modeLabel})`;
        } else {
          titleEl.textContent = t.title;
        }

        const actions = document.createElement("div");
        actions.className = "music-track-actions";

        const playBtn = document.createElement("button");
        playBtn.className = isPlaying ? "btn-secondary btn-compact" : "btn-primary btn-compact";
        playBtn.type = "button";
        playBtn.textContent = isPlaying ? "Đang phát" : "Phát";
        ui.bindDynamicButtonSound(playBtn);
        playBtn.addEventListener("click", () => {
          const track = sound.playMenuTrack(t.id);
          ui.setSideTrackName(track.title);
          ui.showNowPlaying(track.title);
          renderMusicLists();
          playBtn.blur();
        });

        actions.append(playBtn);
        row.append(titleEl, actions);
        nodes.push(row);
      }
      musicMenuList.replaceChildren(...nodes);
    }

    if (musicGameList) {
      const gameTracks = sound.getInGameTracks();
      const nodes: HTMLElement[] = [];

      const stemBar = document.createElement("div");
      stemBar.className = "music-mode-bar";
      const stemLabel = document.createElement("span");
      stemLabel.textContent = "Phiên bản nghe thử";
      const stemActions = document.createElement("div");
      stemActions.className = "music-track-actions";

      const normalStemBtn = document.createElement("button");
      normalStemBtn.className = !previewBossVariant ? "btn-primary btn-compact" : "btn-secondary btn-compact";
      normalStemBtn.type = "button";
      normalStemBtn.textContent = "Thường";
      ui.bindDynamicButtonSound(normalStemBtn);
      normalStemBtn.addEventListener("click", () => {
        previewBossVariant = false;
        if (playingTrackId && sound.getTrackById(playingTrackId)) {
          sound.setBossMusic(false);
        }
        renderMusicLists();
        normalStemBtn.blur();
      });

      const bossStemBtn = document.createElement("button");
      bossStemBtn.className = previewBossVariant ? "btn-primary btn-compact" : "btn-secondary btn-compact";
      bossStemBtn.type = "button";
      bossStemBtn.textContent = "Đấu Boss";
      ui.bindDynamicButtonSound(bossStemBtn);
      bossStemBtn.addEventListener("click", () => {
        previewBossVariant = true;
        if (playingTrackId && sound.getTrackById(playingTrackId)) {
          sound.setBossMusic(true);
        }
        renderMusicLists();
        bossStemBtn.blur();
      });

      stemActions.append(normalStemBtn, bossStemBtn);
      stemBar.append(stemLabel, stemActions);
      nodes.push(stemBar);

      for (const t of gameTracks) {
        const isPlaying = t.id === playingTrackId;
        const row = document.createElement("div");
        row.className = isPlaying ? "music-track-row is-current" : "music-track-row";

        const titleEl = document.createElement("span");
        titleEl.textContent = isPlaying ? `${t.title} (Đang phát)` : t.title;

        const actions = document.createElement("div");
        actions.className = "music-track-actions";

        const playBtn = document.createElement("button");
        playBtn.className = isPlaying ? "btn-secondary btn-compact" : "btn-primary btn-compact";
        playBtn.type = "button";
        playBtn.textContent = isPlaying ? "Đang phát" : "Phát";
        ui.bindDynamicButtonSound(playBtn);
        playBtn.addEventListener("click", () => {
          const track = sound.previewGameTrack(t.id, previewBossVariant);
          if (track) ui.showNowPlaying(track.title);
          renderMusicLists();
          playBtn.blur();
        });

        actions.append(playBtn);
        row.append(titleEl, actions);
        nodes.push(row);
      }
      musicGameList.replaceChildren(...nodes);
    }
  }

  musicOpenBtn?.addEventListener("click", () => {
    setCornerMenuOpen(false);
    renderMusicLists();
    ui.showScreen("music", false);
    musicOpenBtn.blur();
  });
  musicCloseBtn?.addEventListener("click", () => {
    ui.showScreen("start", false);
    const track = sound.startMenuMusic();
    ui.setSideTrackName(track.title);
    musicCloseBtn.blur();
  });

  sound.setOnTrackChange((track) => {
    ui.setSideTrackName(track.title);
    ui.showNowPlaying(track.title);
    renderMusicLists();
  });

  ui.setOnResetEverything(() => {
    sound.setMasterVolume(1);
    sound.setMusicVolume(1);
    sound.setSfxVolume(1);
    if (sound.muted) sound.toggleMute();
    sound.setPlaybackMode("repeat");
    const defaultTrack = sound.setRandomMenuTrackMode();
    ui.setSideTrackName(defaultTrack.title);

    gameScene.setBloomEnabled(true);
    gameScene.setAdvancedFxEnabled(true);
    gameScene.setDevMode(false);
    gameScene.setSelectedShip(DEFAULT_SHIP_ID);
    gameScene.setSelectedStage(DEFAULT_STAGE_ID);
    gameScene.setGameMode("normal");
    gameScene.resetMenuIdle();

    syncSettingsUI();
    syncPlaybackModeUI();
    renderShipHangar(DEFAULT_SHIP_ID);
    renderStageSelect();
    renderMusicLists();
  });

  syncPlaybackModeUI();

  return {
    syncSettingsUI,
    toggleSound,
    handlePauseOrEscape
  };
}
