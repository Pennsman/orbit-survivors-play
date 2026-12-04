// Bodies for the planets' extra creatures (specials.js). Each has a silhouette of its own.
import * as THREE from 'three';
import { createBuilder } from './creatures.js?v=9b25b7f';

const ball = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
const spin = (i, n) => (i / n) * Math.PI * 2;

/** `n` thin legs round the body. */
function legs(k, n, hip, knee, height, thickness = 0.09) {
  for (let i = 0; i < n; i++) {
    const a = spin(i, n) + 0.4;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * hip, height, z * hip], [x * knee, height * 1.25, z * knee], [x * knee * 1.1, 0.02, z * knee * 1.1], thickness, i * 2.1);
  }
}

const build = (fn) => () => {
  const k = createBuilder();
  fn(k);
  return k.build();
};

export const SPECIAL_MODELS = {
  // A long-legged bird with a swag bag.
  'special-magpie': build((k) => {
    k.add(ball(0.42, 1).translate(0, 1.15, 0.1), 1);
    k.add(ball(0.5).translate(0, 1.3, -0.5), 1.5, () => [0, 0, 0.2]);
    k.add(new THREE.ConeGeometry(0.16, 0.6, 5).rotateX(Math.PI / 2).translate(0, 1.35, 0.7), 0.4);
    for (const side of [-1, 1]) k.leg([side * 0.2, 0.9, 0], [side * 0.4, 0.55, -0.3], [side * 0.38, 0.02, 0.15], 0.09, side * 1.6);
  }),
  // A round tick with a fuse on top.
  'special-bomber': build((k) => {
    k.add(ball(0.62, 1).translate(0, 0.8, 0), 0.8, () => [0, 0, 0.1]);
    k.bone([0, 1.3, 0], [0.12, 1.85, -0.2], 0.1, 0.05, 0.4, () => [0, 0, 0.4]);
    k.add(ball(0.17).translate(0.12, 1.95, -0.2), 2, () => [0, 0, 0.6]);
    legs(k, 6, 0.45, 0.85, 0.55);
  }),
  // A tall crystal priest in a ring of shards.
  'special-warden': build((k) => {
    k.add(new THREE.OctahedronGeometry(0.55).scale(0.8, 1.9, 0.8).translate(0, 1.3, 0), 1.1);
    for (let i = 0; i < 5; i++) {
      const a = spin(i, 5);
      k.add(new THREE.OctahedronGeometry(0.22).scale(1, 2, 1).translate(Math.cos(a) * 0.95, 1.5 + (i % 2) * 0.3, Math.sin(a) * 0.95), 1.5, () => [0, 0, 0.5]);
    }
    legs(k, 3, 0.2, 0.55, 0.45, 0.14);
  }),
  // A hovering saucer with welding arms.
  'special-mender': build((k) => {
    k.add(ball(0.55, 1).scale(1.3, 0.45, 1.3).translate(0, 1.8, 0), 0.9);
    k.add(ball(0.3).translate(0, 2.1, 0), 1.6);
    k.add(new THREE.BoxGeometry(0.22, 0.7, 0.22).translate(0, 2.45, 0), 1.4, () => [0, 0, 0.5]);
    k.add(new THREE.BoxGeometry(0.7, 0.22, 0.22).translate(0, 2.5, 0), 1.4, () => [0, 0, 0.5]);
    for (const side of [-1, 1]) k.leg([side * 0.5, 1.65, 0.2], [side * 1.0, 1.35, 0.5], [side * 0.75, 0.75, 0.9], 0.11, side * 1.2);
  }),
  // A squat flower pot with petals.
  'special-nursery': build((k) => {
    k.add(new THREE.CylinderGeometry(0.55, 0.9, 1.1, 8).translate(0, 0.75, 0), 0.6, () => [0, 0, 0.08]);
    for (let i = 0; i < 6; i++) {
      const a = spin(i, 6);
      k.bone([Math.cos(a) * 0.4, 1.25, Math.sin(a) * 0.4], [Math.cos(a) * 1.4, 1.9, Math.sin(a) * 1.4], 0.28, 0.02, 1.4, () => [0, 0, 0.4], 4);
    }
    k.add(ball(0.5, 1).translate(0, 1.65, 0), 1.2, () => [0, 0, 0.15]);
    legs(k, 4, 0.6, 1.1, 0.45, 0.2);
  }),
  // A fish head on legs with a dangling lamp.
  'special-angler': build((k) => {
    k.add(ball(0.75, 1).scale(0.9, 0.9, 1.15).translate(0, 0.95, -0.1), 0.65);
    k.add(new THREE.ConeGeometry(0.5, 0.5, 5).rotateX(Math.PI / 2).translate(0, 0.75, 0.75), 0.2);
    k.bone([0, 1.5, 0.1], [0, 2.5, 0.5], 0.08, 0.05, 0.8, () => [0, 0, 0.2]);
    k.bone([0, 2.5, 0.5], [0, 2.2, 1.3], 0.05, 0.03, 0.8, () => [0, 0, 0.4]);
    k.add(ball(0.26, 1).translate(0, 2.05, 1.35), 2.6, () => [0, 0, 0.6]);
    legs(k, 4, 0.45, 0.9, 0.55, 0.14);
  }),
  // A snake of beads with a raised head.
  'special-sidewinder': build((k) => {
    for (let i = 0; i < 7; i++) {
      k.add(ball(0.36 - i * 0.032).translate(0, 0.38 + (i === 0 ? 0.35 : 0), 0.65 - i * 0.42), i % 2 ? 0.7 : 1.15, () => [0, 0, 0.35 + i * 0.22]);
    }
    for (const side of [-1, 1]) k.bone([side * 0.18, 0.65, 0.85], [side * 0.35, 0.45, 1.35], 0.07, 0.005, 1.8, () => [0, 0, 0.35]);
  }),
  // A floating bellows with a funnel mouth.
  'special-gale': build((k) => {
    for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.55 - i * 0.08, 0.17, 6, 12).translate(0, 1.5, -0.55 + i * 0.35), 1.1 - i * 0.12, () => [0, 0, 0.15 + i * 0.1]);
    k.add(new THREE.CylinderGeometry(0.62, 0.22, 0.8, 8, 1, true).rotateX(Math.PI / 2).translate(0, 1.5, 0.75), 1.4);
    for (const side of [-1, 1]) k.bone([side * 0.5, 1.6, -0.3], [side * 1.6, 1.9, -0.9], 0.22, 0.01, 1.5, () => [0, 0, 1], 3);
  }),
  // A sagging gut with a tiny head.
  'special-gorger': build((k) => {
    k.add(ball(0.95, 1).scale(1.1, 0.95, 1).translate(0, 1.15, -0.1), 0.85, () => [0, 0, 0.1]);
    k.add(ball(0.34).translate(0, 1.95, 0.55), 1.2);
    k.add(new THREE.SphereGeometry(0.5, 8, 6).scale(1, 0.35, 0.5).translate(0, 1.15, 0.85), 0.15);
    for (let i = 0; i < 6; i++) k.add(ball(0.2).translate(Math.cos(i * 2.2) * 0.75, 1.2 + Math.sin(i * 1.7) * 0.5, -0.35 - (i % 3) * 0.2), 1.45, () => [0, 0, 0.2]);
    legs(k, 4, 0.7, 1.15, 0.5, 0.24);
  }),
  // A tripod with a long barrel.
  'special-sniper': build((k) => {
    k.add(new THREE.BoxGeometry(0.62, 0.5, 0.7).translate(0, 1.65, -0.1), 0.8);
    k.add(new THREE.CylinderGeometry(0.1, 0.14, 1.7, 6).rotateX(Math.PI / 2).translate(0, 1.65, 1), 0.5);
    k.add(new THREE.TorusGeometry(0.17, 0.05, 5, 10).translate(0, 1.65, 1.85), 2.2);
    k.add(ball(0.16).translate(0, 2.05, 0.1), 2);
    legs(k, 3, 0.2, 0.9, 1.1, 0.1);
  }),
  // A flat lamprey with a ring mouth and trailing sacs.
  'special-airleech': build((k) => {
    k.add(new THREE.TorusGeometry(0.42, 0.18, 6, 12).translate(0, 0.9, 0.7), 1.3);
    for (let i = 0; i < 4; i++) k.add(ball(0.46 - i * 0.07).scale(1, 0.75, 1.1).translate(0, 0.9, 0.2 - i * 0.55), 0.9 - i * 0.08, () => [0, 0, i * 0.35]);
    for (const side of [-1, 1]) {
      k.add(ball(0.24).translate(side * 0.55, 1.25, -0.3), 1.6, () => [0, 0, 0.5]);
      k.leg([side * 0.35, 0.8, 0.2], [side * 0.9, 0.85, 0], [side * 0.9, 0.02, 0.35], 0.09, side * 1.4);
    }
  }),
  // A standard bearer crowned with flame spikes.
  'special-herald': build((k) => {
    k.add(new THREE.CylinderGeometry(0.35, 0.65, 1.2, 6).translate(0, 1.2, 0), 0.75);
    k.add(ball(0.42, 1).translate(0, 2.1, 0), 1.1);
    for (let i = 0; i < 7; i++) {
      const a = spin(i, 7);
      k.bone([Math.cos(a) * 0.3, 2.35, Math.sin(a) * 0.3], [Math.cos(a) * 0.85, 3.2 + (i % 2) * 0.35, Math.sin(a) * 0.85], 0.15, 0.005, 1.8, () => [0, 0, 0.35], 4);
    }
    k.bone([0, 0.9, -0.55], [0, 3.6, -0.85], 0.08, 0.06, 0.5);
    k.add(new THREE.BoxGeometry(0.9, 0.7, 0.06).translate(0.5, 3.2, -0.82), 1.5, () => [0, 0, 0.6]);
    legs(k, 4, 0.4, 0.85, 0.6, 0.18);
  }),
};
