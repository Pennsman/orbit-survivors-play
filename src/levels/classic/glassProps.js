// Geometry for Glass Hollow's scenery: crystal spires, geodes and frozen relics. Each is one merged,
// vertex-coloured geometry (violet roots, teal bodies, pale tips) with its base at y = 0.
import * as THREE from 'three';
import { merge, prism, mixHex } from './glassIronKit.js?v=e2234b1';

const ROOT = 0x2a2070;
const BODY_V = 0x7a58d8;
const BODY_T = 0x3fc8e0;
const TIP_V = 0xf0d8ff;
const TIP_T = 0xd8fcff;

/** A shard placed at `angle` around the base, leaning `lean` radians outwards. */
function shard(radius, height, sides, angle, lean, offset, violet, tip = 0.3) {
  const parts = prism(radius, height, sides, tip);
  const body = violet ? BODY_V : BODY_T;
  const top = violet ? TIP_V : TIP_T;
  return parts.map((g) => {
    g.rotateZ(-lean).rotateY(angle).translate(Math.cos(angle) * offset, 0, -Math.sin(angle) * offset);
    return [g, (x, y) => mixHex(mixHex(ROOT, body, Math.min(1, y / (height * 0.5))), top, Math.max(0, (y - height * 0.55) / (height * 0.5)))];
  });
}

/** Tall cluster: one main spire (height 1) ringed by leaning satellites. Scale y to the wanted height. */
export function spireGeometry() {
  const parts = [...shard(0.3, 1, 6, 0, 0.04, 0, false, 0.36)];
  const ring = [[0.2, 0.58, 0.5, 0.36, true], [0.17, 0.44, 2.1, 0.5, false], [0.22, 0.66, 3.5, 0.42, true], [0.16, 0.34, 4.9, 0.55, false]];
  for (const [r, h, a, lean, violet] of ring) parts.push(...shard(r, h, 6, a, lean, 0.3, violet, 0.38));
  return merge(parts);
}

/** Low geode: a bed of short shards fanning out. About 1.2 wide and 0.6 high at scale 1. */
export function geodeGeometry() {
  const parts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
    const tall = i === 0;
    parts.push(...shard(tall ? 0.2 : 0.13, tall ? 0.62 : 0.3 + (i % 3) * 0.08, 5, angle, tall ? 0.1 : 0.55, tall ? 0.05 : 0.26, i % 2 === 0, 0.4));
  }
  parts.push([new THREE.CylinderGeometry(0.42, 0.55, 0.12, 7).translate(0, 0.05, 0), ROOT]);
  return merge(parts);
}

/** Ice block for a frozen relic: pale, faceted, 2.2 high. Drawn translucent over the relic. */
export function iceBlockGeometry() {
  const parts = prism(0.95, 2.3, 6, 0.3, 0.78);
  const outer = parts.map((g) => [g, 0xe6fbff]);
  return merge(outer);
}

/** The thing frozen inside: an old machine, one arm raised. Dark, with one amber eye. */
export function relicGeometry() {
  const dark = 0x1a1238;
  const mid = 0x2a2058;
  const box = (w, h, d, x, y, z, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z);
  const tilt = (g) => g.rotateZ(0.16).rotateY(0.4);
  return merge([
    [tilt(box(0.55, 0.75, 0.38, 0, 1.05, 0)), mid],
    [tilt(box(0.34, 0.3, 0.3, 0, 1.62, 0.02)), dark],
    [tilt(box(0.22, 0.07, 0.04, 0, 1.64, 0.18)), 0xffb53a],
    [tilt(box(0.14, 0.85, 0.14, -0.5, 1.45, 0, 0.5)), dark],
    [tilt(box(0.14, 0.7, 0.14, 0.5, 0.95, 0.04, -0.35)), dark],
    [tilt(box(0.18, 0.7, 0.18, -0.16, 0.38, 0)), dark],
    [tilt(box(0.18, 0.7, 0.18, 0.2, 0.34, 0.05, 0.2)), dark],
    [tilt(new THREE.TorusGeometry(0.32, 0.06, 4, 10).translate(0, 1.1, -0.28)), 0x4a3a90],
  ]);
}
