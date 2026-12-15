// Brood Hollow's creatures and the Brood Mother. Painted models (combat/painted.js).
import { createPainter, sway, split } from '../../combat/painted.js?v=f47e5cd';

const IVORY = 0xf6e7c4;
const EGG = 0xffc84a;

/** A tiny low grub: a chain of shrinking beads that lashes as it crawls. */
export function larva() {
  const k = createPainter();
  const PINK = 0xe9a3b4;
  const DARK = 0x6a2a44;
  k.ball([0, 0.34, 0.36], [0.31, 0.28, 0.32], DARK);
  for (let i = 0; i < 4; i++) {
    const size = 0.3 - i * 0.045;
    k.ball([0, size * 0.9, -0.02 - i * 0.29], [size * 1.12, size * 0.9, size], (p) => (p.y > size * 1.35 ? DARK : PINK), { limb: sway(0.35 + i * 0.4) });
    k.ball([0, size * 1.75, -0.02 - i * 0.29], size * 0.26, 0xb8ff5a, { glow: 0.85, limb: sway(0.35 + i * 0.4) }, 0);
  }
  for (const side of [-1, 1]) {
    k.tube([[side * 0.16, 0.3, 0.56], [side * 0.27, 0.22, 0.82], [side * 0.04, 0.16, 0.96]], 0.08, 0.006, IVORY, { limb: sway(side * 0.3) });
    k.eye([side * 0.14, 0.45, 0.6], 0.09, 0xfff27a, DARK);
    for (let i = 0; i < 3; i++) {
      const z = 0.2 - i * 0.33;
      k.leg([side * 0.2, 0.25, z], [side * 0.4, 0.27, z], [side * 0.46, 0.02, z + 0.06], 0.055, i * 2 + (side > 0 ? Math.PI : 0), DARK);
    }
  }
  const body = k.build(0.45);
  body.scale(1.15, 1.15, 1.15);
  return body;
}

/** A squat beetle buried under a heap of swollen eggs. */
export function eggCarrier() {
  const k = createPainter();
  const AMBER = 0xd98a35;
  const DARK = 0x4a2016;
  k.ball([0, 0.55, 0], [0.66, 0.34, 0.68], DARK);
  k.ball([0, 0.57, 0.72], [0.36, 0.28, 0.32], AMBER);
  k.dome([0, 0.66, 0.62], [0.4, 0.3, 0.32], (u) => (u > 0.75 ? 0xffc080 : AMBER));
  const eggs = [[-0.36, 0.98, 0.1, 0.32], [0.36, 0.98, 0.04, 0.34], [0, 1.08, -0.46, 0.42],
    [-0.28, 0.82, -0.7, 0.27], [0.34, 0.8, -0.66, 0.25], [0.02, 1.42, -0.08, 0.31]];
  for (const [x, y, z, s] of eggs) {
    k.ball([x, y, z], [s * 0.9, s * 1.15, s * 0.9], EGG, { glow: 0.45, limb: sway(0.12) });
    k.ball([x, y, z + s * 0.72], s * 0.3, 0x7a2a10, { limb: sway(0.12) }, 0);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.35 - i * 0.7;
      k.leg([side * 0.48, 0.55, z], [side * 1.0, 0.82, z + 0.1], [side * 1.08, 0.02, z + (i ? -0.2 : 0.3)], 0.13, i * Math.PI + (side > 0 ? Math.PI : 0), DARK, AMBER, IVORY);
      // Straps of resin holding the clutch on.
      k.tube([[side * 0.6, 0.6, z], [side * 0.55, 1.05, z - 0.1], [side * 0.1, 1.35, z - 0.25]], 0.055, 0.04, DARK);
    }
    k.eye([side * 0.21, 0.66, 0.98], 0.11, 0xfff27a, DARK);
    k.tube([[side * 0.18, 0.46, 0.9], [side * 0.3, 0.36, 1.18], [side * 0.05, 0.3, 1.32]], 0.085, 0.006, IVORY, { limb: sway(side * 0.3) });
  }
  return k.build(0.8);
}

/** A tall stilt-legged beast with a bloated acid sac and a nozzle held high. */
export function spitter() {
  const k = createPainter();
  const LIME = 0x86b32c;
  const DARK = 0x2c4414;
  const ACID = 0xc8ff30;
  k.ball([0, 1.58, -0.68], [0.9, 0.95, 1.0], ACID, { glow: 0.5, limb: sway(0.1) }, 2);
  for (const rx of [0.3, 1.0, 1.7]) k.ring([0, 1.58, -0.68], 0.94, 0.05, DARK, { limb: sway(0.1) }, { ry: Math.PI / 2, rx: 0, rz: rx }, 18);
  k.ball([0, 1.35, 0.25], [0.66, 0.62, 0.62], LIME);
  k.tube([[0, 1.5, 0.45], [0, 2.0, 0.66], [0, 2.32, 0.9]], 0.38, 0.25, LIME, undefined, 7);
  k.ball([0, 2.38, 0.96], [0.38, 0.33, 0.42], split(2.45, DARK, LIME));
  k.tube([[0, 2.26, 1.15], [0, 2.14, 1.45], [0, 2.05, 1.8]], 0.2, 0.31, DARK, undefined, 8);
  k.ring([0, 2.05, 1.8], 0.31, 0.07, IVORY, undefined, undefined, 10);
  k.ball([0, 2.05, 1.78], [0.22, 0.22, 0.08], ACID, { glow: 1 });
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 1 : -1) * 0.45;
    const z = -0.45 - Math.floor(i / 2) * 0.55;
    k.spike([x * 0.8, 2.25, z], [x * 1.55, 2.95, z - 0.35], 0.14, IVORY, { flat: true });
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.23, 2.52, 1.24], 0.14, 0xfff27a, DARK);
    for (let i = 0; i < 2; i++) {
      const z = 0.4 - i * 0.95;
      k.leg([side * 0.5, 1.3, z], [side * 1.47, 1.9, z + (i ? -0.2 : 0.3)], [side * 1.62, 0.02, z + (i ? -0.55 : 0.75)], 0.19, i * Math.PI + (side > 0 ? Math.PI : 0), DARK, LIME, IVORY);
    }
  }
  const body = k.build(1.5);
  body.userData.pose = (e) => (e.mode ? { pitch: -0.16, squash: -0.06 } : {});
  return body;
}

/** The brood mother: a queen's head and claws in front of an enormous egg-laden abdomen. */
export function broodMother() {
  const k = createPainter();
  const FLESH = 0xc25a72;
  const DARK = 0x4a1c34;
  const BONE = 0xeaddc4;
  k.ball([0, 1.15, -1.15], [1.08, 1.0, 1.45], FLESH, { limb: sway(0.08) }, 2);
  for (const [z, r] of [[-0.55, 1.02], [-1.15, 1.1], [-1.75, 0.96]]) k.seam([0, 1.15, z], r, r * 0.93, 0.05, 0xffd040, { limb: sway(0.08) });
  k.ball([0, 1.45, 0.15], [0.78, 0.84, 0.72], DARK);
  k.ball([0, 1.55, 0.68], [0.72, 0.52, 0.6], FLESH);
  k.dome([0, 1.72, 0.62], [0.82, 0.55, 0.66], (u) => (u > 0.8 ? BONE : DARK));
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const lift = i % 2 ? 0.35 : 0;
    k.ball([Math.cos(a) * 0.9, 1.4 + lift + Math.max(0, Math.sin(a)) * 0.25, -1.35 + Math.sin(a) * 0.9], [0.27, 0.33, 0.27], EGG, { glow: 0.65, limb: sway(0.14) });
  }
  k.tube([[0, 0.9, -2.35], [0, 0.55, -2.8], [0, 0.85, -3.15]], 0.34, 0.006, BONE, { limb: sway(0.6) });
  for (const side of [-1, 1]) {
    k.eye([side * 0.3, 1.66, 1.24], 0.16, 0xfff23a, DARK);
    k.eye([side * 0.6, 1.54, 1.08], 0.09, 0xfff23a, DARK);
    k.tube([[side * 0.4, 1.25, 1.0], [side * 0.8, 0.9, 1.45], [side * 0.55, 0.7, 1.85], [side * 0.08, 0.66, 1.9]], 0.2, 0.008, (p) => (p.z > 1.5 ? BONE : FLESH), { limb: sway(side * 0.2) });
    for (let i = 0; i < 3; i++) k.spike([side * (0.1 + i * 0.14), 1.28, 1.2 - i * 0.04], [side * (0.1 + i * 0.14), 1.0, 1.28 - i * 0.04], 0.055, IVORY);
    k.tube([[side * 0.3, 2.1, 0.5], [side * 0.85, 2.75, 0.35], [side * 1.25, 2.8, -0.15]], 0.16, 0.008, BONE);
    k.tube([[side * 0.15, 2.2, 0.6], [side * 0.3, 2.9, 0.75], [side * 0.55, 3.2, 0.55]], 0.1, 0.006, BONE);
    for (let i = 0; i < 3; i++) {
      const z = 0.45 - i * 0.65;
      k.leg([side * 0.65, 1.25, z], [side * 1.57, 1.88, z + (1 - i) * 0.3], [side * 1.88, 0.02, z + (1 - i) * 0.65], 0.21, i * 2.1 + (side > 0 ? Math.PI : 0), DARK, FLESH, BONE);
    }
  }
  return k.build(1.4);
}
