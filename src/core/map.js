// Queries over a bounded terrain grid: collision, shot blocking and enemy pathing. Pure.
import { CELL_SIZE, BELT_SPEED } from './config.js?v=f47e5cd';

export const TILE = Object.freeze({ GROUND: 0, MOUNTAIN: 1, RAVINE: 2, RIVER: 3, WALL: 4 });

/**
 * A map is `{cols, rows, tiles: Uint8Array(cols*rows), start: {x,z}, sites: []}`.
 * World coordinates are centred on the map: x in [-cols*CELL/2, cols*CELL/2).
 */
export function createEmptyMap(cols, rows, fill = TILE.GROUND) {
  return { cols, rows, tiles: new Uint8Array(cols * rows).fill(fill), start: { x: 0, z: 0 }, sites: [] };
}

export const cellX = (map, x) => Math.floor(x / CELL_SIZE + map.cols / 2);
export const cellZ = (map, z) => Math.floor(z / CELL_SIZE + map.rows / 2);
export const cellCenterX = (map, col) => (col - map.cols / 2 + 0.5) * CELL_SIZE;
export const cellCenterZ = (map, row) => (row - map.rows / 2 + 0.5) * CELL_SIZE;

/** Tile at a cell; everything outside the map is mountain. */
export function tileAtCell(map, col, row) {
  if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) return TILE.MOUNTAIN;
  return map.tiles[row * map.cols + col];
}
export const tileAt = (map, x, z) => tileAtCell(map, cellX(map, x), cellZ(map, z));
export const isWalkable = (map, x, z) => tileAt(map, x, z) === TILE.GROUND;
/** Mountains, walls and solid props stop shots; ravines and rivers can be fired across. */
export function blocksShots(map, x, z) {
  const tile = tileAt(map, x, z);
  return tile === TILE.MOUNTAIN || tile === TILE.WALL || shotHitsSolid(map, x, z);
}

// ---- Solids: round obstacles standing on the ground (boulders, towers...), on top of the tile grid. ----

const SOLID_BUCKET = 8;
const bucketKey = (bx, bz) => bx * 4096 + bz;

/** Replaces the map's round obstacles. Each is `{x, z, r, shots}`; `shots: false` blocks walking only. */
export function setSolids(map, list) {
  const buckets = new Map();
  let reach = 0;
  for (const s of list) {
    const key = bucketKey(Math.floor(s.x / SOLID_BUCKET), Math.floor(s.z / SOLID_BUCKET));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(s);
    reach = Math.max(reach, s.r);
  }
  map.solids = { buckets, reach, list };
}

/** Calls `fn(solid)` for every solid that may come within `radius` of (x, z); stops when it returns true. */
function nearSolids(map, x, z, radius, fn) {
  const solids = map.solids;
  if (!solids?.list.length) return false;
  const reach = radius + solids.reach;
  const x1 = Math.floor((x + reach) / SOLID_BUCKET);
  const z1 = Math.floor((z + reach) / SOLID_BUCKET);
  for (let bz = Math.floor((z - reach) / SOLID_BUCKET); bz <= z1; bz++) {
    for (let bx = Math.floor((x - reach) / SOLID_BUCKET); bx <= x1; bx++) {
      const bucket = solids.buckets.get(bucketKey(bx, bz));
      if (!bucket) continue;
      for (const s of bucket) if (fn(s)) return true;
    }
  }
  return false;
}

const shotHitsSolid = (map, x, z) =>
  nearSolids(map, x, z, 0, (s) => s.shots !== false && (x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r);

/** Pushes a circle that moved by (dx, dz) back out of any solid, so that it slides round it. */
function leaveSolids(map, pos, dx, dz, radius) {
  nearSolids(map, pos.x, pos.z, radius, (s) => {
    if (radius > s.r * 1.6) return false; // big creatures shoulder small rocks aside
    const ox = pos.x - s.x;
    const oz = pos.z - s.z;
    const gap = Math.hypot(ox, oz);
    const min = s.r + radius;
    if (gap >= min) return false;
    let nx = gap > 1e-4 ? ox / gap : 1;
    let nz = gap > 1e-4 ? oz / gap : 0;
    // Walking dead centre into it would stick: lean to one side.
    const length = Math.hypot(dx, dz);
    if (length > 0 && Math.abs(nx * dz - nz * dx) < length * 0.2) {
      const lean = (length * 0.6) / min;
      [nx, nz] = [nx - nz * lean, nz + nx * lean];
      const n = Math.hypot(nx, nz);
      nx /= n;
      nz /= n;
    }
    const x = s.x + nx * min;
    const z = s.z + nz * min;
    if (isClear(map, x, z, radius)) {
      pos.x = x;
      pos.z = z;
    }
    return false;
  });
}

/** Direction codes in `map.belts` (0 = no belt). */
export const BELT_DIRS = Object.freeze([null, [1, 0], [-1, 0], [0, 1], [0, -1]]);

/** Writes the velocity a conveyor gives at a position into `out`; false if there is no belt there. */
export function beltVector(map, x, z, out) {
  if (!map.belts) return false;
  const col = cellX(map, x);
  const row = cellZ(map, z);
  if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) return false;
  const dir = BELT_DIRS[map.belts[row * map.cols + col]];
  if (!dir) return false;
  out.x = dir[0] * BELT_SPEED;
  out.z = dir[1] * BELT_SPEED;
  return true;
}

export function lineOfSight(map, ax, az, bx, bz) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL_SIZE / 4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (blocksShots(map, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

/** True if a circle overlaps no unwalkable cell. */
export function isClear(map, x, z, radius) {
  for (let row = cellZ(map, z - radius); row <= cellZ(map, z + radius); row++) {
    for (let col = cellX(map, x - radius); col <= cellX(map, x + radius); col++) {
      if (tileAtCell(map, col, row) === TILE.GROUND) continue;
      const half = CELL_SIZE / 2;
      const dx = Math.max(Math.abs(x - cellCenterX(map, col)) - half, 0);
      const dz = Math.max(Math.abs(z - cellCenterZ(map, row)) - half, 0);
      if (dx * dx + dz * dz < radius * radius) return false;
    }
  }
  return true;
}

/** Moves `pos` ({x,z}, mutated) by (dx,dz), sliding along obstacles. */
export function moveCircle(map, pos, dx, dz, radius) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (CELL_SIZE / 4)));
  for (let i = 0; i < steps; i++) {
    if (isClear(map, pos.x + dx / steps, pos.z, radius)) pos.x += dx / steps;
    if (isClear(map, pos.x, pos.z + dz / steps, radius)) pos.z += dz / steps;
    leaveSolids(map, pos, dx / steps, dz / steps, radius);
  }
  return pos;
}

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Breadth-first paths toward one target, shared by every chasing enemy.
 * Call `update` with the target (cheap unless it changed cell), then `direction` per enemy.
 */
export function createFlowField(map, maxSteps = 40) {
  const distance = new Int32Array(map.cols * map.rows);
  const queue = new Int32Array(map.cols * map.rows);
  let targetIndex = -1;
  const open = (col, row) => tileAtCell(map, col, row) === TILE.GROUND;
  // Diagonal steps may not cut an obstacle's corner.
  const passable = (col, row, dc, dr) =>
    open(col + dc, row + dr) && (!dc || !dr || (open(col + dc, row) && open(col, row + dr)));

  return {
    update(x, z) {
      const col = cellX(map, x);
      const row = cellZ(map, z);
      if (!open(col, row)) return;
      const start = row * map.cols + col;
      if (start === targetIndex) return;
      targetIndex = start;
      distance.fill(-1);
      distance[start] = 0;
      queue[0] = start;
      for (let head = 0, tail = 1; head < tail; head++) {
        const index = queue[head];
        if (distance[index] >= maxSteps) continue;
        const c = index % map.cols;
        const r = (index - c) / map.cols;
        for (const [dc, dr] of NEIGHBOURS) {
          if (!passable(c, r, dc, dr)) continue;
          const next = index + dr * map.cols + dc;
          if (distance[next] !== -1) continue;
          distance[next] = distance[index] + 1;
          queue[tail++] = next;
        }
      }
    },
    /** Writes a unit vector toward the target into `out`; false if there is no known path. */
    direction(x, z, out) {
      const col = cellX(map, x);
      const row = cellZ(map, z);
      if (targetIndex < 0 || !open(col, row)) return false;
      const here = distance[row * map.cols + col];
      if (here <= 0) return false;
      let best = here;
      let bestCol = col;
      let bestRow = row;
      for (const [dc, dr] of NEIGHBOURS) {
        if (!passable(col, row, dc, dr)) continue;
        const d = distance[(row + dr) * map.cols + col + dc];
        if (d >= 0 && d < best) {
          best = d;
          bestCol = col + dc;
          bestRow = row + dr;
        }
      }
      const vx = cellCenterX(map, bestCol) - x;
      const vz = cellCenterZ(map, bestRow) - z;
      const length = Math.hypot(vx, vz);
      if (best === here || length === 0) return false;
      out.x = vx / length;
      out.z = vz / length;
      return true;
    },
  };
}

/** Cells reachable on foot from a world position, as a Uint8Array of 0/1. */
export function reachableCells(map, x, z) {
  const field = new Uint8Array(map.cols * map.rows);
  if (!isWalkable(map, x, z)) return field;
  const stack = [cellZ(map, z) * map.cols + cellX(map, x)];
  field[stack[0]] = 1;
  while (stack.length) {
    const index = stack.pop();
    const c = index % map.cols;
    const r = (index - c) / map.cols;
    for (const [dc, dr] of NEIGHBOURS.slice(0, 4)) {
      const next = index + dr * map.cols + dc;
      if (tileAtCell(map, c + dc, r + dr) !== TILE.GROUND || field[next]) continue;
      field[next] = 1;
      stack.push(next);
    }
  }
  return field;
}
