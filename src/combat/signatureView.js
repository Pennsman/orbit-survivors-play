// Draws what the planets' weapons leave in the world: mines, blades, flying globs, pools and sunbeams.
import * as THREE from 'three';
import { CAPS } from './balance.js?v=e6a436d';
import { GADGET } from './signature.js?v=e6a436d';

export function createSignatureView(game, kit) {
  const { instanced, place, commit, lambert, glow, additive } = kit;
  const color = new THREE.Color();
  const flat = (inner, outer, segments = 32, rings = 3) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);

  const mines = instanced(new THREE.OctahedronGeometry(0.6).scale(1, 0.55, 1), lambert(), CAPS.gadgets);
  const mineLights = instanced(new THREE.IcosahedronGeometry(0.2, 0), glow(), CAPS.gadgets);
  const mineRings = instanced(flat(0.9, 1), additive(0.6), CAPS.gadgets);
  // A ring of blades: the chakram is smooth, the saw is toothed.
  const chakrams = instanced(new THREE.TorusGeometry(1, 0.17, 5, 18).rotateX(Math.PI / 2), glow(), CAPS.gadgets);
  const saws = instanced(new THREE.TorusGeometry(0.8, 0.28, 3, 9).rotateX(Math.PI / 2), glow(), CAPS.gadgets);
  const hubs = instanced(new THREE.BoxGeometry(1.7, 0.1, 0.22), glow(), CAPS.gadgets);
  const globs = instanced(new THREE.IcosahedronGeometry(0.55, 1), glow(), CAPS.gadgets);
  const pools = instanced(flat(0, 1, 32, 5), additive(0.4), CAPS.zones);
  const bubbles = instanced(new THREE.IcosahedronGeometry(0.28, 0), glow({ transparent: true, opacity: 0.8 }), CAPS.zones * 4);
  // Long, and cut into segments so it follows the curved ground.
  const sunGeometry = () => new THREE.BoxGeometry(1, 1, 1, 1, 1, 20).translate(0, 0, 0.5);
  const sunGlow = instanced(sunGeometry(), additive(0.55), 12);
  const sunCore = instanced(sunGeometry(), additive(1), 12);
  const meshes = [mines, mineLights, mineRings, chakrams, saws, hubs, globs, pools, bubbles, sunGlow, sunCore];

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
      for (let i = 0; i < sim.gadgets.count; i++) {
        const g = sim.gadgets.items[i];
        const x = g.x - player.x;
        const z = g.z - player.z;
        if (g.kind === GADGET.MINE) {
          put(mines, 0xc8a060, x, 0.35, z, i, 1);
          put(mineLights, Math.sin(time * 9 + i) > 0 ? 0xff3030 : 0x601010, x, 0.8, z, 0, 1);
          put(mineRings, 0x70401a, x, 0.14, z, 0, g.radius * 0.6);
        } else if (g.kind === GADGET.CHAKRAM) {
          put(chakrams, 0xbfe8ff, x, 1.1, z, 0, g.radius * 0.8);
          put(hubs, 0x6ac8ff, x, 1.1, z, time * 18, g.radius * 0.75);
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
