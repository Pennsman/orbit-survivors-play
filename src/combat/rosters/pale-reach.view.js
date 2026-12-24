// Pale Reach's creature bodies: a horned digging beetle, a long-legged flea and an armoured roller, plus
// the planet's looks for the gas carrier and the gem magpie. Painted models (combat/painted.js).
// A body's `userData.pose(e)` returns how to hold it this frame: {y, pitch, squash, alt}; `alt` swaps in
// `userData.alt`, a second body built around its own centre.
import * as THREE from 'three';
import { createPainter, sway, still } from '../painted.js?v=65cfb4c';
import { HOP, ROLL } from './pale-reach.js?v=65cfb4c';

const IVORY = 0xf6e7c4;
const IVORY_DARK = 0xb89a72;

/** A low, wide burrower: overlapping shell plates, swept horns, scythe claws and a tail spike. */
function delver() {
  const k = createPainter();
  const SHELL = 0xd94766;
  const EDGE = 0xffab85;
  const DEEP = 0x8e2450;
  const UNDER = 0x3a1a34;
  const plate = (u) => (u > 0.82 ? EDGE : u < 0.3 ? DEEP : SHELL);
  k.ball([0, 0.55, -0.1], [0.66, 0.36, 0.9], UNDER);
  k.dome([0, 0.66, 0.18], [0.92, 0.56, 0.6], plate);
  k.dome([0, 0.66, -0.34], [0.8, 0.52, 0.48], plate);
  k.dome([0, 0.62, -0.77], [0.56, 0.4, 0.38], plate, { limb: sway(0.2) });
  k.seam([0, 0.66, -0.08], 0.78, 0.5, 0.035, 0xff8a2a);
  k.seam([0, 0.64, -0.6], 0.6, 0.42, 0.04, 0xff8a2a);
  k.tube([[0, 0.62, -1.02], [0, 0.72, -1.45], [0, 1.12, -1.72]], 0.17, 0.01, IVORY_DARK, { limb: sway(0.8) });
  for (let i = 0; i < 3; i++) {
    const z = 0.2 - i * 0.46;
    k.spike([0, 1.12 - i * 0.07, z], [0, 1.55 - i * 0.12, z - 0.32], 0.13, IVORY);
  }
  // The head, low in front of the shield.
  k.ball([0, 0.55, 0.76], [0.44, 0.3, 0.3], DEEP);
  for (const side of [-1, 1]) {
    k.eye([side * 0.24, 0.66, 0.96], 0.14, 0xffc22a, UNDER);
    k.spike([side * 0.14, 0.42, 0.98], [side * 0.04, 0.22, 1.24], 0.07, IVORY);
    // Horns sweeping out and back from the corners of the shield.
    k.tube([[side * 0.68, 0.78, 0.42], [side * 1.12, 0.92, 0.24], [side * 1.32, 1.05, -0.24], [side * 1.22, 1.12, -0.68]],
      0.17, 0.008, (p) => (Math.abs(p.x) > 1.2 ? IVORY : IVORY_DARK));
    // Scythe claws held out in front.
    const reach = { limb: sway(side * 0.2) };
    k.tube([[side * 0.46, 0.5, 0.58], [side * 0.88, 0.62, 0.92], [side * 0.92, 0.48, 1.22]], 0.17, 0.14, SHELL, reach);
    k.ball([side * 0.92, 0.48, 1.22], 0.17, EDGE, reach, 1);
    k.tube([[side * 0.92, 0.48, 1.22], [side * 0.76, 0.34, 1.6], [side * 0.36, 0.1, 1.72]], 0.16, 0.006, IVORY, reach);
    for (let i = 0; i < 2; i++) {
      const z = 0.12 - i * 0.72;
      k.leg([side * 0.55, 0.52, z], [side * 1.02, 0.82, z - 0.1], [side * 1.2, 0.02, z - 0.3],
        0.14, i * Math.PI + (side > 0 ? Math.PI : 0), UNDER, SHELL, IVORY_DARK);
    }
  }
  const body = k.build(0.9);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ pitch: Math.sin(e.phase * 3.2) * 0.05 });
  return body;
}

/** A hunched flea: knees jacked high above its back, a glowing belly sac and a needle beak. */
function flea() {
  const k = createPainter();
  const HIDE = 0xe8a23c;
  const PALE = 0xffdc8a;
  const DARK = 0x54261c;
  // Thorax, then a fat abdomen banded with light.
  k.ball([0, 0.9, 0.14], [0.36, 0.42, 0.44], (p) => (p.y > 1.16 ? DARK : HIDE));
  k.ball([0, 0.92, -0.5], [0.44, 0.45, 0.56], (p) => (p.y < 0.78 ? PALE : HIDE));
  for (let i = 0; i < 3; i++) {
    const z = -0.26 - i * 0.24;
    const girth = [0.45, 0.46, 0.38][i];
    k.seam([0, 0.92, z], girth, girth * 1.02, 0.045, 0xff5a1f);
  }
  k.tube([[0, 0.92, -0.98], [0, 1.06, -1.32]], 0.1, 0.005, DARK, { limb: sway(0.5) });
  // Head with big eyes and a long beak.
  k.ball([0, 0.82, 0.66], [0.32, 0.3, 0.32], DARK);
  k.tube([[0, 0.72, 0.9], [0, 0.56, 1.3], [0, 0.18, 1.52]], 0.11, 0.006, (p) => (p.z > 1.3 ? DARK : IVORY), { limb: sway(0.15) });
  for (let i = 0; i < 3; i++) {
    const z = 0.22 - i * 0.24;
    k.spike([0, 1.26 - i * 0.02, z], [0, 1.7 - i * 0.09, z - 0.34], 0.085, i === 0 ? PALE : IVORY_DARK);
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.22, 0.96, 0.82], 0.17, 0x3dffc0, DARK);
    k.tube([[side * 0.12, 1.05, 0.82], [side * 0.34, 1.55, 1.05], [side * 0.62, 1.62, 1.4]], 0.035, 0.012, DARK, { limb: sway(side * 0.5) });
    // The great hind legs spring together.
    k.leg([side * 0.3, 0.82, -0.18], [side * 0.74, 1.82, -0.86], [side * 0.82, 0.02, -0.08], 0.21, 0, HIDE, PALE, DARK);
    k.spike([side * 0.74, 1.82, -0.86], [side * 0.9, 2.2, -1.2], 0.09, IVORY);
    k.leg([side * 0.26, 0.72, 0.3], [side * 0.68, 0.68, 0.56], [side * 0.68, 0.02, 0.9],
      0.09, side > 0 ? Math.PI : Math.PI / 2, DARK, HIDE, IVORY_DARK);
  }
  const body = k.build(0.95);
  body.scale(1.12, 1.12, 1.12);
  body.userData.pose = (e) => {
    if (e.mode === 1) return { squash: 0.28, pitch: 0.14 };
    if (e.mode !== 2) return {};
    const t = Math.max(0, Math.min(1, 1 - e.clock / HOP.air));
    // Nose up on the way out, down on the way in.
    return { y: Math.sin(Math.PI * t) * 2.2, pitch: (t - 0.5) * 1.1 };
  };
  return body;
}

const PLATE = 0x8d55d6;
const PLATE_EDGE = 0xd2adff;
const PLATE_DARK = 0x3a2062;
const SEAM = 0xff3da8;
const BANDS = [-0.62, -0.21, 0.21, 0.62];

/** The curled-up roller: a banded ball about its own centre, bristling with spikes. */
function rollerBall() {
  const k = createPainter();
  const R = 1.25;
  k.add(new THREE.SphereGeometry(R, 16, 10), (p) => {
    const across = Math.abs(p.x) / R;
    if (across > 0.86) return PLATE_DARK;
    const turn = ((Math.atan2(p.z, p.y) / (Math.PI * 2)) * 8 + 8) % 1;
    return turn < 0.14 ? PLATE_DARK : turn > 0.82 ? PLATE_EDGE : PLATE;
  });
  // Glowing joints between the bands, running over the top, front and back.
  for (const x of [-0.52, 0, 0.52]) {
    const r = Math.sqrt(R * R - x * x) + 0.01;
    k.add(new THREE.TorusGeometry(r, 0.045, 3, 24).rotateY(Math.PI / 2).translate(x, 0, 0), SEAM, { glow: 1 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (const [x, lean] of [[-0.3, -1], [0.3, 1]]) {
      const r = Math.sqrt(R * R - x * x) * 0.96;
      const y = Math.cos(a);
      const z = Math.sin(a);
      k.spike([x, y * r, z * r], [x + lean * 0.18, y * (r + 0.55), z * (r + 0.55)], 0.16, IVORY);
    }
  }
  for (const side of [-1, 1]) k.ball([side * 1.12, 0, 0], [0.22, 0.55, 0.55], PLATE_EDGE, undefined, 1);
  return k.build(-1);
}

/** A great armoured beast of banded plates, spined along the back, with a tusked head low in front. */
function roller() {
  const k = createPainter();
  k.ball([0, 0.95, -0.15], [0.95, 0.62, 1.25], PLATE_DARK);
  // Four hoops of armour front to back, each with a bright lip, joined by glowing seams.
  const hoops = [[0.62, 1.08, 0.9], [0.1, 1.28, 1.14], [-0.52, 1.2, 1.06], [-1.08, 0.88, 0.76]];
  hoops.forEach(([z, rx, ry], i) => {
    k.dome([0, 1.02, z], [rx, ry, 0.46], (u) => (u > 0.86 ? PLATE_EDGE : u < 0.34 ? PLATE_DARK : PLATE), {}, Math.PI * 0.58);
    if (i) k.seam([0, 1.02, (z + hoops[i - 1][0]) / 2], rx * 0.9, ry * 0.9, 0.05, SEAM);
    for (const side of [-1, 0, 1]) {
      const a = side * 0.72;
      const at = [Math.sin(a) * rx * 0.92, 1.02 + Math.cos(a) * ry * 0.92, z];
      const size = side ? 0.45 : 0.68;
      k.spike(at, [at[0] + Math.sin(a) * size, at[1] + Math.cos(a) * size, z - 0.34], side ? 0.15 : 0.2, IVORY);
    }
  });
  // Head: a heavy brow plate, small mean eyes and two great tusks.
  k.ball([0, 0.8, 1.22], [0.56, 0.44, 0.46], PLATE_DARK);
  k.dome([0, 0.94, 1.18], [0.66, 0.42, 0.52], (u) => (u > 0.8 ? PLATE_EDGE : PLATE));
  k.spike([0, 1.28, 1.34], [0, 1.78, 1.86], 0.19, IVORY);
  for (const side of [-1, 1]) {
    k.eye([side * 0.3, 0.86, 1.6], 0.14, 0xffc22a, PLATE_DARK);
    k.tube([[side * 0.42, 0.62, 1.42], [side * 0.82, 0.38, 1.8], [side * 0.74, 0.52, 2.2], [side * 0.46, 0.92, 2.38]],
      0.17, 0.008, IVORY, { limb: sway(side * 0.12) });
    for (let i = 0; i < 2; i++) {
      const z = 0.55 - i * 1.3;
      k.leg([side * 0.8, 0.92, z], [side * 1.42, 0.88, z + 0.14], [side * 1.46, 0.04, z + 0.28],
        0.31, i * Math.PI + (side > 0 ? Math.PI : 0), PLATE_DARK, PLATE, IVORY_DARK);
    }
  }
  const body = k.build(1.4);
  body.userData.alt = rollerBall();
  body.userData.pose = (e) => {
    // Curls up and rocks in place, rolls, then sprawls winded.
    if (e.mode === 1) return { alt: true, y: 1.1, pitch: Math.sin(e.clock * 24) * 0.22 };
    if (e.mode === 2) return { alt: true, y: 1.1, pitch: (ROLL.time - e.clock) * 6 };
    if (e.mode === 3) return { squash: 0.2, pitch: 0.1 };
    return { pitch: Math.sin(e.phase * 1.6) * 0.04 };
  };
  return body;
}

/** A drifting gas bell: a glowing core, gas pods round the rim and trailing feelers. */
export function moonJelly() {
  const k = createPainter();
  const BELL = 0x2fb8cc;
  const RIM = 0xa8f6ff;
  const DEEP = 0x14506e;
  k.dome([0, 1.55, 0], [1, 0.9, 1], (u, p) => (u > 0.86 ? RIM : Math.atan2(p.x, p.z) % 0.8 > 0.4 ? DEEP : BELL), { limb: sway(0.1) });
  k.add(new THREE.TorusGeometry(0.98, 0.09, 6, 24).rotateX(Math.PI / 2).translate(0, 1.42, 0), 0x52f4ff, { glow: 1 });
  k.ball([0, 1.6, 0], 0.5, DEEP);
  k.ball([0, 2.38, 0], [0.3, 0.2, 0.3], 0x8ffcff, { glow: 1, limb: sway(0.1) }, 1);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    k.ball([Math.cos(a) * 0.82, 1.92, Math.sin(a) * 0.82], 0.22, 0x8ffcff, { glow: 0.8, limb: sway(0.2) }, 1);
  }
  for (const side of [-1, 1]) k.eye([side * 0.26, 1.34, 0.86], 0.15, 0xfff27a, DEEP);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const limb = (p) => [0, 0, Math.max(0, 1.4 - p.y) * (i % 2 ? 0.7 : -0.7)];
    k.tube([[x * 0.65, 1.45, z * 0.65], [x * 0.95, 0.9, z * 0.95], [x * 0.55, 0.45, z * 0.55], [x * 0.8, 0.08, z * 0.8]],
      0.12, 0.02, BELL, { limb });
    k.ball([x * 0.8, 0.12, z * 0.8], 0.09, 0x8ffcff, { glow: 1, limb }, 0);
  }
  const body = k.build(0.4);
  body.userData.pose = (e) => ({ y: 0.2 + Math.sin(e.phase * 1.1) * 0.16 });
  return body;
}

/** A thieving bird on stilts, gold with dark wings and a sack of loot. */
export function gemMagpie() {
  const k = createPainter();
  const GOLD = 0xffc423;
  const DARK = 0x2c1d4a;
  k.ball([0, 1.15, 0.05], [0.4, 0.42, 0.55], (p) => (p.y > 1.3 ? DARK : GOLD));
  k.ball([0, 1.62, 0.5], 0.3, (p) => (p.y > 1.76 ? DARK : GOLD));
  k.spike([0, 1.56, 0.72], [0, 1.4, 1.34], 0.15, 0xff6a1f);
  for (const side of [-1, 1]) {
    k.eye([side * 0.18, 1.68, 0.7], 0.1, 0xffffff, DARK);
    for (let i = 0; i < 3; i++) {
      k.tube([[side * 0.32, 1.28 - i * 0.07, 0.25 - i * 0.12], [side * (0.82 - i * 0.1), 1.42 - i * 0.1, -0.2 - i * 0.2], [side * (0.98 - i * 0.12), 1.2 - i * 0.1, -0.85 - i * 0.16]],
        0.13, 0.008, i ? DARK : 0x5a3fa0, { limb: sway(side * 0.35) });
    }
    k.leg([side * 0.2, 0.92, 0], [side * 0.38, 0.56, -0.32], [side * 0.38, 0.02, 0.16], 0.09, side > 0 ? Math.PI : 0, DARK, GOLD, 0xff6a1f);
    k.spike([side * 0.38, 0.06, 0.16], [side * 0.46, 0.04, 0.55], 0.06, 0xff6a1f);
  }
  k.ball([0, 1.55, -0.45], [0.46, 0.5, 0.46], 0x8a5228, { limb: sway(0.2) });
  [[0.16, 2.02, -0.4, 0x4fe8ff], [-0.2, 1.96, -0.55, 0x6dff8a], [0.02, 2.06, -0.62, 0xd77bff]].forEach(([x, y, z, hex]) => {
    k.add(new THREE.OctahedronGeometry(0.17).translate(x, y, z), hex, { glow: 0.8, flat: true, limb: sway(0.2) });
  });
  for (let i = -1; i <= 1; i++) k.tube([[i * 0.1, 1.15, -0.4], [i * 0.34, 1.0, -1.2]], 0.1, 0.008, i ? GOLD : DARK, { limb: still });
  return k.build(0.9);
}

export default {
  'pale-reach-walker': delver,
  'pale-reach-runner': flea,
  'pale-reach-brute': roller,
};
