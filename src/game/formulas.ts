import { GAME_CONFIG } from "../config";
import type { EnemyType } from "../types";

export function calculateBossMaxHp(bossCount: number): number {
  const rawHp =
    GAME_CONFIG.BOSS.BASE_HP + (bossCount - 1) * GAME_CONFIG.BOSS.HP_PER_APPEARANCE;
  return Math.max(GAME_CONFIG.BOSS.MIN_HP, Math.round(rawHp));
}

export function calculateEnemyStats(type: EnemyType): {
  width: number;
  height: number;
  speedY: number;
  hp: number;
} {
  const spec = type === "zigzag" ? GAME_CONFIG.ENEMY.ZIGZAG : GAME_CONFIG.ENEMY.BASIC;
  return {
    width: spec.WIDTH,
    height: spec.HEIGHT,
    speedY: spec.SPEED_Y,
    hp: spec.HP
  };
}
