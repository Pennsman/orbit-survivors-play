// Weapon definitions: what each level of each weapon does. Pure.
import { WEAPON_IDS } from '../core/config.js?v=e2234b1';
import { NEW_WEAPONS, NEW_DRONES, DRONE_IDS } from './catalog.js?v=e2234b1';

export const MAX_LEVEL = 8;

// How many of the level thresholds have been reached.
const steps = (level, ...at) => at.reduce((n, l) => n + (level >= l ? 1 : 0), 0);

/**
 * `at(level, extra)` returns the weapon's numbers; `extra` is stats.projectiles.
 * Damage is before might and power_<id>; interval before the cooldown stat.
 */
export const WEAPONS = Object.freeze({
  blaster: {
    name: 'Blaster', color: '#ffe066', desc: 'Rapid bolts at the nearest threat',
    unit: 'bolt',
    at: (l, extra) => ({
      damage: 17 + 2.5 * (l - 1), interval: 0.72 - 0.035 * (l - 1), count: 1 + steps(l, 3, 6) + extra,
      pierce: steps(l, 4, 8), range: 24, speed: 36,
    }),
  },
  laser: {
    name: 'Laser', color: '#ff4fd8', desc: 'Instant beams that pierce every enemy in line; walls stop them',
    unit: 'beam',
    at: (l, extra) => ({
      damage: 17 + 7.2 * (l - 1) - 0.5 * (l - 1) ** 2, interval: 1.7 - 0.08 * (l - 1), count: 1 + steps(l, 4, 7) + extra,
      width: 0.45 + 0.09 * (l - 1), range: 30,
    }),
  },
  orbital: {
    name: 'Orbitals', color: '#ffa23d', desc: 'Plasma orbs circle you and grind whatever they touch',
    unit: 'orb',
    at: (l, extra) => ({
      damage: 20 + 6.2 * (l - 1), interval: 0.55, count: 2 + steps(l, 3, 5, 7) + extra,
      radius: 4.2 + 0.28 * (l - 1), spin: 2.6 + 0.16 * (l - 1), size: 0.7 + 0.04 * (l - 1),
    }),
  },
  bombard: {
    name: 'Meteor Magnet', color: '#ff6a2a', desc: 'Pulls a meteor down onto the thickest crowd: the ground is marked, then it hits',
    unit: 'strike',
    at: (l, extra) => ({
      damage: 40 + 4 * (l - 1), interval: 3.6 - 0.1 * (l - 1), count: 1 + steps(l, 3, 5, 8) + extra,
      radius: 4.2 + 0.4 * (l - 1), range: 28, delay: 0.9,
    }),
  },
  forcefield: {
    name: 'Aether Field', color: '#6c8cff', desc: 'A pulsing dome that hurts enemies; for 1s after you are hit, you take half damage',
    unit: 'projector',
    at: (l, extra) => ({
      damage: 7 + 1.4 * (l - 1) + 0.63 * (l - 1) ** 2, interval: 0.85 - 0.04 * (l - 1),
      radius: 4.6 + 0.42 * (l - 1) + 0.5 * extra, push: 11 + 1.2 * (l - 1), guard: 0.5, count: 1,
    }),
  },
  cryo: {
    name: 'Cryo', color: '#9ff4ff', desc: 'A spray of ice shards that slows everything it hits',
    unit: 'shard',
    at: (l, extra) => ({
      damage: 5 + 2.6 * (l - 1), interval: 1.35 - 0.07 * (l - 1), count: 4 + steps(l, 2, 4, 6, 8) + 2 * extra,
      slow: 0.4 + 0.04 * (l - 1), slowTime: 1.8 + 0.2 * (l - 1), freeze: 0, // freezing is the Deep Freeze evolution
      pierce: 1 + steps(l, 5), range: 15, speed: 24, spread: 0.15,
    }),
  },
  missile: {
    name: 'Hunter Missile', color: '#ff8f5a', desc: 'A heavy missile that curves out to the toughest target nearby',
    unit: 'missile',
    at: (l, extra) => ({
      damage: 60 + 20 * (l - 1), interval: 4.6 - 0.22 * (l - 1), count: 1 + steps(l, 4, 7) + extra,
      radius: 3 + 0.2 * (l - 1), range: 44, speed: 30,
    }),
  },

  // ---- Each planet's own weapon: offered from the moment that planet can be reached. ----
  dice: {
    name: 'Dice Cannon', color: '#ffffff', planet: 'pale-reach', unit: 'die',
    desc: 'Every shot rolls its damage, from a scratch to a haymaker',
    at: (l, extra) => ({
      min: 1, damage: 40 + 9 * (l - 1), interval: 0.8 - 0.035 * (l - 1), count: 1 + steps(l, 4, 7) + extra,
      pierce: steps(l, 6), range: 24, speed: 30,
    }),
  },
  flamer: {
    name: 'Flamethrower', color: '#ff7a1a', planet: 'cinder-maw', unit: 'nozzle',
    desc: 'A short gout of fire; whatever it touches keeps burning',
    at: (l, extra) => ({
      damage: 1.6 + 0.6 * (l - 1) + 0.21 * (l - 1) ** 2, burn: 3.7 + 1.6 * (l - 1) + 0.52 * (l - 1) ** 2, burnTime: 2 + 0.15 * (l - 1), interval: 0.3 - 0.008 * (l - 1),
      count: 1, radius: 8 + 0.45 * (l - 1) + 0.6 * extra, range: 8 + 0.45 * (l - 1) + 0.6 * extra, arc: 0.42 + 0.025 * (l - 1) + 0.05 * extra,
    }),
  },
  chakram: {
    name: 'Glass Chakram', color: '#a8e4ff', planet: 'glass-hollow', unit: 'blade',
    desc: 'A spinning ring that flies out and back, cutting both ways',
    at: (l, extra) => ({
      damage: 15 + 0.6 * (l - 1) + 0.63 * (l - 1) ** 2, interval: 2 - 0.09 * (l - 1), count: 1 + steps(l, 3, 6) + extra,
      radius: 1.1 + 0.1 * (l - 1), range: 13 + 0.5 * (l - 1), speed: 22,
    }),
  },
  rivet: {
    name: 'Rivet Gun', color: '#ffc04a', planet: 'iron-works', unit: 'barrel',
    desc: 'A stream of tiny rivets that spins up to a furious rate',
    at: (l, extra) => ({
      damage: 2.5 + 0.3 * (l - 1) + 0.115 * (l - 1) ** 2, interval: 0.18 - 0.006 * (l - 1), count: 1 + steps(l, 4) + extra,
      pierce: steps(l, 7), range: 20, speed: 46,
    }),
  },
  leech: {
    name: 'Leech Vine', color: '#6dff6a', planet: 'verdant-deep', unit: 'vine',
    desc: 'Vampiric lashes: part of the damage returns as your health',
    at: (l, extra) => ({
      damage: 16 + 4.3 * (l - 1) + 1.53 * (l - 1) ** 2, steal: 0.07 + 0.008 * (l - 1), interval: 1.2 - 0.06 * (l - 1),
      count: 1 + steps(l, 3, 6) + extra, range: 11 + 0.4 * (l - 1),
    }),
  },
  repulsor: {
    name: 'Repulsor', color: '#5ad8ff', planet: 'tidal-shelf', unit: 'emitter',
    desc: 'A pressure wave that hurls everything ahead of you away',
    at: (l, extra) => ({
      damage: 14.6 + 4.4 * (l - 1) + 1.37 * (l - 1) ** 2, push: 42 + 5 * (l - 1), interval: 2.1 - 0.1 * (l - 1), count: 1,
      radius: 9 + 0.5 * (l - 1) + 0.7 * extra, range: 9 + 0.5 * (l - 1) + 0.7 * extra, arc: 0.7 + 0.05 * (l - 1) + 0.08 * extra,
    }),
  },
  mine: {
    name: 'Sand Mines', color: '#e0b060', planet: 'dune-sea', unit: 'mine',
    desc: 'Buries charges in the path of the swarm; they wait, then burst',
    at: (l, extra) => ({
      damage: 18 + 7.3 * (l - 1), interval: 2.2 - 0.11 * (l - 1), count: 1 + steps(l, 3, 6) + extra,
      radius: 4 + 0.32 * (l - 1), range: 24, life: 12,
    }),
  },
  arc: {
    name: 'Arc Coil', color: '#c8b8ff', planet: 'storm-spire', unit: 'coil',
    desc: 'Lightning that leaps from target to target',
    at: (l, extra) => ({
      damage: 14.5 + 9.8 * (l - 1), interval: 1.3 - 0.065 * (l - 1), count: 1 + steps(l, 6) + extra,
      jumps: 3 + steps(l, 2, 4, 6, 8), range: 18, hop: 8,
    }),
  },
  venom: {
    name: 'Venom Mortar', color: '#a8ff3a', planet: 'brood-hollow', unit: 'glob',
    desc: 'Lobs poison that pools on the ground, hurting and slowing',
    at: (l, extra) => ({
      damage: 14 + 2 * (l - 1), interval: 2.7 - 0.13 * (l - 1), count: 1 + steps(l, 4, 7) + extra,
      radius: 3.2 + 0.28 * (l - 1), range: 22, life: 3.2 + 0.15 * (l - 1),
    }),
  },
  rail: {
    name: 'Rail Rifle', color: '#ff3ad0', planet: 'neon-circuit', unit: 'rail',
    desc: 'A slow, enormous slug through everything in line; may strike critically for triple',
    at: (l, extra) => ({
      damage: 32 + 6.5 * (l - 1), crit: 0.2 + 0.04 * (l - 1), interval: 3.6 - 0.15 * (l - 1),
      count: 1 + steps(l, 4, 8) + extra, width: 0.55 + 0.07 * (l - 1), range: 42,
    }),
  },
  saw: {
    name: 'Saw Launcher', color: '#ffb070', planet: 'wreck-yard', unit: 'saw',
    desc: 'A blade that ricochets between enemies and off walls',
    at: (l, extra) => ({
      damage: 15 + 5 * (l - 1), bounces: 3 + l, interval: 1.8 - 0.085 * (l - 1), count: 1 + steps(l, 4, 7) + extra,
      radius: 0.7 + 0.05 * (l - 1), range: 24, speed: 24,
    }),
  },
  sunbeam: {
    name: 'Sunbeam', color: '#fff08a', planet: 'corona-forge', unit: 'beam',
    desc: 'A blazing beam that sweeps around you and sets things alight',
    at: (l, extra) => ({
      damage: 12 + 3.4 * (l - 1), burn: 8 + 2 * (l - 1), interval: 5 - 0.24 * (l - 1), count: 1 + steps(l, 4) + extra,
      length: 11 + 0.8 * (l - 1), radius: 11 + 0.8 * (l - 1), width: 0.8 + 0.07 * (l - 1), duration: 1.7, spin: 4.4,
    }),
  },
  ...NEW_WEAPONS,
  ...Object.fromEntries(Object.entries(NEW_DRONES).map(([id, def]) => [id, { ...def, drone: true }])),
});

export const isDrone = (id) => DRONE_IDS.includes(id);
/** The planet that must be reachable before a weapon is offered (null for the ordinary eight). */
export const unlockOf = (id) => WEAPONS[id].planet ?? WEAPONS[id].unlock ?? null;

/** The weapons that may be offered: the ordinary eight, plus those of planets that `open(id)` accepts. */
export const weaponPool = (open) => WEAPON_IDS.filter((id) => !unlockOf(id) || open(unlockOf(id)));
/** A planet's own weapon id, or null. */
export const planetWeapon = (planetId) => WEAPON_IDS.find((id) => WEAPONS[id].planet === planetId) ?? null;

export const isWeapon = (id) => WEAPON_IDS.includes(id);
export const carried = (weapons) => WEAPON_IDS.filter((id) => weapons[id] > 0);

/** Adds the blaster and every `start_<id>` weapon to `weapons`, never lowering a level. */
export function equipStartWeapons(weapons, stats, maxWeapons) {
  for (const id of WEAPON_IDS) {
    const base = id === 'blaster' ? 1 : 0;
    const level = Math.min(MAX_LEVEL, Math.max(base, Math.round(stats[`start_${id}`] ?? 0)));
    if (level <= (weapons[id] ?? 0)) continue;
    if (!weapons[id] && carried(weapons).length >= maxWeapons) continue;
    weapons[id] = level;
  }
}

const round = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);

/** Short text describing what changes between two levels. */
export function describeLevelUp(id, from, to) {
  const def = WEAPONS[id];
  const a = def.at(from, 0);
  const b = def.at(to, 0);
  const parts = [];
  if (b.count > a.count) parts.push(`+${b.count - a.count} ${def.unit}${b.count - a.count > 1 ? 's' : ''}`);
  if (b.pierce > a.pierce) parts.push('+pierce');
  if (b.freeze > a.freeze) parts.push('freezes');
  if (b.jumps > a.jumps) parts.push('+jump');
  if (b.min !== undefined) parts.push(`damage ${a.min}-${round(a.damage)} → ${b.min}-${round(b.damage)}`);
  else parts.push(`damage ${round(a.damage)} → ${round(b.damage)}`);
  if (b.burn > a.burn) parts.push('hotter burn');
  if (b.steal > a.steal) parts.push('drinks deeper');
  if (b.push > a.push) parts.push('harder shove');
  if (b.crit > a.crit) parts.push('more criticals');
  if (b.bounces > a.bounces) parts.push('+bounce');
  if (b.radius > a.radius) parts.push(id === 'orbital' ? 'wider orbit' : 'bigger area');
  if (b.width > a.width) parts.push('wider beam');
  if (b.barrier > a.barrier) parts.push(`+${b.barrier - a.barrier} barrier`);
  if (b.slow > a.slow) parts.push('stronger slow');
  if (b.interval < a.interval - 0.001) parts.push('faster');
  return parts.join(' · ');
}
