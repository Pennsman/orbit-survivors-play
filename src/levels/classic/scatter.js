// Deterministic prop placement for the classic planets' scenery. Pure (no three), so node can test it.
//
// The map is covered by a jittered lattice. Every lattice point has a fixed position and three fixed random
// numbers (a, b, c) from the planet seed, so the same props stand in the same places on every visit. Points
// next to the pad or a site are blocked once per map. Each frame `each` visits only the points near the player,
// reusing one `spot` object: nothing is allocated.
import { CELL_SIZE, HAZARD_RADIUS } from '../../core/config.js?v=e6a436d';
import { TILE, tileAt } from '../../core/map.js?v=e6a436d';
import { hash2 } from '../../world/noise.js?v=e6a436d';

/** Radius around each kind of site where no scenery stands, so that it never hides one from the camera. */
export const SITE_CLEAR = Object.freeze({
  lair: 15, tower: 13, cage: 13, treasure: 9, boss: 22, hazard: HAZARD_RADIUS + 5,
});
export const PAD_CLEAR = 16;

const smooth = (t) => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};

/** The lattice for one map. `step` is the spacing in world units. */
export function createScatter(map, seed, step = 6, sites = map.sites) {
  const width = map.cols * CELL_SIZE;
  const depth = map.rows * CELL_SIZE;
  const nx = Math.ceil(width / step);
  const nz = Math.ceil(depth / step);
  const x0 = -width / 2;
  const z0 = -depth / 2;
  const blocked = new Uint8Array(nx * nz);
  const jitterX = (ix, iz) => x0 + (ix + 0.12 + 0.76 * hash2(ix, iz, seed + 91)) * step;
  const jitterZ = (ix, iz) => z0 + (iz + 0.12 + 0.76 * hash2(ix, iz, seed + 92)) * step;

  const block = (cx, cz, radius) => {
    const reach = Math.ceil(radius / step) + 1;
    const mx = Math.floor((cx - x0) / step);
    const mz = Math.floor((cz - z0) / step);
    for (let iz = Math.max(0, mz - reach); iz <= Math.min(nz - 1, mz + reach); iz++) {
      for (let ix = Math.max(0, mx - reach); ix <= Math.min(nx - 1, mx + reach); ix++) {
        if (Math.hypot(jitterX(ix, iz) - cx, jitterZ(ix, iz) - cz) < radius) blocked[iz * nx + ix] = 1;
      }
    }
  };
  block(map.start.x, map.start.z, PAD_CLEAR);
  for (const site of sites) block(site.x, site.z, SITE_CLEAR[site.type] ?? 12);

  const spot = { x: 0, z: 0, tile: 0, a: 0, b: 0, c: 0, key: 0 };

  return {
    step, nx, nz, blocked, spot,
    /** Calls `visit(spot)` for every free lattice point within `radius` of (px, pz). `spot` is reused. */
    each(px, pz, radius, visit) {
      const ixa = Math.max(0, Math.floor((px - radius - x0) / step));
      const ixb = Math.min(nx - 1, Math.floor((px + radius - x0) / step));
      const iza = Math.max(0, Math.floor((pz - radius - z0) / step));
      const izb = Math.min(nz - 1, Math.floor((pz + radius - z0) / step));
      const limit = radius * radius;
      for (let iz = iza; iz <= izb; iz++) {
        for (let ix = ixa; ix <= ixb; ix++) {
          const key = iz * nx + ix;
          if (blocked[key]) continue;
          const x = jitterX(ix, iz);
          const z = jitterZ(ix, iz);
          const dx = x - px;
          const dz = z - pz;
          if (dx * dx + dz * dz > limit) continue;
          spot.x = x;
          spot.z = z;
          spot.key = key;
          spot.tile = tileAt(map, x, z);
          spot.a = hash2(ix, iz, seed);
          spot.b = hash2(ix, iz, seed + 1);
          spot.c = hash2(ix, iz, seed + 2);
          visit(spot);
        }
      }
    },
  };
}

/**
 * How many of the 8 directions have walkable ground `reach` away from (x, z); the average direction towards
 * it goes in `out` ({x, z}, unit length or zero). Used to find cliff edges and to lean props over them.
 */
const RING = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
export function openward(map, x, z, reach, out) {
  let n = 0;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < 8; i++) {
    if (tileAt(map, x + RING[i][0] * reach, z + RING[i][1] * reach) !== TILE.GROUND) continue;
    n++;
    sx += RING[i][0];
    sz += RING[i][1];
  }
  const len = Math.hypot(sx, sz);
  out.x = len ? sx / len : 0;
  out.z = len ? sz / len : 0;
  return n;
}

/**
 * Top of the solid thing at a spot: what a prop stands on. `walls(c, r)` and `mountains(x, z)` come from the
 * terrain builder's own height rules; the ground, rivers and ravines count as 0.
 */
export function standHeight(tile, x, z, walls, mountains) {
  if (tile === TILE.WALL) return walls(x, z);
  if (tile === TILE.MOUNTAIN) return mountains(x, z);
  return 0;
}

/**
 * How much of its height a tall prop keeps (0..1): things next to the player and things between the camera
 * and the player shrink, so nothing blocks the view of the fight. (camX, camZ) is the camera in render
 * coordinates; (x, z) the prop in render coordinates (the player is the origin).
 */
export function viewScale(x, z, camX, camZ, near = 12, far = 30) {
  let keep = smooth((Math.hypot(x, z) - near) / (far - near));
  const len = Math.hypot(camX, camZ);
  if (len > 0.001) {
    const ux = -camX / len;
    const uz = -camZ / len;
    const s = (x - camX) * ux + (z - camZ) * uz;
    const side = Math.abs((x - camX) * -uz + (z - camZ) * ux);
    if (s > 0 && s < len + 16 && side < 11) keep = Math.min(keep, 0.2 + 0.8 * smooth((side - 3) / 8));
  }
  return keep;
}

export { smooth };

/** Height rules matching src/world/terrainGeometry.js, for `standHeight`. `builder` is a terrain builder. */
export function heightRules(map, planet, theme, builder) {
  const seed = (planet.seed ^ 0x7e44) >>> 0;
  const cellC = (x) => Math.floor(x / CELL_SIZE + map.cols / 2);
  const cellR = (z) => Math.floor(z / CELL_SIZE + map.rows / 2);
  return {
    walls(x, z) {
      const roll = hash2(cellC(x), cellR(z), seed + 4);
      if (theme.wallHeight) return theme.wallHeight[0] + roll * theme.wallHeight[1];
      return roll < 0.2 ? 5 : 3.2;
    },
    mountains: (x, z) => builder.mountainHeight(Math.round((x / CELL_SIZE + map.cols / 2) * 2), Math.round((z / CELL_SIZE + map.rows / 2) * 2)),
  };
}

/** True for render positions well behind the camera (which looks from (camX, camZ) towards the player), so never seen. */
export function behindCamera(x, z, camX, camZ) {
  const len = Math.hypot(camX, camZ);
  if (len < 0.001) return false;
  return ((x - camX) * -camX + (z - camZ) * -camZ) / len < -6;
}
