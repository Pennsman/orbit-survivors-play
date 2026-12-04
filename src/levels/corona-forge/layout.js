// Where the giants left their things. Pure (no three): everything is derived from the map and the planet
// seed, so the same world always has the same landmarks, and node can test it.
//
//   anvils, ingots  sit on top of wall cells (the walls ARE the giants' anvils and ingot stacks)
//   weapons         colossal swords, axes and hammers stuck in open ground, in small forests
//   braziers        forge-fires with a bellows, standing against walls
//   crucibles       pots of molten metal beside the channels
//
// Nothing here collides with anything.

import { TILE, tileAtCell, cellCenterX, cellCenterZ } from '../../core/map.js?v=9b25b7f';
import { hash2 } from '../../world/noise.js?v=9b25b7f';
import level from './level.js?v=9b25b7f';

const { GROUND, WALL, RIVER } = TILE;
const TAU = Math.PI * 2;

export const WEAPON = Object.freeze({ SWORD: 0, AXE: 1, HAMMER: 2 });

/** The terrain's own seed: wall heights below must match terrainGeometry.js. */
export const seedFor = (planet) => (planet.seed ^ 0x7e44) >>> 0;

export function wallTop(c, r, seed) {
  const [low, span] = level.theme.wallHeight;
  return low + hash2(c, r, seed + 4) * span;
}

/** Distance kept clear of each kind of site, for the tall things stuck in open ground. */
const CLEAR = Object.freeze({ boss: 24, hazard: 13, lair: 12, tower: 12, cage: 12, treasure: 10 });
const START_CLEAR = 17;

function sitesOf(map) {
  return [{ x: map.start.x, z: map.start.z, gap: START_CLEAR }, ...(map.sites ?? [])
    .map((s) => ({ x: s.x, z: s.z, gap: CLEAR[s.type] ?? 11 }))];
}

/**
 * Cells chosen by `wanted(c, r)`, thinned so that each is the lowest roll within `radius` cells and under
 * `density`. Returns [c, r, roll] triples.
 */
function pick(map, salt, density, radius, wanted) {
  const { cols, rows } = map;
  const roll = (c, r) => hash2(c, r, salt);
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const own = roll(c, r);
      if (own >= density || !wanted(c, r)) continue;
      let best = true;
      for (let dr = -radius; dr <= radius && best; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          if ((dc || dr) && roll(c + dc, r + dr) < own && wanted(c + dc, r + dr)) { best = false; break; }
        }
      }
      if (best) out.push([c, r, own]);
    }
  }
  return out;
}

const touches = (map, c, r, tile, reach) => {
  for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) if (tileAtCell(map, c + dc, r + dr) === tile) return true;
  return false;
};

export function planLandmarks(map, planet) {
  const seed = seedFor(planet);
  const sites = sitesOf(map);
  const wall = (c, r) => tileAtCell(map, c, r) === WALL;
  const free = (x, z, extra = 0) => sites.every((s) => Math.hypot(s.x - x, s.z - z) > s.gap + extra);

  // Anvils: sparse and big, on wall cells.
  const anvilCells = pick(map, seed + 500, 0.7, 2, wall);
  const taken = new Set(anvilCells.map(([c, r]) => r * map.cols + c));
  const anvils = anvilCells.map(([c, r, roll]) => ({
    x: cellCenterX(map, c), z: cellCenterZ(map, r), y: wallTop(c, r, seed),
    yaw: Math.floor(hash2(c, r, seed + 501) * 4) * (Math.PI / 2) + (hash2(c, r, seed + 502) - 0.5) * 0.25,
    scale: 1.45 + roll * 0.5 + hash2(c, r, seed + 503) * 0.35,
    heat: hash2(c, r, seed + 504),
  }));

  // Ingot stacks: on wall cells that are not next to an anvil.
  const stackable = (c, r) => wall(c, r) && !taken.has(r * map.cols + c)
    && ![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dc, dr]) => taken.has((r + dr) * map.cols + c + dc));
  const ingots = pick(map, seed + 510, 0.75, 1, stackable).map(([c, r, roll]) => ({
    x: cellCenterX(map, c) + (hash2(c, r, seed + 511) - 0.5) * 1.2,
    z: cellCenterZ(map, r) + (hash2(c, r, seed + 512) - 0.5) * 1.2,
    y: wallTop(c, r, seed),
    yaw: hash2(c, r, seed + 513) * TAU,
    scale: 1.25 + roll * 0.9,
    heat: hash2(c, r, seed + 514),
  }));

  // Forge-fires: open ground against a wall, away from everything.
  const hearth = (c, r) => tileAtCell(map, c, r) === GROUND && touches(map, c, r, WALL, 1) && free(cellCenterX(map, c), cellCenterZ(map, r), 2);
  const braziers = pick(map, seed + 520, 0.4, 6, hearth).map(([c, r, roll]) => {
    // Faces away from the wall it stands against.
    let ax = 0;
    let az = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (wall(c + dc, r + dr)) { ax -= dc; az -= dr; }
    return {
      x: cellCenterX(map, c), z: cellCenterZ(map, r),
      yaw: ax || az ? Math.atan2(ax, az) : hash2(c, r, seed + 521) * TAU,
      scale: 1.2 + roll * 0.8,
    };
  });

  // Crucibles: on the banks of the molten channels.
  const bank = (c, r) => tileAtCell(map, c, r) === GROUND && touches(map, c, r, RIVER, 2) && !touches(map, c, r, RIVER, 1)
    && free(cellCenterX(map, c), cellCenterZ(map, r), 2);
  const crucibles = pick(map, seed + 530, 0.7, 5, bank).map(([c, r, roll]) => ({
    x: cellCenterX(map, c), z: cellCenterZ(map, r), yaw: hash2(c, r, seed + 531) * TAU, scale: 1.3 + roll * 0.9,
  }));

  // Forests of colossal weapons: a few to a clump, in open ground, never near a site.
  const weapons = [];
  const BLOCK = 5;
  for (let br = 0; br * BLOCK < map.rows; br++) {
    for (let bc = 0; bc * BLOCK < map.cols; bc++) {
      if (hash2(bc, br, seed + 540) > 0.55) continue;
      const cx = (bc + 0.15 + hash2(bc, br, seed + 541) * 0.7) * BLOCK;
      const cz = (br + 0.15 + hash2(bc, br, seed + 542) * 0.7) * BLOCK;
      const members = 1 + Math.floor(hash2(bc, br, seed + 543) * 3.4);
      const lean = (hash2(bc, br, seed + 544) - 0.5) * 0.5; // a clump leans together, more or less
      const turn = hash2(bc, br, seed + 545) * TAU;
      for (let m = 0; m < members; m++) {
        const k = bc * 131 + br * 977 + m * 7;
        const a = hash2(k, m, seed + 546) * TAU;
        const d = m ? 1.5 + hash2(k, m, seed + 547) * 4.5 : 0;
        const c = Math.floor(cx + Math.cos(a) * d);
        const r = Math.floor(cz + Math.sin(a) * d);
        if (tileAtCell(map, c, r) !== GROUND) continue;
        const x = cellCenterX(map, c) + (hash2(k, m, seed + 548) - 0.5) * 3;
        const z = cellCenterZ(map, r) + (hash2(k, m, seed + 549) - 0.5) * 3;
        if (!free(x, z)) continue;
        const roll = hash2(k, m, seed + 550);
        const kind = roll < 0.56 ? WEAPON.SWORD : roll < 0.78 ? WEAPON.AXE : WEAPON.HAMMER;
        weapons.push({
          kind, x, z,
          yaw: turn + (hash2(k, m, seed + 551) - 0.5) * 1.2,
          // Each leans a little its own way, around the clump's lean.
          lean: lean + (hash2(k, m, seed + 552) - 0.5) * 0.3,
          leanYaw: turn + (hash2(k, m, seed + 553) - 0.5) * 0.8,
          scale: 0.55 + hash2(k, m, seed + 554) * 0.95,
          tone: hash2(k, m, seed + 555),
        });
      }
    }
  }
  return { anvils, ingots, braziers, crucibles, weapons };
}

