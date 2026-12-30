import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_SATELLITE_ANTIGRAV_KEY,
  SKILL_SATELLITE_NOVA_KEY,
  SKILL_SATELLITE_ORB_KEY,
  SKILL_SATELLITE_ROCK_KEY
} from "../../textures";
import { findFirstCircleHit, isBossFightable, isCircleHittingBoss, isCircleHittingEnemy, type TargetRef } from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

type SatelliteVariant = "normal" | "antigravity" | "rock" | "nova";

interface SatelliteOrbSlot {
  active: boolean;
  sprite: Phaser.GameObjects.Image;
  variant: SatelliteVariant;
  dir: 1 | -1;
  x: number;
  y: number;
  vx: number;
  radius: number;
  damageMul: number;
  pierce: boolean;
  loopsLeft: number;
  tickTimerMs: number;
  hitTargets: Set<object>;
}

interface PendingSatelliteSlot {
  active: boolean;
  delayLeftMs: number;
  variant: SatelliteVariant;
  dir: 1 | -1;
  radius: number;
  speedPx: number;
  damageMul: number;
  loopsLeft: number;
}

// Vệ Tinh (Lv1–7): thả quả cầu năng lượng bay ngang trong 1/3 trên màn hình, xuyên kẻ địch (1 lần/địch).
// Hỗ trợ Phản Trọng Lực (wrap lặp tổng cộng 3 lượt, reset mục tiêu đã trúng mỗi lượt),
// Đá Vũ Trụ (không xuyên, cùng 1 hướng, ×3 số lượng, −60% cỡ) và Tân Tinh (hợp nhất 1 khối cầu gây ST mỗi 0,3s).
export class SatelliteSkill implements SkillBehavior {
  private readonly orbs: SatelliteOrbSlot[] = [];
  private readonly pending: PendingSatelliteSlot[] = [];
  private readonly tmpHit: TargetRef = {
    kind: "enemy",
    sprite: null as unknown as Phaser.Physics.Arcade.Sprite,
    x: 0,
    y: 0,
    distSq: 0
  };

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.SATELLITE;
    for (let i = 0; i < cfg.ORB_POOL_SIZE; i++) {
      const sprite = rt.scene.add
        .image(-200, -200, SKILL_SATELLITE_ORB_KEY)
        .setDepth(7)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.orbs.push({
        active: false,
        sprite,
        variant: "normal",
        dir: 1,
        x: 0,
        y: 0,
        vx: 0,
        radius: cfg.BASE_RADIUS_PX,
        damageMul: 1,
        pierce: true,
        loopsLeft: 0,
        tickTimerMs: 0,
        hitTargets: new Set<object>()
      });
    }

    for (let i = 0; i < cfg.PENDING_POOL_SIZE; i++) {
      this.pending.push({
        active: false,
        delayLeftMs: 0,
        variant: "normal",
        dir: 1,
        radius: cfg.BASE_RADIUS_PX,
        speedPx: cfg.BASE_SPEED_PX_PER_SEC,
        damageMul: 1,
        loopsLeft: 0
      });
    }
  }

  isBusy(): boolean {
    for (let i = 0; i < this.pending.length; i++) {
      if (this.pending[i].active) return true;
    }
    return false;
  }

  reset(): void {
    for (const orb of this.orbs) {
      orb.active = false;
      orb.sprite.setVisible(false);
      orb.hitTargets.clear();
    }
    for (const slot of this.pending) {
      slot.active = false;
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.SATELLITE;
    const speedPx = cfg.BASE_SPEED_PX_PER_SEC * stats.speedMul;
    const radius = cfg.BASE_RADIUS_PX * stats.sizeMul;

    if (stats.attrs.has("nova")) {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      this.spawnOrb("nova", dir, radius, speedPx, stats.damageMultiplier, 0);
      this.rt.ctx.soundMgr.playSkillSatellite("nova");
      return true;
    }

    const isRock = stats.attrs.has("spaceRock");
    const isAnti = stats.attrs.has("antigravity");
    const variant: SatelliteVariant = isRock ? "rock" : isAnti ? "antigravity" : "normal";
    const qty = Math.max(1, stats.quantity);
    const intervalMs = isRock ? cfg.ROCK_CHAIN_INTERVAL_MS : cfg.CHAIN_INTERVAL_MS;
    const loopsLeft = isAnti ? Math.max(0, cfg.ANTIGRAVITY_LOOPS - 1) : 0;
    const sharedDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;

    for (let i = 0; i < qty; i++) {
      const dir: 1 | -1 = isRock ? sharedDir : i % 2 === 0 ? sharedDir : sharedDir === 1 ? -1 : 1;
      if (i === 0) {
        this.spawnOrb(variant, dir, radius, speedPx, stats.damageMultiplier, loopsLeft);
      } else {
        this.queuePending(i * intervalMs, variant, dir, radius, speedPx, stats.damageMultiplier, loopsLeft);
      }
    }
    this.rt.ctx.soundMgr.playSkillSatellite(variant);
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.SATELLITE;
    const dtSec = dtMs / 1000;
    const w = this.rt.scene.scale.width;

    for (let i = 0; i < this.pending.length; i++) {
      const slot = this.pending[i];
      if (!slot.active) continue;
      slot.delayLeftMs -= dtMs;
      if (slot.delayLeftMs > 0) continue;
      slot.active = false;
      this.spawnOrb(slot.variant, slot.dir, slot.radius, slot.speedPx, slot.damageMul, slot.loopsLeft);
      if (slot.variant === "rock") {
        this.rt.ctx.soundMgr.playSkillSatellite("rock");
      }
    }

    for (let i = 0; i < this.orbs.length; i++) {
      const orb = this.orbs[i];
      if (!orb.active) continue;

      orb.x += orb.vx * dtSec;
      orb.sprite.setPosition(orb.x, orb.y);
      orb.sprite.rotation += (orb.variant === "rock" ? 5.2 : orb.variant === "nova" ? 1.6 : 3.2) * orb.dir * dtSec;

      if (orb.variant === "nova") {
        orb.tickTimerMs -= dtMs;
        if (orb.tickTimerMs <= 0) {
          const hitAny = this.applyAreaTick(orb);
          orb.tickTimerMs = hitAny ? cfg.NOVA_TICK_MS : 0;
        }
      } else if (orb.pierce) {
        this.applyPierceHits(orb);
      } else {
        if (findFirstCircleHit(this.rt, orb.x, orb.y, orb.radius, this.tmpHit)) {
          if (this.tmpHit.kind === "boss") {
            this.rt.damage.hitBoss(orb.damageMul, orb.x, orb.y);
          } else {
            this.rt.damage.hitEnemy(this.tmpHit.sprite, orb.damageMul, orb.x, orb.y);
          }
          this.rt.effects.spawnSkillBlast(orb.x, orb.y, Math.max(22, orb.radius * 2.2), cfg.ROCK_COLOR, 160);
          orb.active = false;
          orb.sprite.setVisible(false);
          continue;
        }
      }

      const offMargin = orb.radius + 32;
      const exited = orb.dir > 0 ? orb.x > w + offMargin : orb.x < -offMargin;
      if (exited) {
        if (orb.loopsLeft > 0) {
          orb.loopsLeft--;
          orb.x = orb.dir > 0 ? -offMargin + 4 : w + offMargin - 4;
          orb.y = this.pickLaneY(orb.radius);
          orb.hitTargets.clear();
          orb.sprite.setPosition(orb.x, orb.y);
        } else {
          orb.active = false;
          orb.sprite.setVisible(false);
          orb.hitTargets.clear();
        }
      }
    }
  }

  private pickLaneY(radius: number): number {
    const cfg = GAME_CONFIG.SKILLS.SATELLITE;
    const zoneMax = this.rt.scene.scale.height * cfg.ZONE_BOTTOM_RATIO;
    const minY = Math.min(zoneMax - 8, Math.max(cfg.ZONE_TOP_Y, radius * 0.65));
    const maxY = Math.max(minY, zoneMax - Math.max(16, radius * 0.35));
    return minY + Math.random() * (maxY - minY);
  }

  private queuePending(
    delayMs: number,
    variant: SatelliteVariant,
    dir: 1 | -1,
    radius: number,
    speedPx: number,
    damageMul: number,
    loopsLeft: number
  ): void {
    for (let i = 0; i < this.pending.length; i++) {
      const slot = this.pending[i];
      if (slot.active) continue;
      slot.active = true;
      slot.delayLeftMs = delayMs;
      slot.variant = variant;
      slot.dir = dir;
      slot.radius = radius;
      slot.speedPx = speedPx;
      slot.damageMul = damageMul;
      slot.loopsLeft = loopsLeft;
      return;
    }
  }

  private spawnOrb(
    variant: SatelliteVariant,
    dir: 1 | -1,
    radius: number,
    speedPx: number,
    damageMul: number,
    loopsLeft: number
  ): void {
    const cfg = GAME_CONFIG.SKILLS.SATELLITE;
    const w = this.rt.scene.scale.width;
    for (let i = 0; i < this.orbs.length; i++) {
      const orb = this.orbs[i];
      if (orb.active) continue;
      orb.active = true;
      orb.variant = variant;
      orb.dir = dir;
      orb.radius = radius;
      orb.x = dir > 0 ? -radius - 20 : w + radius + 20;
      orb.y = this.pickLaneY(radius);
      orb.vx = dir * speedPx;
      orb.damageMul = damageMul;
      orb.pierce = variant !== "rock";
      orb.loopsLeft = loopsLeft;
      orb.tickTimerMs = 0;
      orb.hitTargets.clear();

      const texKey =
        variant === "nova"
          ? SKILL_SATELLITE_NOVA_KEY
          : variant === "rock"
            ? SKILL_SATELLITE_ROCK_KEY
            : variant === "antigravity"
              ? SKILL_SATELLITE_ANTIGRAV_KEY
              : SKILL_SATELLITE_ORB_KEY;
      const baseTexPx =
        variant === "nova"
          ? cfg.NOVA_TEXTURE_PX * 0.62
          : variant === "rock"
            ? cfg.ROCK_TEXTURE_PX * 0.65
            : cfg.TEXTURE_PX * 0.6;
      const scale = Math.max(0.25, (radius * 2) / baseTexPx);

      orb.sprite
        .setTexture(texKey)
        .setPosition(orb.x, orb.y)
        .setScale(scale)
        .setAlpha(variant === "nova" ? 0.94 : 0.92)
        .setVisible(true);
      return;
    }
  }

  private applyPierceHits(orb: SatelliteOrbSlot): void {
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || orb.hitTargets.has(enemy)) continue;
      if (isCircleHittingEnemy(enemy, orb.x, orb.y, orb.radius)) {
        orb.hitTargets.add(enemy);
        this.rt.damage.hitEnemy(enemy, orb.damageMul, enemy.x, enemy.y);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!orb.hitTargets.has(boss) && isCircleHittingBoss(boss, orb.x, orb.y, orb.radius)) {
        orb.hitTargets.add(boss);
        this.rt.damage.hitBoss(orb.damageMul, boss.x, boss.y);
      }
    }
  }

  private applyAreaTick(orb: SatelliteOrbSlot): boolean {
    let hitAny = false;
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) continue;
      if (isCircleHittingEnemy(enemy, orb.x, orb.y, orb.radius)) {
        hitAny = true;
        this.rt.damage.hitEnemy(enemy, orb.damageMul, enemy.x, enemy.y);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (isCircleHittingBoss(boss, orb.x, orb.y, orb.radius)) {
        hitAny = true;
        this.rt.damage.hitBoss(orb.damageMul, boss.x, boss.y);
      }
    }
    return hitAny;
  }
}
