// The giants' things, as vertex-coloured geometry: colossal swords, axes and hammers, anvils, ingot stacks,
// crucibles on a hoist, forge-fires with a bellows, and the flames themselves.
//
// Every vertex carries a colour, a `glow` (how much of it is self-lit: hot metal), `sway` (hanging chains,
// flames) and `puff` (the bellows' moving parts). Local frame: y up, standing on y = 0, scale 1 = the
// size of a nominal giant (a sword is about 17 high). All of it is built once, at load.
import * as THREE from 'three';
import { linear } from '../../world/terrainGeometry.js?v=9b25b7f';
import { createRng } from '../../core/rng.js?v=9b25b7f';

const TAU = Math.PI * 2;
const cache = new Map();
export const col = (hex, mul = 1) => {
  if (!cache.has(hex)) cache.set(hex, linear(hex));
  const c = cache.get(hex);
  return [c[0] * mul, c[1] * mul, c[2] * mul];
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const C = {
  iron: col(0x20242f), ironLight: col(0x4a5468), steel: col(0x7a879f), steelBright: col(0xa8b4cc), soot: col(0x15131a),
  gold: col(0xb8862a), goldLight: col(0xe8c060), leather: col(0x4a2a18), leatherLight: col(0x6a4026),
  hot: col(0xff7a22), hotter: col(0xffb848), white: col(0xfff0c0), red: col(0xc23a14), brown: col(0x7a2c16),
  wood: col(0x3a2a22),
};

// ---- Builder: triangles with per-vertex colour, glow, sway and puff, under a transform stack. ----

function builder() {
  const out = { pos: [], color: [], glow: [], sway: [], puff: [] };
  const xf = new THREE.Matrix4();
  const stack = [];
  const p = new THREE.Vector3();
  const V = (x, y, z, c, g = 0, s = 0, f = 0) => ({ x, y, z, c, g, s, f });
  const emit = (v) => {
    p.set(v.x, v.y, v.z).applyMatrix4(xf);
    out.pos.push(p.x, p.y, p.z);
    out.color.push(v.c[0], v.c[1], v.c[2]);
    out.glow.push(v.g);
    out.sway.push(v.s);
    out.puff.push(v.f);
  };
  const b = {
    V,
    tri(a, c, d) { emit(a); emit(c); emit(d); },
    quad(a, c, d, e) { b.tri(a, c, d); b.tri(a, d, e); },
    /** Runs `fn` with an extra transform: position, then rotations about y (yaw), x (pitch), z (roll). */
    at(x, y, z, yaw, pitch, roll, fn) {
      stack.push(xf.clone());
      xf.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)));
      fn();
      xf.copy(stack.pop());
    },
    /** Connects consecutive rings (arrays of equal length). */
    loft(rings, closed = true) {
      for (let i = 0; i + 1 < rings.length; i++) {
        const a = rings[i];
        const c = rings[i + 1];
        const n = a.length;
        for (let k = 0; k < (closed ? n : n - 1); k++) {
          const k2 = (k + 1) % n;
          b.quad(a[k], a[k2], c[k2], c[k]);
        }
      }
    },
    fan(ring, centre) {
      for (let k = 0; k < ring.length; k++) b.tri(centre, ring[k], ring[(k + 1) % ring.length]);
    },
    /** A tapered box from y = 0 to h, centred on the origin. */
    frustum(w0, d0, w1, d1, h, c0, c1, ctop = c1, g0 = 0, g1 = g0, gtop = g1, s0 = 0, s1 = 0, f0 = 0, f1 = 0) {
      const ring = (w, d, y, c, g, s, f) => [[-1, -1], [1, -1], [1, 1], [-1, 1]]
        .map(([sx, sz]) => V(sx * w / 2, y, sz * d / 2, c, g, s, f));
      const bottom = ring(w0, d0, 0, c0, g0, s0, f0);
      const top = ring(w1, d1, h, c1, g1, s1, f1);
      b.loft([bottom, top]);
      b.quad(...top.map((v) => V(v.x, v.y, v.z, ctop, gtop, s1, f1)));
    },
    box(w, h, d, side, top = side, g = 0, gtop = g) { b.frustum(w, d, w, d, h, side, side, top, g, g, gtop); },
    /** Rings of `sides` points: profile is [[radius, y, colour, glow]]. Closed on top. */
    lathe(profile, sides, capTop = true, squashZ = 1, sway = 0) {
      const rings = profile.map(([r, y, c, g = 0]) => Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * TAU;
        return V(Math.cos(a) * r, y, Math.sin(a) * r * squashZ, c, g, sway);
      }));
      b.loft(rings);
      const [r, y, c, g = 0] = profile[profile.length - 1];
      if (capTop && r > 0.001) b.fan(rings[rings.length - 1], V(0, y, 0, c, g, sway));
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
      g.setAttribute('aGlow', new THREE.Float32BufferAttribute(out.glow, 1));
      g.setAttribute('aSway', new THREE.Float32BufferAttribute(out.sway, 1));
      g.setAttribute('aPuff', new THREE.Float32BufferAttribute(out.puff, 1));
      g.computeVertexNormals();
      return g;
    },
  };
  return b;
}

/** A chain hanging from (0, top, 0) down to y = bottom: alternate links turned a quarter. */
function chain(b, top, bottom, links, swayMax = 0.6, size = 0.5) {
  const step = (top - bottom) / links;
  for (let i = 0; i < links; i++) {
    const y = top - (i + 0.5) * step;
    const s = swayMax * (1 - (y - bottom) / (top - bottom + 0.001)) ** 1.2;
    b.at(0, y, 0, i % 2 ? Math.PI / 2 : 0, 0, 0, () => {
      b.frustum(size * 0.95, size * 0.2, size * 0.95, size * 0.2, step * 1.25, C.iron, C.ironLight, C.steel, 0, 0, 0, s, s);
    });
  }
}

/** Small tilted rocks heaped round the foot of something stuck in the ground. */
function rubble(b, rng, reach, count = 5) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rng() * 0.8;
    const d = reach * (0.7 + rng() * 0.6);
    const s = 0.35 + rng() * 0.45;
    b.at(Math.cos(a) * d, 0, Math.sin(a) * d, rng() * TAU, 0.2, 0.25, () => {
      b.frustum(s * 1.6, s * 1.3, s * 0.7, s * 0.6, s * 0.9, C.soot, C.brown, C.iron, 0, 0.12, 0.05);
    });
  }
}

// ---- Weapons, stuck in the ground. The origin is where they enter it. ----

/** A greatsword, point down: a slim blade with hot edges, runes, a gilded guard and a wrapped grip. */
export function swordGeometry() {
  const b = builder();
  const rng = createRng(0x5a07d);
  const H = 11;
  const W = 1.9;
  const T = 0.5;
  const edge = (y) => mix(C.red, C.hotter, 0.4 + 0.6 * y / H);
  const section = (y, w, t) => {
    const k = y / H;
    const face = mix(C.soot, C.steelBright, 0.2 + 0.75 * k * k);
    const e = edge(y);
    const g = 0.7 + 0.3 * k;
    return [b.V(-w / 2, y, 0, e, g), b.V(-w * 0.18, y, t / 2, face), b.V(w * 0.18, y, t / 2, face),
      b.V(w / 2, y, 0, e, g), b.V(w * 0.18, y, -t / 2, face), b.V(-w * 0.18, y, -t / 2, face)];
  };
  b.loft([section(0, W, T), section(H * 0.3, W * 0.98, T), section(H * 0.65, W * 0.94, T), section(H, W * 0.9, T * 0.9)]);
  // Runes stamped up the blade.
  for (const [y, h, w] of [[2.9, 0.8, 0.3], [4.4, 0.5, 0.42], [5.7, 1.0, 0.3], [7.2, 0.6, 0.44], [8.6, 0.9, 0.3]]) {
    for (const side of [-1, 1]) {
      const z = side * (T / 2 + 0.03);
      b.quad(b.V(-w / 2, y, z, C.hotter, 1), b.V(w / 2, y, z, C.hotter, 1), b.V(w / 2, y + h, z, C.white, 1), b.V(-w / 2, y + h, z, C.white, 1));
    }
  }
  // Crossguard with up-curled quillons and a gem.
  b.at(0, H, 0, 0, 0, 0, () => b.frustum(5.4, 1.2, 5.8, 1.0, 0.9, C.gold, C.goldLight, C.goldLight, 0.05, 0.1, 0.15));
  for (const side of [-1, 1]) {
    b.at(side * 3.2, H + 0.55, 0, 0, 0, side * 0.5, () => b.frustum(1.7, 0.9, 0.6, 0.5, 1.6, C.gold, C.goldLight, C.hot, 0.05, 0.15, 0.7));
  }
  b.at(0, H + 0.5, 0.65, 0, 0, 0, () => b.lathe([[0, -0.5, C.red, 1], [0.45, 0, C.hot, 1], [0.15, 0.5, C.white, 1]], 4, false));
  // Grip: bands of leather, then a pommel.
  for (let i = 0; i < 5; i++) {
    const y = H + 0.9 + i * 0.75;
    b.at(0, y, 0, 0, 0, 0, () => b.lathe([[0.36, 0, i % 2 ? C.leather : C.leatherLight], [0.44, 0.15, C.leather], [0.44, 0.6, C.leatherLight], [0.34, 0.75, C.leather]], 6, false));
  }
  b.at(0, H + 4.75, 0, 0, 0, 0, () => b.lathe([[0.2, 0, C.gold], [0.85, 0.35, C.goldLight], [0.95, 0.8, C.gold, 0.1], [0.55, 1.3, C.goldLight, 0.2], [0, 1.6, C.hot, 0.8]], 7));
  rubble(b, rng, 1.2);
  return b.build();
}

/** A war-axe planted haft down: tall shaft, a great crescent head with a glowing edge and a spike. */
export function axeGeometry() {
  const b = builder();
  const rng = createRng(0xa8e);
  const SH = 12.5;
  // Shaft: iron-banded wood.
  for (let i = 0; i < 6; i++) {
    const y = i * (SH / 6);
    b.at(0, y, 0, 0, 0, 0, () => b.lathe([[0.52 - i * 0.02, 0, C.wood], [0.52 - i * 0.02, SH / 6 - 0.35, C.leather], [0.62 - i * 0.02, SH / 6 - 0.3, i % 2 ? C.iron : C.ironLight], [0.62 - i * 0.02, SH / 6, C.iron]], 6, false));
  }
  // Head: a polygon in x/y, thick in z. `hot` marks the cutting edge.
  const poly = [[0.5, 9.6], [1.8, 9.0], [3.5, 8.3, 1], [4.7, 9.4, 1], [5.2, 11.2, 1], [4.8, 13.0, 1], [4.1, 14.4, 1], [2.3, 13.5], [0.5, 13.1]];
  const centre = [0.5, 11.35];
  const T = 0.55;
  for (const side of [-1, 1]) {
    const z = side * T / 2;
    const vert = (pt) => b.V(pt[0], pt[1], z, pt[2] ? C.hot : mix(C.soot, C.steel, 0.35 + 0.25 * (pt[1] - 9) / 5), pt[2] ? 1 : 0.05);
    for (let i = 0; i < poly.length - 1; i++) b.tri(b.V(centre[0], centre[1], z, C.iron), vert(poly[i]), vert(poly[i + 1]));
    b.tri(b.V(centre[0], centre[1], z, C.iron), vert(poly[poly.length - 1]), vert(poly[0]));
  }
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const c = poly[(i + 1) % poly.length];
    const hot = a[2] && c[2];
    const f = (pt, z) => b.V(pt[0], pt[1], z, hot ? C.hotter : C.iron, hot ? 1 : 0.05);
    b.quad(f(a, -T / 2), f(c, -T / 2), f(c, T / 2), f(a, T / 2));
  }
  // Rune on the blade and a beard spike at the back.
  for (const side of [-1, 1]) {
    const z = side * (T / 2 + 0.03);
    b.quad(b.V(2.2, 11.0, z, C.hotter, 1), b.V(3.2, 11.0, z, C.hotter, 1), b.V(3.2, 11.9, z, C.white, 1), b.V(2.2, 11.9, z, C.white, 1));
  }
  b.at(-0.5, 11.4, 0, 0, 0, Math.PI / 2 + 0.12, () => b.frustum(1.5, 1.0, 0.1, 0.1, 3.2, C.iron, C.steel, C.steelBright, 0.05, 0.3));
  b.at(0, SH, 0, 0, 0, 0, () => b.lathe([[0.62, 0, C.iron], [0.78, 0.2, C.ironLight], [0.62, 0.5, C.iron], [0, 0.9, C.goldLight, 0.2]], 6));
  rubble(b, rng, 1.0, 4);
  return b.build();
}

/** A maul planted haft down: a long shaft, a block of a head with glowing faces and a spike, and a chain. */
export function hammerGeometry() {
  const b = builder();
  const rng = createRng(0x4a33e);
  const SH = 11;
  for (let i = 0; i < 5; i++) {
    const y = i * (SH / 5);
    b.at(0, y, 0, 0, 0, 0, () => b.lathe([[0.5, 0, i % 2 ? C.leather : C.wood], [0.5, SH / 5 - 0.3, C.leatherLight], [0.62, SH / 5 - 0.25, C.iron], [0.62, SH / 5, C.ironLight]], 6, false));
  }
  const Y = SH;
  // The head: iron block, banded, with white-hot striking faces.
  b.at(0, Y, 0, 0, 0, 0, () => {
    b.frustum(5.0, 3.0, 5.0, 3.0, 3.2, C.iron, C.ironLight, C.steel, 0.02);
    for (const side of [-1, 1]) {
      b.at(side * 2.55, -0.15, 0, 0, 0, 0, () => b.frustum(0.5, 3.4, 0.5, 3.4, 3.5, C.hot, C.hotter, C.white, 0.9, 1, 1));
      b.at(side * 1.4, -0.1, 0, 0, 0, 0, () => b.frustum(0.5, 3.35, 0.5, 3.35, 3.4, C.iron, C.ironLight, C.steel, 0.02));
    }
    b.at(0, 3.2, 0, 0, 0, 0, () => b.frustum(1.6, 1.6, 0.2, 0.2, 2.0, C.iron, C.steel, C.steelBright, 0.05));
    // Runes on the broad faces.
    for (const side of [-1, 1]) {
      const z = side * 1.53;
      b.quad(b.V(-0.7, 0.9, z, C.hotter, 1), b.V(0.7, 0.9, z, C.hotter, 1), b.V(0.7, 2.3, z, C.white, 1), b.V(-0.7, 2.3, z, C.white, 1));
    }
  });
  // A chain looped from the head.
  b.at(2.9, Y + 2.6, 0.2, 0.3, 0, 0, () => chain(b, 0, -4.4, 8, 0.8, 0.55));
  rubble(b, rng, 1.1, 4);
  return b.build();
}

// ---- Anvils and ingots, on top of the walls. ----

/** A giant anvil lying along x, horn to +x, its foot on y = 0, about 7 long. */
export function anvilGeometry() {
  const b = builder();
  const dark = C.iron;
  const mid = C.ironLight;
  b.frustum(3.2, 2.4, 2.7, 2.0, 0.55, C.soot, dark, mid);
  b.at(0, 0.55, 0, 0, 0, 0, () => b.frustum(2.7, 2.0, 1.45, 1.3, 0.75, dark, C.soot, mid));
  b.at(0, 1.3, 0, 0, 0, 0, () => b.frustum(1.45, 1.3, 2.3, 1.7, 0.4, C.soot, dark, mid));
  // The body, a little heel at the back and the horn.
  b.at(-0.2, 1.7, 0, 0, 0, 0, () => b.frustum(3.9, 1.9, 3.9, 1.9, 0.8, dark, mid, C.steel, 0.02, 0.04, 0.08));
  b.at(-2.6, 1.85, 0, 0, 0, 0, () => b.frustum(1.3, 1.5, 1.1, 1.3, 0.65, dark, mid, C.ironLight));
  const section = (x, hw, y0, y1, c0, c1) => [b.V(x, y0, -hw, c0), b.V(x, y0, hw, c0), b.V(x, y1, hw, c1), b.V(x, y1, -hw, c1)];
  b.loft([section(1.7, 0.95, 1.7, 2.5, dark, mid), section(2.7, 0.62, 1.85, 2.5, dark, mid), section(3.6, 0.32, 2.1, 2.55, dark, C.steel),
    section(4.3, 0.08, 2.4, 2.65, mid, C.steelBright)]);
  // The face, worn bright, with a hardy hole, and the bar being drawn out: white-hot at one end.
  b.at(-0.2, 2.5, 0, 0, 0, 0, () => b.frustum(3.8, 1.8, 3.7, 1.7, 0.16, C.steel, C.steelBright, C.steelBright, 0.05, 0.1, 0.1));
  b.at(-1.4, 2.67, -0.3, 0, 0, 0, () => b.box(0.3, 0.03, 0.3, C.soot, C.soot));
  const bar = (x, g0, g1) => [b.V(x, 0, -0.26, mix(C.red, C.hotter, g0), g0), b.V(x, 0, 0.26, mix(C.red, C.hotter, g0), g0),
    b.V(x, 0.3, 0.26, mix(C.red, C.white, g1), g1), b.V(x, 0.3, -0.26, mix(C.red, C.white, g1), g1)];
  b.at(0.3, 2.68, 0.25, 0.28, 0, 0, () => {
    b.loft([bar(-1.3, 0.5, 0.7), bar(0, 0.8, 1), bar(1.5, 0.5, 0.65)]);
    b.quad(b.V(-1.3, 0.3, -0.26, C.red, 0.7), b.V(-1.3, 0.3, 0.26, C.red, 0.7), b.V(1.5, 0.3, 0.26, C.hotter, 0.8), b.V(1.5, 0.3, -0.26, C.hotter, 0.8));
  });
  return b.build();
}

/** A stack of ingots cooling: bottom ones dark steel, top ones glowing orange, each stamped with a mark. */
export function ingotGeometry() {
  const b = builder();
  const ingot = (x, y, z, yaw, tone, lean = 0) => {
    const dark = tone < 0.2 ? C.soot : tone < 0.5 ? C.brown : tone < 0.8 ? C.red : C.hot;
    const light = tone < 0.2 ? C.ironLight : tone < 0.5 ? C.red : tone < 0.8 ? C.hot : C.hotter;
    const top = tone < 0.2 ? C.steel : tone < 0.5 ? C.hot : tone < 0.8 ? C.hotter : C.white;
    const g = tone < 0.2 ? 0 : tone < 0.5 ? 0.35 : tone < 0.8 ? 0.8 : 1;
    b.at(x, y, z, yaw, 0, lean, () => {
      b.frustum(3.0, 1.35, 2.55, 1.0, 0.85, dark, light, top, g * 0.6, g, g);
      // The stamp: a darker, raised mark.
      b.at(-0.3, 0.86, 0, 0, 0, 0, () => b.box(0.9, 0.05, 0.38, mix(light, C.soot, 0.55), mix(top, C.soot, 0.5), g * 0.4));
      b.at(0.6, 0.86, 0.1, 0.5, 0, 0, () => b.box(0.35, 0.05, 0.35, mix(light, C.soot, 0.55), mix(top, C.soot, 0.5), g * 0.4));
    });
  };
  for (const z of [-1.45, 0, 1.45]) ingot(0, 0, z, 0, 0.1);
  for (const x of [-0.85, 0.85]) ingot(x, 0.85, 0, Math.PI / 2, 0.4);
  ingot(0, 1.7, 0.05, 0.12, 0.95);
  ingot(2.9, 0.15, 0.4, 0.5, 0.65, 0.18);
  return b.build();
}

// ---- Crucible on a hoist, and the forge-fire with its bellows. ----

/** A cauldron of molten metal hung from a gallows by chains, a spill under it and a ladle at its foot. */
export function crucibleGeometry() {
  const b = builder();
  const rng = createRng(0xc7c1b);
  // The pot: dark iron below, heat-stained above, a glowing rim.
  b.at(0, 0.5, 0, 0, 0, 0, () => {
    b.lathe([
      [1.0, 0, C.soot], [1.85, 0.5, C.iron], [2.5, 1.4, C.iron], [2.6, 2.3, C.brown, 0.1], [2.35, 2.95, C.red, 0.35],
      [2.5, 3.0, C.hot, 0.8], [2.05, 3.0, C.hotter, 1], [2.0, 2.7, C.hot, 1],
    ], 9, false);
    // The molten surface.
    b.fan(Array.from({ length: 9 }, (_, k) => b.V(Math.cos(k / 9 * TAU) * 2.0, 2.7, Math.sin(k / 9 * TAU) * 2.0, C.hotter, 1)), b.V(0, 2.75, 0, C.white, 1));
  });
  // Lugs, and a bail arching over.
  for (const side of [-1, 1]) {
    b.at(side * 2.75, 3.1, 0, 0, 0, 0, () => b.box(0.8, 0.55, 0.6, C.iron, C.ironLight));
  }
  const arc = 8;
  for (let i = 0; i < arc; i++) {
    const a0 = (i / arc) * Math.PI;
    const a1 = ((i + 1) / arc) * Math.PI;
    const x0 = Math.cos(a0) * 2.75;
    const y0 = 3.2 + Math.sin(a0) * 2.7;
    const x1 = Math.cos(a1) * 2.75;
    const y1 = 3.2 + Math.sin(a1) * 2.7;
    const len = Math.hypot(x1 - x0, y1 - y0);
    b.at((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2, () => b.at(0, -len / 2, 0, 0, 0, 0, () => b.box(0.4, len * 1.05, 0.4, C.iron, C.steel)));
  }
  // The gallows: a post, an arm, a brace, and a chain down to the bail.
  b.at(-4.6, 0, 0, 0, 0, 0, () => b.frustum(1.3, 1.3, 0.8, 0.8, 9.2, C.wood, C.leather, C.ironLight));
  b.at(-2.2, 8.9, 0, 0, 0, 0, () => b.frustum(5.4, 0.7, 5.0, 0.7, 0.6, C.iron, C.ironLight, C.steel));
  b.at(-3.6, 7.2, 0, 0, 0, -0.78, () => b.box(0.35, 2.8, 0.35, C.iron, C.ironLight));
  b.at(0, 8.9, 0, 0, 0, 0, () => chain(b, 0, -3.1, 6, 0.5, 0.6));
  // A spill beneath, and the ladle that lifted it.
  b.fan(Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * TAU;
    const r = 2.9 + Math.sin(k * 2.7) * 0.5;
    return b.V(Math.cos(a) * r, 0.14, Math.sin(a) * r, C.red, 0.65);
  }), b.V(0, 0.14, 0, C.hot, 0.9));
  b.at(4.2, 0.1, 2.2, -0.6, 0, 0, () => {
    b.lathe([[0.2, 0.2, C.iron], [0.85, 0.5, C.iron], [0.95, 0.95, C.ironLight], [0.7, 0.95, C.hotter, 1], [0, 0.8, C.hot, 1]], 7, false);
    b.at(0, 0.8, 0, 0, 0, -1.2, () => b.frustum(0.35, 0.35, 0.28, 0.28, 6.2, C.wood, C.leatherLight, C.leather));
  });
  rubble(b, rng, 3.2, 3);
  return b.build();
}

/** A tripod brazier, and a bellows on a stand beside it with its nozzle aimed into the fire. */
export function hearthGeometry() {
  const b = builder();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    // Legs splay out from the bowl to the ground.
    b.at(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55, 0, Math.sin(a) * 0.5, -Math.cos(a) * 0.5, () => {
      b.frustum(0.55, 0.55, 0.38, 0.38, 1.9, C.iron, C.ironLight, C.steel);
    });
  }
  b.at(0, 1.5, 0, 0, 0, 0, () => b.lathe([
    [0.55, 0, C.soot], [1.2, 0.25, C.iron], [1.75, 0.8, C.iron, 0.05], [1.85, 1.0, C.brown, 0.25], [1.6, 1.0, C.red, 0.6],
  ], 8, false));
  // The coals.
  b.fan(Array.from({ length: 8 }, (_, k) => b.V(Math.cos(k / 8 * TAU) * 1.62, 2.4, Math.sin(k / 8 * TAU) * 1.62, C.hot, 1)), b.V(0, 2.42, 0, C.white, 1));
  // The bellows, its back to +x: stand, bottom board, folded sides, the top board that lifts, a handle, the nozzle.
  b.at(4.3, 0, 0, 0, 0, 0, () => {
    for (const x of [-0.9, 1.0]) b.at(x, 0, 0, 0, 0, 0, () => b.frustum(0.6, 1.5, 0.5, 1.3, 1.1, C.wood, C.leather, C.leatherLight));
    b.at(0, 1.1, 0, 0, 0, 0, () => b.frustum(3.0, 1.9, 2.8, 1.5, 0.3, C.wood, C.leather, C.leatherLight));
    const yTop = (x) => 1.9 + (x + 1.3) * 0.2;
    const half = (x) => 0.45 + (x + 1.3) * 0.2;
    const rows = [];
    for (let i = 0; i < 5; i++) {
      const x = 1.5 - i * 0.7;
      const w = half(x) * (i % 2 ? 0.88 : 1);
      const puff = (x + 1.3) / 2.8;
      rows.push([b.V(x, 1.4, -w, C.leather), b.V(x, yTop(x), -w, C.leatherLight, 0, 0, puff), b.V(x, yTop(x), w, C.leatherLight, 0, 0, puff), b.V(x, 1.4, w, C.leather)]);
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      b.quad(rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]);
      b.quad(rows[i][3], rows[i][2], rows[i + 1][2], rows[i + 1][3]);
    }
    const bx = [1.5, -1.3];
    b.quad(b.V(bx[0], yTop(bx[0]), -half(bx[0]), C.wood, 0, 0, 1), b.V(bx[0], yTop(bx[0]), half(bx[0]), C.leather, 0, 0, 1),
      b.V(bx[1], yTop(bx[1]), half(bx[1]), C.leather), b.V(bx[1], yTop(bx[1]), -half(bx[1]), C.wood));
    b.quad(b.V(1.5, yTop(1.5), -0.1, C.iron, 0, 0, 1), b.V(1.5, yTop(1.5), 0.1, C.iron, 0, 0, 1), b.V(2.9, yTop(1.5) + 1.0, 0.1, C.ironLight, 0, 0, 1.5), b.V(2.9, yTop(1.5) + 1.0, -0.1, C.ironLight, 0, 0, 1.5));
    // The nozzle points into the fire, a little upward.
    b.at(-1.25, 1.7, 0, 0, 0, Math.PI / 2 - 0.25, () => b.lathe([[0.45, 0, C.iron], [0.3, 1.5, C.ironLight], [0.2, 1.9, C.hotter, 0.9]], 6));
  });
  return b.build();
}

/** Tongues of flame: additive, fading to black at the tips. Sway rises with height. */
export function flameGeometry() {
  const b = builder();
  const tongue = (x, z, r, h, lean, yaw) => {
    const base = [1.0, 0.42, 0.05];
    const rings = [0, 0.33, 0.66, 1].map((t, k) => {
      const rad = r * [1, 0.85, 0.45, 0.02][k];
      const c = k === 0 ? base : k === 1 ? [1.0, 0.7, 0.18] : k === 2 ? [0.55, 0.28, 0.04] : [0, 0, 0];
      const cx = Math.sin(yaw) * lean * t * t * h;
      const cz = Math.cos(yaw) * lean * t * t * h;
      return Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * TAU + 0.3;
        return b.V(x + cx + Math.cos(a) * rad, t * h, z + cz + Math.sin(a) * rad, c, 0, t * (0.5 + 0.8 * lean * 3));
      });
    });
    b.loft(rings);
  };
  tongue(0, 0, 0.8, 3.4, 0.05, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.5;
    tongue(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.5, 1.9 + (i % 2) * 0.7, 0.25, a);
  }
  return b.build();
}

/** One tiny diamond: drifting embers are instances of this. */
export function emberGeometry() {
  return new THREE.OctahedronGeometry(0.13, 0);
}
