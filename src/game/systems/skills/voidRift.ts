import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_VOID_RIFT_COLLAPSE_KEY,
  SKILL_VOID_RIFT_DEVOUR_KEY,
  SKILL_VOID_RIFT_FRACTURE_KEY,
  SKILL_VOID_RIFT_KEY
} from "../../textures";
import {
  collectNearestTargets,
  createTargetBuffer,
  isBossFightable,
  isCircleHittingBoss,
  isCircleHittingEnemy
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

interface RiftSlot {
  active: boolean;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  radius: number;
  damageMul: number;
  elapsedMs: number;
  durationMs: number;
  tickTimerMs: number;
  pulseTimerMs: number;
  isCollapse: boolean;
  isDevour: boolean;
  isFracture: boolean;
  color: number;
}

const FADE_IN_MS = 180;
const FADE_OUT_MS = 240;

// Hố Không Gian (Lv1–7): triệu hồi hố không gian tại vị trí kẻ địch (kẹp lề không khuất viền),
// gây sát thương mỗi 0,25s trong 6s (gốc 170%, hồi chiêu 5s).
// Lv7: Sụp Đổ (+20% ST mỗi giây tồn tại), Nuốt Chửng (chậm 25%, cỡ +15%),
// Nứt Vỡ (hợp nhất thành 1 hố, cỡ +30%/SL, ST ×2, hồi chiêu ×2). Boss miễn nhiễm CC.
export class VoidRiftSkill implements SkillBehavior {
  private readonly slots: RiftSlot[] = [];
  private readonly overlay: Phaser.GameObjects.Graphics;
  private readonly targetBuf = createTargetBuffer();
  private readonly spotOut = { x: 0, y: 0 };
  private hasDrawn = false;

  constructor(private readonly rt: SkillRuntime) {
    this.overlay = rt.scene.add
      .graphics()
      .setDepth(3.4)
      .setBlendMode(Phaser.BlendModes.ADD);
    const poolSize = GAME_CONFIG.SKILLS.VOID_RIFT.POOL_SIZE;
    for (let i = 0; i < poolSize; i++) {
      const image = rt.scene.add
        .image(-400, -400, SKILL_VOID_RIFT_KEY)
        .setDepth(3.2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.slots.push({
        active: false,
        image,
        x: 0,
        y: 0,
        radius: 0,
        damageMul: 0,
        elapsedMs: 0,
        durationMs: 6000,
        tickTimerMs: 0,
        pulseTimerMs: 0,
        isCollapse: false,
        isDevour: false,
        isFracture: false,
        color: GAME_CONFIG.SKILLS.VOID_RIFT.BASE_COLOR
      });
    }
  }

  reset(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.image.setVisible(false);
    }
    if (this.hasDrawn) {
      this.overlay.clear();
      this.hasDrawn = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.VOID_RIFT;
    const count = collectNearestTargets(
      this.rt,
      this.rt.player.sprite.x,
      this.rt.player.sprite.y,
      this.targetBuf
    );
    if (count === 0) return false;

    const isCollapse = stats.attrs.has("collapse");
    const isDevour = stats.attrs.has("devour");
    const isFracture = stats.attrs.has("fracture");
    const spawnCount = isFracture ? 1 : stats.quantity;
    const radius = cfg.BASE_RADIUS_PX * stats.sizeMul;
    const durationMs = Math.max(
      500,
      cfg.BASE_DURATION_MS * stats.durationMul + stats.durationAddSec * 1000
    );
    const texKey = isFracture
      ? SKILL_VOID_RIFT_FRACTURE_KEY
      : isDevour
        ? SKILL_VOID_RIFT_DEVOUR_KEY
        : isCollapse
          ? SKILL_VOID_RIFT_COLLAPSE_KEY
          : SKILL_VOID_RIFT_KEY;
    const color = isFracture
      ? cfg.FRACTURE_COLOR
      : isDevour
        ? cfg.DEVOUR_COLOR
        : isCollapse
          ? cfg.COLLAPSE_COLOR
          : cfg.BASE_COLOR;

    // Fisher-Yates toàn bộ targetBuf để ưu tiên các vị trí kẻ địch không bị chồng lấp.
    for (let i = 0; i < count - 1; i++) {
      const j = i + Math.floor(Math.random() * (count - i));
      if (j !== i) {
        const tmpX = this.targetBuf[i].x;
        const tmpY = this.targetBuf[i].y;
        this.targetBuf[i].x = this.targetBuf[j].x;
        this.targetBuf[i].y = this.targetBuf[j].y;
        this.targetBuf[j].x = tmpX;
        this.targetBuf[j].y = tmpY;
      }
    }

    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;
    const padX = Math.min(w * 0.45, radius + cfg.EDGE_MARGIN_PX);
    const padY = Math.min(h * 0.45, radius + cfg.EDGE_MARGIN_PX);

    let spawned = 0;
    for (let i = 0; i < spawnCount; i++) {
      if (!this.hasFreeSlot()) break;

      let placed = false;
      for (let tIdx = 0; tIdx < count; tIdx++) {
        const candX = Phaser.Math.Clamp(this.targetBuf[tIdx].x, padX, w - padX);
        const candY = Phaser.Math.Clamp(this.targetBuf[tIdx].y, padY, h - padY);
        if (this.isSpotFree(candX, candY, radius)) {
          this.spotOut.x = candX;
          this.spotOut.y = candY;
          placed = true;
          break;
        }
      }

      if (!placed) {
        const fallback = this.targetBuf[i % count];
        placed = this.findNonOverlappingSpot(fallback.x, fallback.y, radius, padX, padY, w, h);
      }

      if (!placed) break;

      if (
        this.spawnRift(
          this.spotOut.x,
          this.spotOut.y,
          radius,
          stats.damageMultiplier,
          durationMs,
          texKey,
          color,
          isCollapse,
          isDevour,
          isFracture
        )
      ) {
        spawned++;
      }
    }

    if (spawned === 0) return false;
    this.rt.ctx.soundMgr.playSkillVoidRift(isFracture ? "fracture" : "spawn");
    return true;
  }

  private hasFreeSlot(): boolean {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return true;
    }
    return false;
  }

  private isSpotFree(x: number, y: number, radius: number): boolean {
    const gap = GAME_CONFIG.SKILLS.VOID_RIFT.NON_OVERLAP_GAP_PX;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      const minDist = radius + s.radius + gap;
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < minDist * minDist) return false;
    }
    return true;
  }

  private findNonOverlappingSpot(
    prefX: number,
    prefY: number,
    radius: number,
    padX: number,
    padY: number,
    w: number,
    h: number
  ): boolean {
    const clampedX = Phaser.Math.Clamp(prefX, padX, w - padX);
    const clampedY = Phaser.Math.Clamp(prefY, padY, h - padY);
    if (this.isSpotFree(clampedX, clampedY, radius)) {
      this.spotOut.x = clampedX;
      this.spotOut.y = clampedY;
      return true;
    }

    // Thử 2 vòng tròn quanh mục tiêu (mỗi vòng 12 góc, góc bắt đầu ngẫu nhiên).
    const baseAngle = Math.random() * Math.PI * 2;
    for (let ring = 0; ring < 2; ring++) {
      const dist = radius * (ring === 0 ? 1.35 : 2.15);
      for (let k = 0; k < 12; k++) {
        const ang = baseAngle + (Math.PI * 2 * k) / 12;
        const cx = Phaser.Math.Clamp(prefX + Math.cos(ang) * dist, padX, w - padX);
        const cy = Phaser.Math.Clamp(prefY + Math.sin(ang) * dist, padY, h - padY);
        if (this.isSpotFree(cx, cy, radius)) {
          this.spotOut.x = cx;
          this.spotOut.y = cy;
          return true;
        }
      }
    }

    // Thử 24 điểm ngẫu nhiên trong vùng an toàn của màn hình.
    const spanX = Math.max(0, w - padX * 2);
    const spanY = Math.max(0, h - padY * 2);
    for (let i = 0; i < 24; i++) {
      const cx = padX + Math.random() * spanX;
      const cy = padY + Math.random() * spanY;
      if (this.isSpotFree(cx, cy, radius)) {
        this.spotOut.x = cx;
        this.spotOut.y = cy;
        return true;
      }
    }

    return false;
  }

  private spawnRift(
    x: number,
    y: number,
    radius: number,
    damageMul: number,
    durationMs: number,
    texKey: string,
    color: number,
    isCollapse: boolean,
    isDevour: boolean,
    isFracture: boolean
  ): boolean {
    let slot: RiftSlot | undefined;
    for (let i = 0; i < this.slots.length; i++) {
      const item = this.slots[i];
      if (!item.active) {
        slot = item;
        break;
      }
    }
    if (!slot) return false;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.damageMul = damageMul;
    slot.elapsedMs = 0;
    slot.durationMs = durationMs;
    slot.tickTimerMs = 0;
    slot.pulseTimerMs = 0;
    slot.isCollapse = isCollapse;
    slot.isDevour = isDevour;
    slot.isFracture = isFracture;
    slot.color = color;

    const baseScale = (radius * 2) / (GAME_CONFIG.SKILLS.VOID_RIFT.TEXTURE_PX * 0.84);
    slot.image
      .setTexture(texKey)
      .setPosition(x, y)
      .setScale(baseScale * 0.25)
      .setAlpha(0.1)
      .setVisible(true);
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.VOID_RIFT;
    const g = this.overlay;
    let drewAny = false;

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;

      s.elapsedMs += dtMs;
      if (s.elapsedMs >= s.durationMs) {
        s.active = false;
        s.image.setVisible(false);
        continue;
      }

      if (!drewAny) {
        g.clear();
        drewAny = true;
      }

      const inRatio = Math.min(1, s.elapsedMs / FADE_IN_MS);
      const outRatio = Math.min(1, (s.durationMs - s.elapsedMs) / FADE_OUT_MS);
      const lifeEnv = Math.min(inRatio, outRatio);
      const baseScale = (s.radius * 2) / (cfg.TEXTURE_PX * 0.84);
      const collapseGrowth = s.isCollapse
        ? 1 + Math.min(0.24, Math.floor(s.elapsedMs / 1000) * 0.04)
        : 1;
      const wobble = 1 + 0.03 * Math.sin(s.elapsedMs * 0.01);

      s.image
        .setScale(baseScale * (0.28 + 0.72 * lifeEnv) * collapseGrowth * wobble)
        .setAlpha(0.88 * lifeEnv);
      s.image.rotation += (s.isFracture ? -1.15 : 1.45) * (dtMs / 1000);

      // Xung tròn khi vừa gây sát thương tick
      if (s.pulseTimerMs > 0) {
        s.pulseTimerMs = Math.max(0, s.pulseTimerMs - dtMs);
        const pt = 1 - s.pulseTimerMs / 180;
        g.lineStyle(2.4 * (1 - pt) + 0.8, s.color, 0.72 * (1 - pt) * lifeEnv);
        g.strokeCircle(s.x, s.y, s.radius * (0.35 + 0.65 * pt));
      }

      s.tickTimerMs -= dtMs;
      if (s.tickTimerMs <= 0) {
        s.tickTimerMs = cfg.TICK_INTERVAL_MS;
        s.pulseTimerMs = 180;
        this.applyTickDamage(s);
      }
    }

    if (drewAny) {
      this.hasDrawn = true;
    } else if (this.hasDrawn) {
      g.clear();
      this.hasDrawn = false;
    }
  }

  private applyTickDamage(s: RiftSlot): void {
    const cfg = GAME_CONFIG.SKILLS.VOID_RIFT;
    const collapseMul = s.isCollapse
      ? 1 + cfg.COLLAPSE_BONUS_PER_SEC * Math.floor(s.elapsedMs / 1000)
      : 1;
    const dmgMul = s.damageMul * collapseMul;

    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (!isCircleHittingEnemy(enemy, s.x, s.y, s.radius)) continue;

      const killed = this.rt.damage.hitEnemy(enemy, dmgMul, enemy.x, enemy.y);
      if (s.isDevour && !killed && enemy.active) {
        this.rt.enemies.applySlow(enemy, cfg.DEVOUR_SLOW_REFRESH_MS, cfg.DEVOUR_SLOW_MUL);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, s.x, s.y, s.radius)) {
        this.rt.damage.hitBoss(dmgMul, boss.x, boss.y);
      }
    }
  }
}
