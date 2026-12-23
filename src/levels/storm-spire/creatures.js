// Storm Spire's creatures and the Tempest Roc. Painted models (combat/painted.js).
import * as THREE from 'three';
import { createPainter, sway, split, still } from '../../combat/painted.js?v=6c0fac6';

const CORE = 0xeaf6ff;
const BOLT = 0x7fe8ff;

/** A zigzag of light through `points`. */
function arc(k, points, width, color, limb) {
  for (let i = 0; i + 1 < points.length; i++) {
    k.rod(points[i], points[i + 1], width, width * 0.7, color, { glow: 1, limb: limb ?? still }, 4);
  }
}

/** A drifting spark: a faceted core, two jagged wings and a trailing streamer. */
export function wisp() {
  const k = createPainter();
  const SKY = 0x4a9ad8;
  k.ball([0, 1.45, 0.12], [0.4, 0.42, 0.44], SKY);
  k.ball([0, 1.45, 0.42], [0.2, 0.2, 0.16], CORE, { glow: 1 });
  k.ring([0, 1.45, 0.1], 0.54, 0.035, BOLT, { glow: 1 }, { rx: 1.2 });
  k.gem([0, 2.05, 0.05], [0.13, 0.42, 0.13], BOLT, { glow: 1 });
  for (const side of [-1, 1]) {
    const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.2) * 0.7, side > 0 ? 0 : 0.3, 0];
    k.tube([[side * 0.3, 1.5, 0.05], [side * 0.95, 2.0, -0.15], [side * 1.55, 1.35, -0.55]], 0.15, 0.006, SKY, { limb: flap });
    arc(k, [[side * 0.45, 1.55, 0], [side * 0.8, 1.55, -0.2], [side * 0.72, 1.3, -0.22], [side * 1.1, 1.05, -0.45]], 0.055, BOLT, flap);
    arc(k, [[side * 0.95, 1.9, -0.18], [side * 1.2, 1.55, -0.4], [side * 1.05, 1.4, -0.45]], 0.045, CORE, flap);
    k.eye([side * 0.19, 1.6, 0.46], 0.11, 0xfff27a, 0x10305a);
  }
  const tail = [[0, 1.3, -0.25], [0.2, 1.05, -0.6], [-0.17, 0.9, -0.95], [0.14, 0.62, -1.4]];
  arc(k, tail, 0.1, BOLT, sway(0.8));
  const body = k.build(0.3);
  body.userData.pose = (e) => ({ y: Math.sin(e.phase * 1.5) * 0.18, pitch: Math.sin(e.phase) * 0.1 });
  return body;
}

/** A lean hound bristling with static: wedge head, upright quills and a zigzag tail. */
export function hound() {
  const k = createPainter();
  const COAT = 0xd8bc48;
  const DARK = 0x40305a;
  k.ball([0, 0.82, 0.05], [0.34, 0.34, 0.74], split(0.92, DARK, COAT), undefined, 2);
  k.ball([0, 0.86, 0.4], [0.4, 0.4, 0.36], COAT);
  k.gem([0, 0.98, 0.9], [0.4, 0.3, 0.48], COAT);
  k.tube([[0, 0.86, 1.12], [0, 0.76, 1.46], [0, 0.74, 1.66]], 0.17, 0.06, DARK);
  for (const side of [-1, 1]) {
    k.spike([side * 0.2, 1.15, 0.76], [side * 0.48, 1.75, 0.46], 0.13, DARK);
    k.eye([side * 0.21, 1.06, 1.14], 0.1, BOLT, DARK);
    k.spike([side * 0.09, 0.74, 1.46], [side * 0.11, 0.5, 1.54], 0.045, CORE);
    for (const [z, phase] of [[0.5, 0], [-0.5, Math.PI]]) {
      k.leg([side * 0.28, 0.7, z], [side * 0.52, 0.45, z - 0.28], [side * 0.52, 0.02, z + 0.06], 0.14, phase + (side > 0 ? Math.PI : 0), DARK, COAT, BOLT);
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = 0.42 - i * 0.2;
    const side = i % 2 ? 1 : -1;
    k.spike([side * 0.08, 1.0, z], [side * 0.34, 1.72 - i * 0.07, z - 0.34], 0.11, BOLT, { glow: 0.85, limb: sway(0.15), flat: true });
  }
  arc(k, [[0, 0.85, -0.6], [0, 1.28, -0.9], [0, 1.02, -1.16], [0, 1.55, -1.58]], 0.085, 0xffe870, sway(0.6));
  const body = k.build(0.8);
  body.scale(1.1, 1.1, 1.1);
  body.userData.pose = (e) => (e.mode === 1 ? { squash: 0.22, pitch: 0.14 } : { pitch: Math.sin(e.phase * 3) * 0.08 });
  return body;
}

/** A walking storm cell: a squat armoured trunk between two tall conductor rods. */
export function thunderhead() {
  const k = createPainter();
  const INDIGO = 0x5a5cc4;
  const DARK = 0x24244a;
  const PALE = 0xa8b0f0;
  const COPPER = 0xe0924a;
  k.add(new THREE.CylinderGeometry(0.95, 0.7, 1.15, 9).translate(0, 1.15, 0), INDIGO, { flat: true });
  k.ball([0, 0.62, 0], [0.7, 0.26, 0.7], DARK);
  k.dome([0, 1.7, 0], [0.98, 0.62, 0.98], (u) => (u > 0.8 ? PALE : DARK));
  k.ball([0, 1.82, 0.62], [0.52, 0.42, 0.4], INDIGO);
  k.ring([0, 1.58, 0], 0.99, 0.09, BOLT, { glow: 1 }, { rx: Math.PI / 2 }, 20);
  k.ball([0, 1.15, 0.8], [0.3, 0.34, 0.16], CORE, { glow: 1 });
  k.ring([0, 1.15, 0.84], 0.38, 0.09, COPPER);
  for (const side of [-1, 1]) {
    k.eye([side * 0.24, 1.9, 0.96], 0.13, 0xfff27a, DARK);
    k.rod([side * 0.8, 1.6, -0.2], [side * 1.16, 3.1, -0.36], 0.19, 0.09, DARK);
    for (const t of [0.35, 0.55, 0.75]) k.ring([side * (0.8 + 0.36 * t), 1.6 + 1.5 * t, -0.2 - 0.16 * t], 0.26 - t * 0.08, 0.06, COPPER, undefined, { rx: Math.PI / 2 }, 10);
    k.ball([side * 1.17, 3.24, -0.36], 0.28, BOLT, { glow: 1 });
    k.leg([side * 0.9, 1.35, 0.15], [side * 1.57, 1.0, 0.45], [side * 1.42, 0.12, 0.76], 0.34, side > 0 ? Math.PI : 0, DARK, INDIGO, COPPER);
    k.leg([side * 0.45, 0.75, -0.35], [side * 0.72, 0.48, -0.6], [side * 0.72, 0.02, -0.35], 0.3, side > 0 ? 0 : Math.PI, DARK, INDIGO, PALE);
  }
  arc(k, [[-1.17, 3.24, -0.36], [-0.5, 2.75, -0.3], [-0.15, 3.05, -0.34], [0.45, 2.7, -0.3], [1.17, 3.24, -0.36]], 0.045, CORE, sway(0.15));
  const body = k.build(1.3);
  body.userData.pose = (e) => (e.mode === 1 ? { squash: -0.08 + Math.sin(e.clock * 40) * 0.05 } : {});
  return body;
}

/** The tempest roc: broad swept wings, a hooked beak and a fan of tail blades. */
export function roc() {
  const k = createPainter();
  const VIOLET = 0x6a58c8;
  const DARK = 0x2a2458;
  const PALE = 0xc8d4ff;
  const GOLD = 0xffc040;
  k.ball([0, 1.15, -0.15], [0.66, 0.74, 0.94], (p) => (p.z > 0.3 && p.y < 1.25 ? PALE : VIOLET), undefined, 2);
  k.tube([[0, 1.35, 0.3], [0, 1.6, 0.58], [0, 1.8, 0.74]], 0.42, 0.32, VIOLET);
  k.ball([0, 1.82, 0.78], [0.48, 0.46, 0.46], split(1.9, DARK, PALE));
  k.tube([[0, 1.75, 1.12], [0, 1.68, 1.55], [0, 1.22, 1.64]], 0.24, 0.006, GOLD);
  k.spike([0, 1.55, 1.1], [0, 1.4, 1.5], 0.14, 0xc87a20);
  k.ball([0, 1.1, 0.68], [0.28, 0.32, 0.14], BOLT, { glow: 1 });
  for (let i = -1; i <= 1; i++) k.spike([i * 0.18, 2.15, 0.6], [i * 0.55, 2.75 - Math.abs(i) * 0.15, -0.1], 0.13, BOLT, { glow: 0.8, flat: true });
  for (const side of [-1, 1]) {
    k.eye([side * 0.24, 1.92, 1.12], 0.13, 0xfff27a, DARK);
    const flap = (p) => [Math.min(1, Math.max(0, Math.abs(p.x) - 0.5) / 1.8), 0, 0];
    k.tube([[side * 0.5, 1.45, 0.1], [side * 1.45, 2.2, -0.05], [side * 2.55, 1.75, -0.55]], 0.3, 0.04, DARK, { limb: flap }, 6);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = side * (0.7 + t * 1.75);
      const y = 1.72 + Math.sin(t * 2.4 + 0.4) * 0.4;
      const tip = [x + side * (0.2 + t * 0.55), y - 0.8 - t * 0.2, -0.9 - t * 0.55];
      k.tube([[x, y, -0.15 - t * 0.35], [(x + tip[0]) / 2 + side * 0.08, (y + tip[1]) / 2, -0.55 - t * 0.4], tip], 0.2, 0.008,
        (p) => (p.y < y - 0.45 - t * 0.1 ? (i % 2 ? PALE : BOLT) : VIOLET), { limb: flap });
    }
    arc(k, [[side * 0.6, 1.75, 0.2], [side * 1.15, 2.05, 0.15], [side * 1.35, 1.9, 0.12], [side * 2.0, 2.05, -0.2]], 0.05, CORE, flap);
    k.leg([side * 0.35, 0.85, 0], [side * 0.62, 0.52, 0.25], [side * 0.56, 0.1, 0.3], 0.2, side > 0 ? Math.PI : 0, DARK, GOLD, GOLD);
    for (let claw = -1; claw <= 1; claw++) k.spike([side * 0.56, 0.14, 0.3], [side * 0.56 + claw * 0.24, 0.03, 0.78], 0.08, GOLD);
  }
  for (let i = -2; i <= 2; i++) {
    k.tube([[i * 0.12, 1.1, -0.9], [i * 0.3, 1.05, -1.5], [i * 0.5, 0.9 + Math.abs(i) * 0.08, -2.15 + Math.abs(i) * 0.18]], 0.19, 0.008,
      (p) => (p.z < -1.6 ? BOLT : i % 2 ? VIOLET : DARK), { limb: sway(0.6) });
  }
  return k.build(1.2);
}
