// Pools, collision, steering and magnet maths on the bounded map. Pure: no three, no DOM.
import { isWalkable } from '../core/map.js?v=9b25b7f';
import { CELL_SIZE } from '../core/config.js?v=9b25b7f';

/** Fixed-capacity dense pool: items[0..count) are alive; removal swaps with the last. */
export function createPool(capacity, make) {
  const items = Array.from({ length: capacity }, make);
  return {
    items,
    capacity,
    count: 0,
    add() {
      return this.count < capacity ? items[this.count++] : null;
    },
    remove(i) {
      const last = --this.count;
      const item = items[i];
      items[i] = items[last];
      items[last] = item;
    },
    clear() {
      this.count = 0;
    },
  };
}

/** True if something could walk straight from a to b. */
export function walkLine(map, ax, az, bx, bz) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL_SIZE / 3));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isWalkable(map, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

/**
 * Swept circle test: a point moving from (x, z) by (mx, mz) against a circle at (cx, cz).
 * Returns the fraction [0, 1] of the move at closest approach if it hits, otherwise -1.
 */
export function sweptHit(x, z, mx, mz, cx, cz, radius) {
  const rx = cx - x;
  const rz = cz - z;
  const len = mx * mx + mz * mz;
  let t = len > 0 ? (rx * mx + rz * mz) / len : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = rx - mx * t;
  const dz = rz - mz * t;
  return dx * dx + dz * dz <= radius * radius ? t : -1;
}

export const MAGNET = Object.freeze({ startSpeed: 6, acceleration: 55, maxSpeed: 60 });

/**
 * Advances a pickup. It starts flying once inside `pickupRadius` and then keeps homing,
 * accelerating, until it touches the player. Returns true when collected.
 */
export function stepPickup(item, player, pickupRadius, collectRadius, dt) {
  const dx = player.x - item.x;
  const dz = player.z - item.z;
  const d = Math.hypot(dx, dz);
  if (d <= collectRadius) return true;
  if (!item.pulled) {
    if (d > pickupRadius) return false;
    item.pulled = true;
    item.speed = MAGNET.startSpeed;
  }
  item.speed = Math.min(MAGNET.maxSpeed, item.speed + MAGNET.acceleration * dt);
  const step = item.speed * dt;
  if (step >= d - collectRadius) return true;
  item.x += (dx / d) * step;
  item.z += (dz / d) * step;
  return false;
}
