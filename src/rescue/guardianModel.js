// The prison guardian's body: a squat, heavy robot plodding behind a tall tower shield it holds in front.
// A painted model (combat/painted.js).
import * as THREE from 'three';
import { createPainter } from '../combat/painted.js?v=78152c0';

export function guardianBody() {
  const k = createPainter();
  const STEEL = 0x8e9ab8;
  const DARK = 0x333a52;
  const TRIM = 0xc9d2ea;
  const HAZARD = 0xffa51f;
  const RED = 0xff3326;
  const box = (w, h, d, x, y, z, color, options = {}) =>
    k.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, { flat: true, ...options });
  // Hips, torso, shoulder plates and a low, armoured head with a visor slit.
  box(1.2, 0.5, 0.8, 0, 1.05, -0.15, DARK);
  box(1.6, 1.1, 1.0, 0, 1.85, -0.15, STEEL);
  box(0.9, 0.7, 0.35, 0, 1.95, -0.78, DARK);
  for (const x of [-0.25, 0.25]) box(0.18, 0.45, 0.06, x, 1.95, -0.98, RED, { glow: 0.9 });
  box(0.7, 0.18, 0.7, 0, 2.45, -0.1, DARK);
  box(0.75, 0.5, 0.7, 0, 2.66, 0.02, TRIM);
  box(0.58, 0.13, 0.1, 0, 2.72, 0.38, RED, { glow: 1 });
  for (const side of [-1, 1]) {
    k.ball([side * 0.98, 2.38, -0.1], [0.5, 0.38, 0.5], HAZARD, { flat: true }, 1);
    // Arms bent forward to grip the shield.
    k.tube([[side * 0.95, 2.2, -0.1], [side * 0.9, 1.65, 0.45], [side * 0.55, 1.55, 1.0]], 0.22, 0.16, DARK);
    // Thick stumping legs.
    k.leg([side * 0.45, 1.0, -0.15], [side * 0.58, 0.6, 0.12], [side * 0.55, 0.08, -0.1], 0.28, side > 0 ? Math.PI : 0, DARK, TRIM, STEEL);
    box(0.52, 0.2, 0.78, side * 0.55, 0.1, 0.0, STEEL);
  }
  // The tower shield: a tall slab with hazard bands, a raised rim and a glowing boss.
  box(2.1, 2.5, 0.16, 0, 1.45, 1.15, STEEL);
  for (const y of [0.55, 2.35]) box(1.9, 0.3, 0.06, 0, y, 1.25, HAZARD);
  box(2.25, 0.16, 0.24, 0, 2.72, 1.15, TRIM);
  box(2.25, 0.16, 0.24, 0, 0.18, 1.15, TRIM);
  for (const side of [-1, 1]) box(0.14, 2.6, 0.24, side * 1.1, 1.45, 1.15, TRIM);
  k.add(new THREE.OctahedronGeometry(0.46, 0).scale(1, 1.2, 0.35).translate(0, 1.45, 1.27), DARK, { flat: true });
  k.add(new THREE.OctahedronGeometry(0.28, 0).scale(1, 1.2, 0.6).translate(0, 1.45, 1.36), RED, { glow: 1, flat: true });
  return k.build(1.6);
}
