import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_EM_FIELD_EMP_KEY,
  SKILL_EM_FIELD_MONARCH_KEY,
  SKILL_EM_FIELD_RING_KEY,
  SKILL_EM_FIELD_SURGE_KEY
} from "../../textures";
import type { EnemyData } from "../GameContext";
import { isBossFightable, isCircleHittingBoss, isCircleHittingEnemy } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type EmVariant = "normal" | "surge" | "emp" | "monarch";

interface EmpTrackEntry {
  seq: number;
  hits: number;
}

// Vùng Điện Từ (Lv1–7): vòng điện cố định quanh tàu (mặc định luôn bật, tick 0,25s).
// Hỗ trợ Sóng Cao Áp (bật 3s / hồi chiêu 2s có CDR, ST ×2, cỡ +35%),
// EMP (giãn cách −15%, choáng 0,5s sau mỗi 4 lần trúng — Boss miễn nhiễm CC),
// và Nhà Vua (chỉ gây sát thương 1 lần duy nhất suốt đời mỗi kẻ địch, ST ×5, cỡ +20%).
export class EmFieldSkill implements SkillBehavior {
  private readonly ringImage: Phaser.GameObjects.Image;
  private readonly arcGraphics: Phaser.GameObjects.Graphics;
  private readonly empTracker = new Map<Phaser.Physics.Arcade.Sprite, EmpTrackEntry>();
  private readonly monarchHitSeq = new Map<Phaser.Physics.Arcade.Sprite, number>();
  private monarchBossHitIndex = -1;

  private activeVariant: EmVariant = "normal";
  private surgeActive = true;
  private surgeTimerMs = 0;
  private tickTimerMs = 0;
  private hasArcDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.ringImage = rt.scene.add
      .image(-400, -400, SKILL_EM_FIELD_RING_KEY)
      .setDepth(3.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.arcGraphics = rt.scene.add
      .graphics()
      .setDepth(3.7)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    if (!stats) {
      this.ringImage.setVisible(false);
      if (this.hasArcDrawn) {
        this.arcGraphics.clear();
        this.hasArcDrawn = false;
      }
      return;
    }
    const nextVariant: EmVariant = stats.attrs.has("highVoltageWave")
      ? "surge"
      : stats.attrs.has("emp")
        ? "emp"
        : stats.attrs.has("monarch")
          ? "monarch"
          : "normal";
    if (nextVariant !== this.activeVariant) {
      this.activeVariant = nextVariant;
      if (nextVariant === "surge") {
        this.surgeActive = true;
        this.surgeTimerMs = GAME_CONFIG.SKILLS.EM_FIELD.SURGE_ACTIVE_MS;
        this.rt.ctx.soundMgr.playSkillEmField("surge");
      }
    }
  }

  reset(): void {
    this.activeVariant = "normal";
    this.surgeActive = true;
    this.surgeTimerMs = 0;
    this.tickTimerMs = 0;
    this.empTracker.clear();
    this.monarchHitSeq.clear();
    this.monarchBossHitIndex = -1;
    this.ringImage.setVisible(false);
    if (this.hasArcDrawn) {
      this.arcGraphics.clear();
      this.hasArcDrawn = false;
    }
  }

  // Kỹ năng vòng điện tự vận hành liên tục trong `update()`.
  fire(): boolean {
    return false;
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    if (!stats) {
      this.ringImage.setVisible(false);
      if (this.hasArcDrawn) {
        this.arcGraphics.clear();
        this.hasArcDrawn = false;
      }
      return;
    }

    const cfg = GAME_CONFIG.SKILLS.EM_FIELD;
    const isSurge = stats.attrs.has("highVoltageWave");
    const isEmp = stats.attrs.has("emp");
    const isMonarch = stats.attrs.has("monarch");
    const variant: EmVariant = isSurge ? "surge" : isEmp ? "emp" : isMonarch ? "monarch" : "normal";

    if (isSurge) {
      this.surgeTimerMs -= dtMs;
      if (this.surgeTimerMs <= 0) {
        this.surgeActive = !this.surgeActive;
        this.surgeTimerMs = this.surgeActive ? cfg.SURGE_ACTIVE_MS : Math.max(200, stats.cooldownMs);
        if (this.surgeActive) {
          this.tickTimerMs = 0;
          this.rt.ctx.soundMgr.playSkillEmField("surge");
        }
      }
    } else {
      this.surgeActive = true;
    }

    if (!this.surgeActive) {
      this.ringImage.setVisible(false);
      if (this.hasArcDrawn) {
        this.arcGraphics.clear();
        this.hasArcDrawn = false;
      }
      return;
    }

    const px = this.rt.player.sprite.x;
    const py = this.rt.player.sprite.y;
    const radius = cfg.BASE_RADIUS_PX * stats.sizeMul;
    const texKey =
      variant === "surge"
        ? SKILL_EM_FIELD_SURGE_KEY
        : variant === "emp"
          ? SKILL_EM_FIELD_EMP_KEY
          : variant === "monarch"
            ? SKILL_EM_FIELD_MONARCH_KEY
            : SKILL_EM_FIELD_RING_KEY;
    const scale = (radius * 2) / (cfg.TEXTURE_PX * 0.89);
    const pulse = 1 + 0.025 * Math.sin(this.rt.ctx.simTime * 0.012);
    const alpha =
      variant === "surge"
        ? 0.72 + 0.16 * Math.sin(this.rt.ctx.simTime * 0.02)
        : 0.56 + 0.12 * Math.sin(this.rt.ctx.simTime * 0.01);

    this.ringImage
      .setTexture(texKey)
      .setPosition(px, py)
      .setScale(scale * pulse)
      .setAlpha(alpha)
      .setVisible(true);
    this.ringImage.rotation += (variant === "monarch" ? -0.45 : variant === "surge" ? 1.1 : 0.6) * (dtMs / 1000);

    this.drawArcs(px, py, radius * pulse, variant);

    if (isMonarch) {
      this.applyMonarchHits(px, py, radius, stats.damageMultiplier);
      return;
    }

    const tickIntervalMs = isEmp ? cfg.BASE_TICK_MS * cfg.EMP_TICK_MUL : cfg.BASE_TICK_MS;
    this.tickTimerMs -= dtMs;
    if (this.tickTimerMs <= 0) {
      this.tickTimerMs = tickIntervalMs;
      this.applyPeriodicHits(px, py, radius, stats.damageMultiplier, isEmp);
    }
  }

  private applyPeriodicHits(
    cx: number,
    cy: number,
    radius: number,
    damageMul: number,
    isEmp: boolean
  ): void {
    const cfg = GAME_CONFIG.SKILLS.EM_FIELD;
    let hitAny = false;
    const children = this.rt.enemies.group.getChildren();

    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, cx, cy, radius)) continue;

      const data = enemy.getData("enemy") as EnemyData | undefined;
      hitAny = true;
      const killed = this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);

      if (isEmp && !killed && data && enemy.active) {
        let entry = this.empTracker.get(enemy);
        if (!entry) {
          entry = { seq: data.spawnSeq, hits: 0 };
          this.empTracker.set(enemy, entry);
        } else if (entry.seq !== data.spawnSeq) {
          entry.seq = data.spawnSeq;
          entry.hits = 0;
        }
        entry.hits++;
        if (entry.hits % cfg.EMP_HITS_TO_STUN === 0) {
          this.rt.enemies.applyImmobilize(enemy, cfg.EMP_STUN_MS);
          this.rt.effects.spawnSkillBlast(enemy.x, enemy.y, 34, cfg.EMP_COLOR, 160);
          this.rt.ctx.soundMgr.playSkillEmField("empStun");
        }
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, cx, cy, radius)) {
        hitAny = true;
        this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
      }
    }

    if (hitAny && !isEmp) {
      this.rt.ctx.soundMgr.playSkillEmField("pulse");
    }
  }

  private applyMonarchHits(cx: number, cy: number, radius: number, damageMul: number): void {
    const cfg = GAME_CONFIG.SKILLS.EM_FIELD;
    const children = this.rt.enemies.group.getChildren();

    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      const data = enemy.getData("enemy") as EnemyData | undefined;
      if (!data) continue;
      if (this.monarchHitSeq.get(enemy) === data.spawnSeq) continue;
      if (!isCircleHittingEnemy(enemy, cx, cy, radius)) continue;

      this.monarchHitSeq.set(enemy, data.spawnSeq);
      this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);
      this.rt.effects.spawnSkillBlast(enemy.x, enemy.y, 40, cfg.MONARCH_COLOR, 190);
      this.rt.ctx.soundMgr.playSkillEmField("monarch");
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      const bossData = this.rt.ctx.bossData;
      if (bossData && this.monarchBossHitIndex !== bossData.bossIndex) {
        if (isCircleHittingBoss(boss, cx, cy, radius)) {
          this.monarchBossHitIndex = bossData.bossIndex;
          this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
          this.rt.effects.spawnSkillBlast(boss.x, boss.y, 64, cfg.MONARCH_COLOR, 240);
          this.rt.ctx.soundMgr.playSkillEmField("monarch");
        }
      }
    }
  }

  private drawArcs(cx: number, cy: number, radius: number, variant: EmVariant): void {
    const cfg = GAME_CONFIG.SKILLS.EM_FIELD;
    const g = this.arcGraphics;
    g.clear();
    this.hasArcDrawn = true;

    const color =
      variant === "surge"
        ? cfg.SURGE_COLOR
        : variant === "emp"
          ? cfg.EMP_COLOR
          : variant === "monarch"
            ? cfg.MONARCH_COLOR
            : cfg.BASE_COLOR;
    const arcCount = variant === "surge" ? 5 : 3;
    const t = this.rt.ctx.simTime * 0.004;

    g.lineStyle(variant === "surge" ? 2.4 : 1.6, color, variant === "surge" ? 0.72 : 0.48);
    for (let a = 0; a < arcCount; a++) {
      const baseAngle = t * (a % 2 === 0 ? 1.4 : -1.1) + (Math.PI * 2 * a) / arcCount;
      const span = variant === "surge" ? 0.55 : 0.42;
      g.beginPath();
      for (let s = 0; s <= 4; s++) {
        const frac = s / 4;
        const ang = baseAngle + frac * span;
        const jitter =
          s === 0 || s === 4 ? 0 : Math.sin(this.rt.ctx.simTime * 0.04 + a * 3 + s * 5) * 8;
        const rx = cx + Math.cos(ang) * (radius + jitter);
        const ry = cy + Math.sin(ang) * (radius + jitter);
        if (s === 0) g.moveTo(rx, ry);
        else g.lineTo(rx, ry);
      }
      g.strokePath();
    }
  }
}
