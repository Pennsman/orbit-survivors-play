// Bodies for the planets' extra creatures (specials.js). Each has a silhouette of its own. Painted models
// (painted.js), in the colour its definition names so its death splash matches.
import * as THREE from 'three';
import { createPainter, sway, split } from './painted.js?v=65cfb4c';
import { gemMagpie } from './rosters/pale-reach.view.js?v=65cfb4c';

const IVORY = 0xf6e7c4;
const DARK = 0x1c1828;
const spin = (i, n) => (i / n) * Math.PI * 2;

/** `n` legs round the body. */
function legs(k, n, hip, knee, height, thickness, color, joint, tip) {
  for (let i = 0; i < n; i++) {
    const a = spin(i, n) + 0.4;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * hip, height, z * hip], [x * knee, height * 1.3, z * knee], [x * knee * 1.1, 0.02, z * knee * 1.1],
      thickness, i * 2.1, color, joint, tip);
  }
}

const build = (fn, height = 1, pose) => () => {
  const k = createPainter();
  fn(k);
  const body = k.build(height);
  if (pose) body.userData.pose = pose;
  return body;
};

export const SPECIAL_MODELS = {
  // Lives only on Pale Reach, so it is painted with that planet's creatures.
  'special-magpie': gemMagpie,

  // A round tick with a lit fuse on top.
  'special-bomber': build((k) => {
    const RED = 0xff5a1f;
    k.ball([0, 0.82, 0], 0.64, (p) => (Math.abs(p.x) < 0.09 || Math.abs(p.z) < 0.09 ? 0x2a0c08 : RED), { limb: sway(0.1) }, 2);
    k.ring([0, 1.36, 0], 0.18, 0.07, DARK, undefined, { rx: Math.PI / 2 }, 8);
    k.tube([[0, 1.4, 0], [0.04, 1.7, -0.05], [0.16, 1.9, -0.22]], 0.08, 0.05, 0xc8b090, { limb: sway(0.4) });
    k.gem([0.18, 2.02, -0.24], [0.2, 0.24, 0.2], 0xfff27a, { glow: 1, limb: sway(0.6) });
    for (const side of [-1, 1]) k.eye([side * 0.23, 0.98, 0.56], 0.14, 0xfff27a, DARK);
    legs(k, 6, 0.45, 0.88, 0.55, 0.1, DARK, RED, IVORY);
  }, 0.8, (e) => (e.mode === 1 ? { squash: Math.sin(e.clock * 40) * 0.2 - 0.1 } : {})),

  // A tall crystal priest in a ring of shards.
  'special-warden': build((k) => {
    const ICE = 0x9ff4ff;
    const DEEP = 0x1f5a80;
    k.gem([0, 1.3, 0], [0.46, 1.08, 0.46], split(1.5, ICE, DEEP));
    k.gem([0, 2.52, 0], [0.24, 0.32, 0.24], 0xf0fdff);
    k.ring([0, 2.9, 0], 0.34, 0.045, ICE, { glow: 1 }, { rx: Math.PI / 2 });
    k.gem([0, 1.45, 0.42], [0.13, 0.26, 0.09], 0x40e8ff, { glow: 1 });
    for (const side of [-1, 1]) k.box([side * 0.09, 2.55, 0.22], [0.09, 0.06, 0.04], 0xfff27a, { glow: 1 }, { rz: side * 0.35 });
    for (let i = 0; i < 6; i++) {
      const a = spin(i, 6);
      k.gem([Math.cos(a) * 1.0, 1.5 + (i % 2) * 0.35, Math.sin(a) * 1.0], [0.16, 0.44, 0.16], i % 2 ? ICE : 0x5ac8ff,
        { glow: 0.5, limb: sway(0.5) });
    }
    legs(k, 3, 0.2, 0.6, 0.45, 0.15, DEEP, ICE, 0xf0fdff);
  }, 1.2, (e) => ({ pitch: Math.sin(e.phase) * 0.04 })),

  // A hovering saucer with welding arms.
  'special-mender': build((k) => {
    const MINT = 0x7dff9a;
    const WHITE = 0xe8eef8;
    k.ball([0, 1.8, 0], [0.74, 0.28, 0.74], split(1.8, WHITE, 0x3a5a4a), undefined, 2);
    k.ring([0, 1.8, 0], 0.74, 0.05, MINT, { glow: 1 }, { rx: Math.PI / 2 }, 18);
    k.dome([0, 1.98, 0], [0.34, 0.32, 0.34], (u) => (u > 0.7 ? DARK : WHITE));
    k.box([0, 2.55, 0], [0.22, 0.66, 0.12], MINT, { glow: 0.9, limb: sway(0.4) });
    k.box([0, 2.58, 0], [0.64, 0.22, 0.12], MINT, { glow: 0.9, limb: sway(0.4) });
    for (const side of [-1, 1]) {
      k.eye([side * 0.2, 1.86, 0.68], 0.11, MINT, DARK);
      k.leg([side * 0.55, 1.65, 0.2], [side * 1.05, 1.35, 0.5], [side * 0.78, 0.8, 0.92], 0.12, side * 1.2, 0x6a7488, WHITE, 0xffc21a);
      k.gem([side * 0.76, 0.74, 0.96], [0.1, 0.1, 0.16], 0xbaffff, { glow: 1, limb: () => [0.9, side * 1.2, 0] });
    }
  }, 0.5, (e) => ({ y: Math.sin(e.phase * 1.3) * 0.15, pitch: 0.1 })),

  // A squat flower pot with petals.
  'special-nursery': build((k) => {
    const PINK = 0xff8ad8;
    const POT = 0x6a3a2a;
    k.add(new THREE.CylinderGeometry(0.62, 0.86, 1.1, 10).translate(0, 0.75, 0), (p) => (p.y > 1.1 ? 0xa86a3a : POT),
      { flat: true, limb: sway(0.08) });
    k.ring([0, 1.3, 0], 0.62, 0.09, 0xa86a3a, undefined, { rx: Math.PI / 2 });
    for (let i = 0; i < 7; i++) {
      const a = spin(i, 7);
      const x = Math.cos(a);
      const z = Math.sin(a);
      k.tube([[x * 0.4, 1.3, z * 0.4], [x * 1.0, 1.85, z * 1.0], [x * 1.55, 1.7, z * 1.55]], 0.27, 0.006,
        (p) => (Math.hypot(p.x, p.z) > 1.1 ? 0xffd0f0 : PINK), { limb: sway(0.4) }, 5);
    }
    k.ball([0, 1.7, 0], [0.54, 0.46, 0.54], 0xffe23a, { glow: 0.6, limb: sway(0.15) }, 2);
    for (let i = 0; i < 6; i++) k.ball([Math.cos(spin(i, 6)) * 0.32, 2.08, Math.sin(spin(i, 6)) * 0.32], 0.1, 0x8ad84a, { limb: sway(0.15) }, 0);
    for (const side of [-1, 1]) k.eye([side * 0.24, 0.9, 0.72], 0.14, 0xfff27a, DARK);
    legs(k, 4, 0.6, 1.15, 0.45, 0.2, 0x2e6a30, 0x6cc23a, 0x9a7a40);
  }, 1.2),

  // A fish head on legs with a dangling lamp.
  'special-angler': build((k) => {
    const BLUE = 0x2f7dff;
    const DEEP = 0x102a6a;
    k.ball([0, 0.98, -0.12], [0.72, 0.68, 0.88], split(1.2, DEEP, BLUE), undefined, 2);
    k.ball([0, 0.72, 0.66], [0.48, 0.24, 0.26], 0x0a0c24);
    for (let i = -3; i <= 3; i++) {
      k.spike([i * 0.13, 0.94, 0.82 - Math.abs(i) * 0.04], [i * 0.13, 0.66, 0.9 - Math.abs(i) * 0.04], 0.055, IVORY);
      k.spike([i * 0.13 + 0.06, 0.5, 0.78 - Math.abs(i) * 0.04], [i * 0.13 + 0.06, 0.74, 0.92 - Math.abs(i) * 0.04], 0.05, IVORY);
    }
    for (const side of [-1, 1]) {
      k.eye([side * 0.32, 1.28, 0.6], 0.15, 0xfff27a, DEEP);
      k.gem([side * 0.82, 0.95, -0.25], [0.3, 0.05, 0.36], 0x6ad8ff, { limb: sway(side * 0.3) }, { rz: side * 0.4 });
    }
    k.tube([[0, 1.6, 0.1], [0, 2.4, 0.3], [0, 2.55, 0.95], [0, 2.2, 1.35]], 0.085, 0.035, BLUE, { limb: sway(0.25) });
    k.ball([0, 2.05, 1.4], 0.28, 0xaaf4ff, { glow: 1, limb: sway(0.6) });
    k.spike([0, 1.5, -0.55], [0, 2.1, -1.05], 0.2, 0x6ad8ff, { flat: true });
    legs(k, 4, 0.45, 0.95, 0.55, 0.15, DEEP, BLUE, IVORY);
  }, 1),

  // A snake of beads with a raised head.
  'special-sidewinder': build((k) => {
    const LIME = 0xc8ff4a;
    const DEEP = 0x3a5a14;
    for (let i = 1; i < 8; i++) {
      const r = 0.36 - i * 0.03;
      const move = { limb: sway(0.35 + i * 0.22) };
      k.ball([0, r + 0.04, 0.62 - i * 0.36], r, i % 2 ? DEEP : LIME, move);
      k.gem([0, r * 2, 0.62 - i * 0.36], [0.06, 0.12, 0.1], 0xffc040, move);
    }
    const head = { limb: sway(0.3) };
    k.ball([0, 0.72, 0.68], [0.4, 0.32, 0.46], split(0.66, LIME, IVORY), head, 2);
    for (const side of [-1, 1]) {
      k.eye([side * 0.2, 0.86, 0.98], 0.11, 0xff5a20, DEEP);
      k.spike([side * 0.14, 0.6, 1.04], [side * 0.12, 0.3, 1.18], 0.065, IVORY, head);
      k.spike([side * 0.3, 0.9, 0.55], [side * 0.7, 1.15, 0.15], 0.11, 0xffc040, head);
    }
    k.tube([[0, 0.62, 1.1], [0, 0.55, 1.4], [0.1, 0.62, 1.55]], 0.035, 0.006, 0xff4a6a, { limb: sway(0.6) });
  }, 0.6),

  // A floating bellows with a funnel mouth.
  'special-gale': build((k) => {
    const PALE = 0xd8e8ff;
    const BLUE = 0x4a6ac8;
    for (let i = 0; i < 3; i++) {
      k.ring([0, 1.5, -0.56 + i * 0.35], 0.56 - i * 0.07, 0.18, i === 1 ? BLUE : PALE, { limb: sway(0.15 + i * 0.1) }, undefined, 14);
    }
    k.ball([0, 1.5, -0.6], [0.45, 0.45, 0.3], BLUE);
    k.add(new THREE.CylinderGeometry(0.64, 0.24, 0.8, 10).rotateX(Math.PI / 2).translate(0, 1.5, 0.76), PALE, { flat: true });
    k.ring([0, 1.5, 1.16], 0.63, 0.09, 0xffc040);
    k.ball([0, 1.5, 1.17], [0.36, 0.36, 0.05], 0x8ff0ff, { glow: 1 });
    for (const side of [-1, 1]) {
      k.eye([side * 0.3, 2.05, 0.1], 0.14, 0xfff27a, DARK);
      k.tube([[side * 0.5, 1.6, -0.3], [side * 1.2, 2.0, -0.55], [side * 1.75, 1.85, -1.0]], 0.24, 0.008, PALE, { limb: sway(1) });
      k.tube([[side * 0.4, 1.3, -0.4], [side * 0.9, 1.1, -0.8], [side * 1.1, 0.8, -1.2]], 0.14, 0.008, BLUE, { limb: sway(0.8) });
    }
  }, 0.6, (e) => ({ y: Math.sin(e.phase) * 0.18, squash: e.mode > 0 ? 0.14 : 0 })),

  // A sagging gut with a tiny head.
  'special-gorger': build((k) => {
    const AMBER = 0xffb02e;
    const FLESH = 0x8a3a20;
    k.ball([0, 1.15, -0.1], [1.05, 0.92, 0.96], (p) => (p.z > 0.4 && p.y < 1.4 ? 0xffd890 : FLESH), { limb: sway(0.1) }, 2);
    k.ball([0, 2.0, 0.55], [0.36, 0.34, 0.36], FLESH);
    k.ball([0, 1.2, 0.84], [0.5, 0.18, 0.14], 0x200806);
    for (let i = -3; i <= 3; i++) {
      k.spike([i * 0.13, i % 2 ? 1.06 : 1.34, 0.94 - Math.abs(i) * 0.03], [i * 0.13, i % 2 ? 1.26 : 1.14, 1.04 - Math.abs(i) * 0.03], 0.06, IVORY);
    }
    for (const side of [-1, 1]) k.eye([side * 0.16, 2.08, 0.84], 0.11, 0xfff27a, DARK);
    for (let i = 0; i < 7; i++) {
      k.ball([Math.cos(i * 2.2) * 0.8, 1.35 + Math.sin(i * 1.7) * 0.5, -0.35 - (i % 3) * 0.2], 0.23, AMBER, { glow: 0.7, limb: sway(0.2) });
    }
    legs(k, 4, 0.7, 1.2, 0.5, 0.25, 0x4a1c10, FLESH, IVORY);
  }, 1.2),

  // A tripod with a long barrel.
  'special-sniper': build((k) => {
    const PINK = 0xff2fd0;
    const STEEL = 0xc8d4ee;
    k.box([0, 1.66, -0.1], [0.66, 0.52, 0.74], 0x3a1850);
    k.box([0, 1.95, -0.1], [0.5, 0.08, 0.6], PINK);
    k.rod([0, 1.65, 0.3], [0, 1.65, 1.85], 0.15, 0.1, STEEL);
    for (const z of [0.7, 1.1]) k.ring([0, 1.65, z], 0.17, 0.045, PINK, { glow: 1 }, undefined, 10);
    k.ring([0, 1.65, 1.88], 0.17, 0.06, DARK, undefined, undefined, 10);
    k.ball([0, 1.65, 1.9], 0.09, 0xff6080, { glow: 1 }, 0);
    k.ball([0, 2.14, 0.06], 0.19, 0x40f0ff, { glow: 1 });
    k.ring([0, 2.14, 0.12], 0.22, 0.05, STEEL, undefined, undefined, 10);
    legs(k, 3, 0.2, 0.92, 1.1, 0.11, DARK, STEEL, PINK);
  }, 1.2, (e) => (e.mode === 1 ? { squash: 0.12 } : {})),

  // A flat lamprey with a ring mouth and trailing sacs.
  'special-airleech': build((k) => {
    const AQUA = 0x4fffd0;
    const DEEP = 0x145a52;
    k.ring([0, 0.92, 0.72], 0.42, 0.18, 0xd87a9a);
    k.ball([0, 0.92, 0.66], [0.36, 0.36, 0.12], 0x180818);
    for (let i = 0; i < 8; i++) {
      const a = spin(i, 8);
      k.spike([Math.cos(a) * 0.36, 0.92 + Math.sin(a) * 0.36, 0.86], [Math.cos(a) * 0.12, 0.92 + Math.sin(a) * 0.12, 1.04], 0.06, IVORY);
    }
    for (let i = 0; i < 4; i++) {
      const r = 0.48 - i * 0.07;
      k.ball([0, 0.92, 0.2 - i * 0.55], [r, r * 0.76, r * 1.1], i % 2 ? AQUA : DEEP, { limb: sway(i * 0.35) });
    }
    for (const side of [-1, 1]) {
      k.eye([side * 0.3, 1.36, 0.4], 0.12, 0xfff27a, DEEP);
      k.ball([side * 0.58, 1.27, -0.3], 0.26, 0xaaffee, { glow: 0.65, limb: sway(0.5) });
      k.leg([side * 0.35, 0.8, 0.2], [side * 0.92, 0.92, 0], [side * 0.92, 0.02, 0.35], 0.1, side * 1.4, DEEP, AQUA, IVORY);
    }
  }, 0.9),

  // A standard bearer crowned with flame spikes.
  'special-herald': build((k) => {
    const PALE = 0xfff2a0;
    const RED = 0xb82c1a;
    k.add(new THREE.CylinderGeometry(0.36, 0.68, 1.2, 8).translate(0, 1.2, 0), (p) => (p.y > 1.5 ? PALE : RED), { flat: true });
    k.ring([0, 0.7, 0], 0.66, 0.08, 0xc89a32, undefined, { rx: Math.PI / 2 }, 12);
    k.ball([0, 2.14, 0], 0.44, 0x4a2430, undefined, 2);
    for (const side of [-1, 1]) k.eye([side * 0.17, 2.18, 0.38], 0.12, 0xfff27a, DARK);
    for (let i = 0; i < 7; i++) {
      const a = spin(i, 7);
      k.spike([Math.cos(a) * 0.3, 2.36, Math.sin(a) * 0.3], [Math.cos(a) * 0.9, 3.25 + (i % 2) * 0.4, Math.sin(a) * 0.9], 0.17,
        i % 2 ? PALE : 0xff8a1a, { glow: 0.8, limb: sway(0.35), flat: true });
    }
    k.rod([0, 0.9, -0.55], [0, 3.7, -0.86], 0.09, 0.07, 0xc89a32);
    k.box([0.52, 3.24, -0.82], [0.94, 0.74, 0.05], RED, { limb: sway(0.6) });
    k.gem([0.52, 3.24, -0.78], [0.2, 0.26, 0.04], PALE, { glow: 1, limb: sway(0.6) });
    legs(k, 4, 0.4, 0.9, 0.6, 0.19, 0x3a1810, RED, 0xc89a32);
  }, 1.2),
};
