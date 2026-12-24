// Verdant Deep's plant life, drawn on top of the terrain: tangled vine walls, weeping willows, great vines
// that arc through the air, fern tufts, glowing mushrooms and drifting spores.
//
// Everything is deterministic from the map and the planet seed. Instances are chosen around the player
// every few units of travel (no per-frame allocation), live in MAP coordinates and are moved by the mesh
// position, so the matrices are written rarely. Nothing here collides with anything.
// Eight draw calls: walls, willows, three vine shapes, ferns, mushrooms, spores.
import * as THREE from 'three';
import { applyHorizonBend, rigidBend } from '../../horizonBend.js?v=65cfb4c';
import { CELL_SIZE } from '../../core/config.js?v=65cfb4c';
import { TILE, tileAtCell } from '../../core/map.js?v=65cfb4c';
import { createRng } from '../../core/rng.js?v=65cfb4c';
import { hash2 } from '../../world/noise.js?v=65cfb4c';
import { solidify } from '../../world/solids.js?v=65cfb4c';
import { linear } from '../../world/terrainGeometry.js?v=65cfb4c';

const { GROUND, RAVINE, RIVER, WALL } = TILE;
const TAU = Math.PI * 2;
const REFRESH = 3; // units of travel between instance refreshes

// ---- Geometry kit: tubes, ribbons, leaves and blobs into one vertex-coloured geometry. ----

const palette = new Map();
const col = (hex, mul = 1) => {
  if (!palette.has(hex)) palette.set(hex, linear(hex));
  const c = palette.get(hex);
  return [c[0] * mul, c[1] * mul, c[2] * mul];
};
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
const smooth = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

const C = {
  vineDark: col(0x16351a), vine: col(0x2c6a2c), vineLight: col(0x62a83c), vineBrown: col(0x4a3a1c),
  bark: col(0x2e2216), barkLight: col(0x5a4426), leafDark: col(0x12402a), leaf: col(0x23703a),
  leafLight: col(0x5fb04a), willow: col(0x3f8f48), willowTip: col(0xb4dc6c),
  teal: col(0x5dffc8), pink: col(0xff6ad8), white: [1, 1, 1],
};

function builder() {
  const b = { pos: [], color: [], sway: [], glow: [], index: [] };
  b.vert = (x, y, z, c, s = 0, g = 0) => {
    b.pos.push(x, y, z);
    b.color.push(c[0], c[1], c[2]);
    b.sway.push(s);
    b.glow.push(g);
    return b.pos.length / 3 - 1;
  };
  b.tri = (a, c, d) => b.index.push(a, c, d);
  b.build = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.color, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(b.sway, 1));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(b.glow, 1));
    g.setIndex(b.index);
    g.computeVertexNormals();
    return g;
  };
  return b;
}

/** Uniform Catmull-Rom through control points, `per` samples per span. */
function spline(ctrl, per) {
  const out = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(i - 1, 0)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(i + 2, n - 1)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t
        + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(ctrl[n - 1]);
  return out;
}

/** Parallel-transport frames along a polyline. */
function frames(pts) {
  const T = [];
  const N = [];
  const B = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(i - 1, 0)];
    const c = pts[Math.min(i + 1, pts.length - 1)];
    const t = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const l = Math.hypot(...t) || 1;
    T.push([t[0] / l, t[1] / l, t[2] / l]);
  }
  let ref = Math.abs(T[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  for (let i = 0; i < pts.length; i++) {
    const t = T[i];
    const d = ref[0] * t[0] + ref[1] * t[1] + ref[2] * t[2];
    let n = [ref[0] - t[0] * d, ref[1] - t[1] * d, ref[2] - t[2] * d];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    N.push(n);
    B.push([t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]);
    ref = n;
  }
  return { T, N, B };
}

/**
 * A tube along `pts`. radius(t), color(t, side), sway(t) are functions of the 0..1 position.
 */
function tube(b, pts, sides, radius, color, sway = () => 0, glow = 0, fr = frames(pts)) {
  const rings = [];
  const last = pts.length - 1;
  for (let i = 0; i <= last; i++) {
    const t = i / last;
    const r = radius(t);
    const ring = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      const n = fr.N[i];
      const bb = fr.B[i];
      ring.push(b.vert(pts[i][0] + n[0] * ca + bb[0] * sa, pts[i][1] + n[1] * ca + bb[1] * sa,
        pts[i][2] + n[2] * ca + bb[2] * sa, color(t, k), sway(t), glow));
    }
    rings.push(ring);
  }
  for (let i = 0; i < last; i++) {
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      b.tri(rings[i][k], rings[i + 1][k], rings[i + 1][k2]);
      b.tri(rings[i][k], rings[i + 1][k2], rings[i][k2]);
    }
  }
}

/** A flat strip along `pts`, `side` giving the width direction. Width alternates for a jagged fringe. */
function ribbon(b, pts, side, width, color, sway, jag = 0) {
  const last = pts.length - 1;
  let prev = null;
  for (let i = 0; i <= last; i++) {
    const t = i / last;
    const w = width(t) * (jag && i % 2 ? jag : 1) * 0.5;
    const c = color(t);
    const s = sway(t);
    const l = b.vert(pts[i][0] - side[0] * w, pts[i][1] - side[1] * w, pts[i][2] - side[2] * w, c, s);
    const r = b.vert(pts[i][0] + side[0] * w, pts[i][1] + side[1] * w, pts[i][2] + side[2] * w, c, s);
    if (prev) {
      b.tri(prev[0], prev[1], r);
      b.tri(prev[0], r, l);
    }
    prev = [l, r];
  }
}

/** A diamond leaf from `at` along `dir` (unit), drooping a little. */
function leaf(b, at, dir, len, wide, c, sway, side = [0, 1, 0]) {
  const s = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]];
  const sl = Math.hypot(...s) || 1;
  const w = wide / sl;
  const mid = [at[0] + dir[0] * len * 0.42, at[1] + dir[1] * len * 0.42 + 0.03, at[2] + dir[2] * len * 0.42];
  const tip = [at[0] + dir[0] * len, at[1] + dir[1] * len - len * 0.18, at[2] + dir[2] * len];
  const lt = mixc(c, C.leafLight, 0.25);
  const a = b.vert(at[0], at[1], at[2], shade(c, 0.7), sway * 0.3);
  const l = b.vert(mid[0] + s[0] * w, mid[1] + s[1] * w, mid[2] + s[2] * w, c, sway * 0.7);
  const r = b.vert(mid[0] - s[0] * w, mid[1] - s[1] * w, mid[2] - s[2] * w, c, sway * 0.7);
  const t = b.vert(tip[0], tip[1], tip[2], lt, sway);
  b.tri(a, l, r);
  b.tri(l, t, r);
}

/** A faceted foliage clump. */
const ICO = new THREE.IcosahedronGeometry(1, 0);
function blob(b, cx, cy, cz, rx, ry, rz, colors, rng, sway = 0, glow = 0) {
  const p = ICO.attributes.position;
  const jitter = new Map();
  const j = (x, y, z) => {
    const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
    if (!jitter.has(key)) jitter.set(key, 0.78 + rng() * 0.44);
    return jitter.get(key);
  };
  for (let f = 0; f < p.count; f += 3) {
    const base = colors[Math.floor(rng() * colors.length)];
    const ids = [];
    for (let k = 0; k < 3; k++) {
      const x = p.getX(f + k);
      const y = p.getY(f + k);
      const z = p.getZ(f + k);
      const m = j(x, y, z);
      ids.push(b.vert(cx + x * rx * m, cy + y * ry * m, cz + z * rz * m, shade(base, 0.62 + 0.38 * (y * 0.5 + 0.5)), sway, glow));
    }
    b.tri(ids[0], ids[1], ids[2]);
  }
}

/** A small glowing bud: octahedron on a short stem. */
function bud(b, at, size, c, down = 0.5, stem = true) {
  const x = at[0];
  const y = at[1] - down;
  const z = at[2];
  const top = b.vert(x, y + size * 1.3, z, c, 0.4, 1);
  const bot = b.vert(x, y - size, z, shade(c, 0.7), 0.4, 1);
  const ring = [[size, 0], [0, size], [-size, 0], [0, -size]].map(([dx, dz]) => b.vert(x + dx, y, z + dz, c, 0.4, 1));
  for (let k = 0; k < 4; k++) {
    b.tri(top, ring[k], ring[(k + 1) % 4]);
    b.tri(bot, ring[(k + 1) % 4], ring[k]);
  }
  if (stem && down > 0.05) tube(b, [at, [x, y + size, z]], 3, () => 0.025, () => C.vineDark, () => 0.4);
}

// ---- Tangled wall clump: one wall cell, 4x4 footprint, reference height WALL_REF. ----

const WALL_REF = 3;

function wallGeometry(full) {
  const b = builder();
  const rng = createRng(full ? 0xa11c : 0xa11d);
  const R = 2.08;
  const perimeter = (a, lump) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const e = 0.38;
    return [Math.sign(c) * Math.abs(c) ** e * (R + lump), Math.sign(s) * Math.abs(s) ** e * (R + lump)];
  };
  const top = WALL_REF + 0.25;
  // Thick strands winding up round the block, intertwined, and arching over the top.
  const strands = full ? 4 : 1;
  for (let s = 0; s < strands; s++) {
    const dir = s % 2 ? 1 : -1;
    const a0 = (s / strands) * TAU + rng() * 0.5;
    const turns = 0.45 + rng() * 0.5;
    const pts = [];
    const steps = full ? 4 : 3;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const a = a0 + dir * t * turns * TAU;
      const lump = 0.1 + Math.sin(t * 9 + s) * 0.14;
      const [x, z] = perimeter(a, lump);
      pts.push([x, -0.15 + t * (WALL_REF + 0.3), z]);
    }
    // ...and over the top to the far side.
    const end = pts[steps];
    pts.push([end[0] * 0.55, top + 0.45, end[2] * 0.55], [-end[0] * 0.2, top + 0.7, -end[2] * 0.2]);
    const r0 = 0.2 + rng() * 0.12;
    const cl = [C.vineBrown, C.vineDark, C.vine][s % 3];
    tube(b, spline(pts, 1), 4, (t) => r0 * (1.15 - t * 0.35), (t, k) => shade(mixc(cl, C.vineLight, t * 0.35), k % 2 ? 0.75 : 1.05),
      (t) => t * 0.25);
  }
  // Foliage: a tall crown over the top (hiding the stones), clumps clinging to the sides.
  const greens = [C.leafDark, C.leafDark, C.leaf, C.leaf, C.leafLight];
  blob(b, 0, top + 0.55, 0, 1.7, 0.85, 1.7, greens, rng, 0.35);
  const tops = full ? 4 : 2;
  for (let k = 0; k < tops; k++) {
    const a = (k / tops) * TAU + rng() * 0.8;
    blob(b, Math.cos(a) * 1.35, top + 0.1 + rng() * 0.3, Math.sin(a) * 1.35, 1.0 + rng() * 0.4, 0.5 + rng() * 0.2, 1.0 + rng() * 0.4, greens, rng, 0.35);
  }
  for (let k = 0; k < (full ? 3 : 2); k++) {
    const a = (k / 3) * TAU + rng() * 0.9;
    const [x, z] = perimeter(a, 0.1);
    blob(b, x, 0.55 + rng() * (WALL_REF - 0.6), z, 0.55 + rng() * 0.35, 0.5 + rng() * 0.3, 0.55 + rng() * 0.35, greens, rng, 0.25);
  }
  // Hanging tendrils over the edge, some ending in glowing buds.
  const tendrils = full ? 5 : 1;
  for (let k = 0; k < tendrils; k++) {
    const a = (k / tendrils) * TAU + rng() * 0.6;
    const [x, z] = perimeter(a, 0.25);
    const len = 1.2 + rng() * 1.6;
    const out = [Math.cos(a), Math.sin(a)];
    const pts = [[x * 0.9, top, z * 0.9], [x + out[0] * 0.2, top - len * 0.35, z + out[1] * 0.2],
      [x + out[0] * 0.35, top - len * 0.7, z + out[1] * 0.35], [x + out[0] * 0.28, top - len, z + out[1] * 0.28]];
    tube(b, spline(pts, 1), 3, (t) => 0.07 * (1 - t * 0.7), (t) => mixc(C.vine, C.vineLight, t), (t) => 0.5 + t);
    const tip = pts[3];
    if (k % 2 === 0) bud(b, tip, 0.2, k % 4 ? C.pink : C.teal, 0.02, false);
    else leaf(b, tip, [out[0] * 0.5, -0.8, out[1] * 0.5], 0.55, 0.16, C.leaf, 1.3);
  }
  // Leaf fans poking out of the clumps.
  for (let k = 0; k < (full ? 8 : 0); k++) {
    const a = rng() * TAU;
    const [x, z] = perimeter(a, 0.3);
    const y = 0.4 + rng() * (WALL_REF + 0.2);
    const out = [Math.cos(a), 0.15 + rng() * 0.3, Math.sin(a)];
    leaf(b, [x, y, z], out, 0.8 + rng() * 0.6, 0.24, [C.leaf, C.leafLight, C.leafDark][k % 3], 0.8);
  }
  // Flowers up top.
  for (let k = 0; k < (full ? 3 : 1); k++) {
    const a = rng() * TAU;
    const d = 0.5 + rng() * 1.3;
    bud(b, [Math.cos(a) * d, top + 1.2, Math.sin(a) * d], 0.22, k % 2 ? C.pink : C.teal, 0.3);
  }
  return b.build();
}

// ---- Willow. ----

function willowGeometry() {
  const b = builder();
  const rng = createRng(0x711c0);
  // Trunk: thick, gnarled, leaning.
  const trunk = spline([[0, -0.2, 0], [0.3, 1.0, 0.1], [-0.25, 2.1, -0.15], [0.15, 3.1, 0.2], [0.0, 3.7, 0.0]], 2);
  tube(b, trunk, 7, (t) => 0.95 - t * 0.5 + Math.sin(t * 14) * 0.07, (t, k) => shade(mixc(C.bark, C.barkLight, k % 3 === 0 ? 0.7 : 0.15), 0.75 + t * 0.3),
    (t) => t * 0.05);
  // Root flares.
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + rng() * 0.6;
    const pts = [[Math.cos(a) * 1.9, -0.15, Math.sin(a) * 1.9], [Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3], [Math.cos(a) * 0.7, 0.9, Math.sin(a) * 0.7]];
    tube(b, spline(pts, 1), 3, (t) => 0.2 + t * 0.2, () => C.bark, () => 0);
  }
  // Limbs reaching out and up, with the fronds hanging from their tips and sides.
  const limbs = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + rng() * 0.8;
    const len = 1.9 + rng() * 1.1;
    const pts = [[0, 2.9 + rng() * 0.5, 0], [Math.cos(a) * len * 0.5, 3.6 + rng() * 0.4, Math.sin(a) * len * 0.5],
      [Math.cos(a) * len, 4.1 + rng() * 0.6, Math.sin(a) * len]];
    limbs.push({ a, pts: spline(pts, 3) });
    tube(b, spline(pts, 1), 4, (t) => 0.3 - t * 0.17, (t) => mixc(C.bark, C.barkLight, 0.2 + t * 0.3), (t) => t * 0.1);
  }
  // Crown of foliage.
  const greens = [C.leafDark, C.willow, C.willow, C.leaf];
  for (let k = 0; k < 6; k++) {
    const l = limbs[k % limbs.length];
    const at = l.pts[l.pts.length - 1 - (k > 3 ? 3 : 0)];
    blob(b, at[0], at[1] + 0.3, at[2], 1.0 + rng() * 0.5, 0.55 + rng() * 0.25, 1.0 + rng() * 0.5, greens, rng, 0.3);
  }
  blob(b, 0, 4.5, 0, 1.6, 0.7, 1.6, greens, rng, 0.2);
  // Long hanging fronds with a fringe of leaves.
  const fronds = 24;
  for (let f = 0; f < fronds; f++) {
    const l = limbs[f % limbs.length];
    const along = l.pts[Math.floor(l.pts.length * (0.45 + rng() * 0.55)) % l.pts.length];
    const a = Math.atan2(along[2], along[0]) + (rng() - 0.5) * 1.2;
    const out = [Math.cos(a), Math.sin(a)];
    const spread = 0.5 + rng() * 1.3;
    const hang = 3 + rng() * 1.4;
    const x0 = along[0] + (rng() - 0.5) * 0.6;
    const z0 = along[2] + (rng() - 0.5) * 0.6;
    const y0 = along[1] + 0.15;
    const pts = spline([[x0, y0, z0], [x0 + out[0] * spread * 0.6, y0 + 0.1, z0 + out[1] * spread * 0.6],
      [x0 + out[0] * spread * 1.0, y0 - hang * 0.4, z0 + out[1] * spread * 1.0],
      [x0 + out[0] * spread * 1.15, y0 - hang * 0.75, z0 + out[1] * spread * 1.15],
      [x0 + out[0] * spread * 1.2, Math.max(0.35, y0 - hang), z0 + out[1] * spread * 1.2]], 2);
    const side = [-out[1], 0, out[0]];
    const tone = rng();
    ribbon(b, pts, side, (t) => 0.62 * (1 - t * 0.5),
      (t) => shade(mixc(mixc(C.willow, C.leaf, tone), C.willowTip, Math.max(0, t - 0.25) * 1.2), 0.8 + 0.25 * t),
      (t) => Math.min(1, t * 1.5) ** 1.3, 0.45);
  }
  return b.build();
}

// ---- Great vines. Local frame: start at the origin heading +x, y up, z to the side. ----

const VINES = {
  arch: {
    length: 13,
    at(t) {
      return [13 * t, -0.9 + 5.4 * Math.sin(Math.PI * t) ** 0.8, 1.7 * Math.sin(TAU * t)];
    },
  },
  snake: {
    length: 36,
    at(t) {
      const hump = Math.abs(Math.sin(3 * Math.PI * t)) ** 0.72;
      const peak = [4.8, 3.9, 5.0][Math.min(2, Math.floor(t * 3))];
      return [36 * t, -1.0 + (peak + 1) * hump, 3.4 * Math.sin(TAU * 1.5 * t + 0.4)];
    },
  },
  loop: {
    length: 17,
    at(t) {
      const base = -0.9 + 3.7 * Math.sin(Math.PI * t) ** 0.8;
      const u = smooth((t - 0.26) / 0.48);
      const phi = TAU * u;
      return [17 * t + 2.1 * Math.sin(phi), base + 2.1 * (1 - Math.cos(phi)), 1.2 * Math.sin(TAU * t) + 1.35 * u * (1 - u) * 4];
    },
  },
};

function vineGeometry(kind) {
  const def = VINES[kind];
  const b = builder();
  const rng = createRng(0x71e5 + def.length);
  const spacing = 0.9;
  const n = Math.ceil(def.length * (kind === 'snake' ? 1.4 : 1.25) / spacing);
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(def.at(i / n));
  const fr = frames(pts);
  const bump = (t) => Math.min(1, Math.sin(Math.PI * t) * 2.2);
  // The thick core, ribbed.
  tube(b, pts, 5, (t) => 0.44 + Math.sin(t * def.length * 2.1) * 0.05,
    (t, k) => shade(mixc(C.vineDark, C.vine, 0.35 + 0.35 * Math.sin(t * 40)), k % 2 ? 0.8 : 1.05),
    (t) => bump(t) * 0.9, 0, fr);
  // Two thinner strands braided round it.
  for (let s = 0; s < 1; s++) {
    const strand = [];
    const turn = def.length * 0.9;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * turn * 1.7 + s * Math.PI;
      const r = 0.52;
      strand.push([pts[i][0] + (fr.N[i][0] * Math.cos(a) + fr.B[i][0] * Math.sin(a)) * r,
        pts[i][1] + (fr.N[i][1] * Math.cos(a) + fr.B[i][1] * Math.sin(a)) * r,
        pts[i][2] + (fr.N[i][2] * Math.cos(a) + fr.B[i][2] * Math.sin(a)) * r]);
    }
    tube(b, strand, 3, () => 0.14, (t) => mixc(C.vine, C.vineLight, 0.3 + 0.4 * Math.sin(t * 25 + s * 3)), (t) => bump(t) * 1.1);
  }
  // Leaves, hanging tendrils and buds along the length (not on the buried ends).
  for (let i = 3; i < n - 2; i += 2) {
    const p = pts[i];
    if (p[1] < 0.5) continue;
    const t = i / n;
    const a = rng() * TAU;
    const d = [fr.N[i][0] * Math.cos(a) + fr.B[i][0] * Math.sin(a), fr.N[i][1] * Math.cos(a) + fr.B[i][1] * Math.sin(a),
      fr.N[i][2] * Math.cos(a) + fr.B[i][2] * Math.sin(a)];
    const at = [p[0] + d[0] * 0.4, p[1] + d[1] * 0.4, p[2] + d[2] * 0.4];
    leaf(b, at, d, 0.8 + rng() * 0.6, 0.26, [C.leaf, C.leafLight, C.leafDark][i % 3], bump(t) * 1.4);
    if (i % 6 === 3) {
      const tip = [p[0], p[1] - 0.35, p[2]];
      const len = 0.9 + rng() * 1.2;
      tube(b, spline([tip, [tip[0] + 0.1, tip[1] - len * 0.5, tip[2] + 0.1], [tip[0] - 0.05, tip[1] - len, tip[2] + 0.18]], 2), 3,
        (u) => 0.07 * (1 - u * 0.7), (u) => mixc(C.vine, C.vineLight, u), (u) => 0.6 + u * 0.9);
      if (rng() < 0.7) bud(b, [tip[0] - 0.05, tip[1] - len, tip[2] + 0.18], 0.17, rng() < 0.5 ? C.pink : C.teal, 0.05, false);
    }
  }
  return { geometry: b.build(), at: def.at, length: def.length };
}

// ---- Undergrowth. ----

function fernGeometry() {
  const b = builder();
  const rng = createRng(0xfe41);
  const blades = 6;
  for (let k = 0; k < blades; k++) {
    const a = (k / blades) * TAU + rng() * 0.5;
    const len = 0.9 + rng() * 0.5;
    const c = [Math.cos(a), Math.sin(a)];
    const lift = 0.5 + rng() * 0.5;
    const pts = [[c[0] * 0.05, 0, c[1] * 0.05], [c[0] * len * 0.4, lift * 0.9, c[1] * len * 0.4],
      [c[0] * len * 0.8, lift * 0.95, c[1] * len * 0.8], [c[0] * len * 1.05, lift * 0.45, c[1] * len * 1.05]];
    ribbon(b, spline(pts, 1), [-c[1], 0, c[0]], (t) => 0.4 * Math.sin(Math.PI * (0.1 + t * 0.85)) + 0.04,
      (t) => shade(mixc(C.leafDark, C.leafLight, t * 0.8), 0.9), (t) => t * 0.8, 0.55);
  }
  return b.build();
}

function mushroomGeometry() {
  const b = builder();
  const rng = createRng(0x5b00);
  const caps = [[0, 0, 0.5, 0.75], [0.55, 0.25, 0.32, 0.5]];
  for (const [x, z, r, h] of caps) {
    tube(b, [[x, -0.05, z], [x + (rng() - 0.5) * 0.08, h * 0.5, z], [x, h, z]], 5, () => r * 0.22, (t) => mixc([0.55, 0.52, 0.42], [0.75, 0.72, 0.6], t),
      () => 0.08);
    const rings = [[r * 1.05, h - 0.02, 0.55], [r * 0.85, h + r * 0.28, 1], [r * 0.45, h + r * 0.5, 1]];
    const ids = rings.map(([rr, y, g]) => Array.from({ length: 7 }, (_, k) => {
      const a = (k / 7) * TAU;
      return b.vert(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, mixc([0.5, 0.5, 0.5], C.white, g), 0.1, g);
    }));
    const top = b.vert(x, h + r * 0.58, z, C.white, 0.1, 1);
    for (let k = 0; k < 7; k++) {
      const k2 = (k + 1) % 7;
      for (let q = 0; q < 2; q++) {
        b.tri(ids[q][k], ids[q + 1][k], ids[q + 1][k2]);
        b.tri(ids[q][k], ids[q + 1][k2], ids[q][k2]);
      }
      b.tri(ids[2][k], top, ids[2][k2]);
    }
  }
  return b.build();
}

function sporeGeometry() {
  const b = builder();
  const s = 0.5;
  const top = b.vert(0, s, 0, C.white, 1, 1);
  const bot = b.vert(0, -s, 0, C.white, 1, 1);
  const ring = [[s, 0], [0, s], [-s, 0], [0, -s]].map(([x, z]) => b.vert(x, 0, z, C.white, 1, 1));
  for (let k = 0; k < 4; k++) {
    b.tri(top, ring[k], ring[(k + 1) % 4]);
    b.tri(bot, ring[(k + 1) % 4], ring[k]);
  }
  return b.build();
}

// ---- Material: horizon bend, sway, glow and the same see-through dither the terrain uses. ----

function floraMaterial(shared, { additive = false, seeThrough = true } = {}) {
  const material = additive
    ? new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0b1a10 });
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.uniforms.uTime = shared.time;
    shader.uniforms.uViewDir = shared.viewDir;
    let vs = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aSway;
attribute float aGlow;
uniform float uTime;
varying float vGlow;
varying vec3 vScenery;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        {
          vec2 org = vec2(0.0);
          #ifdef USE_INSTANCING
            org = instanceMatrix[3].xz;
          #endif
          float ph = org.x * 0.21 + org.y * 0.17;
          float w = aSway;
          transformed.x += sin(uTime * 1.1 + ph + position.y * 0.9 + position.x * 0.4) * 0.3 * w;
          transformed.z += cos(uTime * 0.9 + ph * 1.3 + position.y * 0.7 + position.z * 0.4) * 0.3 * w;
          transformed.y += sin(uTime * 1.6 + ph * 0.7 + position.x * 0.6 + position.z * 0.5) * 0.18 * w;
          vGlow = aGlow;
        }`)
      .replace('mvPosition = viewMatrix * bendHorizon(modelMatrix * mvPosition);', /* glsl */ `
        vec4 ground = modelMatrix * mvPosition;
        vScenery = ground.xyz;
        mvPosition = viewMatrix * bendHorizon(ground);`);
    shader.vertexShader = vs;
    let fs = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform vec2 uViewDir;
varying float vGlow;
varying vec3 vScenery;`);
    if (seeThrough) {
      fs = fs.replace('#include <clipping_planes_fragment>', /* glsl */ `#include <clipping_planes_fragment>
        float toward = dot(vScenery.xz, uViewDir);
        if (toward > 2.0 && vScenery.y > 0.6 && vScenery.y < cameraPosition.y - 0.5) {
          float reach = (cameraPosition.y - 0.6) / (cameraPosition.y - vScenery.y);
          vec2 seen = cameraPosition.xz + (vScenery.xz - cameraPosition.xz) * reach;
          vec2 area = vec2(dot(seen, vec2(-uViewDir.y, uViewDir.x)) / 7.0, (dot(seen, uViewDir) - 3.0) / 12.0);
          float hole = (1.0 - smoothstep(0.7, 1.1, length(area))) * smoothstep(2.0, 4.5, toward);
          hole = max(hole, 1.0 - smoothstep(5.0, 9.0, distance(cameraPosition, vScenery)));
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (hole * 0.9 > dither) discard;
        }`);
    }
    if (!additive) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vGlow * 0.9;');
    shader.fragmentShader = fs;
  };
  material.customProgramCacheKey = () => `verdant-flora-${additive ? 'add' : 'solid'}-${seeThrough}`;
  material.userData.horizonBent = true;
  return material;
}

// ---- Placement. ----

const tint = new THREE.Color();
const cand = { c: new Int16Array(700), r: new Int16Array(700), d: new Float32Array(700), order: new Uint16Array(700) };
const byDistance = (a, b) => cand.d[a] - cand.d[b];

export function createFlora(game, kit) {
  const { place, commit } = kit;
  const shared = { time: { value: 0 }, viewDir: { value: new THREE.Vector2(0, 1) } };
  const solid = floraMaterial(shared);
  // Standing plants bend rigidly (each by its base) so trunks and canopies never lean or warp. Wall tangles
  // (wrapped round the per-vertex walls) and the long ground-spanning vines keep the per-vertex bend.
  const tree = rigidBend(floraMaterial(shared));
  const solidOpen = rigidBend(floraMaterial(shared, { seeThrough: false }));
  const glowy = rigidBend(floraMaterial(shared, { additive: true, seeThrough: false }));

  const make = (geometry, material, capacity) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, tint.setRGB(1, 1, 1));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    return game.addBent(mesh);
  };

  const CAPS = { wall: 16, wallFar: 28, willow: 9, arch: 3, snake: 1, loop: 2, fern: 70, shroom: 20, spore: 70 };
  const meshes = {
    wall: make(wallGeometry(true), solid, CAPS.wall),
    wallFar: make(wallGeometry(false), solid, CAPS.wallFar),
    willow: make(willowGeometry(), tree, CAPS.willow),
    fern: make(fernGeometry(), solidOpen, CAPS.fern),
    shroom: make(mushroomGeometry(), solidOpen, CAPS.shroom),
    spore: make(sporeGeometry(), glowy, CAPS.spore),
  };
  const vineDefs = {};
  for (const kind of ['arch', 'snake', 'loop']) {
    vineDefs[kind] = vineGeometry(kind);
    meshes[kind] = make(vineDefs[kind].geometry, solid, CAPS[kind]);
  }

  // ---- Per-map data. ----
  let map = null;
  let seed = 0;
  let wallLow = 1.4;
  let wallSpan = 2.8;
  let keep = null;       // cells where small flora stays away: the pad and every site
  for (const kind of ['willow', 'arch', 'snake', 'loop']) solidify(meshes[kind]);
  let willows = [];
  let vines = { arch: [], snake: [], loop: [] };
  let lastX = 1e9;
  let lastZ = 1e9;
  let time = 0;
  let lastYaw = 0;

  const cellX = (x) => Math.floor(x / CELL_SIZE + map.cols / 2);
  const cellZ = (z) => Math.floor(z / CELL_SIZE + map.rows / 2);
  const tileAt = (c, r) => tileAtCell(map, c, r);
  const centerX = (c) => (c - map.cols / 2 + 0.5) * CELL_SIZE;
  const centerZ = (r) => (r - map.rows / 2 + 0.5) * CELL_SIZE;
  const open = (t) => t === GROUND;

  function prepare() {
    map = game.map;
    const planet = game.planet;
    seed = (planet.seed ^ 0x7e44) >>> 0;
    wallLow = planet.theme?.wallHeight?.[0] ?? 1.4;
    wallSpan = planet.theme?.wallHeight?.[1] ?? 2.8;
    const { cols, rows } = map;
    keep = new Uint8Array(cols * rows);
    const marks = [map.start, ...(map.sites ?? [])].filter(Boolean);
    for (const s of marks) {
      const reach = s === map.start ? 3 : 3;
      const c0 = cellX(s.x);
      const r0 = cellZ(s.z);
      for (let r = r0 - reach; r <= r0 + reach; r++) {
        for (let c = c0 - reach; c <= c0 + reach; c++) {
          if (c >= 0 && r >= 0 && c < cols && r < rows) keep[r * cols + c] = 1;
        }
      }
    }
    const nearSite = (x, z, range) => marks.some((s) => Math.hypot(s.x - x, s.z - z) < range);

    // Willows: on open ground with an obstacle a couple of cells away, so they stand along walls, ravine
    // edges and the borders of clearings. Roughly one per 16-unit block at most, well spaced.
    willows = [];
    const grid = new Map();
    const key = (bx, bz) => bx * 4096 + bz;
    const BLOCK = 4;
    for (let bz = 0; bz * BLOCK < rows; bz++) {
      for (let bx = 0; bx * BLOCK < cols; bx++) {
        if (hash2(bx, bz, seed + 300) > 0.55) continue;
        let best = null;
        let bestRoll = 2;
        for (let r = bz * BLOCK; r < bz * BLOCK + BLOCK; r++) {
          for (let c = bx * BLOCK; c < bx * BLOCK + BLOCK; c++) {
            if (c < 3 || r < 3 || c >= cols - 3 || r >= rows - 3) continue;
            if (!open(tileAt(c, r)) || keep[r * cols + c]) continue;
            let clear = true;
            for (let dz = -1; dz <= 1 && clear; dz++) for (let dx = -1; dx <= 1; dx++) if (!open(tileAt(c + dx, r + dz))) { clear = false; break; }
            if (!clear) continue;
            let edge = false;
            for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2]]) {
              if (!open(tileAt(c + dx, r + dz))) { edge = true; break; }
            }
            if (!edge) continue;
            const roll = hash2(c, r, seed + 301);
            if (roll < bestRoll) { bestRoll = roll; best = [c, r]; }
          }
        }
        if (!best) continue;
        const x = centerX(best[0]) + (hash2(best[0], best[1], seed + 302) - 0.5) * 2;
        const z = centerZ(best[1]) + (hash2(best[0], best[1], seed + 303) - 0.5) * 2;
        if (nearSite(x, z, 11)) continue;
        let crowded = false;
        for (let dz = -1; dz <= 1 && !crowded; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (const w of grid.get(key(bx + dx, bz + dz)) ?? []) if (Math.hypot(w.x - x, w.z - z) < 18) { crowded = true; break; }
          }
        }
        if (crowded) continue;
        const w = { x, z, yaw: hash2(best[0], best[1], seed + 304) * TAU, scale: 1.35 + hash2(best[0], best[1], seed + 305) * 0.5, tone: hash2(best[0], best[1], seed + 306) };
        willows.push(w);
        const k = key(bx, bz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(w);
      }
    }

    // Great vines: footprints must lie over open ground, ravines or rivers, ends on solid ground.
    vines = { arch: [], snake: [], loop: [] };
    const VB = 8;
    for (let bz = 0; bz * VB < rows; bz++) {
      for (let bx = 0; bx * VB < cols; bx++) {
        if (hash2(bx, bz, seed + 400) > 0.62) continue;
        const roll = hash2(bx, bz, seed + 401);
        const kind = roll < 0.5 ? 'arch' : roll < 0.78 ? 'loop' : 'snake';
        const def = vineDefs[kind];
        const ox = ((bx + 0.15 + hash2(bx, bz, seed + 402) * 0.7) * VB - map.cols / 2) * CELL_SIZE;
        const oz = ((bz + 0.15 + hash2(bx, bz, seed + 403) * 0.7) * VB - map.rows / 2) * CELL_SIZE;
        for (let attempt = 0; attempt < 5; attempt++) {
          const yaw = hash2(bx, bz, seed + 410 + attempt) * TAU;
          const cs = Math.cos(yaw);
          const sn = Math.sin(yaw);
          let ok = true;
          for (let i = 0; i <= 16 && ok; i++) {
            const p = def.at(i / 16);
            const wx = ox + p[0] * cs + p[2] * sn;
            const wz = oz - p[0] * sn + p[2] * cs;
            const t = tileAt(cellX(wx), cellZ(wz));
            const ends = i < 2 || i > 14;
            if (ends ? t !== GROUND : !(t === GROUND || t === RAVINE || t === RIVER)) ok = false;
            else if (nearSite(wx, wz, 9)) ok = false;
          }
          if (!ok) continue;
          vines[kind].push({ x: ox, z: oz, yaw, scale: 0.9 + hash2(bx, bz, seed + 404) * 0.3 });
          break;
        }
      }
    }
    lastX = 1e9;
  }

  function wallHeight(c, r) {
    return wallLow + hash2(c, r, seed + 4) * wallSpan;
  }

  const fit = (mesh, n) => commit(mesh, n);

  function refresh(px, pz) {
    lastX = px;
    lastZ = pz;
    const { cols, rows } = map;
    const pc = cellX(px);
    const pr = cellZ(pz);

    // What the camera can see: ahead of it, within a wide cone.
    const cam = game.camera.position;
    const cl = Math.hypot(cam.x, cam.z) || 1;
    const fx = -cam.x / cl;
    const fz = -cam.z / cl;
    const seen = (x, z, margin) => {
      const rx = x - px - cam.x;
      const rz = z - pz - cam.z;
      const ahead = rx * fx + rz * fz;
      return ahead > -margin && Math.abs(rz * fx - rx * fz) < (ahead + margin) * 1.6 + margin;
    };
    lastYaw = Math.atan2(cam.x, cam.z);

    // Wall tangles. Detailed ones close to the player and on the outer face of a wall, plain clumps
    // for the far field and wall interiors.
    let n = 0;
    let nf = 0;
    let found = 0;
    const wr = 12;
    const NEAR = 26;
    const FAR = 48;
    for (let r = pr - wr; r <= pr + wr; r++) {
      for (let c = pc - wr; c <= pc + wr; c++) {
        if (tileAt(c, r) !== WALL) continue;
        const x = centerX(c);
        const z = centerZ(r);
        const d = Math.hypot(x - px, z - pz);
        if (d > FAR || !seen(x, z, 4)) continue;
        cand.c[found] = c;
        cand.r[found] = r;
        cand.d[found] = d;
        cand.order[found] = found++;
      }
    }
    // Nearest first, so the caps trim the far field.
    cand.order.subarray(0, found).sort(byDistance);
    for (let k = 0; k < found; k++) {
      const j = cand.order[k];
      const c = cand.c[j];
      const r = cand.r[j];
      const d = cand.d[j];
      const x = centerX(c);
      const z = centerZ(r);
      const edge = tileAt(c + 1, r) !== WALL || tileAt(c - 1, r) !== WALL || tileAt(c, r + 1) !== WALL || tileAt(c, r - 1) !== WALL;
      const detailed = edge && d < NEAR && n < CAPS.wall;
      const mesh = detailed ? meshes.wall : meshes.wallFar;
      const i = detailed ? n : nf;
      if (i >= (detailed ? CAPS.wall : CAPS.wallFar)) continue;
      const grow = smooth((FAR - d) / 8); // shrink away at the edge so nothing pops
      const h = wallHeight(c, r);
      place(mesh, i, x, 0, z, hash2(c, r, seed + 40) * TAU, 1, (h / WALL_REF) * grow, grow || 0.001);
      const v = hash2(c, r, seed + 41);
      mesh.setColorAt(i, tint.setRGB(0.85 + v * 0.3, 0.85 + hash2(c, r, seed + 42) * 0.3, 0.8 + v * 0.3));
      if (detailed) n++;
      else nf++;
    }
    fit(meshes.wall, n);
    fit(meshes.wallFar, nf);

    n = 0;
    const wlr = 62 * 62;
    for (const w of willows) {
      if (n >= CAPS.willow) break;
      if ((w.x - px) ** 2 + (w.z - pz) ** 2 > wlr || !seen(w.x, w.z, 7)) continue;
      place(meshes.willow, n, w.x, 0, w.z, w.yaw, w.scale, w.scale * (0.9 + w.tone * 0.3), w.scale);
      meshes.willow.setColorAt(n++, tint.setRGB(0.85 + w.tone * 0.25, 0.95, 0.85 + (1 - w.tone) * 0.2));
    }
    fit(meshes.willow, n);

    for (const kind of ['arch', 'snake', 'loop']) {
      n = 0;
      const range = (kind === 'snake' ? 76 : 66) ** 2;
      for (const v of vines[kind]) {
        if (n >= CAPS[kind]) break;
        const reach = kind === 'snake' ? 18 : 7;
        const cx = v.x - px;
        const cz = v.z - pz;
        if (cx * cx + cz * cz > range + reach * reach || !seen(v.x, v.z, reach + 4)) continue;
        place(meshes[kind], n, v.x, 0, v.z, v.yaw, v.scale);
        meshes[kind].setColorAt(n++, tint.setRGB(0.9 + v.scale * 0.1, 1, 0.9));
      }
      fit(meshes[kind], n);
    }

    // Ground cover and spores come from a window of cells.
    let ferns = 0;
    let shrooms = 0;
    let spores = 0;
    const fr = 14;
    const fernRange = 54 * 54;
    for (let r = pr - fr; r <= pr + fr; r++) {
      for (let c = pc - fr; c <= pc + fr; c++) {
        const t = tileAt(c, r);
        if (t === WALL || t === TILE.MOUNTAIN) continue;
        const x = centerX(c);
        const z = centerZ(r);
        const d2 = (x - px) ** 2 + (z - pz) ** 2;
        if (d2 > fernRange) continue;
        if (!seen(x, z, 4)) continue;
        const sporeRoll = hash2(c, r, seed + 90);
        if (sporeRoll < 0.07 && d2 < 38 * 38 && spores < CAPS.spore && c >= 0 && r >= 0 && c < cols && r < rows) {
          const y = 0.8 + hash2(c, r, seed + 91) * 3;
          const size = 0.1 + hash2(c, r, seed + 92) * 0.12;
          place(meshes.spore, spores, x + (hash2(c, r, seed + 93) - 0.5) * 3.5, y, z + (hash2(c, r, seed + 94) - 0.5) * 3.5, 0, size);
          meshes.spore.setColorAt(spores++, sporeRoll < 0.035 ? tint.setRGB(0.3, 1, 0.75) : tint.setRGB(0.95, 0.4, 0.85));
        }
        if (t !== GROUND || c < 0 || r < 0 || c >= cols || r >= rows || keep[r * cols + c]) continue;
        let shady = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (tileAt(c + dx, r + dz) !== GROUND) shady++;
        const roll = hash2(c, r, seed + 100);
        if (ferns < CAPS.fern && roll < (shady ? 0.55 : 0.1)) {
          const f = hash2(c, r, seed + 101);
          const s = 0.8 + f * 0.8;
          place(meshes.fern, ferns, x + (hash2(c, r, seed + 102) - 0.5) * 3, 0, z + (hash2(c, r, seed + 103) - 0.5) * 3,
            f * TAU * 7, s, s * (0.8 + hash2(c, r, seed + 104) * 0.5), s);
          meshes.fern.setColorAt(ferns++, tint.setRGB(0.8 + f * 0.4, 0.9 + f * 0.2, 0.75));
        }
        const m = hash2(c, r, seed + 110);
        if (shrooms < CAPS.shroom && m < (shady ? 0.1 : 0.012) && d2 < 44 * 44) {
          const s = 0.7 + hash2(c, r, seed + 111) * 0.7;
          place(meshes.shroom, shrooms, x + (hash2(c, r, seed + 112) - 0.5) * 3, 0, z + (hash2(c, r, seed + 113) - 0.5) * 3,
            m * TAU * 9, s);
          meshes.shroom.setColorAt(shrooms++, m < 0.05 * (shady ? 2 : 0.24) ? tint.setRGB(0.35, 1, 0.8) : tint.setRGB(1, 0.45, 0.9));
        }
      }
    }
    fit(meshes.fern, ferns);
    fit(meshes.shroom, shrooms);
    fit(meshes.spore, spores);
  }

  return {
    draw(dt) {
      if (map !== game.map) prepare();
      const { x, z } = game.player;
      time += dt;
      shared.time.value = time;
      const cam = game.camera.position;
      const flat = Math.hypot(cam.x, cam.z);
      if (flat > 0.01) shared.viewDir.value.set(cam.x / flat, cam.z / flat);
      const yaw = Math.atan2(cam.x, cam.z);
      if (Math.hypot(x - lastX, z - lastZ) > REFRESH || Math.abs(Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw))) > 0.12) refresh(x, z);
      for (const mesh of Object.values(meshes)) mesh.position.set(-x, 0, -z);
    },
    clear() {
      lastX = 1e9;
      for (const mesh of Object.values(meshes)) {
        mesh.count = 0;
        mesh.visible = false;
      }
    },
    lists: () => ({ willows, vines }), // for console debugging
  };
}
