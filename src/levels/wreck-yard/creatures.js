// The Wreck Yard's salvage-born machines and the Dreadnought Husk. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway } from '../../combat/painted.js?v=dab3088';

const RUST = 0xb0774a;
const RUST_DARK = 0x5a2e1c;
const STEEL = 0x9aa4b4;
const IRON = 0x34343e;
const BLACK = 0x14141a;
const GREEN = 0x7dff4a;
const HAZARD = 0xffc21a;

const stripes = (size) => (p) => (((p.x + p.y + 10) / size) % 1 < 0.5 ? HAZARD : BLACK);

/** A lopsided little robot of mismatched crates on four thin pistons. */
export function scrapbot() {
  const k = createPainter();
  k.box([0, 0.64, -0.05], [0.64, 0.38, 0.72], RUST, undefined, { rz: 0.08 });
  k.box([0.04, 0.88, 0.36], [0.5, 0.32, 0.36], 0x5a86a8);
  k.box([-0.15, 0.93, -0.3], [0.36, 0.26, 0.32], 0xc8a030, undefined, { ry: 0.5 });
  k.box([0.04, 0.89, 0.55], [0.34, 0.12, 0.03], BLACK);
  k.box([-0.05, 0.89, 0.57], [0.09, 0.09, 0.03], GREEN, { glow: 1 });
  k.box([0.13, 0.9, 0.57], [0.06, 0.06, 0.03], GREEN, { glow: 1 });
  k.ring([0.34, 0.66, -0.05], 0.14, 0.04, STEEL, undefined, { ry: Math.PI / 2 }, 8);
  for (const side of [-1, 1]) k.spike([side * 0.18, 0.7, 0.45], [side * 0.3, 0.45, 0.86], 0.07, STEEL, { flat: true });
  k.rod([-0.15, 0.9, -0.25], [-0.3, 1.6, -0.56], 0.04, 0.025, STEEL, { limb: sway(0.5) }, 4);
  k.gem([-0.3, 1.64, -0.57], [0.11, 0.11, 0.11], GREEN, { glow: 1, limb: sway(0.5) });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.25 - i * 0.55;
      k.leg([side * 0.28, 0.55, z], [side * 0.74, 0.96, z + (0.5 - i) * 0.4], [side * 0.82, 0.02, z + (0.5 - i) * 0.75],
        0.09, i * Math.PI + (side > 0 ? Math.PI : 0), IRON, RUST, STEEL);
    }
  }
  const body = k.build(0.8);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => (e.stun > 0 && e.mode === 1
    ? { squash: 0.3, pitch: Math.sin(e.stun * 30) * 0.2 }
    : { pitch: Math.sin(e.phase * 3) * 0.08 });
  return body;
}

/** A tall hooded shroud with no legs, trailing ragged strips. */
export function phantom() {
  const k = createPainter();
  const SHROUD = 0x63c9a0;
  const DARK = 0x1c4a48;
  k.add(new THREE.ConeGeometry(0.54, 1.2, 10, 2, true).translate(0, 0.98, 0), (p) => (p.y > 1.15 ? SHROUD : DARK), { limb: sway(0.25) });
  k.ball([0, 1.62, 0.02], [0.36, 0.4, 0.36], SHROUD, { limb: sway(0.12) }, 2);
  k.ball([0, 1.56, 0.26], [0.24, 0.26, 0.14], 0x06100e, { limb: sway(0.12) });
  k.spike([0, 1.85, -0.12], [0, 2.35, -0.5], 0.24, SHROUD, { limb: sway(0.3) }, 6);
  for (const side of [-1, 1]) k.box([side * 0.1, 1.6, 0.4], [0.11, 0.07, 0.03], 0xbaffd8, { glow: 1, limb: sway(0.12) }, { rz: side * 0.45 });
  k.gem([0, 1.14, 0.42], [0.11, 0.18, 0.08], GREEN, { glow: 1, limb: sway(0.25) });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.42;
    const z = Math.sin(a) * 0.42;
    k.tube([[x, 0.55, z], [x * 1.25, 0.3, z * 1.2 - 0.15], [x * 1.2, 0.04 + (i % 2) * 0.15, z * 1.25 - 0.45]],
      0.14, 0.006, i % 2 ? SHROUD : DARK, { limb: sway(0.9) });
  }
  for (const side of [-1, 1]) {
    k.tube([[side * 0.28, 1.3, 0.1], [side * 0.74, 1.05, 0.45]], 0.11, 0.06, DARK, { limb: sway(0.2) });
    for (const spread of [-0.14, 0, 0.14]) {
      k.tube([[side * 0.74, 1.05, 0.45], [side * (0.72 + spread), 0.92, 0.76], [side * (0.56 + spread), 0.72, 0.98]],
        0.045, 0.004, 0xd8fff0, { limb: sway(0.4) });
    }
  }
  const body = k.build(0.6);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ y: 0.1 + Math.sin(e.phase * 1.2) * 0.16, squash: e.mode === 1 ? -0.1 : 0 });
  return body;
}

/** A squat reactor block on stumpy legs, carrying a great horseshoe magnet over its head. */
export function maghulk() {
  const k = createPainter();
  const HULL = 0x8a4a3a;
  k.box([0, 1.3, -0.05], [1.7, 1.15, 1.35], HULL);
  k.box([0, 0.82, -0.05], [1.76, 0.22, 1.4], stripes(0.45));
  k.box([0, 1.76, 0.7], [1.04, 0.56, 0.5], STEEL);
  k.box([0, 1.8, 0.96], [0.84, 0.18, 0.03], BLACK);
  for (const side of [-1, 1]) k.box([side * 0.22, 1.8, 0.99], [0.24, 0.1, 0.03], 0xff4a1a, { glow: 1 }, { rz: side * 0.25 });
  k.gem([0, 1.14, 0.68], [0.34, 0.34, 0.2], GREEN, { glow: 1 });
  k.ring([0, 1.14, 0.66], 0.36, 0.07, IRON, undefined, undefined, 8);
  k.add(new THREE.TorusGeometry(0.85, 0.24, 6, 14, Math.PI).rotateZ(Math.PI).translate(0, 2.95, -0.15), 0xd8322a, { flat: true });
  for (const side of [-1, 1]) {
    k.box([side * 0.85, 3.15, -0.15], [0.48, 0.45, 0.48], 0xd8322a);
    k.box([side * 0.85, 3.5, -0.15], [0.5, 0.26, 0.5], 0xeef2ff);
    k.ball([side * 0.85, 3.68, -0.15], [0.18, 0.08, 0.18], 0x7ac8ff, { glow: 1 });
    k.rod([side * 0.55, 1.85, -0.5], [side * 0.62, 2.75, -0.55], 0.1, 0.1, IRON);
    k.leg([side * 0.85, 1.4, 0.15], [side * 1.52, 1.1, 0.45], [side * 1.42, 0.16, 0.92], 0.31, side > 0 ? Math.PI : 0, IRON, HAZARD, STEEL);
    k.box([side * 1.42, 0.2, 0.96], [0.5, 0.32, 0.56], RUST_DARK, { limb: () => [0.9, side > 0 ? Math.PI : 0, 0] });
    k.leg([side * 0.55, 0.85, -0.45], [side * 0.92, 0.74, -0.7], [side * 0.87, 0.02, -0.55], 0.28, side > 0 ? 0 : Math.PI, IRON, RUST, STEEL);
  }
  const body = k.build(1.4);
  body.userData.pose = (e) => (e.mode === 1 ? { pitch: -0.12 } : {});
  return body;
}

/** A broken warship dragging itself about on torn struts; its bridge faces forward. */
export function dreadnought() {
  const k = createPainter();
  const HULL = 0x6a6470;
  k.box([0, 1.15, -0.15], [1.25, 0.65, 1.7], HULL);
  k.add(new THREE.CylinderGeometry(0.02, 0.65, 0.85, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.35, 0.72, 1).translate(0, 1.1, 1.08),
    RUST, { flat: true });
  k.box([0, 0.86, -0.15], [1.3, 0.16, 1.72], stripes(0.5));
  k.box([0, 1.74, 0.68], [0.98, 0.52, 0.62], STEEL);
  k.box([0, 1.8, 1.0], [0.84, 0.18, 0.03], BLACK);
  for (const side of [-1, 1]) k.box([side * 0.22, 1.8, 1.03], [0.26, 0.11, 0.03], 0xff3a1a, { glow: 1 }, { rz: side * 0.28 });
  k.box([-0.1, 2.17, 0.15], [0.52, 0.46, 0.46], RUST, undefined, { rz: 0.06 });
  k.box([-0.1, 2.2, 0.39], [0.4, 0.08, 0.02], 0xffd040, { glow: 1 });
  k.rod([-0.15, 2.3, 0.1], [-0.4, 2.95, -0.15], 0.05, 0.015, STEEL, { limb: sway(0.2) }, 4);
  k.ball([-0.4, 2.98, -0.15], 0.07, 0xff3a1a, { glow: 1, limb: sway(0.2) }, 0);
  // The stern is torn away: bare ribs and a glowing core.
  k.ball([0, 1.2, -1.15], 0.44, GREEN, { glow: 1 });
  for (let i = 0; i < 4; i++) {
    const z = -0.85 - i * 0.22;
    for (const side of [-1, 1]) {
      k.tube([[side * 0.55, 0.9, z], [side * (0.82 - i * 0.07), 1.75 - i * 0.08, z - 0.12], [side * 0.18, 2.05 - i * 0.12, z - 0.2]],
        0.085, 0.02, i % 2 ? RUST : STEEL);
    }
  }
  for (const side of [-1, 1]) {
    k.spike([side * 0.5, 0.95, 1.1], [side * 0.95, 0.75, 2.1], 0.2, STEEL, { flat: true });
    k.add(new THREE.CylinderGeometry(0.29, 0.36, 1.0, 9).rotateX(Math.PI / 2).translate(side * 1.0, 1.4, -0.55), RUST, { flat: true });
    k.ring([side * 1.0, 1.4, -1.06], 0.26, 0.07, IRON, undefined, undefined, 9);
    k.ball([side * 1.0, 1.4, -1.04], [0.22, 0.22, 0.07], 0x6ad8ff, { glow: 1 });
    k.box([side * 0.75, 1.35, -0.35], [0.5, 0.12, 0.55], IRON);
    k.box([side * 0.5, 1.6, -0.05], [0.3, 0.24, 0.42], IRON);
    k.rod([side * 0.5, 1.64, 0.1], [side * 0.55, 1.7, 0.85], 0.08, 0.055, STEEL);
    for (let i = 0; i < 2; i++) {
      const z = 0.45 - i * 0.9;
      k.leg([side * 0.6, 1.0, z], [side * 1.47, 1.3, z + 0.15], [side * 1.57, 0.03, z + 0.4 - i * 0.3],
        0.18, i * Math.PI + (side > 0 ? Math.PI : 0), IRON, HAZARD, STEEL);
    }
  }
  return k.build(1.3);
}
