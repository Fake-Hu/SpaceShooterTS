import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import { turnToward } from "../../formulas";
import {
  BULLET_DETONATOR_TEXTURE_KEY,
  BULLET_HOMING_TEXTURE_KEY,
  BULLET_RAPID_TEXTURE_KEY,
  BULLET_SCATTER_TEXTURE_KEY,
  BULLET_SMG_TEXTURE_KEY,
  BULLET_TEXTURE_KEY,
  BULLET_WOLFRAM_TEXTURE_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import {
  applyAoeDamage,
  createTargetBuffer,
  dealDamageToTarget,
  findFirstCircleHit,
  findNearestTarget,
  isBossFightable,
  isCircleHittingBoss,
  isCircleHittingEnemy
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

interface BoltSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  hitRadius: number;
  damageMul: number;
  pierce: boolean;
  homing: boolean;
  detonator: boolean;
  aoeRadius: number;
  hitTargets: Set<object>;
}

// Đạn Năng Lượng (Lv1–9): bắn thẳng song song (hoặc Đạn Chùm hình nón 85°), hỗ trợ Volfram (xuyên),
// Dò Đường (nửa số đạn tự tìm địch) và Kíp Nổ (nổ AoE khi va chạm).
export class EnergyBoltSkill implements SkillBehavior {
  private readonly pool: BoltSlot[] = [];
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private readonly tmpTargets = createTargetBuffer();
  private readonly tmpTarget = this.tmpTargets[0];

  constructor(private readonly rt: SkillRuntime) {
    const b = GAME_CONFIG.BULLET;
    const bTexH = b.TEXTURE_PAD_TOP + b.HEIGHT + b.TRAIL_LEN;
    const originY = (b.TEXTURE_PAD_TOP + b.HEIGHT / 2) / bTexH;

    for (let i = 0; i < GAME_CONFIG.SKILLS.ENERGY_BOLT.POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, BULLET_TEXTURE_KEY)
        .setOrigin(0.5, originY)
        .setDepth(4.15)
        .setBlendMode("ADD")
        .setVisible(false);
      this.pool.push({
        obj,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        speed: 0,
        hitRadius: 10,
        damageMul: 1,
        pierce: false,
        homing: false,
        detonator: false,
        aoeRadius: 85,
        hitTargets: new Set<object>()
      });
    }
  }

  reset(): void {
    for (const slot of this.pool) {
      slot.active = false;
      slot.hitTargets.clear();
      slot.obj.setVisible(false);
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_BOLT;
    const pose = this.rt.player.getShipPose(this.shipPose);
    this.rt.player.triggerMuzzleFlash();

    const qty = stats.quantity;
    const speed = GAME_CONFIG.BULLET.SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * stats.speedMul;
    const scale = stats.sizeMul;
    const hitRadius = cfg.HIT_RADIUS * scale;
    const isScatter = stats.attrs.has("scatter");
    const isWolfram = stats.attrs.has("wolfram");
    const isDetonator = stats.attrs.has("detonator");
    const soundVariant = isDetonator
      ? "detonator"
      : isScatter
        ? "scatter"
        : stats.attrs.has("rapidFire")
          ? "rapid"
          : isWolfram
            ? "wolfram"
            : stats.attrs.has("smg")
              ? "smg"
              : stats.attrs.has("homing")
                ? "homing"
                : "normal";
    this.rt.ctx.soundMgr.playSkillEnergyBolt(soundVariant);
    const baseTex = isDetonator
      ? BULLET_DETONATOR_TEXTURE_KEY
      : isScatter
        ? BULLET_SCATTER_TEXTURE_KEY
        : stats.attrs.has("rapidFire")
          ? BULLET_RAPID_TEXTURE_KEY
          : isWolfram
            ? BULLET_WOLFRAM_TEXTURE_KEY
            : stats.attrs.has("smg")
              ? BULLET_SMG_TEXTURE_KEY
              : BULLET_TEXTURE_KEY;
    const homingCount = stats.attrs.has("homing") ? Math.floor(qty / 2) : 0;
    const aoeRadius = cfg.DETONATOR_AOE_RADIUS_PX * stats.rangeMul;
    const coneRad = Phaser.Math.DegToRad(cfg.SCATTER_CONE_DEG);
    const spacing = cfg.PARALLEL_SPACING_PX * (isWolfram ? 1.4 : 1);

    // Gán cờ Dò Đường đều vào nửa số đạn (các vị trí chẵn/lẻ xen kẽ để nhìn cân đối).
    for (let i = 0; i < qty; i++) {
      const isHoming = homingCount > 0 && i % 2 === 1 && Math.floor(i / 2) < homingCount;
      const angle = isScatter ? -Math.PI / 2 + (Math.random() - 0.5) * coneRad : -Math.PI / 2;
      const offsetX = isScatter ? 0 : (i - (qty - 1) / 2) * spacing;
      this.spawnBolt(
        pose.muzzleX + offsetX,
        pose.muzzleY,
        angle,
        speed,
        scale,
        hitRadius,
        stats.damageMultiplier,
        isWolfram,
        isHoming,
        isDetonator,
        aoeRadius,
        isHoming ? BULLET_HOMING_TEXTURE_KEY : baseTex
      );
    }
    return true;
  }

  update(dtMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_BOLT;
    const dtSec = dtMs / 1000;
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;

    for (const slot of this.pool) {
      if (!slot.active) continue;

      if (slot.homing && findNearestTarget(this.rt, slot.x, slot.y, this.tmpTarget)) {
        const desired = Math.atan2(this.tmpTarget.y - slot.y, this.tmpTarget.x - slot.x);
        slot.angle = turnToward(slot.angle, desired, cfg.HOMING_TURN_RATE_RAD * dtSec);
        slot.vx = Math.cos(slot.angle) * slot.speed;
        slot.vy = Math.sin(slot.angle) * slot.speed;
        slot.obj.setRotation(slot.angle + Math.PI / 2);
      }

      slot.x += slot.vx * dtSec;
      slot.y += slot.vy * dtSec;

      if (slot.x < -60 || slot.x > w + 60 || slot.y < -60 || slot.y > h + 60) {
        this.releaseSlot(slot);
        continue;
      }

      slot.obj.setPosition(slot.x, slot.y);

      if (slot.pierce) {
        this.handlePiercingHits(slot, cfg.DETONATOR_RING_COLOR, cfg.DETONATOR_RING_MS);
        continue;
      }

      if (findFirstCircleHit(this.rt, slot.x, slot.y, slot.hitRadius, this.tmpTarget)) {
        const hx = slot.x;
        const hy = slot.y;
        const detonator = slot.detonator;
        const homing = slot.homing;
        const aoeRadius = slot.aoeRadius;
        const damageMul = slot.damageMul;
        this.releaseSlot(slot);

        if (detonator) {
          this.rt.ctx.soundMgr.playSkillBlast("detonator");
          this.rt.effects.spawnSkillBlast(
            hx,
            hy,
            aoeRadius,
            cfg.DETONATOR_RING_COLOR,
            cfg.DETONATOR_RING_MS,
            46
          );
          this.rt.effects.spawnSkillBlast(
            hx,
            hy,
            aoeRadius * 0.45,
            cfg.DETONATOR_CORE_RING_COLOR,
            Math.round(cfg.DETONATOR_RING_MS * 0.75),
            0
          );
          applyAoeDamage(this.rt, hx, hy, aoeRadius, damageMul);
        } else {
          if (homing) {
            this.rt.effects.spawnSkillBlast(hx, hy, 18, cfg.HOMING_COLOR, 95, 0);
          }
          dealDamageToTarget(this.rt, this.tmpTarget, damageMul, hx, hy);
        }
      }
    }
  }

  private handlePiercingHits(slot: BoltSlot, ringColor: number, ringMs: number): void {
    const cfg = GAME_CONFIG.SKILLS.ENERGY_BOLT;
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || slot.hitTargets.has(enemy)) continue;
      if (!isCircleHittingEnemy(enemy, slot.x, slot.y, slot.hitRadius)) continue;
      slot.hitTargets.add(enemy);
      if (slot.detonator) {
        this.rt.ctx.soundMgr.playSkillBlast("detonator");
        this.rt.effects.spawnSkillBlast(slot.x, slot.y, slot.aoeRadius, ringColor, ringMs, 46);
        this.rt.effects.spawnSkillBlast(
          slot.x,
          slot.y,
          slot.aoeRadius * 0.45,
          cfg.DETONATOR_CORE_RING_COLOR,
          Math.round(ringMs * 0.75),
          0
        );
        applyAoeDamage(this.rt, slot.x, slot.y, slot.aoeRadius, slot.damageMul);
      } else {
        this.rt.effects.spawnSkillBlast(
          enemy.x,
          enemy.y,
          cfg.WOLFRAM_PIERCE_RING_PX,
          cfg.WOLFRAM_COLOR,
          cfg.WOLFRAM_PIERCE_RING_MS,
          0
        );
        this.rt.damage.hitEnemy(enemy, slot.damageMul, slot.x, slot.y);
      }
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!slot.hitTargets.has(boss) && isCircleHittingBoss(boss, slot.x, slot.y, slot.hitRadius)) {
        slot.hitTargets.add(boss);
        if (slot.detonator) {
          this.rt.ctx.soundMgr.playSkillBlast("detonator");
          this.rt.effects.spawnSkillBlast(slot.x, slot.y, slot.aoeRadius, ringColor, ringMs, 46);
          this.rt.effects.spawnSkillBlast(
            slot.x,
            slot.y,
            slot.aoeRadius * 0.45,
            cfg.DETONATOR_CORE_RING_COLOR,
            Math.round(ringMs * 0.75),
            0
          );
          applyAoeDamage(this.rt, slot.x, slot.y, slot.aoeRadius, slot.damageMul);
        } else {
          this.rt.effects.spawnSkillBlast(
            slot.x,
            slot.y,
            cfg.WOLFRAM_PIERCE_RING_PX,
            cfg.WOLFRAM_COLOR,
            cfg.WOLFRAM_PIERCE_RING_MS,
            0
          );
          this.rt.damage.hitBoss(slot.damageMul, slot.x, slot.y);
        }
      }
    }
  }

  private spawnBolt(
    x: number,
    y: number,
    angle: number,
    speed: number,
    scale: number,
    hitRadius: number,
    damageMul: number,
    pierce: boolean,
    homing: boolean,
    detonator: boolean,
    aoeRadius: number,
    textureKey: string
  ): void {
    let slot: BoltSlot | undefined;
    for (const candidate of this.pool) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angle = angle;
    slot.speed = speed;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.hitRadius = hitRadius;
    slot.damageMul = damageMul;
    slot.pierce = pierce;
    slot.homing = homing;
    slot.detonator = detonator;
    slot.aoeRadius = aoeRadius;
    slot.hitTargets.clear();

    if (slot.obj.texture.key !== textureKey) slot.obj.setTexture(textureKey);
    slot.obj.clearTint();
    slot.obj.setPosition(x, y);
    slot.obj.setScale(scale);
    slot.obj.setRotation(angle + Math.PI / 2);
    slot.obj.setVisible(true);
  }

  private releaseSlot(slot: BoltSlot): void {
    slot.active = false;
    slot.hitTargets.clear();
    slot.obj.setVisible(false);
  }
}
