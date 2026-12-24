// Cinder Maw's creatures: a walking vent, a horned fire skate and a ram of basalt columns. Painted models
// (combat/painted.js). Geometry builders by enemy id.
import * as THREE from 'three';
import { createPainter, sway, split } from '../painted.js?v=65cfb4c';
import { RAM } from './cinder-maw.js?v=65cfb4c';

const ASH = 0xd8c9bc;
const ROCK = 0x3a2a30;
const LAVA = 0xff6a14;
const HOT = 0xffc436;

/** A little volcano on a tripod: an open crater full of glow, tongues of fire standing out of it. */
function pod() {
  const k = createPainter();
  k.add(new THREE.CylinderGeometry(0.4, 0.76, 0.76, 9, 1).translate(0, 0.78, 0), split(0.95, ASH, 0x9a8078), { flat: true });
  k.ball([0, 0.44, 0], [0.7, 0.26, 0.7], ROCK);
  k.ring([0, 1.18, 0], 0.4, 0.13, ROCK, undefined, { rx: Math.PI / 2 }, 10);
  k.ball([0, 1.16, 0], [0.34, 0.1, 0.34], HOT, { glow: 1 });
  // Lava running down the cracks.
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.5;
    const x = Math.sin(a);
    const z = Math.cos(a);
    k.tube([[x * 0.45, 1.14, z * 0.45], [x * 0.66, 0.85, z * 0.66], [x * 0.77, 0.5 + (i % 2) * 0.16, z * 0.77]], 0.075, 0.02, LAVA, { glow: 1 });
  }
  k.spike([0, 1.14, 0], [0.04, 2.05, -0.12], 0.21, HOT, { glow: 1, limb: sway(0.35) });
  k.spike([0.14, 1.14, 0.08], [0.45, 1.7, 0.16], 0.13, LAVA, { glow: 1, limb: sway(-0.4) });
  k.spike([-0.15, 1.14, -0.02], [-0.42, 1.62, -0.2], 0.12, LAVA, { glow: 1, limb: sway(0.45) });
  for (const side of [-1, 1]) k.eye([side * 0.22, 0.88, 0.62], 0.13, HOT, ROCK);
  [Math.PI / 2.6, -Math.PI / 2.6, Math.PI].forEach((a, i) => {
    const x = Math.sin(a);
    const z = Math.cos(a);
    k.leg([x * 0.5, 0.55, z * 0.5], [x * 1.05, 0.95, z * 1.05], [x * 1.22, 0.02, z * 1.22], 0.18, i * 2.1, ROCK, ASH, LAVA);
  });
  const body = k.build(1);
  body.scale(1.15, 1.15, 1.15);
  body.userData.pose = (e) => ({ pitch: Math.sin(e.phase * 2) * 0.06 });
  return body;
}

/** A flat, low crescent with its horns reaching forward, a flame fin and two streaming tails. */
function skate() {
  const k = createPainter();
  const GOLD = 0xffc21a;
  const EMBER = 0xe0501a;
  const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.2) * 0.45, 0, 0];
  k.ball([0, 0.56, 0.08], [0.36, 0.26, 0.66], (p) => (p.y > 0.7 ? EMBER : GOLD));
  for (const side of [-1, 1]) {
    // Wing: a flat swept blade, then a horn reaching forward from its tip.
    k.gem([side * 0.55, 0.52, -0.12], [0.6, 0.11, 0.42], split(0.52, EMBER, GOLD), { limb: flap }, { ry: side * 0.25 });
    k.tube([[side * 0.95, 0.52, -0.25], [side * 1.14, 0.56, 0.35], [side * 0.98, 0.6, 1.12]], 0.16, 0.006,
      (p) => (p.z > 0.6 ? 0xfff0b0 : GOLD), { limb: flap });
    k.seam([side * 0.55, 0.53, -0.1], 0.34, 0.1, 0.09, LAVA, { limb: flap });
    k.tube([[side * 0.16, 0.52, -0.45], [side * 0.34, 0.46, -1.0], [side * 0.46, 0.42, -1.55]], 0.12, 0.01, EMBER, { limb: sway(side * 0.7) });
    k.gem([side * 0.46, 0.42, -1.55], [0.1, 0.1, 0.2], HOT, { glow: 1, limb: sway(side * 0.7) });
    k.eye([side * 0.19, 0.72, 0.62], 0.12, 0xfff6c0, ROCK);
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 0.32, 0.45, 0.25], [side * 0.64, 0.46, 0.44], [side * 0.68, 0.02, 0.52], 0.09, phase, ROCK, GOLD);
    k.leg([side * 0.32, 0.45, -0.25], [side * 0.64, 0.46, -0.4], [side * 0.68, 0.02, -0.36], 0.09, phase + Math.PI, ROCK, GOLD);
  }
  for (let i = 0; i < 3; i++) {
    const z = 0.2 - i * 0.3;
    k.spike([0, 0.76, z], [0, 1.5 - i * 0.2, z - 0.55], 0.17 - i * 0.03, i ? LAVA : HOT, { glow: 1, limb: sway(0.25) });
  }
  const body = k.build(0.7);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => ({ pitch: e.mode ? -0.12 : Math.sin(e.phase * 2.4) * 0.07 });
  return body;
}

/** A ram of hexagonal basalt columns on four stumps, behind a wide prow with two horns. */
function ram() {
  const k = createPainter();
  const BASALT = 0x4b5578;
  const LIGHT = 0x8a98c0;
  k.box([0, 0.98, -0.1], [1.66, 0.72, 1.82], 0x22243a);
  for (const [x, z, top] of [
    [0, -0.25, 2.7], [-0.66, 0.1, 2.05], [0.66, 0.1, 2.25], [-0.62, -0.68, 2.4],
    [0.62, -0.68, 1.95], [0, -1.02, 1.9], [0, 0.5, 1.85],
  ]) {
    k.add(new THREE.CylinderGeometry(0.38, 0.4, top - 1.1, 6).translate(x, (top + 1.1) / 2, z),
      (p) => (p.y > top - 0.05 ? LIGHT : BASALT), { flat: true });
    k.ring([x, top - 0.16, z], 0.385, 0.035, LAVA, { glow: 1 }, { rx: Math.PI / 2 }, 6);
  }
  k.box([0, 0.86, 1.08], [2.15, 0.7, 0.55], LIGHT);
  k.box([0, 0.66, 1.37], [1.5, 0.1, 0.04], LAVA, { glow: 1 });
  k.box([0, 1.42, 1.06], [0.95, 0.5, 0.45], BASALT);
  for (const side of [-1, 1]) {
    k.eye([side * 0.26, 1.42, 1.32], 0.14, HOT, 0x14101c);
    k.tube([[side * 0.9, 0.95, 1.1], [side * 1.5, 1.05, 1.62], [side * 1.45, 1.3, 2.05], [side * 1.12, 1.6, 2.3]], 0.34, 0.008,
      (p) => (p.z > 1.85 ? 0xffe2b0 : p.z > 1.45 ? LAVA : BASALT), undefined, 6);
    for (const [z, phase] of [[0.55, 0], [-0.75, Math.PI]]) {
      k.leg([side * 0.75, 1.0, z], [side * 1.22, 0.86, z], [side * 1.24, 0.22, z + 0.05], 0.36, phase + (side > 0 ? Math.PI : 0), 0x22243a, LIGHT, LAVA);
      k.chunk([side * 1.24, 0.2, z + 0.06], [0.36, 0.22, 0.4], BASALT, { limb: () => [0.6, phase + (side > 0 ? Math.PI : 0), 0] });
    }
  }
  const body = k.build(1.3);
  body.userData.pose = (e) => {
    if (e.mode === RAM.BRACE) return { pitch: 0.16, squash: 0.08 };
    if (e.mode === RAM.CHARGE) return { pitch: 0.1, y: Math.abs(Math.sin(e.age * 18)) * 0.14 };
    if (e.mode === RAM.WINDED) return { squash: 0.18, pitch: -0.06 };
    return { pitch: Math.sin(e.phase * 1.6) * 0.03 };
  };
  return body;
}

export default {
  'cinder-maw-walker': pod,
  'cinder-maw-runner': skate,
  'cinder-maw-brute': ram,
};
