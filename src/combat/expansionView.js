// Draws the expansion weapons and drones. The sim describes shapes through `paint`; this turns them into instances.
import * as THREE from 'three';
import { MODELS } from './weaponModels.js?v=e2234b1';

/** The painted lens flare: a soft round glow, a long thin horizontal streak, four fine spikes and a faint ring. */
function flareTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  const c = S / 2;
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.42);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  glow.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, S, S);
  /** A spike through the centre at `angle`, `reach` (0..1 of the half-width) long and `thick` px wide. */
  const spike = (angle, reach, thick, alpha) => {
    g.save();
    g.translate(c, c);
    g.rotate(angle);
    const fade = g.createLinearGradient(-c * reach, 0, c * reach, 0);
    fade.addColorStop(0, 'rgba(255,255,255,0)');
    fade.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(-c * reach, 0);
    g.quadraticCurveTo(0, -thick, c * reach, 0);
    g.quadraticCurveTo(0, thick, -c * reach, 0);
    g.fill();
    g.restore();
  };
  spike(0, 1, 7, 0.95);              // the anamorphic streak
  spike(Math.PI / 2, 0.62, 5, 0.7);
  spike(Math.PI / 4, 0.4, 3, 0.45);
  spike(-Math.PI / 4, 0.4, 3, 0.45);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, c * 0.3, 0, Math.PI * 2);
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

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
  // Lens flares: camera-facing quads with a painted star (soft glow, long horizontal streak, four spikes, a ring).
  const flareMaterial = additive(1);
  flareMaterial.map = flareTexture();
  const flares = instanced(new THREE.PlaneGeometry(1, 1), flareMaterial, 60);
  const meshes = [orbs, halos, streaks, rings, discs, lines, sheaths, cores, pillars, blades, ghosts, boxes, flares];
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
  const roll = new THREE.Quaternion();
  const forward = new THREE.Vector3(0, 0, 1);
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
    /**
     * A little star: a white-hot core inside layered halos of `hex`, crowned with a lens flare.
     * `heat` (0..1+) brightens and widens the flare as it builds to going nova.
     */
    star(x, z, y, size, hex, heat = 0.5) {
      const pulse = 1 + 0.08 * Math.sin(clock * 31 + x * 2);
      putLit(orbs, 0xffffff, 1, 1, x, y, z, 0, size * 0.55 * pulse);
      putLit(halos, hex, 1, 0.6, x, y, z, 0, size * 0.95 * pulse);
      putLit(halos, hex, 0.55 + heat * 0.3, 0, x, y, z, 0, size * (1.7 + heat * 0.6));
      putLit(halos, 0xff9a3a, 0.25 + heat * 0.2, 0, x, y, z, 0, size * (2.6 + heat * 1.2));
      draw.flare(x, z, y, size * (5 + heat * 7), hex, 0.75 + heat * 0.5, clock * 0.4 + x * 0.1);
    },
    /** A camera-facing lens flare of `width`, brightness `a`, rolled by `spin`. */
    flare(x, z, y, width, hex, a = 1, spin = 0) {
      const n = counts.get(flares) ?? 0;
      if (n >= flares.instanceMatrix.count || !(width > 0)) return;
      at.set(x - ox, y, z - oz);
      turn.copy(game.camera.quaternion).multiply(roll.setFromAxisAngle(forward, spin * 0.15));
      matrix.compose(at, turn, size.set(width, width, 1));
      flares.setMatrixAt(n, matrix);
      flares.setColorAt(n, color.setHex(hex).lerp(WHITE, 0.45).multiplyScalar(Math.max(0, a)));
      counts.set(flares, n + 1);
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
