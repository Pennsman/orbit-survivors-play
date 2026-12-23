// Neon Circuit's creatures and the Rogue Core. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway } from '../../combat/painted.js?v=dab3088';

const CYAN = 0x28f0ff;
const MAGENTA = 0xff2fd0;
const WHITE = 0xffffff;
const BLACK = 0x101424;
const CHROME = 0xc8d4ee;

/** A hovering saucer: no legs, four rotor pods on struts and a hanging sensor spike. */
export function drone() {
  const k = createPainter();
  const BLUE = 0x1c9fc4;
  const bob = sway(0.08);
  const lit = { glow: 1, limb: bob };
  k.ball([0, 1.3, 0], [0.55, 0.22, 0.55], (p) => (p.y > 1.34 ? BLUE : BLACK), { limb: bob }, 2);
  k.dome([0, 1.4, 0], [0.34, 0.3, 0.34], (u) => (u > 0.7 ? BLACK : CHROME), { limb: bob });
  k.ring([0, 1.3, 0], 0.55, 0.035, CYAN, lit, { rx: Math.PI / 2 }, 20);
  k.ball([0, 1.34, 0.5], [0.17, 0.13, 0.09], 0xff4060, lit);
  k.ball([0, 1.34, 0.58], [0.05, 0.1, 0.03], WHITE, lit, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      k.rod([x * 0.3, 1.3, z * 0.3], [x * 0.74, 1.46, z * 0.64], 0.075, 0.055, CHROME, { limb: bob });
      k.ring([x * 0.74, 1.49, z * 0.64], 0.28, 0.05, x * z > 0 ? CYAN : MAGENTA, lit, { rx: Math.PI / 2 }, 12);
      k.box([x * 0.74, 1.5, z * 0.64], [0.44, 0.03, 0.07], CHROME, { limb: sway(0.5 * x) });
      k.ball([x * 0.74, 1.47, z * 0.64], 0.07, BLACK, { limb: bob }, 0);
    }
  }
  k.spike([0, 1.12, 0], [0, 0.55, 0], 0.17, CYAN, lit);
  const body = k.build(0.3);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ y: Math.sin(e.phase * 1.4) * 0.14, pitch: 0.12 });
  return body;
}

/** A broken sprinter: slabs knocked out of line, blade legs. */
export function glitch() {
  const k = createPainter();
  const PINK = 0xc4248f;
  const slab = (w, h, d, x, y, z, color, shift) => {
    k.box([x, y, z], [w, h, d], color, { limb: sway(shift) });
    k.box([x, y + h / 2 + 0.012, z], [w * 0.8, 0.02, 0.05], CYAN, { glow: 1, limb: sway(shift) });
  };
  slab(0.48, 0.24, 0.54, 0.12, 0.99, 0.42, PINK, 0.5);
  slab(0.58, 0.22, 0.42, -0.16, 0.8, 0.02, BLACK, -0.6);
  slab(0.36, 0.28, 0.44, 0.18, 0.66, -0.38, PINK, 0.9);
  slab(0.24, 0.12, 0.36, -0.22, 0.9, -0.72, MAGENTA, -1.2);
  k.box([0.26, 1.14, -0.92], [0.13, 0.09, 0.24], CYAN, { glow: 1, limb: sway(1.4) });
  k.box([0.12, 1.02, 0.71], [0.34, 0.08, 0.03], WHITE, { glow: 1, limb: sway(0.5) });
  for (const side of [-1, 1]) {
    k.leg([side * 0.2, 0.8, 0.25], [side * 0.64, 1.18, -0.05], [side * 0.52, 0.02, 0.55], 0.1, side > 0 ? Math.PI : 0, BLACK, PINK, CYAN);
    k.leg([side * 0.18, 0.66, -0.35], [side * 0.57, 1.0, -0.75], [side * 0.47, 0.02, -0.4], 0.1, side > 0 ? 0 : Math.PI, BLACK, PINK, MAGENTA);
    k.spike([side * 0.2, 0.96, 0.62], [side * 0.38, 0.56, 1.2], 0.08, CHROME, { flat: true });
  }
  const body = k.build(0.8);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => ({ pitch: Math.sin(e.phase * 7) > 0.8 ? 0.25 : 0, squash: Math.sin(e.phase * 5) > 0.9 ? 0.18 : 0 });
  return body;
}

/** A squat armoured pillar on three feet, with a plate on each flank and a slit visor. */
export function sentinel() {
  const k = createPainter();
  const VIOLET = 0x6450c8;
  const DARK = 0x221a48;
  k.add(new THREE.CylinderGeometry(0.62, 0.85, 1.25, 6).translate(0, 1.15, 0), DARK, { flat: true });
  for (const y of [0.75, 1.6]) k.ring([0, y, 0], y > 1 ? 0.7 : 0.8, 0.04, CYAN, { glow: 1 }, { rx: Math.PI / 2 }, 6);
  k.add(new THREE.CylinderGeometry(0.74, 0.6, 0.6, 6).translate(0, 2.14, 0), VIOLET, { flat: true });
  k.box([0, 2.16, 0.64], [0.86, 0.24, 0.12], BLACK);
  k.box([0, 2.16, 0.72], [0.7, 0.09, 0.03], 0xff3060, { glow: 1 });
  k.gem([0, 1.22, 0.78], [0.26, 0.34, 0.18], MAGENTA, { glow: 1 });
  k.rod([0, 2.4, -0.1], [0, 2.95, -0.1], 0.07, 0.05, CHROME, undefined, 4);
  k.ring([0, 3.0, -0.1], 0.36, 0.055, CYAN, { glow: 1 }, { rx: Math.PI / 2 }, 12);
  for (const side of [-1, 1]) {
    k.box([side * 1.1, 1.3, 0.12], [0.22, 1.55, 0.98], VIOLET);
    k.box([side * 1.22, 1.3, 0.12], [0.03, 1.2, 0.62], DARK);
    k.box([side * 1.25, 1.3, 0.34], [0.03, 1.3, 0.09], CYAN, { glow: 1 });
    k.box([side * 1.1, 2.12, 0.12], [0.3, 0.1, 1.02], CHROME);
    k.rod([side * 0.55, 1.5, 0.05], [side * 1.0, 1.4, 0.1], 0.19, 0.15, CHROME);
    k.leg([side * 0.5, 0.75, 0.2], [side * 0.92, 0.6, 0.5], [side * 0.87, 0.02, 0.65], 0.26, side > 0 ? Math.PI : 0, DARK, VIOLET, CHROME);
  }
  k.leg([0, 0.75, -0.45], [0, 0.6, -0.97], [0, 0.02, -1.02], 0.26, Math.PI / 2, DARK, VIOLET, CHROME);
  return k.build(1.4);
}

/** The rogue core: a faceted heart caged in two rings, hung above trailing cables. */
export function core() {
  const k = createPainter();
  k.add(new THREE.IcosahedronGeometry(0.98, 0).translate(0, 1.6, 0), (p) => (p.y > 1.9 ? 0x3a3470 : 0x18142c), { flat: true });
  k.ring([0, 1.6, 0], 0.9, 0.035, MAGENTA, { glow: 1 }, { rx: Math.PI / 2 }, 20);
  k.ball([0, 1.55, 0.84], [0.42, 0.42, 0.2], 0xff3a70, { glow: 1 });
  k.ball([0, 1.55, 1.04], [0.1, 0.28, 0.06], WHITE, { glow: 1 }, 1);
  k.ring([0, 1.55, 0.98], 0.5, 0.08, CHROME);
  k.ring([0, 1.55, 0], 1.4, 0.09, CYAN, { glow: 1 }, { rx: Math.PI / 2 }, 28);
  k.ring([0, 1.6, -0.15], 1.27, 0.08, CHROME, undefined, { rz: 0.5 }, 26);
  k.ring([0, 1.6, -0.2], 1.15, 0.06, MAGENTA, { glow: 1 }, { rz: -0.6, ry: 0.3 }, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.box([x * 1.42, 1.55, z * 1.42], [0.4, 0.4, 0.4], 0x6a5cc0, undefined, { ry: a });
    k.gem([x * 1.66, 1.55, z * 1.66], [0.16, 0.16, 0.16], CYAN, { glow: 1 });
    k.leg([x * 0.55, 0.95, z * 0.55], [x * 1.35, 0.8, z * 1.35], [x * 1.18, 0.03, z * 1.18], 0.17, i * 1.6, BLACK, CHROME, MAGENTA);
    k.spike([x * 0.5, 2.3, z * 0.5], [x * 1.1, 3.15, z * 1.1], 0.16, CHROME, { flat: true });
    k.ball([x * 1.12, 3.2, z * 1.12], 0.09, MAGENTA, { glow: 1 }, 0);
  }
  return k.build(1);
}
