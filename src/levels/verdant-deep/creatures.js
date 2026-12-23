// Verdant Deep's creatures and the Thornmaw Queen. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway, split } from '../../combat/painted.js?v=78152c0';
import { LEAP, CROUCH, RECOVER, POUNCE } from './level.js?v=78152c0';

const TAU = Math.PI * 2;
const IVORY = 0xf6e7c4;
const STEM = 0x2e7a34;
const LEAF = 0x6cc23a;

/** A leaf or petal: a flat pointed blade from `a` to `b`. */
function blade(k, a, b, width, color, options) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const flat = Math.hypot(dx, dz);
  const length = Math.hypot(flat, dy);
  const geometry = new THREE.OctahedronGeometry(1, 0).scale(width, width * 0.25, length / 2)
    .rotateX(-Math.atan2(dy, flat)).rotateY(Math.atan2(dx, dz))
    .translate(a[0] + dx / 2, a[1] + dy / 2, a[2] + dz / 2);
  k.add(geometry, color, { flat: true, ...options });
}

/** A round flower bud hopping on three root toes, its petals half open. */
export function budling() {
  const k = createPainter();
  const PINK = 0xe0559a;
  k.ball([0, 0.66, 0], [0.48, 0.5, 0.48], (p) => (p.y < 0.55 ? STEM : PINK));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const x = Math.cos(a);
    const z = Math.sin(a);
    blade(k, [x * 0.2, 0.92, z * 0.2], [x * 0.66, 1.42 - Math.max(0, z) * 0.3, z * 0.66], 0.22, i % 2 ? 0xff9ac8 : PINK, { limb: sway(0.5) });
    blade(k, [x * 0.3, 0.45, z * 0.3], [x * 0.78, 0.4, z * 0.78], 0.16, LEAF);
  }
  k.gem([0, 1.2, 0], [0.18, 0.24, 0.18], 0xfff27a, { glow: 1 });
  for (const side of [-1, 1]) k.eye([side * 0.17, 0.72, 0.42], 0.12, 0xfff27a, 0x4a1030);
  k.ball([0, 0.48, 0.42], [0.22, 0.07, 0.08], 0x2a0818);
  for (let i = -1; i <= 1; i++) k.spike([i * 0.1, 0.54, 0.47], [i * 0.1, 0.41, 0.52], 0.04, IVORY);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU - Math.PI / 2;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.22, 0.38, z * 0.22], [x * 0.62, 0.46, z * 0.62], [x * 0.68, 0.02, z * 0.68], 0.11, i * 2.1, STEM, LEAF, 0x9a7a40);
  }
  const body = k.build(0.8);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ pitch: Math.sin(e.phase * 2) * 0.1 });
  return body;
}

/** A tall mantis of thorn and leaf: stilt legs, a raised neck and two hooked scythes. */
export function stalker() {
  const k = createPainter();
  const GOLD = 0xd9a22e;
  k.gem([0, 0.98, -0.4], [0.3, 0.26, 0.78], split(1.02, GOLD, STEM));
  for (const side of [-1, 0, 1]) blade(k, [side * 0.1, 1.14, -0.2], [side * 0.68, 1.42 - Math.abs(side) * 0.16, -1.55], 0.22, side ? LEAF : 0x9ee04a, { limb: sway(0.35) });
  k.tube([[0, 1.0, 0.1], [0, 1.15, 0.5], [0, 1.4, 0.72]], 0.16, 0.12, GOLD);
  k.gem([0, 1.42, 0.86], [0.34, 0.22, 0.34], GOLD);
  k.spike([0, 1.34, 1.08], [0, 1.16, 1.32], 0.1, IVORY);
  for (const side of [-1, 1]) {
    k.eye([side * 0.19, 1.5, 0.98], 0.11, 0xff3a3a, 0x3a2408);
    k.tube([[side * 0.12, 1.58, 0.8], [side * 0.36, 2.05, 0.65], [side * 0.5, 2.0, 0.25]], 0.035, 0.008, STEM, { limb: sway(side * 0.4) });
    k.tube([[side * 0.2, 1.05, 0.35], [side * 0.62, 1.55, 0.72]], 0.12, 0.09, STEM);
    k.ball([side * 0.62, 1.55, 0.72], 0.11, GOLD, undefined, 0);
    k.tube([[side * 0.62, 1.55, 0.72], [side * 0.68, 1.35, 1.35], [side * 0.34, 0.5, 1.5]], 0.13, 0.006,
      (p) => (p.y < 1.15 ? IVORY : LEAF), { limb: sway(side * 0.15) });
    for (let i = 0; i < 2; i++) {
      const z = 0.05 - i * 0.75;
      k.leg([side * 0.18, 0.95, z], [side * 0.74, 1.42, z - 0.2], [side * 0.9, 0.02, z + (i ? -0.35 : 0.25)],
        0.085, i * Math.PI + (side > 0 ? Math.PI : 0), STEM, GOLD, IVORY);
    }
  }
  const body = k.build(1);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => {
    if (e.mode === CROUCH) return { squash: 0.3, pitch: 0.12 };
    if (e.mode === LEAP) {
      const t = Math.max(0, Math.min(1, 1 - e.clock / POUNCE.leap));
      return { y: Math.sin(Math.PI * t) * 1.3, pitch: (t - 0.4) * 0.9 };
    }
    if (e.mode === RECOVER) return { pitch: 0.18, squash: 0.08 };
    return {};
  };
  return body;
}

/** A swollen seed pod, ribbed and warted, dragging itself on thick roots. */
export function pod() {
  const k = createPainter();
  const PLUM = 0x8a56b8;
  const ROOT = 0x3a5a28;
  k.ball([0, 1.38, 0], [1.08, 1.2, 1.08], (p) => (Math.atan2(p.x, p.z) % 1.047 > 0.5 || Math.atan2(p.x, p.z) % 1.047 < -0.55 ? 0x6a3a96 : PLUM), undefined, 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.tube([[x * 0.85, 0.6, z * 0.85], [x * 1.16, 1.5, z * 1.16], [x * 0.75, 2.35, z * 0.75], [x * 0.12, 2.68, z * 0.12]], 0.11, 0.04, ROOT);
  }
  for (const [x, y, z, r] of [[0.72, 2.05, 0.42, 0.28], [-0.76, 1.75, 0.38, 0.34], [0.15, 2.22, -0.76, 0.36], [-0.55, 1.1, -0.84, 0.26], [0.85, 1.2, -0.55, 0.24]]) {
    k.ball([x, y, z], r, 0xb8ff4a, { glow: 0.9, limb: sway(0.15) });
  }
  k.tube([[0, 2.55, 0], [0.05, 2.95, -0.05], [0.18, 3.2, -0.25]], 0.18, 0.03, ROOT, { limb: sway(0.5) });
  for (const side of [-1, 1]) blade(k, [0, 2.62, 0], [side * 0.95, 3.0, -0.1], 0.3, LEAF, { limb: sway(side * 0.3) });
  k.ball([0, 0.9, 0.98], [0.52, 0.2, 0.2], 0x1c0828);
  for (let i = -3; i <= 3; i++) k.spike([i * 0.13, i % 2 ? 0.74 : 1.08, 1.1 - Math.abs(i) * 0.04], [i * 0.13, i % 2 ? 0.98 : 0.86, 1.2 - Math.abs(i) * 0.04], 0.065, IVORY);
  for (const side of [-1, 1]) k.eye([side * 0.34, 1.42, 1.0], 0.17, 0xfff27a, 0x2a1038);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Math.PI / 2 + 0.63;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.65, 0.72, z * 0.65], [x * 1.32, 0.74, z * 1.32], [x * 1.55, 0.02, z * 1.55], 0.28, i * 1.25, ROOT, LEAF, 0x9a7a40);
  }
  return k.build(1.4);
}

/** The Thornmaw Queen: a great toothed flower head on a stem, spread on a skirt of roots. */
export function queen() {
  const k = createPainter();
  const ROSE = 0xd8407a;
  k.tube([[0, 0.3, -0.4], [0, 0.85, -0.45], [0, 1.4, -0.2]], 0.66, 0.42, STEM, undefined, 8);
  k.dome([0, 1.68, 0.1], [1.08, 0.82, 1.14], (u) => (u > 0.8 ? LEAF : u < 0.35 ? 0x8a1c50 : ROSE), undefined, Math.PI / 2);
  k.add(new THREE.SphereGeometry(1, 14, 5, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1.02, 0.66, 1.1).translate(0, 1.34, 0.1),
    (p) => (p.y > 1.2 ? LEAF : STEM));
  k.ball([0, 1.5, 0], [0.76, 0.34, 0.66], 0xff7a2a, { glow: 0.75 });
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.3;
    const x = Math.sin(a) * 1.0;
    const z = Math.cos(a) * 1.08 + 0.1;
    const long = i % 2 ? 0.3 : 0.46;
    k.spike([x, 1.72, z], [x * 1.03, 1.72 - long, z * 1.06], 0.1, IVORY, { flat: true });
    k.spike([x * 0.95, 1.3, z * 0.96], [x, 1.3 + long * 0.85, z * 1.02], 0.09, IVORY, { flat: true });
  }
  k.tube([[0, 1.36, 0.5], [0, 1.3, 1.25], [0.12, 1.62, 1.75]], 0.16, 0.02, 0xff5a8a, { limb: sway(0.35) });
  // Eyes on the upper shell, a thorn crest, and a ruff of broad petals.
  for (const side of [-1, 1]) {
    k.eye([side * 0.34, 2.28, 0.86], 0.15, 0xfff23a, 0x3a0820);
    k.eye([side * 0.66, 2.08, 0.72], 0.09, 0xfff23a, 0x3a0820);
  }
  for (let i = 0; i < 4; i++) k.spike([0, 2.45 - i * 0.08, 0.3 - i * 0.3], [0, 3.15 - i * 0.14, 0.15 - i * 0.45], 0.16, IVORY, { flat: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 7) * Math.PI * 1.5 - Math.PI * 0.25;
    const x = Math.cos(a);
    const y = Math.sin(a);
    blade(k, [x * 0.55, 1.6 + y * 0.45, -0.55], [x * 1.95, 1.6 + y * 1.45, -0.95], 0.48, i % 2 ? 0xff8ac0 : ROSE, { limb: sway(0.18) });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.4, 0.65, z * 0.4 - 0.25], [x * 1.18, 0.85, z * 1.12 - 0.2], [x * 1.7, 0.02, z * 1.55], 0.24, i * 1.05, STEM, LEAF, 0x9a7a40);
  }
  for (const side of [-1, 1]) {
    k.tube([[side * 0.45, 1.0, -0.3], [side * 1.55, 1.65, 0.2], [side * 1.9, 1.1, 0.9], [side * 1.6, 0.6, 1.45]], 0.17, 0.008,
      (p) => (p.z > 1.0 ? IVORY : STEM), { limb: (p) => [0, 0, side * Math.max(0, p.z) * 0.5] });
    for (let i = 0; i < 3; i++) k.spike([side * (0.9 + i * 0.4), 1.45 - i * 0.12, i * 0.3], [side * (0.95 + i * 0.45), 1.9 - i * 0.15, i * 0.3], 0.08, IVORY);
  }
  return k.build(1.4);
}
