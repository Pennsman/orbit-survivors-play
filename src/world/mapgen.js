// Deterministic bounded maps: regions split by barriers with chokepoints, rivers with crossings,
// scattered features and the sites. Pure.
//
// Beyond the contract, a map also has:
//   deck:    Uint8Array, 1 where walkable ground bridges a river (drawn as a crossing)
//   regions: [{x, z, tone}] region centres, used to tint the ground
import { CELL_SIZE, MAP_CELLS, HAZARD_RADIUS } from '../core/config.js?v=e6a436d';
import { TILE, createEmptyMap, cellCenterX, cellCenterZ } from '../core/map.js?v=e6a436d';
import { createRng } from '../core/rng.js?v=e6a436d';
import { valueNoise } from './noise.js?v=e6a436d';

const { GROUND, MOUNTAIN, RAVINE, RIVER, WALL } = TILE;

// Far prisoners are held in pockets walled off from the world, each with something guarding the way in.
const GUARDS = Object.freeze(['lair', 'tower', 'hazard']);
const BASE_COUNTS = Object.freeze({ lair: 12, tower: 9, treasure: 24, boss: 1, hazard: 14 });
export const NEAR_CAGE = Object.freeze([70, 110]);      // only the first prisoner is a short trip
export const MID_CAGES = Object.freeze([160, 240]);
export const FAR_CAGES = Object.freeze([235, 335]);
export const BOSS_RANGE = Object.freeze([240, 320]);
export const POCKET_RADIUS = 18;
const ARENA_RADIUS = 30;
const WALL_DEPTH = 7;

/** Half the prisoners (rounded up) are held in the far reaches. */
export const farCount = (planet) => Math.ceil((planet.prisoners ?? 4) / 2);

/** What guards far prisoner `i` (counted among the far ones). */
export const guardFor = (i) => GUARDS[i % GUARDS.length];

/** How many of the far prisoners' guards are of one kind. */
const guardCount = (kind, far) => Array.from({ length: far }, (_, i) => guardFor(i)).filter((g) => g === kind).length;

export function siteCounts(planet) {
  const counts = { ...BASE_COUNTS, cage: planet.prisoners ?? 4 };
  // Guarding structures come on top of the ones scattered about; hazard guards are among the fields.
  for (const kind of ['lair', 'tower']) counts[kind] += guardCount(kind, farCount(planet));
  return counts;
}
export const MIN_STRUCTURE_DISTANCE = 60; // lairs and towers, from the start
const START_CLEAR = 27;                   // world units of guaranteed open ground around the pad
const SITE_CLEAR = Object.freeze({ lair: 12, tower: 12, treasure: 7, cage: 8, hazard: HAZARD_RADIUS });
const POCKET_BLOCKS = 30;                 // smaller sealed areas are filled in, larger ones opened

/** What each terrain style is made of. `borders` are weights for the barrier between two regions. */
const STYLES = {
  craters: { borders: { open: 0.12, mountain: 0.37, ravine: 0.31, wall: 0.2 }, rivers: 0, peaks: 17, cracks: 8, ruins: 11, clusters: 0 },
  volcanic: { borders: { open: 0.4, mountain: 0.38, ravine: 0.25, wall: 0 }, rivers: 2, peaks: 13, cracks: 5, ruins: 2, clusters: 0 },
  ice: { borders: { open: 0.35, mountain: 0.2, ravine: 0.22, wall: 0.28 }, rivers: 2, peaks: 7, cracks: 8, ruins: 2, clusters: 12 },
  industrial: { borders: { open: 0.3, mountain: 0.1, ravine: 0.24, wall: 0.36 }, rivers: 0, peaks: 5, cracks: 6, ruins: 12, clusters: 9, belts: 34, pocket: 'wall' },
};
STYLES.ice.pocket = 'wall';

/** A planet's own mix of barriers, keyed by its terrain name. */
export function registerStyle(terrain, style) {
  STYLES[terrain] ??= Object.freeze({ ...style });
}
export const styleFor = (terrain) => STYLES[terrain] ?? STYLES.craters;

export function generateMap(planet, size = MAP_CELLS) {
  const n = size;
  const style = STYLES[planet.terrain] ?? STYLES.craters;
  const seed = planet.seed >>> 0;
  const rng = createRng(seed);
  // Counts below are tuned for a 100-cell map and grow with the area.
  const side = n / 100;
  const area = side * side;
  const grid = Math.max(2, Math.round(3 * side)); // regions along each edge
  const map = createEmptyMap(n, n);
  const { tiles } = map;
  const deck = new Uint8Array(n * n);
  const keep = new Uint8Array(n * n); // cells that later features must leave open
  map.deck = deck;

  const inside = (c, r) => c >= 0 && r >= 0 && c < n && r < n;
  const between = (a, b) => a + rng() * (b - a);

  /** Calls `fn(col, row, index)` for cells whose centre is within `radius` cells of (c, r). */
  function disc(c, r, radius, fn) {
    for (let row = Math.floor(r - radius); row <= Math.ceil(r + radius); row++) {
      for (let col = Math.floor(c - radius); col <= Math.ceil(c + radius); col++) {
        if (inside(col, row) && (col - c) ** 2 + (row - r) ** 2 <= radius * radius) fn(col, row, row * n + col);
      }
    }
  }
  const paint = (c, r, radius, tile) => disc(c, r, radius, (col, row, i) => {
    if (!keep[i] && tiles[i] !== RIVER) tiles[i] = tile;
  });
  const open = (i) => {
    if (tiles[i] === RIVER) deck[i] = 1;
    tiles[i] = GROUND;
    keep[i] = 1;
  };

  const start = {
    // Near the middle, so there are far reaches in every direction.
    c: Math.round(n / 2 + between(-0.08, 0.08) * n),
    r: Math.round(n / 2 + between(-0.08, 0.08) * n),
  };
  map.start = { x: cellCenterX(map, start.c), z: cellCenterZ(map, start.r) };

  // ---- Regions: a warped Voronoi diagram over a jittered grid. ----
  const seeds = [];
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      seeds.push({
        c: ((gx + 0.5 + between(-0.33, 0.33)) / grid) * n,
        r: ((gy + 0.5 + between(-0.33, 0.33)) / grid) * n,
        tone: rng(),
      });
    }
  }
  map.regions = seeds.map((s) => ({ x: (s.c - n / 2) * CELL_SIZE, z: (s.r - n / 2) * CELL_SIZE, tone: s.tone }));
  const region = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const wc = c + valueNoise(c / 11, r / 11, seed + 1) * 7;
      const wr = r + valueNoise(c / 11, r / 11, seed + 2) * 7;
      let best = Infinity;
      seeds.forEach((s, id) => {
        const d = (s.c - wc) ** 2 + (s.r - wr) ** 2;
        if (d < best) {
          best = d;
          region[r * n + c] = id;
        }
      });
    }
  }

  const borders = new Map(); // "a:b" -> cells along the boundary between two regions
  for (let r = 1; r < n - 1; r++) {
    for (let c = 1; c < n - 1; c++) {
      const a = region[r * n + c];
      for (const b of [region[r * n + c + 1], region[(r + 1) * n + c]]) {
        if (a === b) continue;
        const key = a < b ? `${a}:${b}` : `${b}:${a}`;
        if (!borders.has(key)) borders.set(key, []);
        borders.get(key).push({ c, r });
      }
    }
  }

  const pickWeighted = (weights) => {
    const entries = Object.entries(weights);
    let roll = rng() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [name, w] of entries) if ((roll -= w) < 0) return name;
    return entries[0][0];
  };

  const gaps = [];
  for (const cells of borders.values()) {
    if (cells.length < 6) continue;
    const kind = pickWeighted(style.borders);
    if (kind === 'open') continue;
    // Order the boundary along its longer axis so gaps and walls can be placed along it.
    const spread = (axis) => Math.max(...cells.map((p) => p[axis])) - Math.min(...cells.map((p) => p[axis]));
    const axis = spread('c') > spread('r') ? 'c' : 'r';
    const line = [...cells].sort((p, q) => p[axis] - q[axis] || p.c - q.c || p.r - q.r);
    let drawn = line;
    if (kind === 'wall') {
      // Walls are built: two straight runs meeting at a corner.
      const a = line[0];
      const b = line[line.length - 1];
      const corner = axis === 'c' ? { c: b.c, r: a.r } : { c: a.c, r: b.r };
      drawn = [...segment(a, corner), ...segment(corner, b)];
      for (const { c, r } of drawn) {
        for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          if (inside(c + dc, r + dr)) tiles[(r + dr) * n + c + dc] = WALL;
        }
      }
    } else {
      const tile = kind === 'mountain' ? MOUNTAIN : RAVINE;
      for (const { c, r } of line) {
        const swell = valueNoise(c / 6, r / 6, seed + 3);
        paint(c, r, kind === 'mountain' ? 1.9 + swell * 1.1 : 1.15 + swell * 0.35, tile);
      }
    }
    const count = drawn.length > 24 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const at = drawn[Math.floor(((i + between(0.3, 0.7)) / count) * drawn.length)];
      gaps.push({ ...at, radius: between(2.7, 3.7) });
    }
  }
  // Chokepoints are cut after every barrier exists, so none gets painted over.
  for (const gap of gaps) disc(gap.c, gap.r, gap.radius, (c, r, i) => open(i));

  // ---- Rivers, running edge to edge, each with a few crossings. ----
  for (let river = 0; river < style.rivers; river++) {
    const vertical = (river + (seed & 1)) % 2 === 0;
    const startAcross = vertical ? start.c : start.r;
    // Keep the river off the landing area: pick the side of the start with more room.
    const bank = startAcross > n / 2 ? -1 : 1;
    const base = Math.min(n * 0.82, Math.max(n * 0.18, startAcross + bank * between(0.2, 0.34) * n));
    const sway = between(6, 9);
    const across = (t) => base + valueNoise(t / 17, river * 9.7, seed + 4) * sway
      + valueNoise(t / 6, river * 3.1, seed + 5) * 1.6;
    const point = (t) => (vertical ? { c: across(t), r: t } : { c: t, r: across(t) });
    for (let t = -2; t <= n + 2; t += 0.5) {
      const p = point(t);
      disc(p.c, p.r, 1.55 + valueNoise(t / 8, river, seed + 6) * 0.35, (c, r, i) => {
        if (!deck[i]) {
          tiles[i] = RIVER;
          keep[i] = 0;
        }
      });
    }
    const bridges = Math.round(3 * side);
    for (let k = 0; k < bridges; k++) {
      const t = Math.round(((k + between(0.25, 0.75)) / bridges) * (n - 20) + 10);
      const centre = point(t);
      const a = point(t - 2);
      const b = point(t + 2);
      const length = Math.hypot(b.c - a.c, b.r - a.r);
      const along = { c: (b.c - a.c) / length, r: (b.r - a.r) / length };
      for (let s = -7; s <= 7; s += 0.5) {
        disc(centre.c - along.r * s, centre.r + along.c * s, 1.6, (c, r, i) => open(i));
      }
    }
  }

  // ---- Features inside the regions. ----
  const spot = () => ({ c: between(8, n - 8), r: between(8, n - 8) });
  function walk(count, steps, stride, tile, radius) {
    for (let i = 0; i < count; i++) {
      let { c, r } = spot();
      let heading = rng() * Math.PI * 2;
      const length = Math.round(between(steps[0], steps[1]));
      for (let s = 0; s < length; s++) {
        paint(c, r, between(radius[0], radius[1]), tile);
        heading += between(-0.7, 0.7);
        c += Math.cos(heading) * stride;
        r += Math.sin(heading) * stride;
      }
    }
  }
  walk(Math.round(style.peaks * area), [2, 6], 1.8, MOUNTAIN, [1.3, 3]);
  walk(Math.round(style.cracks * area), [6, 14], 1, RAVINE, [0.8, 1.25]);
  walk(Math.round(style.clusters * area), [2, 5], 1.3, WALL, [0.8, 1.5]);
  for (let i = 0; i < Math.round(style.ruins * area); i++) {
    const { c, r } = spot();
    const w = Math.round(between(5, 11));
    const h = Math.round(between(5, 11));
    const corners = [{ c, r }, { c: c + w, r }, { c: c + w, r: r + h }, { c, r: r + h }];
    const missing = Math.floor(rng() * 4);
    corners.forEach((from, edge) => {
      if (edge === missing) return;
      const run = segment(round(from), round(corners[(edge + 1) % 4]));
      const door = Math.floor(between(0.2, 0.6) * run.length);
      run.forEach((p, k) => {
        if ((k >= door && k < door + 3) || !inside(p.c, p.r)) return;
        const i2 = p.r * n + p.c;
        if (!keep[i2] && tiles[i2] === GROUND) tiles[i2] = WALL;
      });
    });
  }

  // ---- Outer border: an unbroken mountain range of varying depth. ----
  const interiorLimit = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const edge = Math.min(c, r, n - 1 - c, n - 1 - r);
      if (edge < 4.2 + valueNoise(c / 7, r / 7, seed + 7) * 2.2) {
        tiles[r * n + c] = MOUNTAIN;
        deck[r * n + c] = 0;
        interiorLimit[r * n + c] = true;
      }
    }
  }

  // ---- Landing area. ----
  const clearCircle = (x, z, radius) => {
    const c = x / CELL_SIZE + n / 2 - 0.5;
    const r = z / CELL_SIZE + n / 2 - 0.5;
    // 0.75 cells extra covers every cell the circle touches.
    disc(c, r, radius / CELL_SIZE + 0.75, (col, row, i) => open(i));
  };
  clearCircle(map.start.x, map.start.z, START_CLEAR);

  // ---- Sites. ----
  const placed = [];
  const pockets = [];
  function place(type, index, minStart, maxStart, spacing, accept) {
    const clear = SITE_CLEAR[type];
    const margin = 12;
    for (let attempt = 0; attempt < 6000; attempt++) {
      // Constraints relax slowly if a map is too crowded to satisfy them.
      const relax = Math.max(0.5, 1 - Math.floor(attempt / 600) * 0.07);
      const c = Math.floor(between(margin, n - margin));
      const r = Math.floor(between(margin, n - margin));
      const x = cellCenterX(map, c);
      const z = cellCenterZ(map, r);
      const fromStart = Math.hypot(x - map.start.x, z - map.start.z);
      if (fromStart < minStart || fromStart > maxStart / relax) continue;
      if (placed.some((s) => Math.hypot(x - s.x, z - s.z) < spacing * relax)) continue;
      if (accept && !accept(x, z, relax)) continue;
      // Nothing may break into a pocket or the boss arena.
      if (pockets.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + WALL_DEPTH + clear + 2)) continue;
      let wet = false;
      let blocked = 0;
      let total = 0;
      disc(c, r, clear / CELL_SIZE + 1.5, (col, row, i) => {
        total++;
        if (tiles[i] === RIVER || deck[i]) wet = true;
        if (tiles[i] !== GROUND) blocked++;
      });
      if (wet || blocked > total * (attempt < 3000 ? 0.3 : 0.7)) continue;
      clearCircle(x, z, clear);
      const site = { id: `${type}-${index}`, type, x, z };
      placed.push(site);
      return;
    }
    throw new Error(`No room for ${type}-${index} on ${planet.id}`);
  }
  const counts = siteCounts(planet);
  const far = farCount(planet);
  const bearing = (x, z) => Math.atan2(x - map.start.x, map.start.z - z) * (180 / Math.PI);
  const turnBetween = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const add = (type, index, x, z) => placed.push({ id: `${type}-${index}`, type, x, z });

  /** A spot far from the pad, clear of other pockets in distance and direction. */
  function farSpot([nearest, farthest], radius) {
    const edge = (n / 2) * CELL_SIZE - (radius + WALL_DEPTH + 34);
    for (let attempt = 0; attempt < 12000; attempt++) {
      const relax = Math.max(0.3, 1 - Math.floor(attempt / 600) * 0.06);
      const angle = rng() * Math.PI * 2;
      const dist = between(nearest, farthest);
      const x = cellCenterX(map, Math.round((map.start.x + Math.cos(angle) * dist) / CELL_SIZE + n / 2 - 0.5));
      const z = cellCenterZ(map, Math.round((map.start.z + Math.sin(angle) * dist) / CELL_SIZE + n / 2 - 0.5));
      if (Math.abs(x) > edge || Math.abs(z) > edge) continue;
      const crowded = pockets.some((p) => {
        const gap = Math.hypot(x - p.x, z - p.z);
        return gap < radius + p.radius + WALL_DEPTH * 2 + 24 * relax || gap < 120 * relax
          || turnBetween(bearing(x, z), bearing(p.x, p.z)) < 38 * relax;
      });
      if (!crowded) return { x, z };
    }
    throw new Error(`No room for a far site on ${planet.id}`);
  }

  /** Walls a round pocket off from the world, open only towards the pad. Returns the way in. */
  function carvePocket(at, radius, halfAngle, barrier) {
    const length = Math.hypot(map.start.x - at.x, map.start.z - at.z) || 1;
    const way = { x: (map.start.x - at.x) / length, z: (map.start.z - at.z) / length };
    const stone = barrier ?? (style.pocket === 'wall' ? WALL : MOUNTAIN);
    const col = at.x / CELL_SIZE + n / 2 - 0.5;
    const row = at.z / CELL_SIZE + n / 2 - 0.5;
    disc(col, row, (radius + WALL_DEPTH) / CELL_SIZE, (c, r, i) => {
      if (interiorLimit[i]) return;
      const dx = (c - col) * CELL_SIZE;
      const dz = (r - row) * CELL_SIZE;
      const d = Math.hypot(dx, dz);
      if (d <= radius || (dx * way.x + dz * way.z) / d > Math.cos(halfAngle)) open(i);
      else {
        tiles[i] = stone;
        deck[i] = 0;
        keep[i] = 1;
      }
    });
    pockets.push({ x: at.x, z: at.z, radius });
    return way;
  }

  // ---- The boss waits in an arena ringed by a chasm, which never hides the fight from view. ----
  const arena = farSpot(BOSS_RANGE, ARENA_RADIUS);
  carvePocket(arena, ARENA_RADIUS, 0.75, RAVINE);
  add('boss', 0, arena.x, arena.z);

  // ---- Far prisoners, each behind a lair, a tower or a hazard field. ----
  // Guards take the ids after the scattered sites of their kind; hazard guards come first.
  const loose = (kind) => counts[kind] - guardCount(kind, far);
  const nextGuard = { lair: loose('lair'), tower: loose('tower'), hazard: 0 };
  for (let i = 0; i < far; i++) {
    const at = farSpot(FAR_CAGES, POCKET_RADIUS);
    const way = carvePocket(at, POCKET_RADIUS, 0.62);
    clearCircle(at.x, at.z, SITE_CLEAR.cage);
    add('cage', counts.cage - far + i, at.x, at.z);
    // The guard stands in the mouth of the pocket.
    const kind = guardFor(i);
    const mouth = { x: at.x + way.x * (POCKET_RADIUS + 5), z: at.z + way.z * (POCKET_RADIUS + 5) };
    clearCircle(mouth.x, mouth.z, SITE_CLEAR[kind]);
    add(kind, nextGuard[kind]++, mouth.x, mouth.z);
  }

  // ---- Everything scattered about. ----
  place('lair', 0, MIN_STRUCTURE_DISTANCE, 100, 40);
  place('treasure', 0, 34, 62, 30);
  for (let i = 0; i < loose('tower'); i++) place('tower', i, MIN_STRUCTURE_DISTANCE + 10, i ? Infinity : 170, 100);
  for (let i = 1; i < loose('lair'); i++) place('lair', i, MIN_STRUCTURE_DISTANCE, Infinity, 70);
  for (let i = 1; i < counts.treasure; i++) place('treasure', i, 40, Infinity, 45);
  for (let i = guardCount('hazard', far); i < counts.hazard; i++) place('hazard', i, 70, Infinity, 50);
  // The nearer prisoners, kept apart from every other prisoner.
  // They never drift out among the far ones, however crowded the map is.
  const room = Math.min(1, 8 / counts.cage); // the more prisoners, the closer together they must be
  const apart = (x, z, relax) => Math.hypot(x - map.start.x, z - map.start.z) <= MID_CAGES[1] * 1.08
    && placed.every((s) => s.type !== 'cage' || (
      Math.hypot(x - s.x, z - s.z) >= 100 * room * relax && turnBetween(bearing(x, z), bearing(s.x, s.z)) >= 36 * room * relax
    ));
  for (let i = 0; i < counts.cage - far; i++) place('cage', i, ...(i ? MID_CAGES : NEAR_CAGE), 24, apart);
  const order = ['lair', 'tower', 'treasure', 'cage', 'boss', 'hazard'];
  map.sites = placed.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.id.localeCompare(b.id, 'en', { numeric: true }));

  connect(map, interiorLimit);
  if (style.belts) layBelts(map, Math.round(style.belts * area), rng);
  return map;
}

const round = (p) => ({ c: Math.round(p.c), r: Math.round(p.r) });

/** Cells on a straight line between two cells, inclusive. */
function segment(a, b) {
  const steps = Math.max(Math.abs(b.c - a.c), Math.abs(b.r - a.r), 1);
  return Array.from({ length: steps + 1 }, (_, i) => ({
    c: Math.round(a.c + ((b.c - a.c) * i) / steps),
    r: Math.round(a.r + ((b.r - a.r) * i) / steps),
  }));
}

/** Straight conveyor runs, two cells wide, on open ground away from the pad and the sites. */
function layBelts(map, count, rng) {
  const { cols, rows, tiles } = map;
  const belts = new Uint8Array(cols * rows);
  map.belts = belts;
  const steps = [null, [1, 0], [-1, 0], [0, 1], [0, -1]];
  const free = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    const i = r * cols + c;
    if (tiles[i] !== GROUND || belts[i]) return false;
    const x = cellCenterX(map, c);
    const z = cellCenterZ(map, r);
    return Math.hypot(x - map.start.x, z - map.start.z) > 24
      && map.sites.every((s) => Math.hypot(x - s.x, z - s.z) > 11);
  };
  for (let laid = 0, attempt = 0; laid < count && attempt < count * 30; attempt++) {
    const dir = 1 + Math.floor(rng() * 4);
    const [dc, dr] = steps[dir];
    let c = Math.floor(rng() * cols);
    let r = Math.floor(rng() * rows);
    const length = 8 + Math.floor(rng() * 22);
    const run = [];
    // The second lane sits beside the first.
    while (run.length < length && free(c, r) && free(c + Math.abs(dr), r + Math.abs(dc))) {
      run.push(r * cols + c, (r + Math.abs(dc)) * cols + c + Math.abs(dr));
      c += dc;
      r += dr;
    }
    if (run.length < 12) continue;
    for (const i of run) belts[i] = dir;
    laid++;
  }
}

/**
 * Guarantees that every ground cell is part of one area joined by passages at least two cells wide:
 * slivers and small pockets are filled in, larger sealed areas get a path cut to them.
 * A "block" below is a 2x2 square of ground, named by its top-left cell.
 */
function connect(map, border) {
  const n = map.cols;
  const { tiles, deck } = map;
  const block = [0, 1, n, n + 1];
  const blockOpen = (i) => i % n < n - 1 && i + n + 1 < n * n && block.every((d) => tiles[i + d] === GROUND);
  const around = (i) => [i - 1, i + 1, i - n, i + n].filter(
    (j) => j >= 0 && j < n * n && Math.abs((j % n) - (i % n)) <= 1,
  );
  const fill = (i) => {
    const counts = new Map();
    for (const j of around(i)) if (tiles[j] !== GROUND) counts.set(tiles[j], (counts.get(tiles[j]) ?? 0) + 1);
    const common = [...counts].sort((a, b) => b[1] - a[1])[0];
    tiles[i] = deck[i] ? RIVER : (common?.[0] ?? MOUNTAIN);
    deck[i] = 0;
  };
  const cellAt = (p) => Math.floor(p.z / CELL_SIZE + n / 2) * n + Math.floor(p.x / CELL_SIZE + n / 2);

  for (let pass = 0; pass < 60; pass++) {
    // 1. Remove ground that no 2x2 block covers.
    let slivers = true;
    while (slivers) {
      slivers = false;
      for (let i = 0; i < n * n; i++) {
        if (tiles[i] !== GROUND) continue;
        if ([i, i - 1, i - n, i - n - 1].some((j) => j >= 0 && blockOpen(j) && Math.abs((j % n) - (i % n)) <= 1)) continue;
        fill(i);
        slivers = true;
      }
    }

    // 2. Label connected groups of blocks.
    const label = new Int32Array(n * n).fill(-1);
    const groups = [];
    for (let i = 0; i < n * n; i++) {
      if (label[i] >= 0 || !blockOpen(i)) continue;
      const members = [i];
      label[i] = groups.length;
      for (let head = 0; head < members.length; head++) {
        for (const j of around(members[head])) {
          if (label[j] < 0 && blockOpen(j)) {
            label[j] = groups.length;
            members.push(j);
          }
        }
      }
      groups.push(members);
    }
    const main = label[cellAt(map.start)];
    if (groups.length <= 1) return;

    const covered = new Uint8Array(n * n);
    for (const i of groups[main]) for (const d of block) covered[i + d] = 1;
    const siteCells = new Set(map.sites.map(cellAt));

    // 3. Deal with the largest sealed group first; fill all the small ones.
    let target = null;
    for (const [id, members] of groups.entries()) {
      if (id === main) continue;
      const holdsSite = members.some((i) => block.some((d) => siteCells.has(i + d)));
      if (holdsSite || members.length >= POCKET_BLOCKS) {
        if (!target || members.length > target.length) target = members;
      } else {
        for (const i of members) for (const d of block) if (!covered[i + d] && tiles[i + d] === GROUND) fill(i + d);
      }
    }
    if (target) carve(target, label, main);
  }
  throw new Error('Map connectivity did not settle');

  /** Cuts the cheapest wide path from a sealed group to the main one. */
  function carve(from, label, main) {
    const cost = new Float64Array(n * n).fill(Infinity);
    const previous = new Int32Array(n * n).fill(-1);
    const buckets = [[...from]];
    for (const i of from) cost[i] = 0;
    for (let d = 0; d < buckets.length; d++) {
      for (let head = 0; head < (buckets[d]?.length ?? 0); head++) {
        const i = buckets[d][head];
        if (cost[i] !== d) continue;
        if (label[i] === main) {
          for (let j = i; j >= 0; j = previous[j]) {
            // Three cells wide, covering the block itself.
            for (let dr = 0; dr <= 2; dr++) {
              for (let dc = 0; dc <= 2; dc++) {
                const k = j + dr * n + dc;
                if (border[k] || tiles[k] === GROUND) continue;
                if (tiles[k] === RIVER) deck[k] = 1;
                tiles[k] = GROUND;
              }
            }
          }
          return;
        }
        for (const j of around(i)) {
          if (j % n >= n - 1 || j + n + 1 >= n * n || block.some((b) => border[j + b])) continue;
          const step = block.reduce((sum, b) => sum + (tiles[j + b] === GROUND ? 0 : tiles[j + b] === RIVER ? 3 : 1), 0);
          const next = d + 1 + step * 2;
          if (next >= cost[j]) continue;
          cost[j] = next;
          previous[j] = i;
          (buckets[next] ??= []).push(j);
        }
      }
    }
    throw new Error('Sealed area cannot be opened');
  }
}
