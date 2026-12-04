import { BASE_STATS } from './config.js?v=e2234b1';

/**
 * Modifiers look like { add: { maxHp: 20 }, mul: { damage: 1.1 } }.
 * Result per stat = (base + all adds) * all muls.
 */
export function computeStats(...modifiers) {
  const stats = { ...BASE_STATS };
  for (const mod of modifiers) {
    for (const [key, value] of Object.entries(mod?.add ?? {})) stats[key] += value;
  }
  for (const mod of modifiers) {
    for (const [key, value] of Object.entries(mod?.mul ?? {})) stats[key] *= value;
  }
  return stats;
}
