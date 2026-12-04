// Geometry for Iron Works' scenery: smokestacks, pipe runs, gears and cranes. Each is one merged,
// vertex-coloured geometry with its base at y = 0 (steel, rust, brass, hazard yellow).
import * as THREE from 'three';
import { merge } from './glassIronKit.js?v=e2234b1';

const STEEL = 0x8a929a;
const DARK = 0x34322f;
const RUST = 0x8a4630;
const CREAM = 0xd4cab8;
const YELLOW = 0xe8c030;
const BRASS = 0xd8a840;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Banded chimney, 1 high and 1 wide at the foot (scale it): rust and cream bands, a lip, a ladder. */
export function stackGeometry() {
  const radius = (y) => 0.5 - 0.15 * y;
  const parts = [];
  const bands = [[0, 0.1, DARK], [0.1, 0.46, RUST], [0.46, 0.62, CREAM], [0.62, 0.78, RUST], [0.78, 0.94, CREAM]];
  for (const [y0, y1, color] of bands) {
    parts.push([new THREE.CylinderGeometry(radius(y1), radius(y0), y1 - y0, 10, 1, true).translate(0, (y0 + y1) / 2, 0), color]);
  }
  parts.push([new THREE.CylinderGeometry(radius(1) * 1.14, radius(0.94), 0.07, 10, 1, true).translate(0, 0.97, 0), DARK]);
  parts.push([new THREE.CylinderGeometry(radius(1) * 1.14, radius(1) * 1.14, 0.02, 10).translate(0, 0.99, 0), 0x1a1210]);
  parts.push([new THREE.CylinderGeometry(0.7, 0.72, 0.05, 10).translate(0, 0.025, 0), DARK]);
  parts.push([box(0.07, 0.9, 0.05, 0, 0.5, radius(0.5) + 0.03), YELLOW]);
  return merge(parts);
}

/** A pipe run along X (6 long) on legs, with flanges, a valve wheel and a riser at the +X end. Base at y = 0. */
export function pipeGeometry() {
  const along = (g) => g.rotateZ(Math.PI / 2);
  const parts = [
    [along(new THREE.CylinderGeometry(0.34, 0.34, 6, 7, 1, true)).translate(0, 1.1, 0), STEEL],
    [box(0.26, 1.0, 0.55, -1.5, 0.5, 0), DARK],
    [box(0.26, 1.0, 0.55, 1.0, 0.5, 0), DARK],
    [along(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 7)).translate(-2.4, 1.1, 0), DARK],
    [along(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 7)).translate(0, 1.1, 0), DARK],
    [along(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 7)).translate(2.4, 1.1, 0), DARK],
    [new THREE.CylinderGeometry(0.3, 0.3, 2.1, 7, 1, true).translate(2.4, 2.15, 0), STEEL],
    [new THREE.CylinderGeometry(0.44, 0.44, 0.22, 7).translate(2.4, 3.22, 0), DARK],
    [new THREE.TorusGeometry(0.3, 0.05, 3, 8).rotateX(Math.PI / 2).translate(-0.9, 1.85, 0), 0xd23a2a],
    [new THREE.CylinderGeometry(0.05, 0.05, 0.4, 4).translate(-0.9, 1.5, 0), DARK],
    [box(0.4, 0.14, 0.7, -2.9, 0.6, 0), STEEL],
  ];
  return merge(parts);
}

/** A flat gear on a squat housing, 1.8 across: teeth, a brass hub. Spins about Y. */
export function cogGeometry() {
  const parts = [
    [box(1.5, 0.5, 1.5, 0, 0.25, 0), DARK],
    [new THREE.CylinderGeometry(0.88, 0.88, 0.22, 10).translate(0, 0.62, 0), 0x6a7078],
    [new THREE.CylinderGeometry(0.3, 0.3, 0.34, 6).translate(0, 0.72, 0), BRASS],
  ];
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    parts.push([box(0.3, 0.22, 0.3, 0, 0, 0).rotateY(-a).translate(Math.cos(a) * 1.0, 0.62, Math.sin(a) * 1.0), 0xa0a6ac]);
  }
  // Spoke slots read as dark bars across the face.
  parts.push([box(1.5, 0.03, 0.14, 0, 0.74, 0), DARK]);
  parts.push([box(0.14, 0.03, 1.5, 0, 0.74, 0), DARK]);
  return merge(parts);
}

/** A tower crane: slewing mast and a jib that swings with the instance yaw, cable and a yellow hook block. */
export function craneGeometry() {
  return merge([
    [box(1.2, 0.3, 1.2, 0, 0.15, 0), DARK],
    [box(0.4, 3.4, 0.4, 0, 1.9, 0), YELLOW],
    [new THREE.CylinderGeometry(0.55, 0.55, 0.25, 8).translate(0, 3.7, 0), DARK],
    [box(5.4, 0.24, 0.34, 1.3, 3.95, 0), YELLOW],
    [box(0.9, 0.7, 0.6, -1.6, 3.8, 0), DARK],
    [box(0.05, 1.5, 0.05, 3.5, 3.0, 0), DARK],
    [box(0.28, 0.34, 0.28, 3.5, 2.15, 0), RUST],
    [box(3.2, 0.08, 0.08, 0.7, 4.7, 0).rotateZ(0), DARK],
    [box(0.08, 0.9, 0.08, 0, 4.4, 0), DARK],
    [box(0.1, 0.1, 0.5, 4.0, 3.95, 0), RUST],
  ]);
}

/** A low faceted puff of smoke or steam, radius 1. */
export function puffGeometry() {
  return new THREE.IcosahedronGeometry(1, 0);
}
