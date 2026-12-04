// The prison guardian's body: a squat, heavy robot plodding behind a tall tower shield it holds in front.
// One geometry, shaded per part, in the creature style (combat/creatures.js).
import * as THREE from 'three';
import { createBuilder } from '../combat/creatures.js?v=e2234b1';

export function guardianBody() {
  const k = createBuilder();
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // Hips, torso, shoulder plates and a low, armoured head with a visor slit.
  k.add(box(1.2, 0.5, 0.8, 0, 1.05, -0.15), 0.6);
  k.add(box(1.6, 1.1, 1.0, 0, 1.85, -0.15), 1);
  k.add(box(0.7, 0.18, 0.7, 0, 2.45, -0.1), 0.75);
  k.add(box(0.75, 0.5, 0.7, 0, 2.62, 0.02), 0.9);
  k.add(box(0.55, 0.1, 0.1, 0, 2.66, 0.38), 1.6);
  for (const side of [-1, 1]) {
    k.add(new THREE.IcosahedronGeometry(0.45, 0).scale(1, 0.7, 1).translate(side * 0.95, 2.35, -0.1), 0.8);
    // Arms bent forward to grip the shield.
    k.bone([side * 0.95, 2.2, -0.1], [side * 0.85, 1.7, 0.55], 0.2, 0.17, 0.7);
    k.bone([side * 0.85, 1.7, 0.55], [side * 0.55, 1.55, 1.0], 0.17, 0.15, 0.65);
    // Thick stumping legs.
    k.leg([side * 0.45, 1.0, -0.15], [side * 0.55, 0.6, 0.1], [side * 0.55, 0.05, -0.1], 0.28, side > 0 ? Math.PI : 0, 0.5);
    k.add(box(0.5, 0.18, 0.75, side * 0.55, 0.09, 0.0), 0.45);
  }
  // The tower shield: a tall slab with a raised rim and a bright boss.
  k.add(box(2.1, 2.5, 0.16, 0, 1.45, 1.15), 1.25);
  k.add(box(2.25, 0.16, 0.22, 0, 2.72, 1.15), 0.85);
  k.add(box(2.25, 0.16, 0.22, 0, 0.18, 1.15), 0.85);
  for (const side of [-1, 1]) k.add(box(0.14, 2.6, 0.22, side * 1.1, 1.45, 1.15), 0.85);
  k.add(new THREE.OctahedronGeometry(0.32, 0).scale(1, 1, 0.5).translate(0, 1.55, 1.27), 1.8);
  return k.build();
}
