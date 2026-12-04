// Cinder Maw's creatures: a walking vent, a horned fire skate and a ram of basalt columns.
// Geometry builders by enemy id.
import * as THREE from 'three';
import { createBuilder } from '../creatures.js?v=e6a436d';

/** A little volcano on a tripod: an open crater full of glow, tongues of fire standing out of it. */
function pod() {
  const k = createBuilder();
  // The cone, its rounded-off belly, the crater rim and the melt inside.
  k.add(new THREE.CylinderGeometry(0.38, 0.72, 0.7, 7, 1, true).translate(0, 0.78, 0), 0.8);
  k.add(new THREE.CylinderGeometry(0.72, 0.28, 0.25, 7).translate(0, 0.31, 0), 0.45);
  k.add(new THREE.TorusGeometry(0.4, 0.11, 4, 7).rotateX(Math.PI / 2).translate(0, 1.13, 0), 0.4);
  k.add(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 7).translate(0, 1.09, 0), 2.6);
  const flicker = (amount) => () => [0, 0, amount];
  k.bone([0, 1.08, 0], [0.04, 1.95, -0.1], 0.2, 0.01, 2.2, flicker(0.35), 4);
  k.bone([0.14, 1.08, 0.08], [0.42, 1.6, 0.16], 0.13, 0.01, 1.8, flicker(-0.4), 4);
  k.bone([-0.15, 1.08, -0.02], [-0.4, 1.52, -0.2], 0.12, 0.01, 1.8, flicker(0.45), 4);
  // Three wide legs: two ahead to the sides, one behind.
  [Math.PI / 2.6, -Math.PI / 2.6, Math.PI].forEach((a, i) => {
    const x = Math.sin(a);
    const z = Math.cos(a);
    k.leg([x * 0.5, 0.55, z * 0.5], [x * 1.05, 0.9, z * 1.05], [x * 1.2, 0.02, z * 1.2], 0.17, i * 2.1, 0.35);
  });
  return k.build();
}

/** A flat, low crescent with its horns reaching forward, a flame fin and two streaming tails. */
function skate() {
  const k = createBuilder();
  /** A flattened, tapering blade from `a` to `b` in a level plane. */
  const blade = (a, b, r0, r1, shade, limb) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dz);
    k.add(new THREE.CylinderGeometry(r1, r0, length, 4, 1).rotateX(Math.PI / 2).translate(0, 0, length / 2)
      .scale(1, 0.38, 1).rotateY(Math.atan2(dx, dz)).translate(...a), shade, limb);
  };
  // The tips beat the most.
  const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.2) * 0.45, 0, 0];
  k.add(new THREE.OctahedronGeometry(0.42, 1).scale(0.85, 0.6, 1.6).translate(0, 0.56, 0.08), 0.6);
  for (const side of [-1, 1]) {
    blade([0, 0.5, 0.05], [side * 0.98, 0.48, -0.12], 0.48, 0.32, 1.1, flap);
    blade([side * 0.88, 0.48, -0.2], [side * 1.02, 0.55, 1.05], 0.34, 0.01, 1.75, flap);
    k.bone([side * 0.16, 0.5, -0.4], [side * 0.42, 0.4, -1.45], 0.13, 0.01, 0.75, () => [0, 0, side * 0.7], 4);
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 0.35, 0.45, 0.25], [side * 0.62, 0.42, 0.42], [side * 0.66, 0.02, 0.5], 0.08, phase, 0.4);
    k.leg([side * 0.35, 0.45, -0.25], [side * 0.62, 0.42, -0.38], [side * 0.66, 0.02, -0.34], 0.08, phase + Math.PI, 0.4);
  }
  k.bone([0, 0.66, 0.15], [0, 1.4, -0.62], 0.2, 0.01, 2.1, () => [0, 0, 0.25], 4);
  return k.build();
}

/** A ram of hexagonal basalt columns on four stumps, behind a wide prow with two horns. */
function ram() {
  const k = createBuilder();
  k.add(new THREE.BoxGeometry(1.7, 0.75, 1.85).translate(0, 0.98, -0.1), 0.45);
  // Columns of differing heights, each with a paler flat top that reads from above.
  const radius = 0.38;
  for (const [x, z, top] of [
    [0, -0.25, 2.65], [-0.66, 0.1, 2.05], [0.66, 0.1, 2.2], [-0.62, -0.68, 2.35],
    [0.62, -0.68, 1.95], [0, -1.02, 1.9], [0, 0.5, 1.85],
  ]) {
    const height = top - 1.1;
    k.add(new THREE.CylinderGeometry(radius, radius, height, 6, 1, true).translate(x, 1.1 + height / 2, z), 0.8);
    k.add(new THREE.CircleGeometry(radius, 6, Math.PI / 2).rotateX(-Math.PI / 2).translate(x, top, z), 1.75);
  }
  // The prow and the brow above it.
  k.add(new THREE.BoxGeometry(2.15, 0.7, 0.55).translate(0, 0.85, 1.08), 1.2);
  k.add(new THREE.BoxGeometry(0.95, 0.5, 0.45).translate(0, 1.42, 1.06), 0.35);
  for (const side of [-1, 1]) {
    k.bone([side * 0.9, 0.95, 1.1], [side * 1.45, 1.1, 1.65], 0.34, 0.2, 1.7);
    k.bone([side * 1.45, 1.1, 1.65], [side * 1.18, 1.5, 2.2], 0.2, 0.01, 2.4);
    for (const [z, phase] of [[0.55, 0], [-0.75, Math.PI]]) {
      const offset = phase + (side > 0 ? Math.PI : 0);
      k.leg([side * 0.75, 1.0, z], [side * 1.2, 0.82, z], [side * 1.22, 0.2, z + 0.05], 0.34, offset, 0.5);
      k.add(new THREE.CylinderGeometry(0.27, 0.36, 0.34, 6).translate(side * 1.22, 0.17, z + 0.05), 0.65,
        () => [0.6, offset, 0]);
    }
  }
  return k.build();
}

export default {
  'cinder-maw-walker': () => pod().scale(1.2, 1.2, 1.2),
  'cinder-maw-runner': skate,
  'cinder-maw-brute': ram,
};
