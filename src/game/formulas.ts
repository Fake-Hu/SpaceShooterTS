import { GAME_CONFIG } from "../config";
import type { DifficultyConfig, EnemyType, ShipModel } from "../types";

export function calculateWaveFromScore(score: number): number {
  return Math.floor(score / GAME_CONFIG.ENEMY.SCORE_PER_WAVE) + 1;
}

export function calculatePlayerMaxHp(difficulty: DifficultyConfig, ship: ShipModel): number {
  return Math.max(1, difficulty.playerMaxHp + ship.hpBonus);
}

export function calculateBossMaxHp(bossCount: number, bossHpMul: number): number {
  const rawHp =
    GAME_CONFIG.BOSS.BASE_HP + (bossCount - 1) * GAME_CONFIG.BOSS.HP_PER_APPEARANCE;
  return Math.max(GAME_CONFIG.BOSS.MIN_HP, Math.round(rawHp * bossHpMul));
}

export function calculateEnemyStats(
  type: EnemyType,
  wave: number,
  difficulty: DifficultyConfig
): { width: number; height: number; speedY: number; hp: number; scoreValue: number } {
  const spec = type === "zigzag" ? GAME_CONFIG.ENEMY.ZIGZAG : GAME_CONFIG.ENEMY.BASIC;
  const waveBonus = Math.min(
    GAME_CONFIG.ENEMY.WAVE_SPEED_BONUS_MAX,
    (wave - 1) * GAME_CONFIG.ENEMY.WAVE_SPEED_BONUS_PER_WAVE
  );
  const speedY = (spec.SPEED_Y + waveBonus) * difficulty.enemySpeedMul;
  const hp = Math.max(1, Math.round(spec.HP * difficulty.enemyHpMul));
  const scoreValue = Math.max(5, Math.round(spec.SCORE * difficulty.scoreMul));
  return {
    width: spec.WIDTH,
    height: spec.HEIGHT,
    speedY,
    hp,
    scoreValue
  };
}
