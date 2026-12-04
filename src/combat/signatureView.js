// Draws what the planets' weapons leave in the world: mines, blades, flying globs, pools and sunbeams.
import * as THREE from 'three';
import { CAPS } from './balance.js?v=e2234b1';
import { GADGET } from './signature.js?v=e2234b1';

export function createSignatureView(game, kit) {
  const { instanced, place, commit, lambert, glow, additive } = kit;
  const color = new THREE.Color();
  const flat = (inner, outer, segments = 32, rings = 3) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);

  const mines = instanced(new THREE.OctahedronGeometry(0.6).scale(1, 0.55, 1), lambert(), CAPS.gadgets);
  const mineLights = instanced(new THREE.IcosahedronGeometry(0.2, 0), glow(), CAPS.gadgets);
  const mineRings = instanced(flat(0.9, 1), additive(0.6), CAPS.gadgets);
  // The chakram: a glass throwing ring with six hooked blades, a bright inner rim, and fading afterimages.
  const chakramBlade = (() => {
    const shape = new THREE.Shape();
    const TEETH = 6;
    for (let i = 0; i < TEETH; i++) {
      const a = (i / TEETH) * Math.PI * 2;
      const point = (r, da) => [Math.cos(a + da) * r, Math.sin(a + da) * r];
      if (i === 0) shape.moveTo(...point(0.82, 0));
      else shape.lineTo(...point(0.82, 0));
      shape.lineTo(...point(1.42, 0.2));   // the hooked tip
      shape.lineTo(...point(1.02, 0.42));
      shape.lineTo(...point(0.9, (Math.PI * 2) / TEETH - 0.05));
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.52, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 10 })
      .translate(0, 0, -0.035).rotateX(-Math.PI / 2);
  })();
  const chakrams = instanced(chakramBlade, glow({ transparent: true, opacity: 0.85, depthWrite: false }), CAPS.gadgets);
  const chakramRims = instanced(new THREE.TorusGeometry(0.62, 0.06, 4, 24).rotateX(Math.PI / 2), glow(), CAPS.gadgets);
  const chakramGhosts = instanced(chakramBlade, additive(0.4), CAPS.gadgets * 3);
  const saws = instanced(new THREE.TorusGeometry(0.8, 0.28, 3, 9).rotateX(Math.PI / 2), glow(), CAPS.gadgets);
  const hubs = instanced(new THREE.BoxGeometry(1.7, 0.1, 0.22), glow(), CAPS.gadgets);
  const globs = instanced(new THREE.IcosahedronGeometry(0.55, 1), glow(), CAPS.gadgets);
  const pools = instanced(flat(0, 1, 32, 5), additive(0.4), CAPS.zones);
  const bubbles = instanced(new THREE.IcosahedronGeometry(0.28, 0), glow({ transparent: true, opacity: 0.8 }), CAPS.zones * 4);
  // Long, and cut into segments so it follows the curved ground.
  const sunGeometry = () => new THREE.BoxGeometry(1, 1, 1, 1, 1, 20).translate(0, 0, 0.5);
  const sunGlow = instanced(sunGeometry(), additive(0.55), 12);
  const sunCore = instanced(sunGeometry(), additive(1), 12);
  const meshes = [mines, mineLights, mineRings, chakrams, chakramRims, chakramGhosts, saws, hubs, globs, pools, bubbles, sunGlow, sunCore];

  const counts = new Map();
  let time = 0;

  function put(mesh, hex, x, y, z, yaw, sx, sy = sx, sz = sx) {
    const n = counts.get(mesh) ?? 0;
    if (n >= mesh.instanceMatrix.count) return;
    place(mesh, n, x, y, z, yaw, sx, sy, sz);
    mesh.setColorAt(n, color.setHex(hex));
    counts.set(mesh, n + 1);
  }

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
    },
    draw(sim, dt) {
      time += dt;
      counts.clear();
      const { player } = game;
      const muzzle = game.muzzle ?? { ready: false };
      for (let i = 0; i < sim.gadgets.count; i++) {
        const g = sim.gadgets.items[i];
        let x = g.x - player.x;
        let z = g.z - player.z;
        // Thrown from the gun: start at its muzzle and slide onto the true path.
        const thrown = g.kind === GADGET.CHAKRAM || g.kind === GADGET.SAW || g.kind === GADGET.GLOB;
        if (thrown && muzzle.ready && g.age < 0.12) {
          const k = g.age / 0.12;
          const grown = k * k * (3 - 2 * k);
          x = muzzle.x + (x - muzzle.x) * grown;
          z = muzzle.z + (z - muzzle.z) * grown;
        }
        if (g.kind === GADGET.MINE) {
          put(mines, 0xc8a060, x, 0.35, z, i, 1);
          put(mineLights, Math.sin(time * 9 + i) > 0 ? 0xff3030 : 0x601010, x, 0.8, z, 0, 1);
          put(mineRings, 0x70401a, x, 0.14, z, 0, g.radius * 0.6);
        } else if (g.kind === GADGET.CHAKRAM) {
          const spin = time * 16 + i;
          const size = g.radius * 0.7;
          put(chakrams, 0xcff0ff, x, 1.1, z, spin, size);
          put(chakramRims, 0x8ad8ff, x, 1.1, z, 0, size);
          // Afterimages trail behind, each a step back in its spin.
          const speed = Math.hypot(g.vx, g.vz) || 1;
          for (let k = 1; k <= 3; k++) {
            const back = k * 0.5;
            put(chakramGhosts, k === 1 ? 0x5ab8ff : k === 2 ? 0x2a78d0 : 0x143c80,
              x - (g.vx / speed) * back, 1.1, z - (g.vz / speed) * back, spin - k * 0.35, size * (1 - k * 0.06));
          }
        } else if (g.kind === GADGET.SAW) {
          put(saws, 0xd8dde8, x, 1.0, z, time * 22 + i, g.radius);
          put(hubs, 0xff8a3a, x, 1.0, z, -time * 22, g.radius * 0.8);
        } else if (g.kind === GADGET.GLOB) {
          const t = Math.min(1, g.age / g.life);
          put(globs, 0x9aff3a, x, 1 + Math.sin(t * Math.PI) * 5, z, time * 8, 1);
        } else {
          const yaw = Math.atan2(Math.cos(g.angle), Math.sin(g.angle));
          const fade = Math.min(1, (g.life - g.age) * 4, g.age * 6);
          put(sunGlow, 0xff8a1a, x, 1.1, z, yaw, g.radius * 2.4 * fade, g.radius * fade, g.range);
          put(sunCore, 0xfff4c0, x, 1.1, z, yaw, g.radius * 0.7 * fade, g.radius * 0.35 * fade, g.range);
        }
      }
      for (let i = 0; i < sim.zones.count; i++) {
        const zone = sim.zones.items[i];
        const x = zone.x - player.x;
        const z = zone.z - player.z;
        const fade = Math.min(1, zone.life * 2, (zone.max - zone.life) * 5);
        put(pools, 0x4aa018, x, 0.13, z, 0, zone.radius * fade);
        for (let k = 0; k < 4; k++) {
          const a = k * 1.9 + i;
          const rise = (time * 1.3 + k * 0.27) % 1;
          put(bubbles, 0xb8ff5a, x + Math.cos(a) * zone.radius * 0.6, rise * 1.1, z + Math.sin(a) * zone.radius * 0.6, a, (1 - rise) * fade);
        }
      }
      for (const mesh of meshes) commit(mesh, counts.get(mesh) ?? 0);
    },
  };
}
