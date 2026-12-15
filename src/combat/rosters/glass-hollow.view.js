// Glass Hollow's crystal creatures. Painted models (combat/painted.js). Geometry builders by enemy id.
import { createPainter, sway } from '../painted.js?v=f47e5cd';

const DEEP = 0x35407a;
const TIP = 0xeaf6ff;
const CORE = 0x8ff4ff;

/** A crystal spine: dark at the root, white at the point. */
function spine(k, from, to, width, color, options) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  k.spike(from, to, width, (p) => (Math.hypot(p.x - from[0], p.y - from[1], p.z - from[2]) > length * 0.6 ? TIP : color), { flat: true, ...options });
}

/** A hunched clump bursting with long ice spines: a ragged star from above. */
function husk() {
  const k = createPainter();
  const ICE = 0x9fc0ff;
  k.gem([0, 0.76, 0], [0.66, 0.52, 0.76], (p) => (p.y > 0.9 ? 0xcfe0ff : DEEP));
  k.gem([0, 0.86, 0.62], [0.36, 0.3, 0.34], ICE);
  spine(k, [0, 0.95, -0.05], [0.08, 2.15, -0.48], 0.3, ICE);
  spine(k, [0, 0.7, -0.4], [-0.05, 0.75, -1.5], 0.25, ICE);
  k.gem([0, 1.22, -0.12], [0.14, 0.26, 0.14], CORE, { glow: 1 });
  for (const side of [-1, 1]) {
    spine(k, [side * 0.28, 0.9, 0.08], [side * 1.28, 1.68, 0.05], 0.23, ICE);
    spine(k, [side * 0.25, 0.85, -0.3], [side * 0.84, 1.42, -1.14], 0.21, ICE);
    spine(k, [side * 0.3, 0.68, 0.55], [side * 0.16, 0.34, 1.36], 0.14, ICE);
    k.eye([side * 0.17, 0.96, 0.9], 0.11, CORE, DEEP);
    for (const [z, phase] of [[0.3, 0], [-0.3, Math.PI]]) {
      k.leg([side * 0.35, 0.65, z], [side * 0.84, 0.86, z * 1.5], [side * 1.0, 0.02, z * 2.1], 0.15, phase + (side > 0 ? Math.PI : 0), DEEP, ICE, TIP);
    }
  }
  const body = k.build(0.9);
  body.scale(1.1, 1.1, 1.1);
  return body;
}

/** A low arrowhead of crystal with swept blade wings, riding on two skates. */
function skate() {
  const k = createPainter();
  const PINK = 0xff74c8;
  const DARK = 0x6a1c66;
  const wag = (p) => [0, 0, Math.max(0, -p.z) * 0.3];
  k.gem([0, 0.72, 0.2], [0.34, 0.27, 1.0], (p) => (p.y > 0.76 ? PINK : DARK));
  k.gem([0, 0.94, 0.1], [0.08, 0.12, 0.55], 0xffd0f0, { glow: 0.8 });
  spine(k, [0, 0.82, -0.1], [0, 1.6, -0.75], 0.16, PINK, { limb: wag });
  for (const side of [-1, 1]) {
    k.gem([side * 0.66, 0.74, -0.38], [0.85, 0.075, 0.2], (p) => (Math.abs(p.x) > 0.95 ? TIP : PINK), undefined, { ry: side * 0.75 });
    spine(k, [side * 0.14, 0.72, -0.45], [side * 0.45, 0.98, -1.55], 0.12, PINK, { limb: wag });
    k.rod([side * 0.18, 0.65, 0.05], [side * 0.45, 0.1, 0], 0.09, 0.05, DARK, undefined, 4);
    k.box([side * 0.45, 0.07, -0.05], [0.09, 0.1, 1.35], TIP, { glow: 0.35 });
    k.spike([side * 0.45, 0.07, 0.6], [side * 0.45, 0.42, 1.16], 0.07, TIP);
    k.eye([side * 0.15, 0.82, 0.8], 0.1, CORE, DARK);
  }
  const body = k.build(0.8);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => ({ pitch: (e.clock ?? 0) * 0.14 });
  return body;
}

/** A wall of faceted pillars held out in front, and behind it a dim body with a bare glowing core. */
function bastion() {
  const k = createPainter();
  const VIOLET = 0x9a6cf0;
  const PALE = 0xd8c4ff;
  const SHADE = 0x35205e;
  for (let i = -2; i <= 2; i++) {
    const out = Math.abs(i);
    const height = 2 - out * 0.35;
    const x = i * 0.68;
    const z = 0.92 - out * out * 0.13;
    k.rod([x, 0.45, z], [x, 0.45 + height, z], 0.4 - out * 0.05, 0.46 - out * 0.06, i % 2 ? VIOLET : 0xb48cff, undefined, 6);
    spine(k, [x, 0.45 + height, z], [x * 1.06, 1.05 + height, z], 0.46 - out * 0.06, PALE);
    k.gem([x, 0.45 + height * 0.55, z + 0.4 - out * 0.05], [0.09, 0.28, 0.07], PALE, { glow: 0.7 });
  }
  k.gem([0, 1.15, 0.05], [0.95, 0.9, 0.8], SHADE);
  k.ball([0, 1.52, -0.74], 0.46, 0xff5ad0, { glow: 1, limb: sway(0.08) });
  k.ring([0, 1.52, -0.74], 0.6, 0.07, PALE, undefined, { rx: 0.35 });
  for (const side of [-1, 1]) {
    k.eye([side * 0.24, 1.9, 1.34], 0.14, 0xfff27a, SHADE);
    spine(k, [side * 0.45, 1.05, -0.45], [side * 0.62, 2.3, -1.12], 0.22, VIOLET);
    k.leg([side * 0.7, 1.15, 0.2], [side * 1.48, 1.0, 0.35], [side * 1.42, 0.05, 0.66], 0.34, side > 0 ? Math.PI : 0, SHADE, VIOLET, PALE);
    k.leg([side * 0.45, 0.85, -0.35], [side * 0.97, 0.68, -0.75], [side * 0.92, 0.02, -0.65], 0.28, side > 0 ? 0 : Math.PI, SHADE, VIOLET, PALE);
  }
  return k.build(1.3);
}

export default {
  'glass-hollow-walker': husk,
  'glass-hollow-runner': skate,
  'glass-hollow-brute': bastion,
};
