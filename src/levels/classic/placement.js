// Where Pale Reach's and Cinder Maw's scenery stands. Pure (no three), deterministic from the map and the
// planet seed, so it can be tested in node. Positions are MAP coordinates.
import { CELL_SIZE } from '../../core/config.js?v=96c8b47';
import { TILE, tileAt, tileAtCell, cellCenterX, cellCenterZ } from '../../core/map.js?v=96c8b47';
import { hash2, valueNoise } from '../../world/noise.js?v=96c8b47';

const { GROUND } = TILE;

/** How many of each prop are kept (cap) and how far from the player they are drawn (range). */
export const FIELDS = Object.freeze({
  pale: {
    craters: { cap: 40, range: 110 }, boulders: { cap: 110, range: 85 }, camps: { cap: 8, range: 120 },
    masts: { cap: 26, range: 125 }, shards: { cap: 130, range: 70 },
  },
  cinder: {
    teeth: { cap: 110, range: 75 }, columns: { cap: 26, range: 95 }, trees: { cap: 60, range: 75 },
    vents: { cap: 20, range: 85 }, cracks: { cap: 70, range: 55 },
  },
});
const TAU = Math.PI * 2;

/** How far scenery keeps from each kind of site (hazard fields are drawn 12 units wide, plus their rim). */
export const KEEP = Object.freeze({ hazard: 18, boss: 14, lair: 10, tower: 9, treasure: 8, cage: 6, start: 13 });

/** `(x, z, extra) => true` when something at (x, z) would crowd a site or the pad. */
export function keepOut(map) {
  const marks = [{ x: map.start.x, z: map.start.z, r: KEEP.start }];
  for (const s of map.sites ?? []) marks.push({ x: s.x, z: s.z, r: KEEP[s.type] ?? 8 });
  return (x, z, extra = 0) => {
    for (const m of marks) {
      const r = m.r + extra;
      const dx = m.x - x;
      const dz = m.z - z;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };
}

/** True when the point and a ring of `samples` points of radius r around it are all open ground. */
export function openGround(map, x, z, r, samples = 6) {
  if (tileAt(map, x, z) !== GROUND) return false;
  if (r <= 0) return true;
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * TAU + 0.4;
    if (tileAt(map, x + Math.cos(a) * r, z + Math.sin(a) * r) !== GROUND) return false;
  }
  return true;
}

/**
 * One chance per square block of `block` units; `make(x, z, h, bx, bz)` returns an item or null.
 * Candidates are jittered inside their block. `h` is a fresh hash in [0, 1) for the caller.
 */
function perBlock(map, seed, block, chance, make) {
  const out = [];
  const half = (map.cols * CELL_SIZE) / 2;
  const n = Math.ceil((map.cols * CELL_SIZE) / block);
  for (let bz = 0; bz < n; bz++) {
    for (let bx = 0; bx < n; bx++) {
      if (hash2(bx, bz, seed) > chance) continue;
      const x = -half + (bx + 0.1 + hash2(bx, bz, seed + 1) * 0.8) * block;
      const z = -half + (bz + 0.1 + hash2(bx, bz, seed + 2) * 0.8) * block;
      const item = make(x, z, hash2(bx, bz, seed + 3), bx, bz);
      if (item) out.push(item);
    }
  }
  return out;
}

const item = (x, z, yaw, scale, tone, phase = 0, sy = scale) => ({ x, z, yaw, scale, sy, tone, phase });

/** Rocks smaller than this (but big enough to block: see world/solids.js) are easy to overlook underfoot. */
export const SMALL_ROCK = 1.36;
const GROWN_GAP = 5.2; // between the middles of grown rocks: room for the hero and a crowd to pass

/**
 * No rock is left at a size where it blocks but is hard to see. Each small one either grows by half, into an
 * obvious obstacle, or shrinks by half, into a pebble that is walked over. It grows where there is room to go round it,
 * nothing tall between it and the camera, and no other obstacle close by; `most` per `group` (a crater) may.
 * Changes the items; `standing` are the rocks already big enough.
 */
export function settleRocks(map, lists, { standing = [], most = 3 } = {}) {
  const grown = standing.map((it) => ({ x: it.x, z: it.z }));
  const count = new Map();
  for (const it of lists.flat().filter((r) => r.scale < SMALL_ROCK).sort((a, b) => b.scale - a.scale)) {
    const { x, z, group } = it;
    const crowded = group !== undefined && (count.get(group) ?? 0) >= most;
    const roomy = openGround(map, x, z, 5.5, 8);
    const hidden = [4, 8].some((d) => ![GROUND, TILE.RAVINE, TILE.RIVER].includes(tileAt(map, x, z + d)));
    const grow = !crowded && roomy && !hidden && !grown.some((g) => Math.hypot(g.x - x, g.z - z) < GROWN_GAP);
    const k = grow ? 1.5 : 0.5;
    it.scale *= k;
    it.sy = grow ? Math.max(it.sy * k, it.scale * 0.9) : it.sy * k;
    if (!grow) continue;
    it.tone *= 1.12;
    grown.push(it);
    if (group !== undefined) count.set(group, (count.get(group) ?? 0) + 1);
  }
}

// ---------------------------------------------------------------------------------------------------
// Pale Reach: a lonely lunar frontier.

export function placePaleReach(map, planet) {
  const seed = (planet.seed ^ 0x9a1e) >>> 0;
  const out = {};
  const crowd = keepOut(map);

  // Fresh impact craters: a pale bowl with rim and ejecta rays. Ice glints along the rim.
  out.craters = perBlock(map, seed + 10, 30, 0.42, (x, z, h) => {
    const r = 3.2 + h * h * 5.5;
    if (!openGround(map, x, z, r * 1.5, 8) || crowd(x, z, r + 2)) return null;
    return { ...item(x, z, hash2(x | 0, z | 0, seed) * TAU, r, 0.8 + h * 0.4, h * TAU), r };
  });
  out.shards = [];
  out.rimRocks = [];
  for (const c of out.craters) {
    const n = 7 + Math.floor(c.phase * 1.3);
    for (let i = 0; i < n; i++) {
      const a = c.yaw + (i / n) * TAU + (hash2(i, c.x | 0, seed + 20) - 0.5) * 0.5;
      const d = c.r * (0.96 + hash2(i, c.z | 0, seed + 21) * 0.2);
      const x = c.x + Math.cos(a) * d;
      const z = c.z + Math.sin(a) * d;
      if (tileAt(map, x, z) !== GROUND) continue;
      const roll = hash2(i, (c.x + c.z) | 0, seed + 22);
      // Rim crystals lean outward from the bowl.
      if (roll < 0.5) out.shards.push({ ...item(x, z, Math.atan2(Math.cos(a), Math.sin(a)), 0.7 + roll * 1.3, 0.9 + roll * 0.3, roll * TAU), group: c });
      else out.rimRocks.push({ ...item(x, z, a * 3, 0.5 + roll * 0.8, 0.8 + roll * 0.4), group: c });
    }
  }

  // Boulder fields: loose clusters and singles on open ground.
  out.boulders = perBlock(map, seed + 30, 15, 0.34, (x, z, h) => {
    // Boulders gather in some stretches and leave others bare.
    if (valueNoise(x / 55, z / 55, planet.seed) < -0.1) return null;
    if (!openGround(map, x, z, 1.4, 4) || crowd(x, z, 3)) return null;
    return item(x, z, h * TAU * 7, 0.7 + h * h * 1.4, 0.8 + hash2(x | 0, z | 0, seed) * 0.4, 0, 0.7 + h * 1.1);
  });

  settleRocks(map, [out.boulders, out.rimRocks, out.shards], { standing: out.boulders.filter((b) => b.scale >= SMALL_ROCK) });

  // Crash sites: a lander, a rover and a flag, with the rover's tracks leading away.
  out.camps = [];
  const campGap = 80;
  perBlock(map, seed + 40, 50, 0.55, (x, z, h) => {
    if (!openGround(map, x, z, 13, 8) || crowd(x, z, 11)) return null;
    if (out.camps.some((c) => Math.hypot(c.x - x, c.z - z) < campGap)) return null;
    out.camps.push(item(x, z, h * TAU, 1.5 + h * 0.4, 0.9 + hash2(x | 0, z | 0, seed) * 0.2, h * TAU));
    return null;
  });

  // Survey beacons: one beside every prisoner cage, to guide the way, and a few lone ones.
  out.masts = [];
  for (const s of map.sites ?? []) {
    if (s.type !== 'cage') continue;
    for (let k = 0; k < 8; k++) {
      const a = hash2(s.x | 0, s.z | 0, seed + 50) * TAU + k * 0.785;
      const x = s.x + Math.cos(a) * 6.5;
      const z = s.z + Math.sin(a) * 6.5;
      if (!openGround(map, x, z, 0.6, 4) || crowd(x, z, -3.4)) continue;
      out.masts.push({ ...item(x, z, a, 1.45, 1, k), tall: 1 });
      break;
    }
  }
  perBlock(map, seed + 60, 60, 0.3, (x, z, h) => {
    if (!openGround(map, x, z, 1, 4) || crowd(x, z, 4)) return null;
    out.masts.push({ ...item(x, z, h * TAU, 1.0 + h * 0.3, 1, h * 40), tall: 0 });
    return null;
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Cinder Maw: the throat of a volcano.

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function placeCinderMaw(map, planet) {
  const seed = (planet.seed ^ 0x51d3) >>> 0;
  const out = {};
  const crowd = keepOut(map);
  const { cols, rows } = map;

  // Obsidian teeth line every drop, lava bank and mountain foot, leaning out over the edge.
  out.teeth = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (tileAtCell(map, c, r) !== GROUND) continue;
      let dx = 0;
      let dz = 0;
      for (const [nx, nz] of NEIGHBOURS) {
        if (tileAtCell(map, c + nx, r + nz) !== GROUND) { dx += nx; dz += nz; }
      }
      if (!dx && !dz) continue;
      const h = hash2(c, r, seed);
      if (h > 0.3) continue;
      const len = Math.hypot(dx, dz) || 1;
      const jitter = (hash2(c, r, seed + 1) - 0.5) * 2.4;
      const x = cellCenterX(map, c) + (dx / len) * 1.3 - (dz / len) * jitter;
      const z = cellCenterZ(map, r) + (dz / len) * 1.3 + (dx / len) * jitter;
      if (crowd(x, z, -3)) continue;
      const k = hash2(c, r, seed + 2);
      out.teeth.push(item(x, z, Math.atan2(dx, dz) + (k - 0.5) * 0.5, 1.0 + k * k * 1.3, 0.85 + hash2(c, r, seed + 3) * 0.3,
        0, 0.8 + k * 1.2));
    }
  }

  // Basalt column clusters.
  out.columns = perBlock(map, seed + 10, 22, 0.3, (x, z, h) => {
    if (!openGround(map, x, z, 2.6, 6) || crowd(x, z, 3)) return null;
    return item(x, z, h * TAU * 5, 0.8 + h * 0.7, 0.85 + hash2(x | 0, z | 0, seed) * 0.3, 0, 0.7 + h * 0.8);
  });

  // Charred dead trees, singly and in little stands.
  out.trees = perBlock(map, seed + 20, 11, 0.3, (x, z, h) => {
    if (!openGround(map, x, z, 1.4, 4) || crowd(x, z, 2)) return null;
    return item(x, z, h * TAU * 9, 0.75 + h * 0.6, 0.8 + hash2(x | 0, z | 0, seed + 4) * 0.4, 0, 0.8 + h * 0.7);
  });

  // Smoking vents (not hazards: those are marked and far from here).
  out.vents = perBlock(map, seed + 30, 36, 0.4, (x, z, h) => {
    if (!openGround(map, x, z, 2.4, 6) || crowd(x, z, 2)) return null;
    return item(x, z, h * TAU, 0.8 + h * 0.6, 1, h * TAU);
  });

  // Glowing seams in the ground.
  out.cracks = perBlock(map, seed + 40, 11, 0.55, (x, z, h) => {
    if (!openGround(map, x, z, 3.2, 6) || crowd(x, z, 1)) return null;
    return item(x, z, h * TAU * 11, 0.7 + h * 0.8, 1, h * TAU * 5);
  });
  return out;
}
