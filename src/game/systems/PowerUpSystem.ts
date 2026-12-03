import type Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { EnemyTier, PowerUpKind } from "../../types";
import { powerUpTextureKey } from "../textures";
import type { GameContext } from "./GameContext";

export interface PowerUpCallbacks {
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onPickup: () => void;
  onBuffStatsChanged: () => void;
}

interface PowerUpSlot {
  image: Phaser.GameObjects.Image;
  active: boolean;
  kind: PowerUpKind;
  ageMs: number;
}

const POWERUP_KINDS: readonly PowerUpKind[] = ["heal", "atkBoost", "invincible"];

// GĐ6 (§8.3): 3 power-up mới hiếm hơn hẳn hạt EXP (Hồi máu +30 HP, Tăng tấn công +40% Atk & -15% CD 10s, Bất tử 10s).
// Pool cố định, không cấp phát trong update(), mọi thời lượng chạy theo ctx.simTime.
export class PowerUpSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly callbacks: PowerUpCallbacks;
  private readonly slots: PowerUpSlot[] = [];
  private activeCount = 0;

  constructor(scene: Phaser.Scene, ctx: GameContext, callbacks: PowerUpCallbacks) {
    this.scene = scene;
    this.ctx = ctx;
    this.callbacks = callbacks;

    for (let i = 0; i < GAME_CONFIG.POWERUPS.MAX_ACTIVE; i++) {
      const image = scene.add
        .image(0, 0, powerUpTextureKey("heal"))
        .setDepth(6)
        .setVisible(false);
      this.slots.push({
        image,
        active: false,
        kind: "heal",
        ageMs: 0
      });
    }
  }

  reset(): void {
    for (const slot of this.slots) {
      slot.active = false;
      slot.image.setVisible(false);
    }
    this.activeCount = 0;
    this.ctx.atkBoostUntil = 0;
    this.ctx.powerupInvincibleUntil = 0;
    this.ctx.stats.setAtkBoostActive(false);
  }

  maybeSpawnDrop(tier: EnemyTier, x: number, y: number): void {
    const chance = GAME_CONFIG.POWERUPS.DROP_CHANCE[tier];
    if (chance <= 0 || Math.random() >= chance) return;
    if (this.activeCount >= GAME_CONFIG.POWERUPS.MAX_ACTIVE) return;

    const slot = this.findFreeSlot();
    if (!slot) return;

    const kind = POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
    slot.active = true;
    slot.kind = kind;
    slot.ageMs = 0;
    slot.image
      .setTexture(powerUpTextureKey(kind))
      .setPosition(x, y)
      .setScale(1)
      .setAlpha(1)
      .setVisible(true);
    this.activeCount++;
  }

  update(playerX: number, playerY: number, dtMs: number): void {
    const c = this.ctx;

    // Kiểm tra hết hạn buff Tăng tấn công theo ctx.simTime
    const boostActive = c.simTime < c.atkBoostUntil;
    if (c.stats.setAtkBoostActive(boostActive)) {
      this.callbacks.onBuffStatsChanged();
    }

    if (this.activeCount === 0) return;

    const cfg = GAME_CONFIG.POWERUPS;
    const dtSec = dtMs / 1000;
    const pickupRadiusSq = cfg.PICKUP_RADIUS * cfg.PICKUP_RADIUS;
    const magnetRadiusSq = cfg.MAGNET_RADIUS * cfg.MAGNET_RADIUS;
    const maxY = this.scene.scale.height + 40;

    for (const slot of this.slots) {
      if (!slot.active) continue;
      const img = slot.image;
      slot.ageMs += dtMs;

      const dx = playerX - img.x;
      const dy = playerY - img.y;
      const distSq = dx * dx + dy * dy;

      if (distSq <= pickupRadiusSq) {
        this.collect(slot);
        continue;
      }

      if (distSq <= magnetRadiusSq && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const step = cfg.MAGNET_SPEED * dtSec;
        img.x += (dx / dist) * step;
        img.y += (dy / dist) * step;
      } else {
        img.y += cfg.FALL_SPEED * dtSec;
      }

      const pulse = 1 + 0.08 * Math.sin(slot.ageMs * 0.008);
      img.setScale(pulse);

      if (img.y > maxY) {
        slot.active = false;
        img.setVisible(false);
        this.activeCount--;
      }
    }
  }

  private findFreeSlot(): PowerUpSlot | null {
    for (const slot of this.slots) {
      if (!slot.active) return slot;
    }
    return null;
  }

  private collect(slot: PowerUpSlot): void {
    const c = this.ctx;
    const cfg = GAME_CONFIG.POWERUPS;
    const px = slot.image.x;
    const py = slot.image.y;

    slot.active = false;
    slot.image.setVisible(false);
    this.activeCount--;

    if (slot.kind === "heal") {
      const before = c.playerHp;
      c.playerHp = Math.min(c.playerMaxHp, c.playerHp + cfg.HEAL_AMOUNT);
      const gained = c.playerHp - before;
      this.callbacks.onFloatingText(
        px,
        py - 16,
        gained > 0 ? `+${gained} HP` : "HP ĐẦY",
        "#4ade80"
      );
    } else if (slot.kind === "atkBoost") {
      c.atkBoostUntil = Math.max(c.atkBoostUntil, c.simTime + cfg.ATK_BOOST_MS);
      if (c.stats.setAtkBoostActive(true)) {
        this.callbacks.onBuffStatsChanged();
      }
      this.callbacks.onFloatingText(px, py - 16, "ATK +40% • CD -15% (10s)", "#fb923c");
    } else {
      c.powerupInvincibleUntil = Math.max(
        c.powerupInvincibleUntil,
        c.simTime + cfg.INVINCIBLE_MS
      );
      this.callbacks.onFloatingText(px, py - 16, "BẤT TỬ 10s", "#38bdf8");
    }

    c.ui.achievements.notify("powerup");
    c.soundMgr.playPowerUp(slot.kind);
    this.callbacks.onPickup();
  }
}
