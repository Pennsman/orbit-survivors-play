// Draws the expansion weapons and drones. The sim describes shapes through `paint`; this turns them into instances.
import * as THREE from 'three';
import { MODELS } from './weaponModels.js?v=e6a436d';

export function createExpansionView(game, kit) {
  const { instanced, place, commit, lambert, glow, additive } = kit;
  const color = new THREE.Color();
  const flat = (inner, outer, segments = 32) => new THREE.RingGeometry(inner, outer, segments, 1).rotateX(-Math.PI / 2);

  const orbs = instanced(new THREE.IcosahedronGeometry(1, 1), glow(), 700);
  // Every orb wears a soft additive halo, so projectiles and satellites glow instead of reading as beads.
  const halos = instanced(new THREE.IcosahedronGeometry(1, 1), additive(0.32), 700);
  // A streak behind each travelling shot.
  const streaks = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5), additive(0.6), 400);
  const rings = instanced(flat(0.9, 1, 40), additive(0.8), 300);
  const discs = instanced(flat(0, 1, 32), additive(0.5), 240);
  // A unit box from z = 0 to z = 1, stretched between two points.
  const lines = instanced(new THREE.BoxGeometry(1, 1, 1, 1, 1, 8).translate(0, 0, 0.5), additive(1), 300);
  // Beams get a wide soft sheath and a white-hot core.
  const sheaths = instanced(new THREE.BoxGeometry(1, 1, 1, 1, 1, 8).translate(0, 0, 0.5), additive(0.35), 300);
  const cores = instanced(new THREE.BoxGeometry(1, 1, 1, 1, 1, 8).translate(0, 0, 0.5), additive(1), 300);
  const pillars = instanced(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0), additive(0.6), 40);
  const blades = instanced(new THREE.BoxGeometry(1, 1, 1), glow(), 160);
  // Afterimages trailing spinning blades.
  const ghosts = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.5), 320);
  const boxes = instanced(new THREE.BoxGeometry(1, 1, 1), lambert(), 240);
  const meshes = [orbs, halos, streaks, rings, discs, lines, sheaths, cores, pillars, blades, ghosts, boxes];
  const WHITE = new THREE.Color(0xffffff);
  const counts = new Map();

  // Detailed models, built the first time each is drawn: a lit body, bright lights and an additive haze.
  const models = new Map();
  function modelFor(name) {
    let layers = models.get(name);
    if (layers) return layers;
    const def = MODELS[name]();
    const solid = lambert();
    solid.vertexColors = true;
    layers = [
      def.body && instanced(def.body, solid, def.cap),
      def.lights && instanced(def.lights, glow({ vertexColors: true }), def.cap),
      def.haze && instanced(def.haze, Object.assign(additive(0.45), { vertexColors: true }), def.cap),
    ];
    for (const mesh of layers) if (mesh) meshes.push(mesh);
    models.set(name, layers);
    return layers;
  }
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const size = new THREE.Vector3();
  const LAYER_GLOW = [1, 1.35, 1];
  let ox = 0;
  let oz = 0;

  function put(mesh, hex, a, x, y, z, yaw, sx, sy = sx, sz = sx) {
    const n = counts.get(mesh) ?? 0;
    if (n >= mesh.instanceMatrix.count || !(sx > 0) || !(sy > 0) || !(sz > 0)) return;
    place(mesh, n, x - ox, y, z - oz, yaw, sx, sy, sz);
    color.setHex(hex);
    if (a !== 1) color.multiplyScalar(Math.max(0, Math.min(1, a)));
    mesh.setColorAt(n, color);
    counts.set(mesh, n + 1);
  }

  /** Like put, but the colour is lightened toward white by `lift` (0..1) and scaled by `a`. */
  function putLit(mesh, hex, a, lift, x, y, z, yaw, sx, sy = sx, sz = sx) {
    const n = counts.get(mesh) ?? 0;
    if (n >= mesh.instanceMatrix.count || !(sx > 0) || !(sy > 0) || !(sz > 0)) return;
    place(mesh, n, x - ox, y, z - oz, yaw, sx, sy, sz);
    color.setHex(hex).lerp(WHITE, lift).multiplyScalar(Math.max(0, a));
    mesh.setColorAt(n, color);
    counts.set(mesh, n + 1);
  }

  let clock = 0;
  const draw = {
    /**
     * A model from weaponModels.js. `glow` brightens its lights and haze (0 hides them); `pitch` and `roll`
     * tilt it (tumbling junk, banking drones); `stretch` is an optional [x, y, z] scale on top of `s`.
     */
    model(name, x, z, y, yaw, s = 1, glow = 1, pitch = 0, roll = 0, stretch = null) {
      if (!(s > 0)) return;
      const layers = modelFor(name);
      at.set(x - ox, y, z - oz);
      turn.setFromEuler(angles.set(pitch, yaw, roll));
      size.set(s, s, s);
      if (stretch) size.set(s * stretch[0], s * stretch[1], s * stretch[2]);
      matrix.compose(at, turn, size);
      for (let k = 0; k < 3; k++) {
        const mesh = layers[k];
        if (!mesh || (k > 0 && glow <= 0)) continue;
        const n = counts.get(mesh) ?? 0;
        if (n >= mesh.instanceMatrix.count) continue;
        mesh.setMatrixAt(n, matrix);
        mesh.setColorAt(n, color.setScalar(k === 0 ? 1 : glow * LAYER_GLOW[k]));
        counts.set(mesh, n + 1);
      }
    },
    orb(x, z, y, size, hex) {
      put(orbs, hex, 1, x, y, z, 0, size);
      // Dark orbs (void things) would vanish in an additive halo; they keep their plain look.
      if (((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255) > 150) {
        putLit(halos, hex, 0.9, 0, x, y, z, 0, size * (1.9 + 0.15 * Math.sin(clock * 9 + x)));
      }
    },
    /** A travelling orb with a trail behind it, along (vx, vz). */
    streak(x, z, y, vx, vz, size, hex) {
      draw.orb(x, z, y, size, hex);
      const speed = Math.hypot(vx, vz);
      if (speed > 0.5) putLit(streaks, hex, 0.8, 0.15, x, y, z, Math.atan2(vx, vz), size * 1.3, size * 1.3, Math.min(4, 0.6 + speed * 0.09) * (0.6 + size));
    },
    ring: (x, z, r, hex, a = 1) => put(rings, hex, a, x, 0.16, z, 0, r, 1, r),
    disc: (x, z, r, hex, a = 1) => put(discs, hex, a, x, 0.12, z, 0, r, 1, r),
    line(x1, z1, x2, z2, width, hex, y = 1) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      if (length < 0.01) return;
      const yaw = Math.atan2(dx, dz);
      const shimmer = 0.85 + 0.15 * Math.sin(clock * 40 + x1 * 3);
      put(lines, hex, 1, x1, y, z1, yaw, width, width, length);
      if (width < 0.1) return; // health bars and other thin marks stay plain
      putLit(sheaths, hex, shimmer, 0, x1, y, z1, yaw, width * 3.2, width * 2.2, length);
      putLit(cores, hex, shimmer, 0.75, x1, y, z1, yaw, width * 0.35, width * 0.35, length);
    },
    pillar: (x, z, r, h, hex, a = 1) => put(pillars, hex, a, x, 0, z, 0, r, h, r),
    blade: (x, z, y, length, width, yaw, hex) => put(blades, hex, 1, x, y, z, yaw, width, 0.12, length),
    /** A faint copy of a blade, for motion trails; `a` is its brightness. */
    ghost: (x, z, y, length, width, yaw, hex, a) => putLit(ghosts, hex, a, 0.2, x, y, z, yaw, width * 1.4, 0.1, length),
    box: (x, z, y, sx, sy, sz, yaw, hex) => put(boxes, hex, 1, x, y, z, yaw, sx, sy, sz),
  };

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
    },
    draw(sim, time) {
      clock = time;
      counts.clear();
      ox = game.player.x;
      oz = game.player.z;
      sim.expansion?.paint(draw, time);
      for (const mesh of meshes) commit(mesh, counts.get(mesh) ?? 0);
    },
  };
}
