// Turns one square chunk of the collision grid into vertex arrays. Pure.
// Geometry is in map coordinates. Cells outside the map count as mountain.
//
// Every cell is split 2x2, so edges are at most 2 units long (the horizon bend only moves vertices).
// Natural barriers get their shared lattice points nudged, which rounds off the grid staircase while
// staying within about a unit of the collision cells. Walls stay exactly on the grid.
import { CELL_SIZE } from '../core/config.js?v=f47e5cd';
import { TILE, tileAtCell } from '../core/map.js?v=f47e5cd';
import { hash2, valueNoise } from './noise.js?v=f47e5cd';
import { patchShader } from './patches.js?v=f47e5cd';

export const CHUNK_CELLS = 12;
export const MARGIN_CELLS = 24; // scenery drawn beyond the map edge
export const RAVINE_DEPTH = 10;
export const RIVER_DEPTH = 1.2;
export const GROUND_UV = 32;    // world units per ground texture repeat
export const LIQUID_UV = 16;

const { GROUND, MOUNTAIN, RAVINE, RIVER, WALL } = TILE;
const HALF = CELL_SIZE / 2;
const MAX_DEPTH = 5;
const MAX_PEAK = 10.5;

const level = (tile) => (tile === RAVINE ? -RAVINE_DEPTH : tile === RIVER ? -RIVER_DEPTH : 0);

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const linear = (hex) => [toLinear((hex >> 16) / 255), toLinear(((hex >> 8) & 255) / 255), toLinear((hex & 255) / 255)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale = (c, s) => [c[0] * s, c[1] * s, c[2] * s];

// A cell edge, ordered so a face built from `a` to `b` faces away from the cell.
// a, m, b are lattice steps within the cell (0..2).
const EDGES = [
  { dc: 0, dr: -1, a: [2, 0], m: [1, 0], b: [0, 0] },
  { dc: 0, dr: 1, a: [0, 2], m: [1, 2], b: [2, 2] },
  { dc: -1, dr: 0, a: [0, 0], m: [0, 1], b: [0, 2] },
  { dc: 1, dr: 0, a: [2, 2], m: [2, 1], b: [2, 0] },
];

export function createTerrainBuilder(map, planet, theme) {
  const seed = (planet.seed ^ 0x7e44) >>> 0;
  const tile = (c, r) => tileAtCell(map, c, r);
  const isDeck = (c, r) => c >= 0 && r >= 0 && c < map.cols && r < map.rows && map.deck?.[r * map.cols + c] === 1;
  const worldX = (i) => (i / 2 - map.cols / 2) * CELL_SIZE;
  const worldZ = (j) => (j / 2 - map.rows / 2) * CELL_SIZE;
  const patch = patchShader(planet);

  const palette = {
    mountain: { foot: linear(theme.mountain.foot), mid: linear(theme.mountain.mid), top: linear(theme.mountain.top) },
    ravine: { rim: linear(theme.ravine.rim), wall: linear(theme.ravine.wall), deep: linear(theme.ravine.deep) },
    wall: { base: linear(theme.wall.base), mid: linear(theme.wall.mid), alt: linear(theme.wall.alt), top: linear(theme.wall.top) },
    river: { bank: linear(theme.river.bank), rim: linear(theme.river.rim) },
    deck: { plank: linear(theme.deck.plank), alt: linear(theme.deck.alt), post: linear(theme.deck.post) },
    pebble: linear(theme.pebble),
    crystals: theme.crystals === true,
    wallHeight: theme.wallHeight,
  };
  const regions = (map.regions ?? []).map((region, id) => ({
    ...region,
    tint: linear(theme.regionTints[(id + Math.floor(region.tone * 4)) % theme.regionTints.length]),
  }));

  /** The (up to four) cells touching lattice point (i, j), as [col, row] pairs. */
  function touching(i, j) {
    const cols = i % 2 === 0 ? [i / 2 - 1, i / 2] : [(i - 1) / 2];
    const rows = j % 2 === 0 ? [j / 2 - 1, j / 2] : [(j - 1) / 2];
    return rows.flatMap((r) => cols.map((c) => [c, r]));
  }

  const points = new Map();
  /** Map position of a lattice point, after nudging. */
  function point(i, j) {
    const key = (i + 1000) * 10000 + j + 1000;
    let p = points.get(key);
    if (p) return p;
    const cells = touching(i, j);
    const tiles = cells.map(([c, r]) => tile(c, r));
    let dx = 0;
    let dz = 0;
    if (!tiles.includes(WALL) && !(i % 2 && j % 2)) {
      const solid = tiles.filter((t) => t !== GROUND).length;
      const mixed = tiles.some((t) => t !== tiles[0]);
      const corner = tiles.length === 4;
      if (corner && (solid === 1 || solid === 3)) {
        // Pull the corner diagonally into the odd cell out: convex obstacle corners round off,
        // concave ones fill in.
        const odd = tiles.findIndex((t) => (t === GROUND) === (solid === 3));
        const amount = solid === 1 ? 1.1 : 0.7;
        dx = (cells[odd][0] - i / 2 + 0.5) * 2 * amount;
        dz = (cells[odd][1] - j / 2 + 0.5) * 2 * amount;
      } else {
        const amount = mixed ? 0.5 : 0.35;
        // On a straight boundary only move across it.
        const alongX = !corner ? i % 2 === 1 : tiles[0] === tiles[1] && tiles[2] === tiles[3] && mixed;
        const alongZ = !corner ? j % 2 === 1 : tiles[0] === tiles[2] && tiles[1] === tiles[3] && mixed;
        if (!mixed || !alongX) dx = (hash2(i, j, seed) - 0.5) * 2 * amount;
        if (!mixed || !alongZ) dz = (hash2(i, j, seed + 1) - 0.5) * 2 * amount;
      }
    }
    p = [worldX(i) + dx, worldZ(j) + dz];
    points.set(key, p);
    return p;
  }

  const depths = new Map();
  /** How many cells a mountain cell is from open space, capped. */
  function depth(c, r) {
    const key = (c + 500) * 5000 + r + 500;
    let d = depths.get(key);
    if (d !== undefined) return d;
    d = MAX_DEPTH;
    search: for (let ring = 1; ring < MAX_DEPTH; ring++) {
      for (let k = -ring; k <= ring; k++) {
        if ([[k, -ring], [k, ring], [-ring, k], [ring, k]].some(([x, y]) => tile(c + x, r + y) !== MOUNTAIN)) {
          d = ring;
          break search;
        }
      }
    }
    depths.set(key, d);
    return d;
  }

  const heights = new Map();
  function mountainHeight(i, j) {
    const key = (i + 1000) * 10000 + j + 1000;
    let h = heights.get(key);
    if (h !== undefined) return h;
    const cells = touching(i, j);
    if (cells.some(([c, r]) => tile(c, r) !== MOUNTAIN)) h = 2.6 + hash2(i, j, seed + 2) * 1.8;
    else {
      const average = cells.reduce((sum, [c, r]) => sum + depth(c, r), 0) / cells.length;
      const rough = (hash2(i, j, seed + 3) - 0.5) * 2.8 + valueNoise(i / 9, j / 9, seed) * 1.8;
      // Capped so distant ranges leave the sky, and the orbiting station, in view.
      h = Math.min(MAX_PEAK, Math.max(3.2, 2.8 + average * 1.25 + rough));
    }
    heights.set(key, h);
    return h;
  }

  const mountainColor = (y) => (y < 4
    ? mix(palette.mountain.foot, palette.mountain.mid, Math.max(0, y) / 4)
    : mix(palette.mountain.mid, palette.mountain.top, Math.min(1, (y - 4) / 4.5)));

  const wallHeight = (c, r) => {
    const roll = hash2(c, r, seed + 4);
    if (palette.wallHeight) return palette.wallHeight[0] + roll * palette.wallHeight[1];
    if (planet.terrain === 'industrial') return roll < 0.2 ? 5 : 3.2; // flat factory blocks
    return 2.4 + roll * 2.8; // ruins
  };

  function groundTint(i, j, x, z) {
    let total = 0;
    const out = [0, 0, 0];
    for (const region of regions) {
      const weight = 1 / (((x - region.x) ** 2 + (z - region.z) ** 2) / 1600 + 0.2) ** 3;
      total += weight;
      for (let k = 0; k < 3; k++) out[k] += region.tint[k] * weight;
    }
    const base = patch(x, z, total ? scale(out, 1 / total) : [1, 1, 1]);
    // Darkened ground at the foot of anything impassable.
    const shaded = touching(i, j).some(([c, r]) => tile(c, r) !== GROUND);
    return shaded ? scale(base, 0.55) : base;
  }

  /** Returns `{ground, rock, liquid, crystal}`, each `{position, color, uv}` number arrays. */
  function build(c0, r0, size = CHUNK_CELLS) {
    const layer = () => ({ position: [], color: [], uv: [] });
    const out = { ground: layer(), rock: layer(), liquid: layer(), crystal: layer() };

    const tri = (target, a, b, c, ca, cb = ca, cc = ca) => {
      target.position.push(...a, ...b, ...c);
      target.color.push(...ca, ...cb, ...cc);
    };
    /** a, b, c, d counter-clockwise seen from the front. */
    const quad = (target, a, b, c, d, ca, cb = ca, cc = ca, cd = ca) => {
      tri(target, a, b, c, ca, cb, cc);
      tri(target, a, c, d, ca, cc, cd);
    };
    /** Vertical face over the edge a -> b, between heights given per end. */
    const face = (target, a, b, lowA, lowB, highA, highB, lowColor, highColor) => quad(
      target,
      [a[0], lowA, a[1]], [b[0], lowB, b[1]], [b[0], highB, b[1]], [a[0], highA, a[1]],
      lowColor, lowColor, highColor, highColor,
    );
    /** Four horizontal sub-quads over a cell. */
    function surface(target, c, r, heightAt, colorAt, uvSize) {
      for (let sj = 0; sj < 2; sj++) {
        for (let si = 0; si < 2; si++) {
          const corners = [[si, sj], [si, sj + 1], [si + 1, sj + 1], [si + 1, sj]].map(([u, v]) => {
            const i = c * 2 + u;
            const j = r * 2 + v;
            const [x, z] = point(i, j);
            return { p: [x, heightAt(i, j), z], color: colorAt(i, j, x, z) };
          });
          // Split along the diagonal from the cell's corner to its centre, so a corner that was pulled
          // far inwards cannot fold a triangle over.
          const [a, b, cc, d] = si === sj ? corners : [...corners.slice(1), corners[0]];
          const shade = target === out.rock ? 0.9 + hash2(c * 2 + si, r * 2 + sj, seed + 5) * 0.2 : 1;
          quad(target, a.p, b.p, cc.p, d.p,
            scale(a.color, shade), scale(b.color, shade), scale(cc.color, shade), scale(d.color, shade));
          if (uvSize) {
            for (const q of [a, b, cc, a, cc, d]) target.uv.push(q.p[0] / uvSize, q.p[2] / uvSize);
          }
        }
      }
    }
    /** An axis-aligned box without a bottom. */
    function box(target, x, z, halfX, halfZ, low, high, color, topColor = color) {
      const [x0, x1, z0, z1] = [x - halfX, x + halfX, z - halfZ, z + halfZ];
      quad(target, [x0, high, z0], [x0, high, z1], [x1, high, z1], [x1, high, z0], topColor);
      const sides = [[[x1, z0], [x0, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]]];
      for (const [a, b] of sides) face(target, a, b, low, low, high, high, scale(color, 0.75), color);
    }
    /** The two lattice segments along one edge of a cell. */
    const segments = (c, r, edge) => {
      const at = ([u, v]) => [c * 2 + u, r * 2 + v];
      return [[at(edge.a), at(edge.m)], [at(edge.m), at(edge.b)]];
    };

    function ground(c, r) {
      surface(out.ground, c, r, () => 0, (i, j, x, z) => groundTint(i, j, x, z), GROUND_UV);
      const x = worldX(c * 2 + 1);
      const z = worldZ(r * 2 + 1);

      // A bright lip wherever the ground ends in a drop.
      for (const edge of EDGES) {
        const next = tile(c + edge.dc, r + edge.dr);
        if (next !== RAVINE && next !== RIVER) continue;
        const color = next === RAVINE ? palette.ravine.rim : palette.river.rim;
        for (const [s, e] of segments(c, r, edge)) {
          const a = point(...s);
          const b = point(...e);
          const inner = (p) => [p[0] - edge.dc * 0.55, 0.05, p[1] - edge.dr * 0.55];
          quad(out.rock, [a[0], 0.05, a[1]], [b[0], 0.05, b[1]], inner(b), inner(a), color);
        }
      }

      if (isDeck(c, r)) deck(c, r, x, z);
      else if (hash2(c, r, seed + 6) < 0.11) {
        // Flat pebbles: kept very low so they never read as obstacles.
        for (let k = 0; k < 3; k++) {
          const px = x + (hash2(c, r, seed + 7 + k) - 0.5) * 3;
          const pz = z + (hash2(c, r, seed + 10 + k) - 0.5) * 3;
          const s = 0.2 + hash2(c, r, seed + 13 + k) * 0.35;
          const top = [px, s * 0.55, pz];
          const base = [[px - s, 0, pz - s * 0.5], [px, 0, pz + s], [px + s, 0, pz - s * 0.6]];
          for (let n = 0; n < 3; n++) tri(out.rock, base[n], base[(n + 1) % 3], top, palette.pebble);
        }
      }
    }

    function deck(c, r, x, z) {
      // Planks lie parallel to the river, which is found by looking along each axis.
      let besideX = 0;
      let besideZ = 0;
      for (let k = -3; k <= 3; k++) {
        if (tile(c + k, r) === RIVER) besideX++;
        if (tile(c, r + k) === RIVER) besideZ++;
      }
      const alongX = besideX >= besideZ;
      for (let k = 0; k < 3; k++) {
        const offset = (k - 1) * (CELL_SIZE / 3);
        const color = (k + c + r) % 2 ? palette.deck.plank : palette.deck.alt;
        for (let half = -1; half <= 1; half += 2) {
          const px = alongX ? x + half : x + offset;
          const pz = alongX ? z + offset : z + half;
          const hx = alongX ? 1 : 0.52;
          const hz = alongX ? 0.52 : 1;
          quad(out.rock, [px - hx, 0.09, pz - hz], [px - hx, 0.09, pz + hz],
            [px + hx, 0.09, pz + hz], [px + hx, 0.09, pz - hz], color);
        }
      }
      for (const edge of EDGES) {
        if (tile(c + edge.dc, r + edge.dr) !== RIVER) continue;
        const [i, j] = segments(c, r, edge)[0][0];
        const [px, pz] = point(i, j);
        box(out.rock, px + edge.dc * 0.35, pz + edge.dr * 0.35, 0.28, 0.28, -RIVER_DEPTH, 1.1, palette.deck.post);
      }
    }

    /** Ravine and river cells: a sunken floor plus the banks below neighbouring ground. */
    function sunken(c, r, own) {
      const low = level(own);
      if (own === RAVINE) surface(out.rock, c, r, () => low, () => palette.ravine.deep);
      else surface(out.liquid, c, r, () => low, () => [1, 1, 1], LIQUID_UV);
      for (const edge of EDGES) {
        const next = tile(c + edge.dc, r + edge.dr);
        // Mountains and walls draw their own faces down to this level.
        if (!((next === GROUND || next === RIVER) && level(next) > low)) continue;
        const high = level(next);
        for (const [s, e] of segments(c, r, edge)) {
          const a = point(...e); // reversed: the bank faces into this cell
          const b = point(...s);
          if (own === RIVER) {
            face(out.rock, a, b, low, low, high, high, scale(palette.river.bank, 0.7), palette.river.bank);
          } else {
            const ledge = Math.max(low, high - 3.2);
            face(out.rock, a, b, ledge, ledge, high, high, palette.ravine.wall, mix(palette.ravine.wall, palette.ravine.rim, 0.45));
            face(out.rock, a, b, low, low, ledge, ledge, palette.ravine.deep, palette.ravine.wall);
          }
        }
      }
    }

    function mountain(c, r) {
      surface(out.rock, c, r, mountainHeight, (i, j) => mountainColor(mountainHeight(i, j)));
      for (const edge of EDGES) {
        const next = tile(c + edge.dc, r + edge.dr);
        if (next === MOUNTAIN) continue;
        const low = level(next);
        for (const [s, e] of segments(c, r, edge)) {
          const a = point(...s);
          const b = point(...e);
          face(out.rock, a, b, low, low, mountainHeight(...s), mountainHeight(...e),
            scale(palette.mountain.foot, 0.75), palette.mountain.mid);
        }
      }
    }

    function wall(c, r) {
      const high = wallHeight(c, r);
      surface(out.rock, c, r, () => high, () => palette.wall.top);
      for (const edge of EDGES) {
        const next = tile(c + edge.dc, r + edge.dr);
        const low = next === WALL ? wallHeight(c + edge.dc, r + edge.dr) : level(next);
        if (low >= high) continue;
        segments(c, r, edge).forEach(([s, e], half) => {
          const a = point(...s);
          const b = point(...e);
          // Courses of blocks: a dark plinth, staggered stones, then a bright coping.
          const cuts = [low, low + (high - low) * 0.22, low + (high - low) * 0.54, high - 0.35, high];
          const stagger = (c + r + half) % 2;
          const colors = [
            palette.wall.base,
            stagger ? palette.wall.mid : palette.wall.alt,
            stagger ? palette.wall.alt : palette.wall.mid,
            palette.wall.top,
          ];
          for (let k = 0; k < 4; k++) {
            if (cuts[k + 1] <= cuts[k]) continue;
            face(out.rock, a, b, cuts[k], cuts[k], cuts[k + 1], cuts[k + 1], colors[k], colors[k]);
          }
        });
      }
      const x = worldX(c * 2 + 1);
      const z = worldZ(r * 2 + 1);
      if (palette.crystals) crystals(c, r, x, z, high);
      else if (hash2(c, r, seed + 20) < 0.45) {
        const size = 0.5 + hash2(c, r, seed + 21) * 0.6;
        box(out.rock, x + (hash2(c, r, seed + 22) - 0.5) * 2, z + (hash2(c, r, seed + 23) - 0.5) * 2,
          size, size, high, high + 0.5 + size, palette.wall.mid, palette.wall.top);
      }
    }

    function crystals(c, r, x, z, base) {
      for (let k = 0; k < 3; k++) {
        const roll = (n) => hash2(c * 3 + k, r * 3 + n, seed + 30);
        const angle = (k / 3 + roll(0) * 0.2) * Math.PI * 2;
        const px = x + Math.cos(angle) * 0.9;
        const pz = z + Math.sin(angle) * 0.9;
        const radius = 0.6 + roll(1) * 0.55;
        const shoulder = base + 1.2 + roll(2) * 3;
        const tip = [px + Math.cos(angle) * 0.5, shoulder + 1.4, pz + Math.sin(angle) * 0.5];
        const ring = (y, k2) => {
          const turn = (-k2 / 5) * Math.PI * 2;
          return [px + Math.cos(turn) * radius, y, pz + Math.sin(turn) * radius];
        };
        for (let s = 0; s < 5; s++) {
          const color = mix(palette.wall.mid, palette.wall.top, (s % 3) / 3);
          quad(out.crystal, ring(base, s), ring(base, s + 1), ring(shoulder, s + 1), ring(shoulder, s),
            palette.wall.base, palette.wall.base, color, color);
          tri(out.crystal, ring(shoulder, s), ring(shoulder, s + 1), tip, color, color, palette.wall.top);
        }
      }
    }

    for (let r = r0; r < r0 + size; r++) {
      for (let c = c0; c < c0 + size; c++) {
        const own = tile(c, r);
        // A floor under solid cells, seen when the scenery above is thinned to show the player.
        if ((own === MOUNTAIN || own === WALL) && c >= 0 && r >= 0 && c < map.cols && r < map.rows) {
          surface(out.ground, c, r, () => 0, (i, j, x, z) => groundTint(i, j, x, z), GROUND_UV);
        }
        if (own === GROUND) ground(c, r);
        else if (own === MOUNTAIN) mountain(c, r);
        else if (own === WALL) wall(c, r);
        else sunken(c, r, own);
      }
    }
    return out;
  }

  return { build, point, mountainHeight };
}
