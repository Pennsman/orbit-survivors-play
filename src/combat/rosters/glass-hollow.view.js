// Geometry builders for Glass Hollow's crystal creatures, by enemy id.
import * as THREE from 'three';
import { createBuilder } from '../creatures.js?v=9b25b7f';

const gem = (r) => new THREE.OctahedronGeometry(r);
const still = () => [0, 0, 0];

/** A hunched clump bursting with long ice spines: a ragged star from above. */
function husk() {
  const k = createBuilder();
  k.add(gem(0.62).scale(1, 0.8, 1.15).translate(0, 0.74, 0), 0.65);
  k.add(new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.86, 0.62), 0.9);
  const spine = (from, to, width, shade) => k.bone(from, to, width, 0.005, shade, still, 4);
  spine([0, 0.95, -0.05], [0.08, 2.05, -0.45], 0.28, 1.35);
  spine([0, 0.7, -0.4], [-0.05, 0.75, -1.45], 0.24, 1.05);
  for (const side of [-1, 1]) {
    spine([side * 0.28, 0.9, 0.08], [side * 1.2, 1.6, 0.05], 0.22, 1.2);
    spine([side * 0.25, 0.85, -0.3], [side * 0.8, 1.35, -1.1], 0.2, 1.45);
    // Forward jaws of ice.
    spine([side * 0.3, 0.68, 0.55], [side * 0.2, 0.35, 1.3], 0.13, 1.5);
    for (const [z, phase] of [[0.3, 0], [-0.3, Math.PI]]) {
      k.leg([side * 0.35, 0.65, z], [side * 0.82, 0.8, z * 1.5], [side * 0.98, 0.02, z * 2.1],
        0.15, phase + (side > 0 ? Math.PI : 0), 0.75);
    }
  }
  return k.build();
}

/** A low arrowhead of crystal with swept blade wings, riding on two skates. */
function skate() {
  const k = createBuilder();
  const wag = (p) => [0, 0, Math.max(0, -p.z) * 0.3];
  k.add(gem(0.4).scale(0.75, 0.6, 2.3).translate(0, 0.7, 0.2), 1);
  k.bone([0, 0.82, 0.1], [0, 1.5, -0.65], 0.15, 0.005, 1.45, wag, 4);
  for (const side of [-1, 1]) {
    k.add(gem(1).scale(0.8, 0.08, 0.22).rotateY(side * 0.75).translate(side * 0.6, 0.72, -0.35), 1.35);
    k.bone([side * 0.14, 0.72, -0.45], [side * 0.42, 0.95, -1.5], 0.12, 0.005, 1.15, wag, 4);
    // Strut, then the long runner with its upturned point.
    k.bone([side * 0.18, 0.65, 0.05], [side * 0.45, 0.1, 0], 0.09, 0.05, 0.6, still, 4);
    k.add(new THREE.BoxGeometry(0.08, 0.1, 1.35).translate(side * 0.45, 0.07, -0.05), 1.5);
    k.bone([side * 0.45, 0.07, 0.6], [side * 0.45, 0.38, 1.1], 0.07, 0.005, 1.5, still, 4);
  }
  return k.build();
}

/** A wall of faceted pillars held out in front, and behind it a dim body with a bare glowing core. */
function bastion() {
  const k = createBuilder();
  // The shield: a curved row of pointed hexagonal pillars.
  for (let i = -2; i <= 2; i++) {
    const out = Math.abs(i);
    const width = 0.46 - out * 0.06;
    const height = 2 - out * 0.35;
    const place = (geometry) => geometry.scale(1, 1, 0.6).rotateY(i * 0.3).translate(i * 0.68, 0, 0.92 - out * out * 0.13);
    k.add(place(new THREE.CylinderGeometry(width, width * 0.85, height, 6).translate(0, 0.45 + height / 2, 0)),
      i % 2 ? 1.05 : 1.3);
    k.add(place(new THREE.ConeGeometry(width, 0.6, 6).translate(0, 0.75 + height, 0)), i % 2 ? 1.3 : 1.55);
  }
  // The unguarded back.
  k.add(gem(0.9).scale(1, 1, 0.85).translate(0, 1.15, 0.05), 0.4);
  k.add(new THREE.IcosahedronGeometry(0.46, 0).translate(0, 1.5, -0.72), 2.3, () => [0, 0, 0.08]);
  for (const side of [-1, 1]) {
    k.bone([side * 0.45, 1.05, -0.45], [side * 0.55, 2.1, -1.05], 0.2, 0.005, 0.7, still, 4);
    k.leg([side * 0.7, 1.15, 0.2], [side * 1.45, 0.95, 0.35], [side * 1.4, 0.05, 0.65],
      0.34, side > 0 ? Math.PI : 0, 0.65);
    k.leg([side * 0.45, 0.85, -0.35], [side * 0.95, 0.65, -0.75], [side * 0.9, 0.02, -0.65],
      0.28, side > 0 ? 0 : Math.PI, 0.5);
  }
  return k.build();
}

export default {
  'glass-hollow-walker': husk,
  'glass-hollow-runner': skate,
  'glass-hollow-brute': bastion,
};
