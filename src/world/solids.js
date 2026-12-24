// What looks solid is solid. Scenery meshes are marked with `solidify`, and the collector turns the copies
// standing near the player into round obstacles on the map (see setSolids in core/map.js), so collision
// always matches what is drawn. Pure: it only reads the meshes' arrays.
import { STRUCTURE_RADIUS } from '../core/config.js?v=65cfb4c';
import { TILE, tileAt, setSolids } from '../core/map.js?v=65cfb4c';

const marked = new Set();

/** Marks an instanced mesh whose copies block walking and shots. Returns the mesh. */
export function solidify(mesh) {
  marked.add(mesh);
  return mesh;
}

const GRID = 1;          // size of the squares a footprint is built from, in the prop's own units
const CIRCLE = 0.72;     // each square's circle
const LOW = -0.2;        // only the part between these heights can be walked into
const HIGH = 1.3;
const TALL_ENOUGH = 0.45; // flatter than this is stepped over (tracks, foil, decals)
const MIN_RADIUS = 0.6;  // smaller than this is a pebble
const REACH = 80;        // only props this close to the player matter
const INTERVAL = 0.2;    // seconds between rebuilds
const SITE_GAP = 3;      // nothing from the scenery blocks this close to the pad or a site

const footprints = new WeakMap();

/** The circles `[x, z, r, height]` covering the walk-into part of a geometry, in its own units. */
export function footprint(geometry) {
  let circles = footprints.get(geometry);
  if (circles) return circles;
  const position = geometry.attributes.position.array;
  const index = geometry.index?.array;
  const count = index ? index.length : position.length / 3;
  const cells = new Map();
  const sample = (x, y, z) => {
    if (y < LOW || y > HIGH) return;
    const key = Math.floor(x / GRID) * 4096 + Math.floor(z / GRID);
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { x: 0, z: 0, n: 0, top: 0 }));
    cell.x += x;
    cell.z += z;
    cell.n++;
    cell.top = Math.max(cell.top, y);
  };
  for (let t = 0; t + 2 < count; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = (index ? index[t + e] : t + e) * 3;
      const b = (index ? index[t + ((e + 1) % 3)] : t + ((e + 1) % 3)) * 3;
      for (let k = 0; k < 4; k++) {
        const f = k / 4;
        sample(
          position[a] + (position[b] - position[a]) * f,
          position[a + 1] + (position[b + 1] - position[a + 1]) * f,
          position[a + 2] + (position[b + 2] - position[a + 2]) * f,
        );
      }
    }
  }
  circles = [...cells.values()].filter((c) => c.top >= TALL_ENOUGH).map((c) => [c.x / c.n, c.z / c.n, CIRCLE, c.top]);
  footprints.set(geometry, circles);
  return circles;
}

/** Appends the obstacles made by one mesh to `out`. `player` positions meshes that are drawn around them. */
export function meshSolids(mesh, player, map, out) {
  if (!mesh.visible || !mesh.count) return out;
  const circles = footprint(mesh.geometry);
  const m = mesh.instanceMatrix.array;
  for (let i = 0; i < mesh.count; i++) {
    const o = i * 16;
    const wide = (Math.hypot(m[o], m[o + 2]) + Math.hypot(m[o + 8], m[o + 10])) / 2;
    const up = Math.hypot(m[o + 4], m[o + 5], m[o + 6]);
    const y = m[o + 13];
    // Shrunk away, sunk flat, or floating above (or below) the ground.
    if (wide < 0.2 || up < 0.2 || y > 1.2 || y < -0.8) continue;
    const bx = m[o + 12] + mesh.position.x + player.x;
    const bz = m[o + 14] + mesh.position.z + player.z;
    if ((bx - player.x) ** 2 + (bz - player.z) ** 2 > REACH * REACH) continue;
    for (const [lx, lz, lr, top] of circles) {
      const r = lr * wide;
      if (r < MIN_RADIUS || top * up < TALL_ENOUGH) continue;
      const x = bx + m[o] * lx + m[o + 8] * lz;
      const z = bz + m[o + 2] * lx + m[o + 10] * lz;
      if (tileAt(map, x, z) === TILE.GROUND) out.push({ x, z, r, shots: true, h: top * up });
    }
  }
  return out;
}

/** Keeps `game.map`'s solids up to date. `onChange(list)` hears of each rebuild. */
export function createSolids(game, combat, onChange) {
  let wait = 0;
  let map = null;

  return {
    update(dt) {
      wait -= dt;
      if (wait > 0 && map === game.map) return;
      wait = INTERVAL;
      map = game.map;
      const { player } = game;
      const scenery = [];
      for (const mesh of marked) meshSolids(mesh, player, map, scenery);
      const marks = [map.start, ...map.sites];
      const list = scenery.filter((s) => marks.every((k) => Math.hypot(k.x - s.x, k.z - s.z) > s.r + SITE_GAP));
      onChange?.(list);
      // Lairs and towers stop walkers only: shots have to reach them.
      for (const s of combat.structures?.() ?? []) {
        if (s.type !== 'tower' && (s.type !== 'lair' || s.destroyed)) continue;
        if (Math.hypot(s.x - player.x, s.z - player.z) > REACH) continue;
        list.push({ x: s.x, z: s.z, r: STRUCTURE_RADIUS[s.type] * 0.8, shots: false });
      }
      setSolids(map, list);
    },
  };
}
