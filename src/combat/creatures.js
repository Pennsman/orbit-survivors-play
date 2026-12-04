// The gribblies: merged creature geometry whose legs, tails and bellies are animated in the vertex
// shader. Each creature faces +Z and stands on the ground.
//
// Per vertex, `aLimb` is (how far along a leg, that leg's timing offset, how much it sways sideways).
// Per instance, `aPhase` drives the cycle; it stops when the enemy is frozen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyHorizonBend } from '../horizonBend.js?v=e2234b1';

const UP = new THREE.Vector3(0, 1, 0);
const vec = (p) => new THREE.Vector3(...p);

/** Adds the colour shade and animation weights a part needs. */
function prepare(geometry, shade, limb) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  const position = flat.getAttribute('position');
  const colors = new Float32Array(position.count * 3).fill(shade);
  const limbs = new Float32Array(position.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) limbs.set(limb(point.fromBufferAttribute(position, i)), i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flat.setAttribute('aLimb', new THREE.BufferAttribute(limbs, 3));
  return flat;
}

const still = () => [0, 0, 0];

/** Builds a creature from parts: see the ones below. */
export function createBuilder() {
  const parts = [];
  const add = (geometry, shade = 1, limb = still) => parts.push(prepare(geometry, shade, limb));
  /** A tapered segment from `a` to `b`. */
  function bone(a, b, r0, r1, shade, limb, sides = 5) {
    const from = vec(a);
    const along = vec(b).sub(from);
    const geometry = new THREE.CylinderGeometry(r1, r0, along.length(), sides, 1)
      .translate(0, along.length() / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()))
      .translate(from.x, from.y, from.z);
    add(geometry, shade, limb);
  }
  /** A jointed leg: weight rises from the hip to the foot. */
  function leg(hip, knee, foot, thickness, phase, shade = 0.55) {
    const weight = (value) => value;
    const origin = vec(hip);
    const reach = origin.distanceTo(vec(knee)) + vec(knee).distanceTo(vec(foot));
    const limb = (p) => [weight(Math.min(1, p.distanceTo(origin) / reach)), phase, 0];
    bone(hip, knee, thickness, thickness * 0.7, shade, limb);
    bone(knee, foot, thickness * 0.7, thickness * 0.15, shade * 0.75, limb);
  }
  return { add, bone, leg, build: () => mergeGeometries(parts) };
}

/** Six-legged scuttler with a swollen abdomen. */
export function crawler() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.55, 1).scale(1, 0.78, 1.15).translate(0, 0.72, 0.12), 1);
  k.add(new THREE.IcosahedronGeometry(0.48, 0).scale(0.95, 0.9, 1.1).translate(0, 0.9, -0.55), 0.72);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.4 - i * 0.42;
      k.leg([side * 0.35, 0.65, z], [side * 0.92, 1.05, z + (1 - i) * 0.2], [side * 1.15, 0.02, z + (1 - i) * 0.42],
        0.12, i * 2.1 + (side > 0 ? Math.PI : 0));
    }
    k.bone([side * 0.22, 0.58, 0.62], [side * 0.08, 0.42, 1.12], 0.11, 0.01, 1.5,
      () => [0, 0, side * 0.35]);
  }
  return k.build();
}

/** Long, low hunter with a lashing tail. */
export function skitterer() {
  const k = createBuilder();
  k.add(new THREE.OctahedronGeometry(0.42, 1).scale(0.9, 0.75, 1.25).translate(0, 0.66, 0.55), 1.05);
  for (let i = 0; i < 4; i++) {
    const size = 0.34 - i * 0.065;
    k.add(new THREE.IcosahedronGeometry(size, 0).translate(0, 0.62 + i * 0.04, 0.02 - i * 0.4), 0.9 - i * 0.1,
      () => [0, 0, i * 0.3]);
  }
  k.bone([0, 0.76, -1.3], [0, 1.15, -1.9], 0.1, 0.01, 1.4, () => [0, 0, 1.2]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.4 - i * 0.65;
      k.leg([side * 0.22, 0.6, z], [side * 0.7, 0.85, z - 0.25], [side * 0.72, 0.02, z + 0.15],
        0.09, i * Math.PI + (side > 0 ? Math.PI : 0));
    }
    k.bone([side * 0.18, 0.6, 0.9], [side * 0.34, 0.45, 1.35], 0.09, 0.01, 1.5, still);
  }
  return k.build();
}

/** A hulking maw on two clawed arms, spikes down its back. */
export function maw() {
  const k = createBuilder();
  k.add(new THREE.DodecahedronGeometry(1.05, 1).scale(1.05, 0.95, 1).translate(0, 1.45, 0), 0.95);
  k.add(new THREE.IcosahedronGeometry(0.75, 0).translate(0, 2.1, -0.45), 0.75);
  k.add(new THREE.SphereGeometry(0.62, 8, 6).scale(1, 0.45, 0.6).translate(0, 1.15, 0.82), 0.12);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.17;
    const lower = i % 2 === 1;
    k.bone([x, lower ? 0.92 : 1.4, 1.2], [x, lower ? 1.22 : 1.1, 1.3], 0.08, 0.005, 2.2, still, 4);
  }
  for (let i = 0; i < 5; i++) {
    const side = (i - 2) * 0.38;
    k.bone([side, 2.2 - Math.abs(side) * 0.3, -0.5], [side * 1.7, 3.15 - Math.abs(side) * 0.5, -1.05],
      0.2, 0.01, 1.35, () => [0, 0, 0]);
  }
  for (const side of [-1, 1]) {
    k.leg([side * 0.85, 1.65, 0.25], [side * 1.75, 1.35, 0.55], [side * 1.55, 0.12, 1.15],
      0.34, side > 0 ? Math.PI : 0, 0.65);
    for (let claw = -1; claw <= 1; claw++) {
      k.bone([side * 1.55, 0.18, 1.15], [side * 1.55 + claw * 0.28, 0.05, 1.62], 0.1, 0.005, 1.7,
        () => [0.9, side > 0 ? Math.PI : 0, 0], 4);
    }
    k.leg([side * 0.55, 0.9, -0.45], [side * 0.95, 0.75, -0.8], [side * 0.85, 0.02, -0.55],
      0.28, side > 0 ? 0 : Math.PI, 0.5);
  }
  return k.build();
}

/** A bloated gas carrier: a swollen sac drifting along on trailing feelers. */
export function carrier() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.85, 1).scale(1, 1.1, 1).translate(0, 1.55, -0.1), 1.15,
    () => [0, 0, 0.12]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    k.add(new THREE.IcosahedronGeometry(0.3, 0).translate(Math.cos(a) * 0.72, 1.75, Math.sin(a) * 0.72 - 0.1), 1.5,
      () => [0, 0, 0.2]);
  }
  k.add(new THREE.OctahedronGeometry(0.34, 1).translate(0, 1.05, 0.72), 0.45);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.cos(a);
    const z = Math.sin(a) - 0.1;
    k.leg([x * 0.4, 0.9, z * 0.4], [x * 0.75, 0.55, z * 0.75], [x * 0.6, 0.05, z * 0.6], 0.1, i * 1.3, 0.5);
  }
  return k.build();
}

/** Lambert material with the horizon bend and the creature animation. */
export function creatureMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1a1214 });
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLimb;\nattribute float aPhase;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float stride = aPhase * 1.6 + aLimb.y;
        // Feet lift and reach; tails and jaws sway; the body breathes.
        transformed.y += max(sin(stride), 0.0) * aLimb.x * 0.42;
        transformed.z += cos(stride) * aLimb.x * 0.38;
        transformed.x += sin(aPhase * 0.9 + position.z * 2.4) * aLimb.z * 0.28;
        float breath = sin(aPhase * 0.8 + position.y * 2.0) * 0.07 * (1.0 - aLimb.x);
        transformed.xz *= 1.0 + breath;
        transformed.y *= 1.0 - breath * 0.6;`);
  };
  material.customProgramCacheKey = () => 'horizon-bend-creature';
  material.userData.horizonBent = true; // addBent must not replace the combined shader
  return material;
}
