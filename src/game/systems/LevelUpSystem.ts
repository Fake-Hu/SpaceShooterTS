import { GAME_CONFIG } from "../../config";
import { SKILL_SPECS } from "../../data/skills";
import { STAGES } from "../../data/stages";
import type { SkillAttrOption, SkillId, SkillLevelChoice } from "../../types";
import type { LevelUpCardView } from "../../ui/GameUI";
import {
  applyExpGain,
  calculateDifficultyExpBonus,
  calculateExpGainAmount,
  expToNextLevel,
  getMaxTotalLevel,
  isOverlevel
} from "../formulas";
import type { CardSystem } from "./CardSystem";
import type { GameContext } from "./GameContext";

export interface LevelUpCallbacks {
  // Dừng game (physics, tween, simTime) để hiện màn chọn thẻ.
  onOpen: () => void;
  // Đã chọn xong mọi thẻ trong hàng đợi: ẩn màn thẻ và chạy tiếp.
  onClose: () => void;
  // Kỹ năng / thuộc tính / 1-2 vừa đổi: nơi `SkillSystem.refresh()` tính lại chỉ số.
  onSkillChanged?: () => void;
}

function toCardView(choice: SkillLevelChoice): LevelUpCardView {
  return {
    title: choice.title,
    badge: choice.badge,
    desc: choice.desc,
    isMilestone: choice.isMilestone,
    isUpgrade: choice.kind === "upgrade" || choice.kind === "dualChoice",
    isPassive: choice.isPassive,
    isOverlevel: choice.isOverlevel
  };
}

// GĐ4 (§8.1, §8.2, §2 mục 7-9, 20): cộng EXP, lên cấp và luồng chọn thẻ. EXP nhặt có thể làm lên nhiều cấp
// cùng lúc: mỗi cấp một lượt chọn, xếp hàng ở `ctx.levelUpQueue`. Mỗi lượt gồm màn 3 thẻ, có thể nối tiếp
// màn chọn thuộc tính (thẻ mốc) hoặc chọn 1 trong 2 (Đạn Năng Lượng Lv6/Lv7). `update()` chỉ mở màn khi
// đang chơi; lúc màn mở thì `GameScene` đã chuyển sang trạng thái tạm dừng nên `update()` không được gọi.
export class LevelUpSystem {
  private opened = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly cards: CardSystem,
    private readonly callbacks: LevelUpCallbacks
  ) {}

  isOpen(): boolean {
    return this.opened;
  }

  reset(): void {
    this.opened = false;
  }

  // `baseAmount`: EXP gốc của hạt; nhân % hiệu suất EXP và biến ẩn EXP độ khó. Chạm tổng cấp tối đa (125) hoặc bật Không lên cấp (Dev) thì bỏ qua.
  gainExp(baseAmount: number, force = false): void {
    const c = this.ctx;
    if (c.devNoLevelUp && !force) return;
    const cap = getMaxTotalLevel();
    if (c.playerLevel >= cap) return;
    const eff = c.stats.getEffectiveExpEfficiency(c.playerLevel);
    const diffBonus = calculateDifficultyExpBonus(STAGES[c.selectedStage].difficulty);
    const amount = calculateExpGainAmount(baseAmount, eff, diffBonus);
    const result = applyExpGain(c.playerLevel, c.playerExp, amount, cap);
    c.playerLevel = result.level;
    c.playerExp = result.exp;
    c.expToNext = expToNextLevel(result.level);
    c.levelUpQueue += result.levelsGained;
    if (result.levelsGained > 0) {
      c.ui.achievements.setRunLevel(result.level);
    }
  }

  // Gọi mỗi khung hình đang chơi: có lượt lên cấp chờ thì dừng game và mở màn chọn thẻ.
  update(): void {
    const c = this.ctx;
    if (this.opened || c.levelUpQueue <= 0 || c.gameState !== "playing") return;
    const next = this.consumeNextRollableChoices();
    if (!next) return;
    this.opened = true;
    this.callbacks.onOpen();
    this.showChoices(next.level, next.choices);
  }

  private consumeNextRollableChoices(): { level: number; choices: SkillLevelChoice[] } | null {
    const c = this.ctx;
    while (c.levelUpQueue > 0) {
      const level = c.playerLevel - c.levelUpQueue + 1;
      const choices = this.cards.canOfferCards(level)
        ? this.cards.rollChoices(Math.random, level)
        : [];
      if (choices.length > 0) {
        return { level, choices };
      }
      c.levelUpQueue = Math.max(0, c.levelUpQueue - 1);
    }
    return null;
  }

  private showChoices(level: number, choices: SkillLevelChoice[]): void {
    const c = this.ctx;
    const over = isOverlevel(level);
    const title = over ? `VƯỢT CẤP +${level - GAME_CONFIG.MAX_LEVEL}!` : `LÊN CẤP ${level}!`;
    const subtitle = over ? "Chọn 1 bị động vượt cấp" : "Chọn 1 nâng cấp";
    c.ui.showLevelUpCards(
      title,
      subtitle,
      choices.map(toCardView),
      (index) => this.onChoicePicked(choices[index])
    );
  }

  private onChoicePicked(choice: SkillLevelChoice): void {
    const result = this.cards.applyChoice(choice);
    if (result.followUp === "attributes") {
      this.showOptions(result.skillId, result.level, result.options, true);
    } else if (result.followUp === "dual") {
      this.showOptions(result.skillId, result.level, result.options, false);
    } else {
      this.callbacks.onSkillChanged?.();
      this.finishPick();
    }
  }

  // Màn nối tiếp: chọn 1 trong 3 thuộc tính (tab + chi tiết + Xác nhận) hoặc chọn 1 trong 2 (thẻ, không nhận cả hai).
  private showOptions(
    skillId: SkillId,
    level: number,
    options: readonly SkillAttrOption[],
    isAttribute: boolean
  ): void {
    const subtitle = `${SKILL_SPECS[skillId].name} • Lv ${level}`;
    if (isAttribute) {
      this.ctx.ui.showAttributeOptions(
        "CHỌN THUỘC TÍNH",
        subtitle,
        options.map((option) => ({
          name: option.name,
          desc: option.desc,
          lines: option.lines
        })),
        (index) => {
          this.cards.applyAttributeChoice(skillId, level, options[index].id);
          this.ctx.ui.achievements.notify("milestone");
          this.callbacks.onSkillChanged?.();
          this.finishPick();
        }
      );
      return;
    }

    const views: LevelUpCardView[] = options.map((option) => ({
      title: option.name,
      badge: "CHỌN 1/2",
      desc: option.desc,
      isMilestone: false,
      isUpgrade: true
    }));
    this.ctx.ui.showLevelUpCards(
      "CHỌN 1 TRONG 2",
      subtitle,
      views,
      (index) => {
        this.cards.applyDualChoice(skillId, level, index);
        this.callbacks.onSkillChanged?.();
        this.finishPick();
      }
    );
  }

  // Xong một lượt: còn lượt chờ thì rút thẻ tiếp, hết thì đóng màn và chạy tiếp game.
  private finishPick(): void {
    const c = this.ctx;
    c.levelUpQueue = Math.max(0, c.levelUpQueue - 1);
    const next = this.consumeNextRollableChoices();
    if (next) {
      this.showChoices(next.level, next.choices);
      return;
    }
    this.opened = false;
    this.callbacks.onClose();
  }
}
