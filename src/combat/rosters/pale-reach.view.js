// Pale Reach's creature bodies: a wide digging shield, a long-haunched flea and an armoured wheel.
// Geometry builders by enemy id; an id left out keeps the ordinary creature of its kind.
import * as THREE from 'three';
import { createBuilder } from '../creatures.js?v=e2234b1';

const ball = (r, detail, sx, sy, sz, x, y, z) =>
  new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z);

/** A low, wide burrower: crescent head shield with swept horns, hooked digging claws and a tail spike. */
function delver() {
  const k = createBuilder();
  k.add(new THREE.SphereGeometry(0.75, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.25, 0.55, 0.85).translate(0, 0.5, 0.25), 1.05);
  k.add(ball(0.55, 0, 1.15, 0.55, 0.7, 0, 0.56, -0.4), 0.7);
  k.add(ball(0.38, 0, 1.1, 0.6, 0.9, 0, 0.55, -0.85), 0.9, () => [0, 0, 0.2]);
  k.bone([0, 0.55, -1.05], [0, 0.95, -1.75], 0.14, 0.005, 1.5, () => [0, 0, 0.8], 4);
  for (let i = 0; i < 3; i++) {
    const z = 0.15 - i * 0.45;
    k.bone([0, 0.8 - i * 0.04, z], [0, 1.2 - i * 0.07, z - 0.28], 0.11, 0.005, 1.45, undefined, 3);
  }
  k.add(ball(0.3, 0, 1.3, 0.5, 0.6, 0, 0.45, 0.75), 0.12);
  for (const side of [-1, 1]) {
    // Horns sweeping back from the corners of the shield.
    k.bone([side * 0.78, 0.55, 0.3], [side * 1.2, 0.62, -0.6], 0.2, 0.005, 1.3, undefined, 4);
    // Scythe claws held out in front.
    const reach = () => [0, 0, side * 0.2];
    k.bone([side * 0.5, 0.5, 0.65], [side * 0.9, 0.5, 1.15], 0.18, 0.14, 0.65, reach, 4);
    k.bone([side * 0.9, 0.5, 1.15], [side * 0.28, 0.08, 1.55], 0.17, 0.005, 1.8, reach, 4);
    for (let i = 0; i < 2; i++) {
      const z = 0.15 - i * 0.7;
      k.leg([side * 0.55, 0.5, z], [side * 1.0, 0.7, z - 0.12], [side * 1.1, 0.02, z - 0.3],
        0.12, i * Math.PI + (side > 0 ? Math.PI : 0), 0.45);
    }
  }
  return k.build();
}

/** A hunched flea: knees jacked high above its back, a needle beak and a crest of spines. */
function flea() {
  const k = createBuilder();
  k.add(ball(0.5, 1, 0.65, 0.85, 1, 0, 0.82, -0.05), 1);
  k.add(new THREE.OctahedronGeometry(0.34, 1).scale(0.95, 0.8, 1.05).translate(0, 0.76, 0.6), 1.15);
  k.bone([0, 0.66, 0.82], [0, 0.12, 1.4], 0.11, 0.005, 1.8, () => [0, 0, 0.15], 4);
  for (let i = 0; i < 3; i++) {
    const z = 0.15 - i * 0.27;
    k.bone([0, 1.13 - i * 0.04, z], [0, 1.55 - i * 0.08, z - 0.35], 0.1, 0.005, 1.5, undefined, 3);
  }
  for (const side of [-1, 1]) {
    // The great hind legs spring together.
    k.leg([side * 0.25, 0.75, -0.2], [side * 0.66, 1.75, -0.85], [side * 0.7, 0.02, -0.15], 0.22, 0, 0.75);
    k.bone([side * 0.66, 1.75, -0.85], [side * 0.8, 2.05, -1.2], 0.09, 0.005, 1.6, () => [0.4, 0, 0], 3);
    k.leg([side * 0.22, 0.62, 0.35], [side * 0.55, 0.55, 0.6], [side * 0.5, 0.02, 0.85],
      0.08, side > 0 ? Math.PI : Math.PI / 2, 0.55);
  }
  return k.build();
}

/** A great armoured wheel of banded plates, spined along the rim, with a tusked head low in front. */
function roller() {
  const k = createBuilder();
  const bands = [[-0.84, 0.82, 0.7], [-0.44, 1.1, 1.05], [0, 1.26, 0.8], [0.44, 1.1, 1.05], [0.84, 0.82, 0.7]];
  for (const [x, r, shade] of bands) {
    k.add(new THREE.CylinderGeometry(r, r, 0.42, 10).rotateZ(Math.PI / 2).translate(x, 1.35, -0.1), shade);
  }
  // Spines along the crest and shoulders; angles run from the front, over the top, to the back.
  for (const [x, r, angles] of [[0, 1.18, [0.9, 1.55, 2.2, 2.85]], [-0.62, 0.9, [1.25, 2.35]], [0.62, 0.9, [1.25, 2.35]]]) {
    for (const a of angles) {
      const y = Math.sin(a);
      const z = Math.cos(a);
      k.bone([x, 1.35 + y * r, -0.1 + z * r], [x * 1.45, 1.35 + y * (r + 0.6), -0.4 + z * (r + 0.6)],
        0.2, 0.005, 1.6, undefined, 4);
    }
  }
  k.add(new THREE.DodecahedronGeometry(0.5, 0).scale(1.15, 0.75, 0.95).translate(0, 0.78, 1.32), 0.4);
  for (const side of [-1, 1]) {
    k.bone([side * 0.42, 0.66, 1.5], [side * 0.2, 0.3, 2.05], 0.14, 0.005, 1.9, () => [0, 0, side * 0.15], 4);
    for (let i = 0; i < 2; i++) {
      const z = 0.6 - i * 1.2;
      k.leg([side * 0.85, 0.8, z], [side * 1.5, 0.75, z + 0.15], [side * 1.45, 0.02, z + 0.3],
        0.27, i * Math.PI + (side > 0 ? Math.PI : 0), 0.45);
    }
  }
  return k.build();
}

export default {
  'pale-reach-walker': delver,
  'pale-reach-runner': flea,
  'pale-reach-brute': roller,
};
