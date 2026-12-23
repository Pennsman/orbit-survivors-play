// The Iron Works machines. Painted models (combat/painted.js). Geometry builders by enemy id.
import * as THREE from 'three';
import { createPainter, sway } from '../painted.js?v=6c0fac6';

const STEEL = 0xb9c2d4;
const IRON = 0x3a3d4a;
const BLACK = 0x17171f;
const RED_EYE = 0xff3a1a;
const FIRE = 0xffa020;

const stripes = (size, a, b) => (p) => (((p.x + p.z + 10) / size) % 1 < 0.5 ? a : b);

/** A great flat saw blade with swept teeth, carried on four stubby struts under a motor housing. */
function sawSkitter() {
  const k = createPainter();
  const ORANGE = 0xd9741c;
  const spin = () => [0, 0, 9]; // turns with e.spin (see painted.js)
  k.add(new THREE.CylinderGeometry(0.76, 0.76, 0.1, 14).translate(0, 0.62, 0), STEEL, { flat: true, limb: spin });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.add(new THREE.ConeGeometry(0.16, 0.48, 3).rotateX(Math.PI / 2).scale(1, 0.4, 1).rotateY(0.95).translate(0, 0.62, 0.78).rotateY(a),
      i % 2 ? STEEL : 0xeef2ff, { flat: true, limb: spin });
  }
  k.ring([0, 0.69, 0], 0.55, 0.035, FIRE, { glow: 1 }, { rx: Math.PI / 2 });
  k.dome([0, 0.66, -0.02], [0.44, 0.48, 0.44], (u) => (u > 0.75 ? BLACK : ORANGE));
  k.box([0, 0.94, 0.36], [0.46, 0.18, 0.18], BLACK);
  for (const side of [-1, 1]) {
    k.box([side * 0.12, 0.95, 0.46], [0.13, 0.08, 0.03], RED_EYE, { glow: 1 }, { rz: side * 0.35 });
    for (const end of [-1, 1]) {
      k.leg([side * 0.28, 0.56, end * 0.28], [side * 0.66, 0.5, end * 0.58], [side * 0.66, 0.02, end * 0.66], 0.11, side === end ? 0 : Math.PI, IRON, ORANGE, STEEL);
    }
  }
  k.rod([0.16, 1.02, -0.22], [0.32, 1.45, -0.5], 0.08, 0.06, IRON);
  k.ball([0.33, 1.5, -0.52], 0.07, FIRE, { glow: 1 }, 0);
  const body = k.build(0.8);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => {
    if (e.mode === 1) return { pitch: Math.sin(e.clock * 60) * 0.1 };
    if (e.mode === 2) return { pitch: 0.3 };
    return { pitch: 0 };
  };
  return body;
}

/** A low tracked wedge: two caterpillar treads, a toothed ram blade and twin exhaust pipes. */
function treadRammer() {
  const k = createPainter();
  const RED = 0xc93a24;
  for (const side of [-1, 1]) {
    const x = side * 0.5;
    k.box([x, 0.22, -0.12], [0.3, 0.36, 1.25], BLACK);
    for (const z of [-0.74, 0.5]) k.add(new THREE.CylinderGeometry(0.21, 0.21, 0.34, 9).rotateZ(Math.PI / 2).translate(x, 0.22, z), IRON, { flat: true });
    for (let i = 0; i < 4; i++) k.box([x, 0.45, -0.65 + i * 0.35], [0.36, 0.08, 0.14], STEEL, { limb: () => [0.18, i * 1.6, 0] });
    k.spike([side * 0.6, 0.34, 0.86], [side * 0.82, 0.46, 1.5], 0.12, STEEL);
    k.rod([side * 0.36, 0.5, 0.2], [side * 0.5, 0.36, 0.82], 0.08, 0.07, IRON);
    k.rod([side * 0.2, 0.65, -0.55], [side * 0.32, 1.4, -0.78], 0.11, 0.1, IRON);
    k.ball([side * 0.33, 1.42, -0.79], [0.09, 0.05, 0.09], FIRE, { glow: 1 }, 0);
    k.box([side * 0.13, 0.92, 0.2], [0.14, 0.08, 0.05], 0xffe060, { glow: 1 }, { rz: side * 0.3 });
  }
  k.box([0, 0.54, -0.2], [0.68, 0.32, 1.05], RED);
  k.box([0, 0.86, -0.08], [0.54, 0.34, 0.5], RED);
  k.box([0, 0.93, 0.18], [0.46, 0.13, 0.03], BLACK);
  k.add(new THREE.CylinderGeometry(0.33, 0.33, 1.42, 3).rotateZ(Math.PI / 2).translate(0, 0.36, 0.92), stripes(0.42, 0xffc21a, BLACK), { flat: true });
  for (let i = -1; i <= 1; i++) k.spike([i * 0.26, 0.36, 1.16], [i * 0.26, 0.3, 1.55], 0.09, STEEL);
  const body = k.build(0.8);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => ({ pitch: -(e.mode ?? 0) * 0.14 });
  return body;
}

/** A towering walking press: a wall of bolted plates in front, chimneys behind, a welding torch for a hand. */
function plateHulk() {
  const build = (plated) => {
    const k = createPainter();
    const GOLD = 0xc29a22;
    k.box([0, 1.55, -0.15], [1.3, 1.25, 0.9], IRON);
    if (plated) {
      k.box([0, 1.5, 0.62], [0.86, 1.35, 0.2], GOLD);
      k.box([0, 1.0, 0.73], [0.86, 0.22, 0.05], stripes(0.34, 0xffc21a, BLACK));
      k.box([0, 1.55, 0.74], [0.5, 0.34, 0.04], BLACK);
      k.box([0, 1.55, 0.77], [0.38, 0.2, 0.02], FIRE, { glow: 1 });
    } else {
      // Stripped: the furnace is bare.
      k.ball([0, 1.55, 0.34], [0.42, 0.46, 0.26], 0xff5a10, { glow: 1 });
      for (let i = -2; i <= 2; i++) k.box([i * 0.17, 1.55, 0.6], [0.06, 1.0, 0.06], IRON);
    }
    for (const side of [-1, 1]) {
      if (plated) {
        k.box([side * 0.7, 1.45, 0.42], [0.62, 1.15, 0.18], GOLD, undefined, { ry: side * 0.62 });
        for (const y of [1.05, 1.95]) k.gem([side * 0.3, y, 0.76], [0.09, 0.09, 0.07], STEEL);
        k.box([side * 0.98, 2.28, -0.1], [0.74, 0.26, 1.0], GOLD, undefined, { rz: -side * 0.3 });
      } else {
        k.chunk([side * 0.9, 2.15, -0.1], [0.3, 0.24, 0.36], STEEL);
      }
      k.rod([side * 0.42, 2.1, -0.58], [side * 0.42, 3.4, -0.58], 0.23, 0.19, IRON, undefined, 7);
      k.ring([side * 0.42, 3.42, -0.58], 0.22, 0.07, STEEL, undefined, { rx: Math.PI / 2 }, 8);
      k.ball([side * 0.42, 3.44, -0.58], [0.16, 0.08, 0.16], FIRE, { glow: 1 }, 0);
      k.spike([side * 0.42, 3.45, -0.58], [side * 0.55, 3.95, -0.85], 0.14, 0xff7a20, { glow: 1, limb: sway(side * 0.4) });
      k.leg([side * 0.5, 1.05, -0.1], [side * 0.95, 0.78, 0.15], [side * 0.82, 0.18, 0.05], 0.3, side > 0 ? Math.PI : 0, IRON, GOLD, STEEL);
      k.box([side * 0.82, 0.12, 0.15], [0.54, 0.22, 0.74], IRON, { limb: () => [0.7, side > 0 ? Math.PI : 0, 0] });
      k.rod([side * 0.9, 1.95, 0], [side * 1.45, 1.35, 0.35], 0.22, 0.18, IRON);
    }
    k.box([0, 2.48, 0.28], [0.74, 0.44, 0.5], STEEL);
    k.box([0, 2.52, 0.55], [0.64, 0.17, 0.03], BLACK);
    for (const side of [-1, 1]) k.box([side * 0.17, 2.52, 0.58], [0.2, 0.09, 0.03], RED_EYE, { glow: 1 }, { rz: side * 0.25 });
    // Welding torch and clamp.
    k.rod([-1.45, 1.35, 0.35], [-1.35, 1.0, 1.05], 0.2, 0.12, STEEL);
    k.rod([-1.35, 1.0, 1.05], [-1.3, 0.9, 1.38], 0.08, 0.05, BLACK);
    k.gem([-1.28, 0.86, 1.6], [0.18, 0.18, 0.32], 0x8ff0ff, { glow: 1 });
    k.box([1.45, 1.28, 0.52], [0.46, 0.4, 0.4], GOLD);
    for (const y of [1.48, 1.06]) k.spike([1.45, y, 0.65], [1.36, 1.27 + (y - 1.27) * 0.3, 1.45], 0.14, STEEL);
    return k.build(1.6);
  };
  const body = build(true);
  body.userData.alt = build(false);
  body.userData.pose = (e) => ({ alt: e.mode === 1, pitch: Math.sin(e.phase * 1.6) * 0.04 });
  return body;
}

export default {
  'iron-works-walker': sawSkitter,
  'iron-works-runner': treadRammer,
  'iron-works-brute': plateHulk,
};
