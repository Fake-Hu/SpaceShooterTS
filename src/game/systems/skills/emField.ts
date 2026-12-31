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

interface ZapBoltSlot {
  active: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsedMs: number;
  durationMs: number;
  color: number;
  width: number;
  seed: number;
  branch: boolean;
}

const ZAP_BOLT_POOL_SIZE = 12;
const FLICKER_STEP_MS = 48;

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Vẽ tia sét gãy khúc 2 lớp cộng sáng (hào quang màu + lõi trắng), không cấp phát mảng.
function drawLightningPolyline(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  jitterPx: number,
  color: number,
  width: number,
  alpha: number,
  seed: number,
  branch = false
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let pass = 0; pass < 2; pass++) {
    const isCore = pass === 1;
    g.lineStyle(
      isCore ? Math.max(1.1, width * 0.42) : width * 1.9,
      isCore ? 0xffffff : color,
      isCore ? alpha : alpha * 0.42
    );
    g.beginPath();
    g.moveTo(x1, y1);
    let midX = x1;
    let midY = y1;
    const midIdx = Math.max(1, Math.floor(segments * 0.5));
    for (let s = 1; s < segments; s++) {
      const f = s / segments;
      const offset = (hash01(seed + s * 17.3) * 2 - 1) * jitterPx;
      const px = x1 + dx * f + nx * offset;
      const py = y1 + dy * f + ny * offset;
      g.lineTo(px, py);
      if (s === midIdx) {
        midX = px;
        midY = py;
      }
    }
    g.lineTo(x2, y2);
    g.strokePath();

    if (branch && !isCore) {
      const side = hash01(seed + 91.7) < 0.5 ? 1 : -1;
      const bLen = len * (0.22 + hash01(seed + 43.1) * 0.16);
      const bx1 = midX + (dx / len) * bLen * 0.55 + nx * side * bLen * 0.65;
      const by1 = midY + (dy / len) * bLen * 0.55 + ny * side * bLen * 0.65;
      const bx2 = bx1 + (dx / len) * bLen * 0.45 + nx * side * bLen * 0.25;
      const by2 = by1 + (dy / len) * bLen * 0.45 + ny * side * bLen * 0.25;
      g.lineStyle(Math.max(1.2, width * 0.9), color, alpha * 0.65);
      g.beginPath();
      g.moveTo(midX, midY);
      g.lineTo(bx1, by1);
      g.lineTo(bx2, by2);
      g.strokePath();
    }
  }
}

// Vùng Điện Từ (Lv1–7): vòng điện cố định quanh tàu (mặc định luôn bật, tick 0,15s).
// Hỗ trợ Sóng Cao Áp (bật 3s / hồi chiêu 2s có CDR, ST ×2,5, cỡ +35%),
// EMP (giãn cách −15%, choáng 0,5s sau mỗi 6 lần trúng — Boss miễn nhiễm CC),
// và Nhà Vua (chỉ gây sát thương 1 lần duy nhất suốt đời mỗi kẻ địch, ST ×10, cỡ +20%).
export class EmFieldSkill implements SkillBehavior {
  private readonly ringImage: Phaser.GameObjects.Image;
  private readonly arcGraphics: Phaser.GameObjects.Graphics;
  private readonly empTracker = new Map<Phaser.Physics.Arcade.Sprite, EmpTrackEntry>();
  private readonly monarchHitSeq = new Map<Phaser.Physics.Arcade.Sprite, number>();
  private readonly zapBolts: ZapBoltSlot[] = [];
  private monarchBossHitIndex = -1;

  private activeVariant: EmVariant = "normal";
  private surgeActive = true;
  private surgeTimerMs = 0;
  private tickTimerMs = 0;
  private empPulseMs = -1;
  private surgeFlashMs = -1;
  private boltSeedCounter = 1;
  private hasArcDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.ringImage = rt.scene.add
      .image(-400, -400, SKILL_EM_FIELD_RING_KEY)
      .setDepth(3.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.arcGraphics = rt.scene.add
      .graphics()
      .setDepth(4.3)
      .setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < ZAP_BOLT_POOL_SIZE; i++) {
      this.zapBolts.push({
        active: false,
        fromX: 0,
        fromY: 0,
        toX: 0,
        toY: 0,
        elapsedMs: 0,
        durationMs: 130,
        color: 0x38bdf8,
        width: 2.2,
        seed: 0,
        branch: false
      });
    }
  }

  private clearVisuals(): void {
    this.ringImage.setVisible(false);
    for (let i = 0; i < this.zapBolts.length; i++) {
      this.zapBolts[i].active = false;
    }
    if (this.hasArcDrawn) {
      this.arcGraphics.clear();
      this.hasArcDrawn = false;
    }
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    if (!stats) {
      this.clearVisuals();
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
        this.surgeFlashMs = 0;
        this.rt.ctx.soundMgr.playSkillEmField("surge");
      }
    }
  }

  reset(): void {
    this.activeVariant = "normal";
    this.surgeActive = true;
    this.surgeTimerMs = 0;
    this.tickTimerMs = 0;
    this.empPulseMs = -1;
    this.surgeFlashMs = -1;
    this.empTracker.clear();
    this.monarchHitSeq.clear();
    this.monarchBossHitIndex = -1;
    this.clearVisuals();
  }

  // Kỹ năng vòng điện tự vận hành liên tục trong `update()`.
  fire(): boolean {
    return false;
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    if (!stats) {
      this.clearVisuals();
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
          this.surgeFlashMs = 0;
          this.rt.effects.spawnSkillBlast(
            this.rt.player.sprite.x,
            this.rt.player.sprite.y,
            cfg.BASE_RADIUS_PX * stats.sizeMul * 0.9,
            cfg.SURGE_COLOR,
            200
          );
          this.rt.ctx.soundMgr.playSkillEmField("surge");
        }
      }
    } else {
      this.surgeActive = true;
    }

    if (!this.surgeActive) {
      this.clearVisuals();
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
    const pulse = 1 + 0.02 * Math.sin(this.rt.ctx.simTime * 0.012);
    const alpha =
      variant === "surge"
        ? 0.64 + 0.14 * Math.sin(this.rt.ctx.simTime * 0.022)
        : variant === "monarch"
          ? 0.56 + 0.1 * Math.sin(this.rt.ctx.simTime * 0.009)
          : 0.48 + 0.1 * Math.sin(this.rt.ctx.simTime * 0.012);

    this.ringImage
      .setTexture(texKey)
      .setPosition(px, py)
      .setScale(scale * pulse)
      .setAlpha(alpha)
      .setVisible(true);
    this.ringImage.rotation += (variant === "monarch" ? -0.48 : variant === "surge" ? 1.15 : 0.62) * (dtMs / 1000);

    if (this.empPulseMs >= 0) {
      this.empPulseMs += dtMs;
      if (this.empPulseMs > 230) this.empPulseMs = -1;
    }
    if (this.surgeFlashMs >= 0) {
      this.surgeFlashMs += dtMs;
      if (this.surgeFlashMs > 260) this.surgeFlashMs = -1;
    }

    this.drawArcs(px, py, radius * pulse, variant, dtMs);

    if (isMonarch) {
      this.applyMonarchHits(px, py, radius, stats.damageMultiplier);
      return;
    }

    const tickIntervalMs = isEmp ? cfg.BASE_TICK_MS * cfg.EMP_TICK_MUL : cfg.BASE_TICK_MS;
    this.tickTimerMs -= dtMs;
    if (this.tickTimerMs <= 0) {
      this.tickTimerMs = tickIntervalMs;
      if (isEmp) this.empPulseMs = 0;
      this.applyPeriodicHits(px, py, radius, stats.damageMultiplier, isEmp, isSurge);
    }
  }

  private spawnZapBolt(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: number,
    width: number,
    durationMs: number,
    branch = false
  ): void {
    let slot: ZapBoltSlot | undefined;
    let oldest = this.zapBolts[0];
    for (let i = 0; i < this.zapBolts.length; i++) {
      const item = this.zapBolts[i];
      if (!item.active) {
        slot = item;
        break;
      }
      if (item.elapsedMs > oldest.elapsedMs) oldest = item;
    }
    slot ??= oldest;
    slot.active = true;
    slot.fromX = fromX;
    slot.fromY = fromY;
    slot.toX = toX;
    slot.toY = toY;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.color = color;
    slot.width = width;
    slot.seed = this.boltSeedCounter++ * 13.7;
    slot.branch = branch;
  }

  private applyPeriodicHits(
    cx: number,
    cy: number,
    radius: number,
    damageMul: number,
    isEmp: boolean,
    isSurge: boolean
  ): void {
    const cfg = GAME_CONFIG.SKILLS.EM_FIELD;
    const boltColor = isSurge ? cfg.SURGE_COLOR : isEmp ? cfg.EMP_COLOR : cfg.BASE_COLOR;
    let hitAny = false;
    let boltsFired = 0;
    const maxBoltsPerTick = isSurge ? 5 : 4;
    const children = this.rt.enemies.group.getChildren();

    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, cx, cy, radius)) continue;

      const data = enemy.getData("enemy") as EnemyData | undefined;
      const ex = enemy.x;
      const ey = enemy.y;
      hitAny = true;
      const killed = this.rt.damage.hitEnemy(enemy, damageMul, ex, ey);
      let stunned = false;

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
          stunned = true;
          this.rt.enemies.applyImmobilize(enemy, cfg.EMP_STUN_MS);
          this.rt.effects.spawnSkillBlast(ex, ey, 34, cfg.EMP_COLOR, 160);
          this.rt.ctx.soundMgr.playSkillEmField("empStun");
        }
      }

      if (stunned) {
        this.spawnZapBolt(cx, cy, ex, ey, cfg.EMP_COLOR, 3.1, 165, true);
      } else if (boltsFired < maxBoltsPerTick) {
        boltsFired++;
        this.spawnZapBolt(cx, cy, ex, ey, boltColor, isSurge ? 2.8 : 2.1, 125, isSurge);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, cx, cy, radius)) {
        hitAny = true;
        this.spawnZapBolt(cx, cy, boss.x, boss.y, boltColor, isSurge ? 3.2 : 2.4, 140, isSurge);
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
      this.spawnZapBolt(cx, cy, enemy.x, enemy.y, cfg.MONARCH_COLOR, 3.8, 175, true);
      this.rt.damage.hitEnemy(enemy, damageMul, enemy.x, enemy.y);
      this.rt.effects.spawnSkillBlast(enemy.x, enemy.y, 44, cfg.MONARCH_COLOR, 190);
      this.rt.ctx.soundMgr.playSkillEmField("monarch");
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      const bossData = this.rt.ctx.bossData;
      if (bossData && this.monarchBossHitIndex !== bossData.bossIndex) {
        if (isCircleHittingBoss(boss, cx, cy, radius)) {
          this.monarchBossHitIndex = bossData.bossIndex;
          this.spawnZapBolt(cx, cy, boss.x, boss.y, cfg.MONARCH_COLOR, 4.4, 210, true);
          this.rt.damage.hitBoss(damageMul, boss.x, boss.y);
          this.rt.effects.spawnSkillBlast(boss.x, boss.y, 68, cfg.MONARCH_COLOR, 240);
          this.rt.ctx.soundMgr.playSkillEmField("monarch");
        }
      }
    }
  }

  private drawArcs(
    cx: number,
    cy: number,
    radius: number,
    variant: EmVariant,
    dtMs: number
  ): void {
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
    const step = Math.floor(this.rt.ctx.simTime / FLICKER_STEP_MS);
    const rot = this.rt.ctx.simTime * (variant === "monarch" ? -0.0005 : 0.00085);

    // 1. Hồ quang gãy khúc dọc chu vi (đổi hình đột ngột mỗi ~48ms như điện thật).
    const rimArcCount = variant === "surge" ? 6 : variant === "monarch" ? 6 : 4;
    for (let a = 0; a < rimArcCount; a++) {
      const seed = step * 31.7 + a * 71.3;
      if (variant === "monarch") {
        // Nối 6 cực vàng xoay quanh viền bằng sét vàng-trắng gãy khúc.
        const a0 = rot + (Math.PI * 2 * a) / rimArcCount;
        const a1 = rot + (Math.PI * 2 * (a + 1)) / rimArcCount;
        const x1 = cx + Math.cos(a0) * radius;
        const y1 = cy + Math.sin(a0) * radius;
        const x2 = cx + Math.cos(a1) * radius;
        const y2 = cy + Math.sin(a1) * radius;
        drawLightningPolyline(g, x1, y1, x2, y2, 6, 12, color, 2.3, 0.85, seed, a % 2 === 0);
      } else {
        const span = variant === "surge" ? 0.72 : 0.56;
        const baseA =
          rot * (a % 2 === 0 ? 1.5 : -1.2) +
          (Math.PI * 2 * a) / rimArcCount +
          (hash01(seed + 5.1) - 0.5) * 0.25;
        const rJitter = radius + (hash01(seed + 9.2) - 0.5) * 6;
        const x1 = cx + Math.cos(baseA) * rJitter;
        const y1 = cy + Math.sin(baseA) * rJitter;
        const x2 = cx + Math.cos(baseA + span) * rJitter;
        const y2 = cy + Math.sin(baseA + span) * rJitter;
        drawLightningPolyline(
          g,
          x1,
          y1,
          x2,
          y2,
          5,
          variant === "surge" ? 13 : 9,
          color,
          variant === "surge" ? 2.6 : 1.9,
          variant === "surge" ? 0.92 : 0.78,
          seed,
          variant === "surge" && a % 2 === 0
        );
      }
    }

    // 2. Tia phóng hướng tâm / tĩnh điện nội bộ theo từng biến thể.
    if (variant === "surge") {
      for (let r = 0; r < 3; r++) {
        const seed = step * 19.3 + r * 47.1;
        const ang = hash01(seed) * Math.PI * 2;
        const x1 = cx + Math.cos(ang) * 20;
        const y1 = cy + Math.sin(ang) * 20;
        const x2 = cx + Math.cos(ang) * radius;
        const y2 = cy + Math.sin(ang) * radius;
        drawLightningPolyline(g, x1, y1, x2, y2, 6, 15, color, 2.2, 0.76, seed + 3.3, true);
      }
      if (this.surgeFlashMs >= 0) {
        const p = Math.min(1, this.surgeFlashMs / 260);
        g.lineStyle(3.2 * (1 - p), 0xffffff, 0.75 * (1 - p));
        g.strokeCircle(cx, cy, radius * (0.35 + 0.65 * p));
      }
    } else if (variant === "emp") {
      if (this.empPulseMs >= 0) {
        const p = Math.min(1, this.empPulseMs / 230);
        const pulseR = radius * (0.22 + 0.78 * p);
        g.lineStyle(2.4, color, 0.78 * (1 - p));
        g.strokeCircle(cx, cy, pulseR);
        g.lineStyle(1.2, 0xffffff, 0.65 * (1 - p));
        g.strokeCircle(cx, cy, pulseR * 0.94);
      }
    } else if (variant === "normal") {
      for (let r = 0; r < 2; r++) {
        const seed = step * 23.1 + r * 61.9;
        const ang = hash01(seed) * Math.PI * 2;
        const innerR = radius * (0.5 + hash01(seed + 4.4) * 0.2);
        const x1 = cx + Math.cos(ang) * innerR;
        const y1 = cy + Math.sin(ang) * innerR;
        const x2 = cx + Math.cos(ang + (hash01(seed + 8.1) - 0.5) * 0.35) * radius;
        const y2 = cy + Math.sin(ang + (hash01(seed + 8.1) - 0.5) * 0.35) * radius;
        drawLightningPolyline(g, x1, y1, x2, y2, 3, 8, color, 1.5, 0.65, seed + 1.1, false);
      }
    }

    // 3. Các tia sét phóng trực tiếp vào kẻ địch vừa trúng đòn (pool zapBolts).
    for (let i = 0; i < this.zapBolts.length; i++) {
      const bolt = this.zapBolts[i];
      if (!bolt.active) continue;
      bolt.elapsedMs += dtMs;
      const t = bolt.elapsedMs / bolt.durationMs;
      if (t >= 1) {
        bolt.active = false;
        continue;
      }
      const fade = 1 - t;
      const bSeed = bolt.seed + step * 7.3;
      drawLightningPolyline(
        g,
        bolt.fromX,
        bolt.fromY,
        bolt.toX,
        bolt.toY,
        6,
        14,
        bolt.color,
        bolt.width,
        0.95 * fade,
        bSeed,
        bolt.branch
      );
      g.fillStyle(bolt.color, 0.55 * fade);
      g.fillCircle(bolt.toX, bolt.toY, 10 * fade + 4);
      g.fillStyle(0xffffff, 0.9 * fade);
      g.fillCircle(bolt.toX, bolt.toY, 4.5 * fade + 1.5);
    }
  }
}
