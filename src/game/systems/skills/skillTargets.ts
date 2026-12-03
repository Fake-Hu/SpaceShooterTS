import type Phaser from "phaser";
import { GAME_CONFIG } from "../../../config";
import type { EnemyData, GameContext } from "../GameContext";
import type { SkillRuntime } from "./types";

export interface TargetRef {
  kind: "enemy" | "boss";
  sprite: Phaser.Physics.Arcade.Sprite;
  x: number;
  y: number;
  distSq: number;
}

const MAX_TARGET_BUFFER = 96;

// Tạo bộ đệm dùng lại cho truy vấn mục tiêu (không cấp phát mảng mới trong update).
export function createTargetBuffer(): TargetRef[] {
  const buf: TargetRef[] = [];
  for (let i = 0; i < MAX_TARGET_BUFFER; i++) {
    buf.push({
      kind: "enemy",
      sprite: null as unknown as Phaser.Physics.Arcade.Sprite,
      x: 0,
      y: 0,
      distSq: 0
    });
  }
  return buf;
}

export function isBossFightable(
  ctx: GameContext
): ctx is GameContext & { bossSprite: Phaser.Physics.Arcade.Sprite } {
  return Boolean(
    ctx.bossSprite &&
      ctx.bossData &&
      ctx.bossSprite.active &&
      ctx.bossData.state === "fighting"
  );
}

export function getEnemyHitRadius(enemy: Phaser.Physics.Arcade.Sprite): number {
  const data = enemy.getData("enemy") as EnemyData | undefined;
  if (!data) return 24;
  const size = GAME_CONFIG.ENEMY.SIZE[data.shape];
  return (size.WIDTH + size.HEIGHT) / 4 - 3;
}

function getBossHalfWidth(): number {
  return (GAME_CONFIG.BOSS.WIDTH - 12) / 2;
}

function getBossHalfHeight(): number {
  return (GAME_CONFIG.BOSS.HEIGHT - 12) / 2;
}

export function isCircleHittingBoss(
  boss: Phaser.Physics.Arcade.Sprite,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const hw = getBossHalfWidth();
  const hh = getBossHalfHeight();
  const nearX = Math.max(boss.x - hw, Math.min(cx, boss.x + hw));
  const nearY = Math.max(boss.y - hh, Math.min(cy, boss.y + hh));
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy <= radius * radius;
}

export function isCircleHittingEnemy(
  enemy: Phaser.Physics.Arcade.Sprite,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const r = radius + getEnemyHitRadius(enemy);
  const dx = enemy.x - cx;
  const dy = enemy.y - cy;
  return dx * dx + dy * dy <= r * r;
}

export function distSqPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
  const projX = ax + t * abx;
  const projY = ay + t * aby;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

// Kiểm tra đoạn (ax,ay)->(bx,by) mở rộng bán kính `halfW` có chạm hitbox Boss không (slab test).
export function isSegmentHittingBoss(
  boss: Phaser.Physics.Arcade.Sprite,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  halfW: number
): boolean {
  const minX = boss.x - getBossHalfWidth() - halfW;
  const maxX = boss.x + getBossHalfWidth() + halfW;
  const minY = boss.y - getBossHalfHeight() - halfW;
  const maxY = boss.y + getBossHalfHeight() + halfW;

  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const inv = 1 / dx;
    let tNear = (minX - ax) * inv;
    let tFar = (maxX - ax) * inv;
    if (tNear > tFar) {
      const tmp = tNear;
      tNear = tFar;
      tFar = tmp;
    }
    t0 = Math.max(t0, tNear);
    t1 = Math.min(t1, tFar);
    if (t0 > t1) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (ay < minY || ay > maxY) return false;
  } else {
    const inv = 1 / dy;
    let tNear = (minY - ay) * inv;
    let tFar = (maxY - ay) * inv;
    if (tNear > tFar) {
      const tmp = tNear;
      tNear = tFar;
      tFar = tmp;
    }
    t0 = Math.max(t0, tNear);
    t1 = Math.min(t1, tFar);
    if (t0 > t1) return false;
  }

  return true;
}

function angleDiff(a: number, b: number): number {
  const twoPi = Math.PI * 2;
  let diff = (a - b) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  else if (diff < -Math.PI) diff += twoPi;
  return Math.abs(diff);
}

// Tìm các mục tiêu đang sống trong màn hình nằm trong hình nón góc `centerAngle` ± `coneRad / 2`.
export function collectNearestTargetsInCone(
  rt: SkillRuntime,
  x: number,
  y: number,
  out: TargetRef[],
  centerAngle: number,
  coneRad: number,
  exclude?: ReadonlySet<object>,
  maxRangePx = Number.POSITIVE_INFINITY
): number {
  let count = 0;
  const maxRangeSq = Number.isFinite(maxRangePx) ? maxRangePx * maxRangePx : Number.POSITIVE_INFINITY;
  const halfCone = coneRad / 2;
  const w = rt.scene.scale.width;
  const h = rt.scene.scale.height;

  const children = rt.enemies.group.getChildren();
  for (let i = 0; i < children.length && count < out.length; i++) {
    const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active) continue;
    if (exclude?.has(enemy)) continue;
    if (enemy.x < -40 || enemy.x > w + 40 || enemy.y < -40 || enemy.y > h + 40) continue;
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const distSq = dx * dx + dy * dy;
    if (distSq > maxRangeSq) continue;
    if (angleDiff(Math.atan2(dy, dx), centerAngle) > halfCone) continue;
    const slot = out[count++];
    slot.kind = "enemy";
    slot.sprite = enemy;
    slot.x = enemy.x;
    slot.y = enemy.y;
    slot.distSq = distSq;
  }

  if (count < out.length && isBossFightable(rt.ctx)) {
    const boss = rt.ctx.bossSprite;
    if (!exclude?.has(boss)) {
      const dx = boss.x - x;
      const dy = boss.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= maxRangeSq) {
        if (angleDiff(Math.atan2(dy, dx), centerAngle) <= halfCone) {
          const slot = out[count++];
          slot.kind = "boss";
          slot.sprite = boss;
          slot.x = boss.x;
          slot.y = boss.y;
          slot.distSq = distSq;
        }
      }
    }
  }

  // Insertion sort tại chỗ trên `count` phần tử đầu (số lượng thực tế ~1-25, không cấp phát mới).
  for (let i = 1; i < count; i++) {
    const keyKind = out[i].kind;
    const keySprite = out[i].sprite;
    const keyX = out[i].x;
    const keyY = out[i].y;
    const keyDistSq = out[i].distSq;
    let j = i - 1;
    while (j >= 0 && out[j].distSq > keyDistSq) {
      out[j + 1].kind = out[j].kind;
      out[j + 1].sprite = out[j].sprite;
      out[j + 1].x = out[j].x;
      out[j + 1].y = out[j].y;
      out[j + 1].distSq = out[j].distSq;
      j--;
    }
    out[j + 1].kind = keyKind;
    out[j + 1].sprite = keySprite;
    out[j + 1].x = keyX;
    out[j + 1].y = keyY;
    out[j + 1].distSq = keyDistSq;
  }

  return count;
}

// Tìm các mục tiêu đang sống trong màn hình (tối đa `out.length`), sắp xếp tăng dần theo khoảng cách tới (x, y).
export function collectNearestTargets(
  rt: SkillRuntime,
  x: number,
  y: number,
  out: TargetRef[],
  exclude?: ReadonlySet<object>,
  maxRangePx = Number.POSITIVE_INFINITY
): number {
  return collectNearestTargetsInCone(rt, x, y, out, 0, Math.PI * 2, exclude, maxRangePx);
}

export function findNearestTarget(
  rt: SkillRuntime,
  x: number,
  y: number,
  out: TargetRef,
  exclude?: ReadonlySet<object>,
  maxRangePx = Number.POSITIVE_INFINITY
): boolean {
  let bestDistSq = Number.isFinite(maxRangePx) ? maxRangePx * maxRangePx : Number.POSITIVE_INFINITY;
  let found = false;
  const w = rt.scene.scale.width;
  const h = rt.scene.scale.height;

  const children = rt.enemies.group.getChildren();
  for (let i = 0; i < children.length; i++) {
    const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active) continue;
    if (exclude?.has(enemy)) continue;
    if (enemy.x < -40 || enemy.x > w + 40 || enemy.y < -40 || enemy.y > h + 40) continue;
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const distSq = dx * dx + dy * dy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      out.kind = "enemy";
      out.sprite = enemy;
      out.x = enemy.x;
      out.y = enemy.y;
      out.distSq = distSq;
      found = true;
    }
  }

  if (isBossFightable(rt.ctx)) {
    const boss = rt.ctx.bossSprite;
    if (!exclude?.has(boss)) {
      const dx = boss.x - x;
      const dy = boss.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        out.kind = "boss";
        out.sprite = boss;
        out.x = boss.x;
        out.y = boss.y;
        out.distSq = distSq;
        found = true;
      }
    }
  }

  return found;
}

// Tìm mục tiêu đầu tiên chạm hình tròn (cx, cy, hitRadius) và chưa nằm trong `exclude`.
export function findFirstCircleHit(
  rt: SkillRuntime,
  cx: number,
  cy: number,
  hitRadius: number,
  out: TargetRef,
  exclude?: ReadonlySet<object>
): boolean {
  const children = rt.enemies.group.getChildren();
  for (let i = 0; i < children.length; i++) {
    const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || exclude?.has(enemy)) continue;
    if (isCircleHittingEnemy(enemy, cx, cy, hitRadius)) {
      out.kind = "enemy";
      out.sprite = enemy;
      out.x = enemy.x;
      out.y = enemy.y;
      out.distSq = 0;
      return true;
    }
  }

  if (isBossFightable(rt.ctx)) {
    const boss = rt.ctx.bossSprite;
    if (!exclude?.has(boss) && isCircleHittingBoss(boss, cx, cy, hitRadius)) {
      out.kind = "boss";
      out.sprite = boss;
      out.x = boss.x;
      out.y = boss.y;
      out.distSq = 0;
      return true;
    }
  }

  return false;
}

export function dealDamageToTarget(
  rt: SkillRuntime,
  target: TargetRef,
  multiplier: number,
  hitX: number,
  hitY: number
): boolean {
  if (target.kind === "boss") {
    return rt.damage.hitBoss(multiplier, hitX, hitY);
  }
  return rt.damage.hitEnemy(target.sprite, multiplier, hitX, hitY);
}

// Gây sát thương vùng tròn tâm (cx, cy), bán kính `radius`. Nếu truyền `coreRatio < 1`, vùng ngoài tâm chịu `outerMultiplier`.
export function applyAoeDamage(
  rt: SkillRuntime,
  cx: number,
  cy: number,
  radius: number,
  fullMultiplier: number,
  coreRatio = 1,
  outerMultiplier = fullMultiplier
): void {
  const coreRadius = radius * coreRatio;
  const children = rt.enemies.group.getChildren();
  for (let i = 0; i < children.length; i++) {
    const enemy = children[i] as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active) continue;
    if (!isCircleHittingEnemy(enemy, cx, cy, radius)) continue;
    let mul = fullMultiplier;
    if (coreRatio < 1) {
      const dx = enemy.x - cx;
      const dy = enemy.y - cy;
      if (dx * dx + dy * dy > coreRadius * coreRadius) {
        mul = outerMultiplier;
      }
    }
    rt.damage.hitEnemy(enemy, mul, enemy.x, enemy.y);
  }

  if (isBossFightable(rt.ctx)) {
    const boss = rt.ctx.bossSprite;
    if (isCircleHittingBoss(boss, cx, cy, radius)) {
      let mul = fullMultiplier;
      if (coreRatio < 1) {
        const dx = boss.x - cx;
        const dy = boss.y - cy;
        if (dx * dx + dy * dy > coreRadius * coreRadius) {
          mul = outerMultiplier;
        }
      }
      rt.damage.hitBoss(mul, boss.x, boss.y);
    }
  }
}
