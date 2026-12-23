// The other first planets' bosses: the Magma Matriarch, the Glass Colossus and the Foundry Overlord.
// Painted models (combat/painted.js), built at the ordinary boss's size before the boss view scales them up.
import * as THREE from 'three';
import { createPainter, sway, split } from '../../combat/painted.js?v=960f7a5';

const LAVA = 0xff6a14;
const HOT = 0xffc436;

/** A broody mountain of a beast: basalt shell split with lava, a crown of horns and a clutch of fire eggs. */
export function magmaMatriarch() {
  const k = createPainter();
  const HIDE = 0x8a2c40;
  const ROCK = 0x3a2a3a;
  const LIGHT = 0x7a5a70;
  k.ball([0, 1.5, -0.2], [1.2, 0.95, 1.25], ROCK);
  for (const [x, y, z, r, turn] of [[0, 2.35, -0.5, 0.75, 0.3], [-0.75, 2.05, -0.1, 0.55, 1], [0.75, 2.05, -0.1, 0.55, 2], [0, 1.85, -1.2, 0.65, 0.7]]) {
    k.chunk([x, y, z], [r, r * 0.65, r], split(y + r * 0.25, LIGHT, ROCK), undefined, turn);
  }
  for (const [y, z, rx, ry] of [[1.55, 0.3, 1.14, 0.9], [1.55, -0.55, 1.2, 1.0]]) k.seam([0, y, z], rx, ry, 0.045, LAVA);
  // Fire eggs carried on the flanks.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.ball([side * (1.05 - i * 0.12), 1.15 + i * 0.12, -0.55 - i * 0.42], 0.3 - i * 0.03, i % 2 ? HOT : LAVA, { glow: 0.85 });
  }
  k.tube([[0, 1.3, -1.35], [0, 0.9, -2.0], [0, 1.4, -2.55]], 0.34, 0.02, HIDE, { limb: sway(0.6) });
  k.ball([0, 1.4, -2.5], [0.18, 0.28, 0.18], HOT, { glow: 1, limb: sway(0.6) });
  // Head, underbite full of molten glow.
  k.ball([0, 1.62, 0.9], [0.68, 0.56, 0.54], HIDE);
  k.ball([0, 1.16, 1.14], [0.66, 0.26, 0.46], ROCK);
  k.ball([0, 1.3, 1.36], [0.48, 0.1, 0.16], HOT, { glow: 1 });
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.17;
    const big = Math.abs(i) === 3;
    k.spike([x, 1.18, 1.52 - Math.abs(i) * 0.05], [x * (big ? 1.3 : 1), big ? 1.8 : 1.44, 1.6], big ? 0.12 : 0.07, 0xf6e7c4, { flat: true });
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.3, 1.82, 1.34], 0.15, 0xffe23a, ROCK);
    k.ball([side * 0.56, 1.64, 1.22], 0.08, 0xffe23a, { glow: 1 });
    k.tube([[side * 0.5, 2.05, 0.85], [side * 1.25, 2.55, 0.7], [side * 1.45, 3.2, 0.95], [side * 1.05, 3.65, 1.3]], 0.27, 0.008,
      (p) => (p.y > 3.1 ? 0xf6e7c4 : p.y > 2.6 ? LAVA : ROCK), undefined, 6);
    k.tube([[side * 0.25, 2.2, 0.8], [side * 0.45, 2.75, 0.55], [side * 0.35, 3.3, 0.75]], 0.15, 0.006, (p) => (p.y > 2.8 ? 0xf6e7c4 : ROCK));
    for (let i = 0; i < 3; i++) {
      const z = 0.55 - i * 0.75;
      k.leg([side * 0.9, 1.35, z], [side * (1.8 + (i === 1 ? 0.25 : 0)), 1.85, z + (1 - i) * 0.3], [side * (1.95 + (i === 1 ? 0.3 : 0)), 0.04, z + (1 - i) * 0.6],
        0.3, i * 2.1 + (side > 0 ? Math.PI : 0), ROCK, HIDE, LAVA);
    }
  }
  return k.build(1.6);
}

/** A walking cathedral of crystal: huge faceted fists, a heart-light in its chest and a crown of shards. */
export function glassColossus() {
  const k = createPainter();
  const GLASS = 0x8a7cf0;
  const PALE = 0xdccfff;
  const DEEP = 0x2e2468;
  const TIP = 0xf0fbff;
  const shard = (a, b, r, color, options) => k.spike(a, b, r, (p) => (Math.hypot(p.x - a[0], p.y - a[1], p.z - a[2]) > Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 0.55 ? TIP : color), { flat: true, ...options });
  k.gem([0, 2.05, 0], [1.25, 1.15, 0.85], split(2.05, GLASS, DEEP));
  k.gem([0, 1.1, -0.1], [0.65, 0.6, 0.55], DEEP);
  // The heart, in a setting of shards.
  k.gem([0, 2.0, 0.85], [0.3, 0.44, 0.22], 0x7ff8ff, { glow: 1 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    shard([Math.cos(a) * 0.35, 2.0 + Math.sin(a) * 0.45, 0.78], [Math.cos(a) * 0.78, 2.0 + Math.sin(a) * 0.95, 0.85], 0.13, PALE);
  }
  k.gem([0, 3.15, 0.35], [0.46, 0.52, 0.42], PALE);
  for (const side of [-1, 1]) k.gem([side * 0.19, 3.2, 0.74], [0.13, 0.06, 0.06], 0xfff27a, { glow: 1 }, { rz: side * 0.4 });
  for (let i = -2; i <= 2; i++) shard([i * 0.18, 3.5, 0.25], [i * 0.55, 4.45 - Math.abs(i) * 0.25, 0.05], 0.14, GLASS);
  for (const side of [-1, 1]) {
    shard([side * 0.9, 2.7, -0.3], [side * 2.0, 4.1, -0.85], 0.42, GLASS);
    shard([side * 1.1, 2.5, -0.15], [side * 2.45, 3.0, -0.5], 0.3, PALE);
    shard([side * 0.4, 2.6, -0.7], [side * 0.7, 3.8, -1.6], 0.28, GLASS);
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 1.15, 2.4, 0.05], [side * 2.0, 1.75, 0.35], [side * 1.75, 0.75, 1.0], 0.36, phase, DEEP, PALE, GLASS);
    const fist = { limb: () => [0.7, phase, 0] };
    k.gem([side * 1.75, 0.6, 1.1], [0.62, 0.6, 0.66], split(0.65, PALE, GLASS), fist);
    for (let c = -1; c <= 1; c++) shard([side * 1.75 + c * 0.25, 0.5, 1.5], [side * 1.75 + c * 0.38, 0.06, 2.1], 0.14, PALE, fist);
    k.leg([side * 0.45, 1.0, -0.15], [side * 0.95, 0.75, 0.2], [side * 0.9, 0.06, -0.1], 0.36, side > 0 ? 0 : Math.PI, DEEP, GLASS, TIP);
  }
  return k.build(1.8);
}

/** A furnace on legs: boiler belly, smokestacks, a hammer arm and a claw, and a crowned iron head. */
export function foundryOverlord() {
  const k = createPainter();
  const IRON = 0x3a3d4a;
  const STEEL = 0xb9c2d4;
  const GOLD = 0xd9a028;
  const FIRE = 0xff7a18;
  k.add(new THREE.CylinderGeometry(1.15, 0.95, 1.55, 10).translate(0, 1.85, -0.1), GOLD, { flat: true });
  for (const y of [1.2, 2.55]) k.ring([0, y, -0.1], y > 2 ? 1.16 : 1.0, 0.11, IRON, undefined, { rx: Math.PI / 2 }, 16);
  // The furnace mouth, barred.
  k.ball([0, 1.8, 0.86], [0.62, 0.52, 0.24], FIRE, { glow: 1 });
  k.ring([0, 1.8, 1.02], 0.6, 0.11, IRON);
  for (let i = -2; i <= 2; i++) k.box([i * 0.22, 1.8, 1.14], [0.07, 1.05, 0.07], IRON);
  k.box([0, 2.95, 0.2], [0.92, 0.66, 0.72], STEEL);
  k.box([0, 3.0, 0.58], [0.76, 0.2, 0.03], 0x14141a);
  for (const side of [-1, 1]) k.box([side * 0.2, 3.0, 0.62], [0.24, 0.11, 0.03], 0xff2a1a, { glow: 1 }, { rz: side * 0.3 });
  for (let i = -2; i <= 2; i++) k.spike([i * 0.2, 3.28, 0.2], [i * 0.3, 3.9 - Math.abs(i) * 0.14, 0.15], 0.1, GOLD);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.6;
    const top = i === 1 ? 4.2 : 3.65;
    k.rod([x, 2.4, -0.85], [x, top, -1.0], 0.27, 0.21, IRON, undefined, 7);
    k.ring([x, top, -1.0], 0.24, 0.08, STEEL, undefined, { rx: Math.PI / 2 }, 8);
    k.spike([x, top, -1.0], [x * 1.3, top + 0.75, -1.45], 0.18, FIRE, { glow: 1, limb: sway(0.4) });
  }
  for (const side of [-1, 1]) {
    k.chunk([side * 1.4, 2.55, -0.05], [0.56, 0.5, 0.56], split(2.6, GOLD, IRON));
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 0.65, 1.3, -0.1], [side * 1.35, 0.95, 0.25], [side * 1.2, 0.24, 0.1], 0.38, side > 0 ? 0 : Math.PI, IRON, GOLD, STEEL);
    k.box([side * 1.2, 0.16, 0.2], [0.76, 0.32, 1.05], IRON);
    k.leg([side * 1.45, 2.45, 0], [side * 2.15, 1.8, 0.35], [side * 1.95, 1.2, 1.15], 0.28, phase, IRON, STEEL, STEEL);
  }
  // Left: a great hammer. Right: a three-jawed claw.
  const hammer = { limb: () => [0.4, 0, 0] };
  k.box([-1.95, 1.0, 1.35], [0.95, 0.9, 1.15], STEEL, hammer);
  k.box([-1.95, 1.0, 1.96], [0.8, 0.76, 0.1], FIRE, { glow: 0.8, ...hammer });
  k.chunk([1.95, 1.15, 1.2], [0.42, 0.42, 0.36], GOLD);
  for (const [dx, dy] of [[0, 0.42], [-0.38, -0.25], [0.38, -0.25]]) {
    k.tube([[1.95 + dx * 0.5, 1.15 + dy * 0.5, 1.35], [1.95 + dx * 1.5, 1.15 + dy * 1.5, 1.75], [1.95 + dx * 0.4, 1.15 + dy * 0.4, 2.25]], 0.17, 0.008, STEEL);
  }
  return k.build(1.8);
}
