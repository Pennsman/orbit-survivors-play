// Dune Sea's creatures and the Dune Wyrm. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway, split } from '../../combat/painted.js?v=f47e5cd';

const IVORY = 0xf6e7c4;
const BONE = 0xc8a474;
const VENOM = 0xd060ff;

/** A broad domed beetle: split shell, shovel head, forked horn. */
export function scarab() {
  const k = createPainter();
  const JADE = 0x1f9e8c;
  const DARK = 0x10323a;
  const GOLD = 0xffc040;
  k.ball([0, 0.56, -0.1], [0.66, 0.3, 0.8], DARK);
  for (const side of [-1, 1]) {
    k.ball([side * 0.28, 0.74, -0.2], [0.44, 0.45, 0.74], (p) => (Math.abs(p.x) < 0.1 ? GOLD : p.y > 0.98 ? 0x4fe0c0 : JADE), undefined, 2);
  }
  k.dome([0, 0.64, 0.56], [0.6, 0.36, 0.38], (u) => (u > 0.75 ? GOLD : JADE));
  k.ball([0, 0.58, 0.82], [0.36, 0.22, 0.26], DARK);
  k.tube([[0, 0.72, 0.92], [0, 1.0, 1.3], [0, 1.32, 1.42]], 0.13, 0.08, GOLD);
  for (const side of [-1, 1]) {
    k.tube([[0, 1.3, 1.42], [side * 0.22, 1.55, 1.48], [side * 0.3, 1.82, 1.34]], 0.08, 0.006, IVORY);
    k.eye([side * 0.22, 0.7, 1.02], 0.11, 0xfff060, DARK);
    for (let i = 0; i < 3; i++) {
      const z = 0.45 - i * 0.5;
      k.leg([side * 0.5, 0.52, z], [side * 1.1, 0.74, z + (1 - i) * 0.22], [side * 1.22, 0.02, z + (1 - i) * 0.45], 0.11, i * 2.1 + (side > 0 ? Math.PI : 0), DARK, JADE, GOLD);
    }
  }
  const body = k.build(0.8);
  body.scale(1.05, 1.05, 1.05);
  body.userData.pose = (e) => {
    if (e.mode === 1) return { squash: 0.2, pitch: 0.2 };
    if (e.mode === 2) return { pitch: 0.1, y: Math.abs(Math.sin(e.clock * 30)) * 0.12 };
    return {};
  };
  return body;
}

/** A ringed worm arching along the ground, with a four-jawed mouth. */
export function borer() {
  const k = createPainter();
  const ROSE = 0xc2415a;
  const PALE = 0xf29a8a;
  for (let i = 0; i < 6; i++) {
    const y = 0.52 + Math.abs(Math.sin(i * 1.25 + 1)) * 0.28;
    const r = 0.44 - i * 0.055;
    const z = 0.3 - i * 0.36;
    const move = { limb: sway(i * 0.3) };
    k.ball([0, y - i * 0.05, z], [r, r, r * 0.8], i % 2 ? PALE : ROSE, move);
    k.spike([0, y + r * 0.6 - i * 0.05, z], [0, y + r + 0.3 - i * 0.08, z - 0.22], 0.1 - i * 0.008, IVORY, move);
  }
  k.ball([0, 0.76, 0.68], [0.5, 0.48, 0.5], ROSE, undefined, 2);
  k.ball([0, 0.66, 1.1], [0.28, 0.28, 0.12], 0xffb030, { glow: 1 });
  for (const [x, y] of [[0.36, 0], [-0.36, 0], [0, 0.36], [0, -0.36]]) {
    k.tube([[x, 0.66 + y, 0.98], [x * 1.25, 0.66 + y * 1.25, 1.32], [x * 0.4, 0.66 + y * 0.4, 1.66]], 0.12, 0.006, (p) => (p.z > 1.28 ? IVORY : BONE));
  }
  for (const side of [-1, 1]) k.eye([side * 0.26, 1.04, 0.98], 0.11, 0xfff060, 0x4a1020);
  const body = k.build(0.8);
  body.scale(1.1, 1.1, 1.1);
  // Burrowing: only its back and spines break the sand.
  body.userData.pose = (e) => (e.mode === 0 ? { y: -0.55, pitch: 0.08 } : {});
  return body;
}

/** A scorpion: eight-limbed, heavy pincers, a tall tail curled over its back. */
export function stinger() {
  const k = createPainter();
  const PLUM = 0x6a2f78;
  const LIGHT = 0xb25ac0;
  const DARK = 0x2c1038;
  k.ball([0, 0.82, -0.05], [0.9, 0.42, 1.0], DARK);
  for (let i = 0; i < 3; i++) k.dome([0, 0.88, 0.4 - i * 0.48], [0.96 - i * 0.1, 0.46, 0.36], (u) => (u > 0.8 ? LIGHT : PLUM));
  k.ball([0, 0.9, 0.96], [0.58, 0.36, 0.44], PLUM);
  const tail = [[0, 0.9, -0.9], [0, 1.5, -1.65], [0, 2.4, -1.82], [0, 3.15, -1.3], [0, 3.4, -0.45]];
  for (let i = 0; i < 4; i++) {
    const move = { limb: sway(i * 0.15) };
    k.rod(tail[i], tail[i + 1], 0.3 - i * 0.035, 0.24 - i * 0.035, DARK, move);
    k.ball(tail[i + 1], 0.33 - i * 0.035, i % 2 ? PLUM : LIGHT, move);
  }
  const sting = { limb: sway(0.6) };
  k.ball([0, 3.4, -0.28], [0.34, 0.34, 0.42], VENOM, { glow: 0.9, ...sting });
  k.tube([[0, 3.35, 0], [0, 3.05, 0.4], [0, 2.5, 0.52]], 0.17, 0.006, IVORY, sting);
  for (const side of [-1, 1]) {
    k.eye([side * 0.24, 1.08, 1.32], 0.13, 0xfff060, DARK);
    k.spike([side * 0.14, 0.72, 1.34], [side * 0.06, 0.45, 1.62], 0.09, IVORY);
    k.tube([[side * 0.6, 0.85, 0.85], [side * 1.45, 1.1, 1.12]], 0.2, 0.16, PLUM);
    k.ball([side * 1.5, 1.08, 1.52], [0.38, 0.3, 0.46], LIGHT);
    k.tube([[side * 1.72, 1.08, 1.75], [side * 1.85, 1.12, 2.25], [side * 1.45, 1.1, 2.55]], 0.2, 0.008, (p) => (p.z > 2.2 ? IVORY : PLUM));
    k.tube([[side * 1.3, 1.06, 1.8], [side * 1.2, 1.04, 2.15], [side * 1.36, 1.04, 2.35]], 0.13, 0.008, BONE);
    for (let i = 0; i < 3; i++) {
      const z = 0.4 - i * 0.55;
      k.leg([side * 0.75, 0.8, z], [side * 1.57, 1.25, z - i * 0.2], [side * 1.82, 0.02, z - i * 0.35], 0.13, i * 2.1 + (side > 0 ? Math.PI : 0), DARK, LIGHT, BONE);
    }
  }
  const body = k.build(1);
  body.userData.pose = (e) => (e.mode === 1 ? { pitch: 0.16, squash: 0.06 } : {});
  return body;
}

/** The wyrm: a coil rising out of the sand into a huge round maw ringed with teeth. */
export function wyrm() {
  const k = createPainter();
  const HIDE = 0xb0602c;
  const PALE = 0xeab070;
  const DARK = 0x5a2a16;
  const spine = [
    [0.95, 0.15, -1.35, 0.5], [0.1, 0.35, -1.55, 0.58], [-0.7, 0.45, -1.05, 0.64],
    [-0.55, 0.65, -0.35, 0.68], [0, 0.95, -0.2, 0.68], [0, 1.35, -0.1, 0.66],
  ];
  spine.forEach(([x, y, z, r], i) => {
    const move = { limb: sway(0.12) };
    k.ball([x, y, z], [r, r * 0.9, r], i % 2 ? DARK : HIDE, move, 2);
    k.ring([x, y, z], r * 0.96, 0.07, PALE, move, { rx: 0.5 + i * 0.18 });
    k.spike([x, y + r * 0.6, z - r * 0.4], [x * 1.25, y + r * 1.5, z - r * 1.1], 0.18, IVORY, { limb: sway(0.2), flat: true });
  });
  k.ball([0, 1.68, 0.3], [0.82, 0.74, 0.74], split(1.9, DARK, HIDE), undefined, 2);
  k.ball([0, 1.4, 0.98], [0.5, 0.5, 0.14], 0xff5a18, { glow: 0.85 });
  k.ring([0, 1.4, 1.02], 0.58, 0.14, PALE, undefined, undefined, 18);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.cos(a);
    const y = Math.sin(a);
    k.spike([x * 0.54, 1.4 + y * 0.54, 1.08], [x * 0.22, 1.4 + y * 0.22, 1.45], 0.095, IVORY, { flat: true });
    if (i % 2 === 0) k.spike([x * 0.34, 1.4 + y * 0.34, 1.04], [x * 0.12, 1.4 + y * 0.12, 1.2], 0.06, IVORY, { flat: true });
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.34, 2.18, 0.86], 0.13, 0xfff040, DARK);
    k.eye([side * 0.62, 1.95, 0.76], 0.09, 0xfff040, DARK);
    k.tube([[side * 0.66, 1.2, 0.65], [side * 1.35, 0.95, 1.1], [side * 1.25, 0.65, 1.75], [side * 0.55, 0.5, 1.9]], 0.23, 0.008,
      (p) => (p.z > 1.3 ? IVORY : BONE), { limb: sway(side * 0.2) });
    k.tube([[side * 0.7, 2.1, 0.2], [side * 1.35, 2.55, -0.1], [side * 1.55, 3.0, -0.6]], 0.2, 0.008, BONE);
  }
  return k.build(1.4);
}
