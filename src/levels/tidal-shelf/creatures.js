// Tidal Shelf's reef creatures and the Leviathan. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway, split } from '../../combat/painted.js?v=960f7a5';

const IVORY = 0xf6e7c4;
const FOAM = 0xd8fbff;

/** A wide flat crab: domed carapace, two heavy pincers held forward, legs splayed to the sides. */
export function crab() {
  const k = createPainter();
  const CORAL = 0xe8704c;
  const DARK = 0x7a2a34;
  const PALE = 0xffc09a;
  k.ball([0, 0.56, -0.05], [0.72, 0.24, 0.5], PALE);
  k.dome([0, 0.62, -0.05], [0.86, 0.42, 0.58], (u) => (u > 0.82 ? PALE : u < 0.3 ? DARK : CORAL));
  for (let i = -2; i <= 2; i++) k.spike([i * 0.32, 0.86 - Math.abs(i) * 0.05, -0.38], [i * 0.45, 1.2 - Math.abs(i) * 0.08, -0.66], 0.09, IVORY);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.22 - i * 0.34;
      k.leg([side * 0.6, 0.6, z], [side * 1.18, 0.95, z - i * 0.1], [side * 1.38, 0.02, z - i * 0.22], 0.095, i * 2.1 + (side > 0 ? Math.PI : 0), DARK, CORAL, IVORY);
    }
    const move = { limb: sway(side * 0.18) };
    k.tube([[side * 0.55, 0.62, 0.3], [side * 0.98, 0.78, 0.7]], 0.14, 0.13, DARK);
    k.ball([side * 0.95, 0.78, 0.95], [0.3, 0.26, 0.4], CORAL, move);
    k.tube([[side * 1.08, 0.82, 1.1], [side * 1.14, 0.9, 1.5], [side * 0.72, 0.9, 1.72]], 0.16, 0.008, (p) => (p.z > 1.4 ? IVORY : CORAL), move);
    k.tube([[side * 0.82, 0.68, 1.15], [side * 0.62, 0.62, 1.42], [side * 0.62, 0.72, 1.62]], 0.11, 0.008, PALE, move);
    k.rod([side * 0.17, 0.82, 0.38], [side * 0.22, 1.04, 0.56], 0.06, 0.055, CORAL);
    k.eye([side * 0.22, 1.1, 0.6], 0.11, 0xfff27a, DARK);
  }
  const body = k.build(0.8);
  body.userData.pose = (e) => (e.mode === 1 ? { squash: 0.34 } : { pitch: Math.sin(e.phase * 2.4) * 0.05 });
  return body;
}

/** A slim fish held clear of the ground, with broad skimming fins and a forked tail. */
export function skimmer() {
  const k = createPainter();
  const TEAL = 0x5fe0cc;
  const DEEP = 0x1c5a7a;
  const wag = (p) => [0, 0, Math.max(0, -p.z) * 0.55];
  k.ball([0, 0.95, 0.12], [0.28, 0.34, 0.72], (p) => (p.y > 1.08 ? DEEP : p.y < 0.82 ? FOAM : TEAL), { limb: wag }, 2);
  k.tube([[0, 0.95, -0.35], [0, 0.95, -0.95]], 0.2, 0.06, TEAL, { limb: wag });
  for (const up of [-1, 1]) k.tube([[0, 0.95, -0.88], [0, 0.95 + up * 0.3, -1.2], [0, 0.95 + up * 0.55, -1.55]], 0.14, 0.006, 0xff7a8a, { limb: wag });
  k.gem([0, 1.38, -0.12], [0.04, 0.3, 0.45], 0xff7a8a, { limb: wag }, { rx: -0.5 });
  k.spike([0, 0.9, 0.76], [0, 0.86, 1.18], 0.12, DEEP);
  for (let i = 0; i < 3; i++) k.ball([0, 1.27 - i * 0.02, 0.3 - i * 0.24], 0.06, 0x8ffcff, { glow: 1, limb: wag }, 0);
  for (const side of [-1, 1]) {
    const flap = (p) => [Math.min(1, Math.max(0, Math.abs(p.x) - 0.2) * 0.85), side > 0 ? 0 : 0.4, 0];
    k.gem([side * 0.72, 0.92, -0.08], [0.68, 0.045, 0.3], (p) => (Math.abs(p.x) > 0.95 ? 0xff7a8a : TEAL), { limb: flap }, { ry: side * 0.45 });
    k.eye([side * 0.2, 1.02, 0.66], 0.13, 0xffd23a, DEEP);
  }
  const body = k.build(0.5);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ y: Math.sin(e.phase * 1.3) * 0.12, pitch: e.mode === 1 ? 0.22 : 0 });
  return body;
}

/** A bulbous water sack on stubby feet, with a puckered spout. */
export function bloat() {
  const k = createPainter();
  const PLUM = 0xa466c8;
  const DARK = 0x4a2468;
  k.ball([0, 1.55, -0.1], [1.2, 1.15, 1.2], (p) => (p.y < 1.2 ? 0xe0b8f0 : p.y > 2.2 ? DARK : PLUM), { limb: sway(0.05) }, 2);
  k.tube([[0, 1.4, 0.8], [0, 1.4, 1.25], [0, 1.4, 1.62]], 0.46, 0.28, PLUM, undefined, 8);
  k.ring([0, 1.4, 1.64], 0.3, 0.12, 0xff9ab0);
  k.ball([0, 1.4, 1.62], [0.24, 0.24, 0.08], 0x5ff4ff, { glow: 1 });
  for (const [x, y, z, r] of [[0, 2.74, -0.2, 0.34], [-0.72, 2.38, -0.55, 0.28], [0.74, 2.32, -0.4, 0.27], [0.1, 2.08, -1.14, 0.32], [-1.14, 1.55, -0.15, 0.25], [1.14, 1.5, -0.5, 0.25]]) {
    k.ball([x, y, z], r, 0x6ff0ff, { glow: 0.75, limb: sway(0.1) });
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.44, 1.98, 0.92], 0.17, 0xfff27a, DARK);
    k.tube([[side * 0.55, 1.2, 0.85], [side * 0.9, 0.9, 1.35], [side * 0.75, 0.75, 1.75]], 0.1, 0.008, DARK, { limb: sway(side * 0.5) });
    for (const [z, phase] of [[0.55, 0], [-0.65, Math.PI]]) {
      k.leg([side * 0.7, 0.8, z], [side * 1.18, 0.6, z], [side * 1.14, 0.02, z + 0.2], 0.25, phase + (side > 0 ? Math.PI : 0), DARK, PLUM, IVORY);
    }
  }
  const body = k.build(1.3);
  body.userData.pose = (e) => (e.mode === 1 ? { squash: -0.14, pitch: -0.14 } : {});
  return body;
}

/** The leviathan: a reared head with gaping jaws on a coiling, finned body. */
export function leviathan() {
  const k = createPainter();
  const SEA = 0x2f86b8;
  const DEEP = 0x143a66;
  const BELLY = 0xbfeaf0;
  const FIN = 0xff6a8a;
  const coil = (p) => [0, 0, Math.min(1.2, Math.max(0, -p.z) * 0.45)];
  k.ball([0, 1.74, 0.45], [0.8, 0.52, 0.8], split(1.95, DEEP, SEA), undefined, 2);
  k.ball([0, 0.98, 0.82], [0.58, 0.2, 0.74], split(0.98, SEA, BELLY));
  k.ball([0, 1.3, 0.72], [0.42, 0.22, 0.4], 0x2affd0, { glow: 0.8 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 0.75 + i * 0.2;
      const x = side * (0.48 - i * 0.08);
      k.spike([x, 1.52, z], [x, 1.18, z + 0.05], 0.085, IVORY, { flat: true });
      k.spike([x, 1.1, z + 0.1], [x, 1.42, z + 0.12], 0.07, IVORY, { flat: true });
    }
    k.eye([side * 0.42, 2.05, 1.02], 0.17, 0xffe23a, DEEP);
    k.tube([[side * 0.6, 1.85, 0.2], [side * 1.3, 2.35, -0.1], [side * 1.85, 2.75, -0.6]], 0.2, 0.006, FIN, { limb: sway(0.2) });
    k.tube([[side * 0.62, 1.6, 0.15], [side * 1.45, 1.75, -0.2], [side * 2.0, 1.55, -0.7]], 0.18, 0.006, FIN, { limb: sway(0.25) });
    k.tube([[side * 0.3, 0.98, 1.3], [side * 0.82, 0.55, 1.7], [side * 0.9, 0.3, 2.2]], 0.07, 0.008, BELLY, { limb: sway(0.4) });
    k.leg([side * 0.55, 0.85, -0.15], [side * 1.4, 0.6, 0.1], [side * 1.8, 0.06, 0.55], 0.27, side > 0 ? Math.PI : 0, DEEP, SEA, FIN);
  }
  k.spike([0, 2.2, 0.55], [0, 3.1, 0.2], 0.22, FIN, { flat: true });
  const spine = [[0, 1.5, 0.1], [0.05, 0.85, -0.45], [0.45, 0.6, -1.0], [0.25, 0.5, -1.6], [-0.4, 0.45, -2.0], [-0.55, 0.4, -2.55]];
  const girth = [0.6, 0.62, 0.5, 0.38, 0.26, 0.09];
  for (let i = 0; i < spine.length - 1; i++) {
    k.rod(spine[i], spine[i + 1], girth[i], girth[i + 1], i % 2 ? DEEP : SEA, { limb: coil }, 8);
    const [x, y, z] = spine[i + 1];
    k.ball([x, y, z], girth[i + 1] * 1.02, SEA, { limb: coil });
    k.spike([x, y + girth[i + 1] * 0.7, z], [x, y + girth[i + 1] + 0.7, z - 0.28], 0.15, FIN, { limb: coil, flat: true });
    k.ball([x + girth[i + 1] * 0.9, y + 0.1, z], 0.08, 0x8ffcff, { glow: 1, limb: coil }, 0);
    k.ball([x - girth[i + 1] * 0.9, y + 0.1, z], 0.08, 0x8ffcff, { glow: 1, limb: coil }, 0);
  }
  for (const side of [-1, 1]) k.tube([[-0.55, 0.4, -2.5], [-0.55 + side * 0.4, 0.55, -2.8], [-0.55 + side * 0.75, 0.8, -3.15]], 0.17, 0.006, FIN, { limb: coil });
  return k.build(1.4);
}
