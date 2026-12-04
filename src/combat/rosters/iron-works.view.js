// Looks for the Iron Works machines. Geometry builders by enemy id.
import * as THREE from 'three';
import { createBuilder } from '../creatures.js?v=e6a436d';

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const drum = (top, bottom, h, sides, x, y, z) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);

/** A great flat saw blade with swept teeth, carried on four stubby struts under a motor housing. */
function sawSkitter() {
  const k = createBuilder();
  k.add(drum(0.74, 0.74, 0.1, 12, 0, 0.6, 0), 1.15);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    // The teeth ripple one after another, so the blade seems to turn.
    k.add(new THREE.ConeGeometry(0.17, 0.46, 3).rotateX(Math.PI / 2).scale(1, 0.4, 1)
      .rotateY(0.95).translate(0, 0.6, 0.76).rotateY(a), 1.7, () => [0.12, i * 1.9, 0]);
  }
  k.add(drum(0.46, 0.46, 0.05, 10, 0, 0.67, 0), 0.35);
  k.add(drum(0.28, 0.36, 0.38, 7, 0, 0.88, -0.02), 0.75);
  k.add(box(0.46, 0.18, 0.2, 0, 0.97, 0.3), 0.15);
  k.add(drum(0.1, 0.14, 0.16, 6, 0, 1.14, -0.08), 1.5);
  k.bone([0.16, 1.02, -0.22], [0.3, 1.38, -0.46], 0.07, 0.05, 0.4, undefined, 4);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      k.leg([side * 0.28, 0.56, end * 0.28], [side * 0.62, 0.45, end * 0.55], [side * 0.62, 0.02, end * 0.62],
        0.11, (side === end ? 0 : Math.PI), 0.45);
    }
  }
  return k.build();
}

/** A low tracked wedge: two caterpillar treads, a toothed ram blade and twin exhaust pipes. */
function treadRammer() {
  const k = createBuilder();
  for (const side of [-1, 1]) {
    const x = side * 0.5;
    k.add(box(0.28, 0.36, 1.25, x, 0.2, -0.12), 0.28);
    for (const z of [-0.74, 0.5]) {
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8).rotateZ(Math.PI / 2).translate(x, 0.2, z), 0.45);
    }
    for (let i = 0; i < 4; i++) {
      k.add(box(0.34, 0.08, 0.14, x, 0.42, -0.65 + i * 0.35), 0.75, () => [0.18, i * 1.6, 0]);
    }
    // Prongs on the blade, and the arms that hold it.
    k.bone([side * 0.6, 0.32, 0.86], [side * 0.74, 0.4, 1.38], 0.11, 0.005, 1.9, undefined, 4);
    k.bone([side * 0.36, 0.5, 0.2], [side * 0.5, 0.36, 0.82], 0.08, 0.07, 0.5, undefined, 4);
    k.bone([side * 0.2, 0.65, -0.55], [side * 0.3, 1.34, -0.75], 0.1, 0.09, 0.6, undefined, 6);
    k.add(drum(0.12, 0.1, 0.1, 6, side * 0.31, 1.38, -0.76), 0.15);
  }
  k.add(box(0.68, 0.32, 1.05, 0, 0.52, -0.2), 0.95);
  k.add(box(0.5, 0.34, 0.46, 0, 0.84, -0.05), 1.15);
  k.add(box(0.42, 0.13, 0.05, 0, 0.9, 0.19), 0.12);
  // A three-sided prism lying across the front: its edge leads.
  k.add(new THREE.CylinderGeometry(0.32, 0.32, 1.42, 3).rotateZ(Math.PI / 2).translate(0, 0.34, 0.92), 1.35);
  for (let i = -1; i <= 1; i++) {
    k.bone([i * 0.24, 0.34, 1.16], [i * 0.24, 0.3, 1.46], 0.08, 0.005, 2, undefined, 4);
  }
  return k.build();
}

/** A towering walking press: a wall of bolted plates in front, chimneys behind, a welding torch for a hand. */
function plateHulk() {
  const k = createBuilder();
  k.add(box(1.3, 1.25, 0.9, 0, 1.55, -0.15), 0.55);
  // The plating: a centre slab and two wings folded back.
  k.add(box(0.86, 1.35, 0.2, 0, 1.5, 0.62), 1.15);
  k.add(box(0.88, 0.1, 0.05, 0, 1.5, 0.74), 0.3);
  for (const side of [-1, 1]) {
    k.add(new THREE.BoxGeometry(0.62, 1.15, 0.18).rotateY(side * 0.62).translate(side * 0.7, 1.45, 0.42), 0.9);
    for (const y of [1.05, 1.95]) {
      k.add(new THREE.OctahedronGeometry(0.09, 0).translate(side * 0.3, y, 0.75), 1.9);
    }
    k.add(new THREE.BoxGeometry(0.72, 0.24, 0.98).rotateZ(-side * 0.3).translate(side * 0.98, 2.28, -0.1), 1.3);
    // Chimneys.
    k.add(drum(0.19, 0.23, 1.3, 7, side * 0.42, 2.75, -0.58), 0.7);
    k.add(drum(0.27, 0.27, 0.16, 7, side * 0.42, 3.44, -0.58), 1.4);
    k.add(drum(0.16, 0.16, 0.03, 7, side * 0.42, 3.54, -0.58), 0.08);
    k.leg([side * 0.5, 1.05, -0.1], [side * 0.92, 0.75, 0.15], [side * 0.8, 0.16, 0.05],
      0.3, side > 0 ? Math.PI : 0, 0.5);
    k.add(box(0.52, 0.22, 0.72, side * 0.8, 0.12, 0.15), 0.75, () => [0.7, side > 0 ? Math.PI : 0, 0]);
    k.bone([side * 0.9, 1.95, 0], [side * 1.42, 1.35, 0.35], 0.2, 0.17, 0.6);
  }
  // Head with a visor slit, peering over the plates.
  k.add(box(0.74, 0.44, 0.5, 0, 2.48, 0.28), 1.05);
  k.add(box(0.64, 0.17, 0.05, 0, 2.5, 0.54), 0.1);
  // Right hand: welding torch with a white-hot tip.
  k.bone([-1.42, 1.35, 0.35], [-1.35, 1.0, 1.05], 0.19, 0.1, 0.8);
  k.bone([-1.35, 1.0, 1.05], [-1.3, 0.9, 1.35], 0.07, 0.05, 0.3);
  k.add(new THREE.OctahedronGeometry(0.2, 0).scale(1, 1, 1.5).translate(-1.28, 0.86, 1.55), 2.4);
  // Left hand: a two-jawed clamp.
  k.add(box(0.46, 0.4, 0.4, 1.44, 1.28, 0.52), 0.85);
  for (const y of [1.46, 1.08]) {
    k.bone([1.44, y, 0.65], [1.36, 1.27 + (y - 1.27) * 0.35, 1.38], 0.13, 0.02, 1.6, undefined, 4);
  }
  return k.build();
}

export default {
  'iron-works-walker': sawSkitter,
  'iron-works-runner': treadRammer,
  'iron-works-brute': plateHulk,
};
