import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { EnemyTier, ExpOrbSize } from "../../types";
import { expOrbTextureKey } from "../textures";
import type { GameContext } from "./GameContext";

export interface ExpOrbCallbacks {
  // Một hạt được nhặt: `amount` là EXP gốc của hạt (chưa nhân % hiệu suất EXP).
  onCollect: (amount: number) => void;
  // Có ít nhất một hạt được nhặt trong khung hình này (micro-pulse viền tàu); gọi tối đa một lần mỗi khung.
  onPickup: () => void;
}

interface OrbSlot {
  image: Phaser.GameObjects.Image;
  active: boolean;
  size: ExpOrbSize;
  value: number;
  vx: number;
  vy: number;
  // Thời gian đã bay (ms): dưới SCATTER_MS là nhịp 1 (văng giảm tốc), sau đó là nhịp 2 (cong vào tàu, tăng tốc).
  ageMs: number;
  // Số hạt đã gộp vào hạt này khi vượt MAX_ACTIVE (hạt phóng to dần).
  merged: number;
}

const ORB_SIZES: readonly ExpOrbSize[] = ["small", "medium", "large"];

// GĐ4 (§8.1): hạt EXP. Pool cố định MAX_ACTIVE ảnh, không dùng physics body; nhặt bằng khoảng cách tới tàu.
// Vượt MAX_ACTIVE thì EXP mới cộng dồn vào hạt gần nhất. Mọi chuyển động chạy theo `dtMs` của vòng update
// (chỉ gọi khi đang chơi), nên lúc dừng game (tạm dừng, chọn thẻ) toàn bộ hạt đứng yên.
export class ExpOrbSystem {
  private readonly ctx: GameContext;
  private readonly callbacks: ExpOrbCallbacks;
  private readonly slots: OrbSlot[] = [];
  // Một Graphics bền vẽ lại vệt đuôi mỗi khung (chỉ cho hạt đang ở nhịp 2).
  private readonly trail: Phaser.GameObjects.Graphics;
  private activeCount = 0;
  private chain = 0;
  private lastPickupAt = Number.NEGATIVE_INFINITY;

  constructor(scene: Phaser.Scene, ctx: GameContext, callbacks: ExpOrbCallbacks) {
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.trail = scene.add.graphics().setDepth(2.95).setBlendMode("ADD");
    for (let i = 0; i < GAME_CONFIG.EXP_ORBS.MAX_ACTIVE; i++) {
      const image = scene.add
        .image(0, 0, expOrbTextureKey("small"))
        .setDepth(3)
        .setBlendMode("ADD")
        .setAlpha(GAME_CONFIG.EXP_ORBS.ORB_ALPHA)
        .setVisible(false);
      this.slots.push({
        image,
        active: false,
        size: "small",
        value: 0,
        vx: 0,
        vy: 0,
        ageMs: 0,
        merged: 0
      });
    }
  }

  reset(): void {
    for (const slot of this.slots) {
      slot.active = false;
      slot.image.setVisible(false);
    }
    this.activeCount = 0;
    this.chain = 0;
    this.lastPickupAt = Number.NEGATIVE_INFINITY;
    this.trail.clear();
  }

  // Rơi các hạt của bậc quái `tier` tại (x, y) (số lượng theo EXP_ORBS.DROPS).
  spawnDrops(tier: EnemyTier, x: number, y: number): void {
    const drops = GAME_CONFIG.EXP_ORBS.DROPS[tier];
    for (const size of ORB_SIZES) {
      for (let i = 0; i < drops[size]; i++) this.spawn(size, x, y);
    }
  }

  update(playerX: number, playerY: number, dtMs: number): void {
    if (this.activeCount === 0) return;
    const cfg = GAME_CONFIG.EXP_ORBS;
    const dtSec = dtMs / 1000;
    const scatterKeep = Math.exp(-cfg.SCATTER_DRAG * dtSec);
    const steer = 1 - Math.exp(-cfg.MAGNET_STEER_RATE * dtSec);
    const pickupRadius = GAME_CONFIG.PLAYER.EXP_PICKUP_RADIUS;
    const pickupRadiusSq = pickupRadius * pickupRadius;
    let picked = false;
    this.trail.clear();

    for (const slot of this.slots) {
      if (!slot.active) continue;
      const img = slot.image;
      slot.ageMs += dtMs;

      const dx = playerX - img.x;
      const dy = playerY - img.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= pickupRadiusSq) {
        this.collect(slot);
        picked = true;
        continue;
      }

      const magnet = slot.ageMs >= cfg.SCATTER_MS;
      let speed = 0;
      if (!magnet) {
        // Nhịp 1: văng ngẫu nhiên rồi giảm tốc theo hàm mũ.
        slot.vx *= scatterKeep;
        slot.vy *= scatterKeep;
      } else {
        // Nhịp 2: tăng tốc về phía tàu và bẻ hướng dần, nên quỹ đạo cong vào tàu thay vì quay vòng quanh.
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        slot.vx += nx * cfg.MAGNET_ACCEL * dtSec;
        slot.vy += ny * cfg.MAGNET_ACCEL * dtSec;
        speed = Math.hypot(slot.vx, slot.vy);
        if (speed > cfg.MAGNET_MAX_SPEED) {
          const k = cfg.MAGNET_MAX_SPEED / speed;
          slot.vx *= k;
          slot.vy *= k;
          speed = cfg.MAGNET_MAX_SPEED;
        }
        slot.vx += (nx * speed - slot.vx) * steer;
        slot.vy += (ny * speed - slot.vy) * steer;
      }

      img.x += slot.vx * dtSec;
      img.y += slot.vy * dtSec;
      if (magnet && speed > 0.001) this.drawTrail(slot, speed);
    }

    if (picked) {
      this.ctx.soundMgr.playExpPickup(this.chain);
      this.callbacks.onPickup();
    }
  }

  private spawn(size: ExpOrbSize, x: number, y: number): void {
    const cfg = GAME_CONFIG.EXP_ORBS;
    const value = cfg.VALUES[size];
    const slot = this.activeCount < cfg.MAX_ACTIVE ? this.findFreeSlot() : null;
    if (!slot) {
      this.mergeIntoNearest(x, y, value);
      return;
    }

    const angle = Math.random() * Math.PI * 2;
    const speed =
      cfg.SCATTER_SPEED_MIN + Math.random() * (cfg.SCATTER_SPEED_MAX - cfg.SCATTER_SPEED_MIN);
    slot.active = true;
    slot.size = size;
    slot.value = value;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.ageMs = 0;
    slot.merged = 0;
    slot.image
      .setTexture(expOrbTextureKey(size))
      .setPosition(x, y)
      .setScale(1)
      .setAlpha(cfg.ORB_ALPHA)
      .setVisible(true);
    this.activeCount++;
  }

  private findFreeSlot(): OrbSlot | null {
    for (const slot of this.slots) {
      if (!slot.active) return slot;
    }
    return null;
  }

  // Hết chỗ: cộng EXP vào hạt đang sống gần (x, y) nhất; hạt đó phóng to thêm một chút (có trần).
  private mergeIntoNearest(x: number, y: number, value: number): void {
    const cfg = GAME_CONFIG.EXP_ORBS;
    let nearest: OrbSlot | null = null;
    let nearestDistSq = Number.POSITIVE_INFINITY;
    for (const slot of this.slots) {
      if (!slot.active) continue;
      const dx = slot.image.x - x;
      const dy = slot.image.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq < nearestDistSq) {
        nearestDistSq = distSq;
        nearest = slot;
      }
    }
    if (!nearest) return;
    nearest.value += value;
    nearest.merged++;
    nearest.image.setScale(Math.min(cfg.MERGE_SCALE_MAX, 1 + nearest.merged * cfg.MERGE_SCALE_STEP));
  }

  private collect(slot: OrbSlot): void {
    const cfg = GAME_CONFIG.EXP_ORBS;
    slot.active = false;
    slot.image.setVisible(false);
    this.activeCount--;

    // Chuỗi nhặt liên tiếp trong cửa sổ ngắn: cao độ âm "tink" tăng theo chuỗi (có trần).
    const now = this.ctx.simTime;
    this.chain =
      now - this.lastPickupAt <= cfg.PICKUP_CHAIN_WINDOW_MS
        ? Math.min(cfg.PICKUP_CHAIN_MAX, this.chain + 1)
        : 0;
    this.lastPickupAt = now;
    this.callbacks.onCollect(slot.value);
  }

  // Vệt đuôi mờ ngắn phía sau hạt, dài và đậm hơn khi hạt bay nhanh.
  private drawTrail(slot: OrbSlot, speed: number): void {
    const cfg = GAME_CONFIG.EXP_ORBS;
    const ratio = Math.min(1, speed / cfg.MAGNET_MAX_SPEED);
    const scale = (cfg.TRAIL_LEN * (0.35 + 0.65 * ratio)) / speed;
    const x = slot.image.x;
    const y = slot.image.y;
    this.trail.lineStyle(
      cfg.TRAIL_WIDTH_PX,
      cfg.TRAIL_COLORS[slot.size],
      cfg.TRAIL_ALPHA_BASE + cfg.TRAIL_ALPHA_SPEED * ratio
    );
    this.trail.lineBetween(x, y, x - slot.vx * scale, y - slot.vy * scale);
  }
}
