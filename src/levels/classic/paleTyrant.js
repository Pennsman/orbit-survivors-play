// The Crater Tyrant: a knuckle-walking moon beast in rock armour, its back grown over with cyan crystal.
// Built at roughly the ordinary boss's size before the boss view scales it up.
import * as THREE from 'three';
import { createPainter, sway } from '../../combat/painted.js?v=65cfb4c';

const HIDE = 0x9c3358;
const BELLY = 0x44162c;
const ROCK = 0x7a6c9c;
const ROCK_LIGHT = 0xb9aedb;
const ROCK_DARK = 0x3b3154;
const IVORY = 0xf6e7c4;
const CRYSTAL = 0x3fe0ff;

export function craterTyrant() {
  const k = createPainter();
  const rock = (at, radii, turn = 0) => {
    const [rx, ry, rz] = radii;
    k.add(new THREE.DodecahedronGeometry(1, 0).rotateY(turn).scale(rx, ry, rz).translate(...at),
      (p) => (p.y > at[1] + ry * 0.45 ? ROCK_LIGHT : p.y < at[1] - ry * 0.3 ? ROCK_DARK : ROCK), { flat: true });
  };
  const crystal = (base, tip, r) => {
    k.spike(base, tip, r, CRYSTAL, { glow: 0.75, flat: true }, 5);
    k.spike(base, base.map((v, i) => v + (tip[i] - v) * 0.45), r * 1.45, ROCK_DARK, { flat: true }, 5);
  };

  // A great hunched chest, high at the shoulders and narrow at the hips.
  k.ball([0, 1.55, -0.1], [1.05, 0.95, 0.95], HIDE);
  k.ball([0, 1.05, -0.75], [0.66, 0.58, 0.66], BELLY);
  rock([0, 2.3, -0.45], [0.95, 0.5, 0.8], 0.3);
  rock([0, 1.75, -1.02], [0.7, 0.42, 0.5], 1.1);
  // The crystal ridge.
  crystal([0, 2.55, -0.45], [0, 3.95, -1.1], 0.28);
  crystal([0.45, 2.45, -0.55], [1.05, 3.35, -1.2], 0.2);
  crystal([-0.45, 2.45, -0.55], [-1.05, 3.35, -1.2], 0.2);
  crystal([0, 2.1, -1.2], [0, 2.75, -2.05], 0.19);
  k.seam([0, 1.55, 0.35], 1.0, 0.9, 0.035, CRYSTAL);

  // Head slung low and forward, with an underbite full of teeth and four eyes.
  k.ball([0, 1.62, 0.78], [0.62, 0.52, 0.52], HIDE);
  rock([0, 2.08, 0.82], [0.66, 0.26, 0.42], 0.5);
  k.ball([0, 1.18, 1.02], [0.6, 0.24, 0.42], BELLY);
  k.ball([0, 1.3, 1.22], [0.42, 0.09, 0.14], 0xff5a2a, { glow: 0.9 }, 1);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.15;
    const z = 1.4 - Math.abs(i) * 0.05;
    const big = Math.abs(i) === 3;
    k.spike([x, 1.18, z], [x * (big ? 1.25 : 1), big ? 1.72 : 1.42, z + 0.08], big ? 0.11 : 0.065, IVORY, { flat: true });
    if (!big) k.spike([x, 1.46, z - 0.04], [x, 1.3, z + 0.04], 0.05, IVORY, { flat: true });
  }
  for (const side of [-1, 1]) {
    k.eye([side * 0.27, 1.82, 1.2], 0.13, 0xffd12a, ROCK_DARK);
    k.ball([side * 0.52, 1.62, 1.1], 0.08, 0xffd12a, { glow: 1 }, 1);
    // Curling horns.
    k.tube([[side * 0.45, 2.1, 0.8], [side * 1.0, 2.5, 0.75], [side * 1.2, 2.55, 1.25], [side * 0.9, 2.3, 1.65]], 0.22, 0.008,
      (p) => (p.z > 1.2 ? IVORY : 0xb89a72));

    // Shoulder boulders and knuckle-walking arms with huge fists.
    rock([side * 1.12, 2.2, 0.0], [0.62, 0.5, 0.62], side * 0.6);
    crystal([side * 1.25, 2.55, -0.05], [side * 1.85, 3.15, -0.35], 0.15);
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 1.1, 1.95, 0.15], [side * 1.78, 1.35, 0.4], [side * 1.6, 0.42, 1.0], 0.4, phase, HIDE, ROCK, HIDE);
    const fist = { limb: () => [0.85, phase, 0] };
    k.add(new THREE.DodecahedronGeometry(0.52, 0).scale(1, 0.85, 1.05).translate(side * 1.6, 0.46, 1.08), (p) => (p.y > 0.6 ? ROCK_LIGHT : ROCK), { ...fist, flat: true });
    for (let claw = -1; claw <= 1; claw++) {
      k.spike([side * 1.6 + claw * 0.24, 0.35, 1.45], [side * 1.6 + claw * 0.32, 0.04, 1.95], 0.11, IVORY, { ...fist, flat: true });
    }
    k.leg([side * 0.5, 1.05, -0.75], [side * 1.02, 0.85, -0.55], [side * 0.92, 0.04, -0.85], 0.3, side > 0 ? 0 : Math.PI, BELLY, HIDE, IVORY);
  }
  k.tube([[0, 0.95, -1.3], [0, 0.6, -1.85], [0, 0.85, -2.35]], 0.24, 0.02, HIDE, { limb: sway(0.7) });
  crystal([0, 0.85, -2.3], [0, 1.3, -2.75], 0.16);
  return k.build(1.5);
}
