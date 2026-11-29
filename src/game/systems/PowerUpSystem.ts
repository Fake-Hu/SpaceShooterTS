import Phaser from "phaser";
import { GAME_CONFIG } from "../../config";
import type { PowerUpType } from "../../types";
import type { GameContext, PowerUpData } from "./GameContext";

export interface PowerUpCallbacks {
  onFloatingText: (x: number, y: number, text: string, color: string) => void;
  onWeaponTextureUpdate: (weaponLevel: number) => void;
}

export class PowerUpSystem {
  private readonly scene: Phaser.Scene;
  private readonly ctx: GameContext;
  private readonly callbacks: PowerUpCallbacks;
  readonly group: Phaser.Physics.Arcade.Group;

  constructor(scene: Phaser.Scene, ctx: GameContext, callbacks: PowerUpCallbacks) {
    this.scene = scene;
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.group = scene.physics.add.group();
  }

  reset(): void {
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active) s.disableBody(true, true);
    }
  }

  update(dtFactor: number): void {
    for (const child of this.group.getChildren()) {
      const item = child as Phaser.Physics.Arcade.Sprite;
      if (!item.active) continue;
      const data = item.getData("powerup") as PowerUpData | undefined;
      if (!data) continue;
      data.pulse += 0.1 * dtFactor;
      item.setScale(1 + Math.sin(data.pulse) * 0.08);
    }
  }

  cleanupOffscreen(height: number): void {
    for (const child of this.group.getChildren()) {
      const s = child as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.y > height + 30) {
        s.disableBody(true, true);
      }
    }
  }

  maybeDrop(x: number, y: number): void {
    if (Math.random() > GAME_CONFIG.POWERUP.DROP_CHANCE) return;
    const roll = Math.random();
    let type: PowerUpType = "weapon";
    if (this.ctx.playerHp < this.ctx.playerMaxHp) {
      if (roll < 0.34) type = "heal";
      else if (roll < 0.67) type = "weapon";
      else type = "shield";
    } else {
      if (roll < 0.1) type = "heal";
      else if (roll < 0.55) type = "weapon";
      else type = "shield";
    }
    this.spawn(x, y, type);
  }

  spawn(x: number, y: number, type: PowerUpType): void {
    const half = GAME_CONFIG.POWERUP.SIZE / 2;
    const clampedX = Phaser.Math.Clamp(x, 14 + half, this.scene.scale.width - 14 - half);
    const key = `powerup_${type}`;
    const item = this.group.get(clampedX, y, key) as Phaser.Physics.Arcade.Sprite | null;
    if (!item) return;

    item.setTexture(key);
    item.setScale(1);
    item.enableBody(true, clampedX, y, true, true);
    item.setDepth(4);
    const body = item.body as Phaser.Physics.Arcade.Body;
    body.setSize(GAME_CONFIG.POWERUP.SIZE, GAME_CONFIG.POWERUP.SIZE, true);
    body.setVelocity(0, GAME_CONFIG.POWERUP.SPEED_Y * GAME_CONFIG.PHYSICS.FPS_SCALE);
    item.setData("powerup", { type, pulse: 0 } satisfies PowerUpData);
  }

  collect(item: Phaser.Physics.Arcade.Sprite): void {
    const c = this.ctx;
    if (!item.active || c.gameState !== "playing") return;
    const data = item.getData("powerup") as PowerUpData | undefined;
    if (!data) return;

    const ix = item.x;
    const iy = item.y;
    item.disableBody(true, true);

    c.soundMgr.playPowerUp(data.type);
    c.ui.achievements.notify("powerup");

    if (data.type === "heal") {
      const before = c.playerHp;
      c.playerHp = Math.min(c.playerMaxHp, c.playerHp + 1);
      this.callbacks.onFloatingText(ix, iy, c.playerHp > before ? "+1 MÁU" : "ĐẦY MÁU", "#4ade80");
    } else if (data.type === "weapon") {
      c.weaponLevel = Math.min(3, c.weaponLevel + 1);
      c.weaponBoostUntil = c.simTime + GAME_CONFIG.POWERUP.WEAPON_DURATION_MS;
      this.callbacks.onWeaponTextureUpdate(c.weaponLevel);
      this.callbacks.onFloatingText(ix, iy, `ĐẠN ${c.weaponLevel} TIA`, "#facc15");
    } else if (data.type === "shield") {
      c.shieldUntil = c.simTime + GAME_CONFIG.POWERUP.SHIELD_DURATION_MS;
      this.callbacks.onFloatingText(ix, iy, "KHIÊN BẢO VỆ", "#22d3ee");
    }
  }
}
