// Rough, natural ground for the planets: a height field per planet that both shades the ground's colour
// texture (hollows darker, rises lighter) and becomes its normal map, so pebbles, grit, cracks and
// ripples catch the sun. The ice planet stays smooth. Rocky walls and mountains get their own craggy map.
import { createField, addNoise, addPebbles, addCracks, normalise } from '../fx/surface.js?v=f796742';

/** How each kind of ground is roughened; terrain ids not listed use `rocky`. null: left smooth. */
const PROFILES = {
  ice: null,
  rocky: { lumps: 1, pebbles: 1, grit: 1, cracks: 0, shade: 0.5, strength: 7 },
  cracked: { lumps: 1, pebbles: 0.8, grit: 1, cracks: 1, shade: 0.55, strength: 7 },
  sand: { ripples: 1, lumps: 0.6, pebbles: 0.1, grit: 0.7, cracks: 0, shade: 0.4, strength: 6 },
  flesh: { lumps: 1.6, pebbles: 0.5, grit: 0.3, cracks: 0, shade: 0.45, strength: 5, soft: true },
  plated: { lumps: 0.35, pebbles: 0.15, grit: 0.8, cracks: 0.2, shade: 0.28, strength: 5 },
};

const TERRAIN_PROFILE = {
  ice: 'ice',
  craters: 'cracked',
  volcanic: 'cracked',
  'corona-forge': 'cracked',
  'storm-spire': 'cracked',
  'dune-sea': 'sand',
  'tidal-shelf': 'sand',
  'brood-hollow': 'flesh',
  industrial: 'plated',
  'neon-circuit': 'plated',
  'wreck-yard': 'plated',
};

export const groundProfile = (planet) => {
  const name = TERRAIN_PROFILE[planet.terrain] ?? 'rocky';
  const profile = PROFILES[name];
  return profile ? { name, ...profile } : null;
};

/** Craggy walls and mountains suit natural planets only. */
export const roughRock = (planet) => !['ice', 'industrial', 'neon-circuit', 'wreck-yard'].includes(planet.terrain);

/** The ground's height field, `size` pixels across one texture repeat, normalised to 0..1. */
export function groundField(planet, size) {
  const p = groundProfile(planet);
  if (!p) return null;
  const seed = planet.seed ^ 0x6a0d;
  const k = size / 512; // the recipe was made at 512
  const field = createField(size);
  // Broad swells and lumps, then gravel and fine grit.
  addNoise(field, seed, [[4, 0.5 * p.lumps], [8, 0.35 * p.lumps], [16, 0.22 * p.lumps], [32, 0.14 * p.lumps]]);
  if (p.ripples) {
    // Wind ripples: waves across the field, bent by the swells so they never run dead straight.
    const bend = createField(size);
    addNoise(bend, seed + 7, [[4, 1], [8, 0.5]]);
    field.map((h, x, y) => h + Math.sin((y / size) * Math.PI * 2 * 48 + bend.get(x, y) * 7) * 0.09 * p.ripples);
  }
  if (p.soft) addPebbles(field, seed + 1, 160 * p.lumps, 8 * k, 22 * k, 0.35);
  addPebbles(field, seed + 2, 900 * p.pebbles, 1.5 * k, 5 * k, 0.32);
  addPebbles(field, seed + 3, 3200 * p.grit, 0.6 * k, 1.6 * k, 0.1);
  addNoise(field, seed + 4, [[128, 0.05 * p.grit], [256, 0.035 * p.grit]]);
  if (p.cracks) addCracks(field, seed + 5, Math.round(34 * p.cracks), 45 * k, 2.2 * k, 1);
  return normalise(field);
}

/** Crags for rock faces: creased, chipped and layered. */
export function rockField(seed, size = 256) {
  const field = createField(size);
  addNoise(field, seed, [[4, 0.5], [8, 0.4], [16, 0.25], [32, 0.12]], true);
  addNoise(field, seed + 1, [[64, 0.05], [128, 0.04]]);
  addPebbles(field, seed + 2, 220, 2, 7, -0.3);
  addCracks(field, seed + 3, 18, 30, 1.6, 1.2);
  return normalise(field);
}
