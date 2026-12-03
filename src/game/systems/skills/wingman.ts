import Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { ResolvedSkillStats } from "../../formulas";
import {
  SKILL_WINGMAN_BULLET_FUSION_KEY,
  SKILL_WINGMAN_BULLET_LEGION_KEY,
  SKILL_WINGMAN_BULLET_TEXTURE_KEY,
  SKILL_WINGMAN_FUSION_TEXTURE_KEY,
  SKILL_WINGMAN_LEGION_TEXTURE_KEY,
  SKILL_WINGMAN_SWARM_TEXTURE_KEY,
  SKILL_WINGMAN_TEXTURE_KEY
} from "../../textures";
import type { ShipPose } from "../PlayerSystem";
import {
  collectNearestTargets,
  createTargetBuffer,
  dealDamageToTarget,
  findFirstCircleHit,
  findNearestTarget,
  isBossFightable,
  isCircleHittingBoss,
  isCircleHittingEnemy
} from "./skillTargets";
import type { SkillBehavior, SkillRuntime } from "./types";

interface DroneSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  homeX: number;
  homeY: number;
  state: "orbit" | "dash" | "return";
  targetX: number;
  targetY: number;
  damageMul: number;
  hitRadius: number;
  muzzleMs: number;
  hitTargets: Set<object>;
}

interface WingmanBulletSlot {
  obj: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hitRadius: number;
  damageMul: number;
}

// Trợ Thủ (Lv1–7): triệu hồi máy bay hỗ trợ bay quanh tàu, bắn theo chuỗi 0,1s mỗi phát (hết chuỗi mới hồi chiêu);
// Quân Đội (giảm hồi chiêu gốc mỗi trợ thủ), Bầy Đàn (trợ thủ lao theo chuỗi 0,1s trong 520 px, không cần về tàu mới đánh tiếp),
// Hợp Thể (hợp thành 1 trợ thủ bắn chuỗi tỏa nón 85° với 1 + 5×n phát).
export class WingmanSkill implements SkillBehavior {
  private readonly fxGraphics: Phaser.GameObjects.Graphics;
  private readonly drones: DroneSlot[] = [];
  private readonly bullets: WingmanBulletSlot[] = [];
  private readonly targets = createTargetBuffer();
  private readonly tmpTarget = this.targets[0];
  private readonly shipPose: ShipPose = { x: 0, y: 0, muzzleX: 0, muzzleY: 0, tiltRad: 0 };
  private activeDroneCount = 0;
  private isFusion = false;
  private isLegion = false;
  private isSwarm = false;
  private orbitPhase = 0;
  private hasDrawnFx = false;
  private burstMode: "normal" | "fusion" | "swarm" = "normal";
  private burstIndex = 0;
  private burstTotal = 0;
  private burstTimerMs = 0;
  private burstStats: ResolvedSkillStats | null = null;

  constructor(private readonly rt: SkillRuntime) {
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    this.fxGraphics = rt.scene.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < cfg.POOL_MAX_DRONES; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_WINGMAN_TEXTURE_KEY)
        .setDepth(5)
        .setVisible(false);
      this.drones.push({
        obj,
        active: false,
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        homeX: 0,
        homeY: 0,
        state: "orbit",
        targetX: 0,
        targetY: 0,
        damageMul: 1,
        hitRadius: cfg.SWARM_HIT_RADIUS,
        muzzleMs: 0,
        hitTargets: new Set<object>()
      });
    }

    for (let i = 0; i < cfg.BULLET_POOL_SIZE; i++) {
      const obj = rt.scene.add
        .image(0, 0, SKILL_WINGMAN_BULLET_TEXTURE_KEY)
        .setDepth(4)
        .setBlendMode("ADD")
        .setVisible(false);
      this.bullets.push({
        obj,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        hitRadius: cfg.BULLET_HIT_RADIUS,
        damageMul: 1
      });
    }
  }

  isBusy(): boolean {
    return this.burstIndex < this.burstTotal;
  }

  reset(): void {
    this.activeDroneCount = 0;
    this.isFusion = false;
    this.isLegion = false;
    this.isSwarm = false;
    this.orbitPhase = 0;
    this.burstIndex = 0;
    this.burstTotal = 0;
    this.burstTimerMs = 0;
    this.burstStats = null;
    for (const drone of this.drones) {
      drone.active = false;
      drone.state = "orbit";
      drone.muzzleMs = 0;
      drone.hitTargets.clear();
      drone.obj.setVisible(false);
    }
    for (const bullet of this.bullets) {
      bullet.active = false;
      bullet.obj.setVisible(false);
    }
    if (this.hasDrawnFx) {
      this.fxGraphics.clear();
      this.hasDrawnFx = false;
    }
  }

  onStatsChanged(stats?: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    if (!stats) {
      this.activeDroneCount = 0;
      this.isFusion = false;
      this.isLegion = false;
      this.isSwarm = false;
      this.burstIndex = 0;
      this.burstTotal = 0;
      this.burstTimerMs = 0;
      this.burstStats = null;
      for (const drone of this.drones) {
        drone.active = false;
        drone.muzzleMs = 0;
        drone.obj.setVisible(false);
      }
      if (this.hasDrawnFx) {
        this.fxGraphics.clear();
        this.hasDrawnFx = false;
      }
      return;
    }

    this.burstStats = stats;

    this.isFusion = stats.attrs.has("fusion");
    this.isLegion = stats.attrs.has("legion");
    this.isSwarm = stats.attrs.has("swarm");
    const droneTexKey = this.isFusion
      ? SKILL_WINGMAN_FUSION_TEXTURE_KEY
      : this.isSwarm
        ? SKILL_WINGMAN_SWARM_TEXTURE_KEY
        : this.isLegion
          ? SKILL_WINGMAN_LEGION_TEXTURE_KEY
          : SKILL_WINGMAN_TEXTURE_KEY;
    const desiredCount = this.isFusion ? 1 : Math.min(cfg.POOL_MAX_DRONES, stats.quantity);
    const pose = this.rt.player.getShipPose(this.shipPose);
    const scale = (this.isFusion ? cfg.FUSION_SCALE : 1) * stats.sizeMul;
    const hitRadius = cfg.SWARM_HIT_RADIUS * stats.sizeMul;

    const visible = this.rt.ctx.gameState === "playing" || this.rt.ctx.gameState === "paused";
    for (let i = 0; i < this.drones.length; i++) {
      const drone = this.drones[i];
      if (i < desiredCount) {
        if (!drone.active) {
          drone.active = true;
          drone.state = "orbit";
          drone.x = pose.x;
          drone.y = pose.y - cfg.ORBIT_RADIUS_PX;
          drone.prevX = drone.x;
          drone.prevY = drone.y;
          drone.muzzleMs = 0;
          drone.hitTargets.clear();
        }
        drone.damageMul = stats.damageMultiplier;
        drone.hitRadius = hitRadius;
        if (drone.obj.texture.key !== droneTexKey) drone.obj.setTexture(droneTexKey);
        drone.obj.clearTint();
        drone.obj.setPosition(drone.x, drone.y);
        drone.obj.setScale(scale);
        drone.obj.setVisible(visible);
      } else {
        drone.active = false;
        drone.state = "orbit";
        drone.hitTargets.clear();
        drone.obj.setVisible(false);
      }
    }
    this.activeDroneCount = desiredCount;
    if (this.isBusy()) {
      const nextMode: "normal" | "fusion" | "swarm" = stats.attrs.has("fusion")
        ? "fusion"
        : stats.attrs.has("swarm")
          ? "swarm"
          : "normal";
      if (nextMode !== this.burstMode) {
        this.burstIndex = 0;
        this.burstTotal = 0;
      } else if (nextMode !== "fusion") {
        this.burstTotal = Math.max(this.burstIndex, desiredCount);
      }
    }
  }

  fire(stats: ResolvedSkillStats): boolean {
    if (this.isBusy()) return false;
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    const pose = this.rt.player.getShipPose(this.shipPose);
    if (this.activeDroneCount === 0) this.onStatsChanged(stats);

    if (stats.attrs.has("swarm")) {
      const swarmRange = cfg.SWARM_RANGE_PX * stats.rangeMul;
      const count = collectNearestTargets(
        this.rt,
        pose.x,
        pose.y,
        this.targets,
        undefined,
        swarmRange
      );
      if (count === 0) return false;
      this.burstMode = "swarm";
      this.burstTotal = Math.max(1, this.activeDroneCount);
    } else if (stats.attrs.has("fusion")) {
      if (!this.drones[0].active) return false;
      this.burstMode = "fusion";
      this.burstTotal = cfg.FUSION_BASE_SHOTS + cfg.FUSION_SHOTS_PER_WINGMAN * stats.quantity;
    } else {
      this.burstMode = "normal";
      this.burstTotal = Math.max(1, this.activeDroneCount);
    }

    this.burstStats = stats;
    this.burstIndex = 0;
    this.burstTimerMs = this.burstMode === "fusion" ? cfg.FUSION_CHAIN_INTERVAL_MS : cfg.CHAIN_INTERVAL_MS;
    this.fireChainStep(stats, 0);
    this.burstIndex = 1;
    return true;
  }

  private fireChainStep(stats: ResolvedSkillStats, index: number): void {
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    const pose = this.rt.player.getShipPose(this.shipPose);

    if (this.burstMode === "swarm") {
      const drone = this.drones[index];
      if (!drone || !drone.active) return;
      const swarmRange = cfg.SWARM_RANGE_PX * stats.rangeMul;
      const count = collectNearestTargets(
        this.rt,
        pose.x,
        pose.y,
        this.targets,
        undefined,
        swarmRange
      );
      if (count === 0) return;

      // Bầy Đàn không cần quay về tàu: đang "return" hoặc "orbit" đều có thể lao tiếp ngay khi tới lượt.
      const tgt = this.targets[index % count];
      drone.state = "dash";
      drone.targetX = tgt.x;
      drone.targetY = tgt.y;
      drone.damageMul = stats.damageMultiplier;
      drone.hitRadius = cfg.SWARM_HIT_RADIUS * stats.sizeMul;
      drone.hitTargets.clear();
      this.rt.ctx.soundMgr.playSkillWingman("swarm");
      return;
    }

    const bulletSpeed = cfg.BULLET_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * stats.speedMul;
    const hitRadius = cfg.BULLET_HIT_RADIUS * stats.sizeMul;

    if (this.burstMode === "fusion") {
      const drone = this.drones[0];
      if (!drone.active) return;
      const coneRad = Phaser.Math.DegToRad(cfg.FUSION_CONE_DEG);
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * coneRad;
      drone.muzzleMs = 75;
      this.spawnBullet(
        drone.x,
        drone.y,
        angle,
        bulletSpeed,
        stats.sizeMul * 1.15,
        hitRadius * 1.15,
        stats.damageMultiplier,
        SKILL_WINGMAN_BULLET_FUSION_KEY
      );
      this.rt.ctx.soundMgr.playSkillWingman("fusion");
      return;
    }

    const drone = this.drones[index];
    if (!drone || !drone.active) return;
    const hasTarget = findNearestTarget(this.rt, drone.x, drone.y, this.tmpTarget);
    const angle = hasTarget
      ? Math.atan2(this.tmpTarget.y - drone.y, this.tmpTarget.x - drone.x)
      : -Math.PI / 2;
    drone.obj.setRotation(angle + Math.PI / 2);
    drone.muzzleMs = 95;
    this.spawnBullet(
      drone.x,
      drone.y,
      angle,
      bulletSpeed,
      stats.sizeMul,
      hitRadius,
      stats.damageMultiplier,
      this.isLegion ? SKILL_WINGMAN_BULLET_LEGION_KEY : SKILL_WINGMAN_BULLET_TEXTURE_KEY
    );
    this.rt.ctx.soundMgr.playSkillWingman("normal");
  }

  update(dtMs: number, stats?: ResolvedSkillStats): void {
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    if (this.isBusy()) {
      const activeStats = stats ?? this.burstStats;
      if (activeStats) {
        this.burstTimerMs -= dtMs;
        const interval = this.burstMode === "fusion" ? cfg.FUSION_CHAIN_INTERVAL_MS : cfg.CHAIN_INTERVAL_MS;
        while (this.burstIndex < this.burstTotal && this.burstTimerMs <= 0) {
          this.fireChainStep(activeStats, this.burstIndex);
          this.burstIndex++;
          this.burstTimerMs += interval;
        }
      }
    }

    const dtSec = dtMs / 1000;
    const pose = this.rt.player.getShipPose(this.shipPose);
    const w = this.rt.scene.scale.width;
    const h = this.rt.scene.scale.height;

    this.orbitPhase += cfg.ORBIT_ANGULAR_SPEED * dtSec;
    const speedScale = stats?.speedMul ?? 1;
    const fxColor = this.isFusion
      ? cfg.FUSION_COLOR
      : this.isSwarm
        ? cfg.SWARM_COLOR
        : cfg.LEGION_COLOR;
    let drawnFx = false;
    if (this.hasDrawnFx) this.fxGraphics.clear();

    for (let i = 0; i < this.activeDroneCount; i++) {
      const drone = this.drones[i];
      if (!drone.active) continue;
      drone.prevX = drone.x;
      drone.prevY = drone.y;
      if (drone.muzzleMs > 0) drone.muzzleMs = Math.max(0, drone.muzzleMs - dtMs);

      if (this.isFusion) {
        drone.homeX = pose.x;
        drone.homeY = pose.y - cfg.ORBIT_RADIUS_PX * 0.85;
      } else {
        const theta = this.orbitPhase + (Math.PI * 2 * i) / this.activeDroneCount;
        drone.homeX = pose.x + Math.cos(theta) * cfg.ORBIT_RADIUS_PX;
        drone.homeY = pose.y + Math.sin(theta) * cfg.ORBIT_RADIUS_PX;
      }

      if (drone.state === "orbit") {
        drone.x += (drone.homeX - drone.x) * Math.min(1, 14 * dtSec);
        drone.y += (drone.homeY - drone.y) * Math.min(1, 14 * dtSec);
        if (this.isFusion) {
          drone.obj.setRotation(0);
        } else if (findNearestTarget(this.rt, drone.x, drone.y, this.tmpTarget)) {
          const aim = Math.atan2(this.tmpTarget.y - drone.y, this.tmpTarget.x - drone.x);
          drone.obj.setRotation(aim + Math.PI / 2);
        } else {
          drone.obj.setRotation(0);
        }
      } else if (drone.state === "dash") {
        const dx = drone.targetX - drone.x;
        const dy = drone.targetY - drone.y;
        const dist = Math.hypot(dx, dy);
        const step = cfg.SWARM_DASH_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * speedScale * dtSec;
        if (dist <= step || dist < 12) {
          drone.x = drone.targetX;
          drone.y = drone.targetY;
          this.checkSwarmHits(drone);
          drone.state = "return";
        } else {
          const angle = Math.atan2(dy, dx);
          drone.x += Math.cos(angle) * step;
          drone.y += Math.sin(angle) * step;
          drone.obj.setRotation(angle + Math.PI / 2);
          this.checkSwarmHits(drone);
        }
      } else {
        const dx = drone.homeX - drone.x;
        const dy = drone.homeY - drone.y;
        const dist = Math.hypot(dx, dy);
        const step = cfg.SWARM_RETURN_SPEED * GAME_CONFIG.PHYSICS.FPS_SCALE * speedScale * dtSec;
        if (dist <= step || dist < 10) {
          drone.x = drone.homeX;
          drone.y = drone.homeY;
          drone.state = "orbit";
          drone.hitTargets.clear();
        } else {
          const angle = Math.atan2(dy, dx);
          drone.x += Math.cos(angle) * step;
          drone.y += Math.sin(angle) * step;
          drone.obj.setRotation(angle + Math.PI / 2);
        }
      }

      drone.obj.setPosition(drone.x, drone.y);

      const moveDx = drone.x - drone.prevX;
      const moveDy = drone.y - drone.prevY;
      const moveLen = Math.hypot(moveDx, moveDy);
      if (drone.state === "dash" || drone.state === "return") {
        if (moveLen > 0.5) {
          const tail = drone.state === "dash" ? 28 : 16;
          const nx = moveDx / moveLen;
          const ny = moveDy / moveLen;
          this.fxGraphics.lineStyle(5, fxColor, drone.state === "dash" ? 0.55 : 0.28);
          this.fxGraphics.lineBetween(drone.x, drone.y, drone.x - nx * tail, drone.y - ny * tail);
          this.fxGraphics.lineStyle(2, 0xffffff, drone.state === "dash" ? 0.75 : 0.35);
          this.fxGraphics.lineBetween(
            drone.x,
            drone.y,
            drone.x - nx * tail * 0.55,
            drone.y - ny * tail * 0.55
          );
          drawnFx = true;
        }
      } else {
        // Phản lực nhẹ phía sau trợ thủ & vòng hào quang Hợp Thể
        const rot = drone.obj.rotation - Math.PI / 2;
        const bx = drone.x - Math.cos(rot) * 11 * drone.obj.scaleX;
        const by = drone.y - Math.sin(rot) * 11 * drone.obj.scaleY;
        this.fxGraphics.fillStyle(fxColor, 0.34);
        this.fxGraphics.fillCircle(bx, by, 4 * drone.obj.scaleX);
        if (this.isFusion) {
          const auraPulse = 0.22 + 0.14 * Math.sin(this.rt.ctx.simTime * 0.014);
          this.fxGraphics.lineStyle(2, cfg.FUSION_COLOR, auraPulse);
          this.fxGraphics.strokeCircle(drone.x, drone.y, 20 * drone.obj.scaleX);
        }
        drawnFx = true;
      }

      if (drone.muzzleMs > 0) {
        const rot = drone.obj.rotation - Math.PI / 2;
        const mx = drone.x + Math.cos(rot) * 13 * drone.obj.scaleX;
        const my = drone.y + Math.sin(rot) * 13 * drone.obj.scaleY;
        const mAlpha = drone.muzzleMs / 95;
        this.fxGraphics.fillStyle(fxColor, 0.55 * mAlpha);
        this.fxGraphics.fillCircle(mx, my, 8 * drone.obj.scaleX);
        this.fxGraphics.fillStyle(0xffffff, 0.9 * mAlpha);
        this.fxGraphics.fillCircle(mx, my, 3.5 * drone.obj.scaleX);
        drawnFx = true;
      }
    }
    this.hasDrawnFx = drawnFx;

    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dtSec;
      bullet.y += bullet.vy * dtSec;

      if (bullet.x < -50 || bullet.x > w + 50 || bullet.y < -50 || bullet.y > h + 50) {
        bullet.active = false;
        bullet.obj.setVisible(false);
        continue;
      }

      bullet.obj.setPosition(bullet.x, bullet.y);
      if (findFirstCircleHit(this.rt, bullet.x, bullet.y, bullet.hitRadius, this.tmpTarget)) {
        const bx = bullet.x;
        const by = bullet.y;
        const damageMul = bullet.damageMul;
        bullet.active = false;
        bullet.obj.setVisible(false);
        dealDamageToTarget(this.rt, this.tmpTarget, damageMul, bx, by);
      }
    }
  }

  private checkSwarmHits(drone: DroneSlot): void {
    const cfg = GAME_CONFIG.SKILLS.WINGMAN;
    const children = this.rt.enemies.group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || drone.hitTargets.has(enemy)) continue;
      if (!isCircleHittingEnemy(enemy, drone.x, drone.y, drone.hitRadius)) continue;
      drone.hitTargets.add(enemy);
      this.rt.effects.spawnSkillBlast(
        drone.x,
        drone.y,
        cfg.SWARM_SLASH_RING_PX,
        cfg.SWARM_COLOR,
        cfg.SWARM_SLASH_RING_MS,
        0
      );
      this.rt.damage.hitEnemy(enemy, drone.damageMul, drone.x, drone.y);
    }

    if (isBossFightable(this.rt.ctx)) {
      const boss = this.rt.ctx.bossSprite;
      if (!drone.hitTargets.has(boss) && isCircleHittingBoss(boss, drone.x, drone.y, drone.hitRadius)) {
        drone.hitTargets.add(boss);
        this.rt.effects.spawnSkillBlast(
          drone.x,
          drone.y,
          cfg.SWARM_SLASH_RING_PX,
          cfg.SWARM_COLOR,
          cfg.SWARM_SLASH_RING_MS,
          0
        );
        this.rt.damage.hitBoss(drone.damageMul, drone.x, drone.y);
      }
    }
  }

  private spawnBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    scale: number,
    hitRadius: number,
    damageMul: number,
    textureKey: string
  ): void {
    let slot: WingmanBulletSlot | undefined;
    for (const candidate of this.bullets) {
      if (!candidate.active) {
        slot = candidate;
        break;
      }
    }
    if (!slot) return;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.hitRadius = hitRadius;
    slot.damageMul = damageMul;

    if (slot.obj.texture.key !== textureKey) slot.obj.setTexture(textureKey);
    slot.obj.clearTint();
    slot.obj.setPosition(x, y);
    slot.obj.setScale(scale);
    slot.obj.setRotation(angle + Math.PI / 2);
    slot.obj.setVisible(true);
  }
}
