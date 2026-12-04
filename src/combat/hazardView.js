// Draws the hazard fields from the same clock the simulation uses.
import * as THREE from 'three';
import { HAZARDS, hazardKind, strikeAt } from './hazards.js?v=e6a436d';
import { levelView } from '../levels/views.js?v=e6a436d';

const FIELDS = 6;               // fields drawn at once
const CAP = 480;               // room for about five of each shape per strike
const RANGE = 85;
const GLOBAL_RANGE = 66;       // a hazard that is everywhere is only drawn this far out
const GLOBAL_FIELDS = 40;
const COLORS = {
  meteor: new THREE.Color(0xff7a2a),
  vent: new THREE.Color(0xff5a10),
  frost: new THREE.Color(0x8fe8ff),
  arc: new THREE.Color(0x66ff9c),
};

export function createHazardView(game, kit) {
  const { instanced, place, commit, lambert, glow, additive } = kit;
  const color = new THREE.Color();
  const flat = (inner, outer, segments = 40, rings = 2) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);

  const rings = instanced(flat(0.86, 1), additive(0.95), CAP);
  const discs = instanced(flat(0, 1, 32, 3), additive(0.35), CAP);
  // What stays put between strikes.
  const vents = instanced(new THREE.CylinderGeometry(0.75, 1.15, 0.45, 9, 1, true).translate(0, 0.22, 0), lambert(), CAP);
  const nubs = instanced(new THREE.ConeGeometry(0.3, 0.9, 5).translate(0, 0.45, 0), lambert(), CAP);
  const pads = instanced(new THREE.BoxGeometry(5, 0.12, 5, 3, 1, 3), lambert(), CAP);
  // What appears when one goes off.
  const columns = instanced(new THREE.CylinderGeometry(0.65, 0.95, 1, 10, 4, true).translate(0, 0.5, 0), additive(0.6), CAP);
  const spikes = instanced(new THREE.ConeGeometry(0.42, 1, 5).translate(0, 0.5, 0), glow({ transparent: true, opacity: 0.85 }), CAP);
  const bolts = instanced(new THREE.BoxGeometry(0.12, 1, 0.12).translate(0, 0.5, 0), additive(0.95), CAP);
  const rocks = instanced(new THREE.DodecahedronGeometry(1, 0), glow(), CAP);

  const strike = {};
  const meshes = [rings, discs, vents, nubs, pads, columns, spikes, bolts, rocks];
  const count = new Map();
  let clock = 0;

  /** Places the next instance of `mesh`. */
  function put(mesh, hex, x, y, z, yaw, sx, sy = sx, sz = sx) {
    const n = count.get(mesh) ?? 0;
    if (n >= mesh.instanceMatrix.count) return;
    place(mesh, n, x, y, z, yaw, sx, sy, sz);
    mesh.setColorAt(n, hex);
    count.set(mesh, n + 1);
  }
  const tint = (base, amount) => color.copy(base).multiplyScalar(amount);
  const STONE = new THREE.Color(0x3a2a28);
  const METAL = new THREE.Color(0x4c5560);

  /** The shapes a planet's own hazard art is drawn with. Colours are hex numbers. */
  const hue = new THREE.Color();
  const art = {
    ring: (hex, x, y, z, r) => put(rings, hue.setHex(hex), x, y, z, 0, r),
    disc: (hex, x, y, z, r) => put(discs, hue.setHex(hex), x, y, z, 0, r),
    column: (hex, x, z, r, height, y = 0, yaw = 0) => put(columns, hue.setHex(hex), x, y, z, yaw, r, height, r),
    spike: (hex, x, z, width, height, y = 0, yaw = 0) => put(spikes, hue.setHex(hex), x, y, z, yaw, width, height, width),
    bolt: (hex, x, z, height, y = 0, yaw = 0, width = 1) => put(bolts, hue.setHex(hex), x, y, z, yaw, width, height, width),
    rock: (hex, x, y, z, size, yaw = 0) => put(rocks, hue.setHex(hex), x, y, z, yaw, size),
    mound: (hex, x, z, r, yaw = 0) => put(vents, hue.setHex(hex), x, 0, z, yaw, r),
    nub: (hex, x, z, size, yaw = 0) => put(nubs, hue.setHex(hex), x, 0, z, yaw, size),
    tile: (hex, x, z, size = 1) => put(pads, hue.setHex(hex), x, 0.06, z, 0, size),
  };
  const own = { x: 0, z: 0, radius: 0, stage: 'idle', progress: 0, clock: 0, index: 0 };

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
    },
    draw(sim, dt) {
      clock += dt;
      count.clear();
      const { player, planet } = game;
      const kind = hazardKind(planet);
      const spec = HAZARDS[kind];
      const custom = levelView(planet.id)?.hazard;
      const base = COLORS[kind] ?? new THREE.Color(custom?.color ?? 0xff5a40);
      const everywhere = !!spec.global;
      const near = sim.hazards.near(player.x, player.z, everywhere ? GLOBAL_RANGE : RANGE)
        .map((f) => ({ f, d: Math.hypot(f.x - player.x, f.z - player.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, everywhere ? GLOBAL_FIELDS : FIELDS);
      for (const { f } of near) {
        const fx = f.x - player.x;
        const fz = f.z - player.z;
        for (let k = 0; k < spec.count; k++) {
          strikeAt(f, kind, k, sim.hazards.time, strike);
          const x = strike.x - player.x;
          const z = strike.z - player.z;
          const r = strike.radius;
          const warn = strike.stage === 'warn';
          const active = strike.stage === 'active';
          if (custom?.draw) {
            Object.assign(own, { x, z, radius: r, stage: strike.stage, progress: strike.progress, clock, index: k });
            custom.draw(art, own);
          }
          if (kind === 'vent') {
            put(vents, STONE, x, 0, z, k, r * 0.62);
            put(discs, tint(base, warn ? 0.6 + strike.progress : 0.45), x, 0.42, z, 0, r * 0.45);
          } else if (kind === 'frost') {
            for (let i = 0; i < 3; i++) put(nubs, color.set(0x7fc8e0), x + Math.cos(i * 2.1 + k) * r * 0.5, 0, z + Math.sin(i * 2.1 + k) * r * 0.5, i, 0.8);
          } else if (kind === 'arc') {
            put(pads, active ? tint(base, 1.1) : METAL, x, 0.06, z, 0, 1);
          }
          if (warn) {
            const blink = 0.7 + 0.3 * Math.sin(clock * 28 * strike.progress);
            put(rings, tint(base, blink), x, 0.2, z, 0, r);
            put(discs, tint(base, 0.3 + strike.progress * 0.7), x, 0.16, z, 0, r * strike.progress);
            if (kind === 'meteor') {
              const fall = (1 - strike.progress) * 30;
              put(rocks, color.set(0xffa04a), x + fall * 0.35, 0.8 + fall, z - fall * 0.2, clock * 6, r * 0.34);
              put(columns, tint(base, 0.55), x + fall * 0.35, 0.8 + fall, z - fall * 0.2, 0, r * 0.28, 5, r * 0.28);
            }
          }
          if (!active) continue;
          const swell = Math.sin(Math.min(1, strike.progress) * Math.PI);
          put(rings, base, x, 0.22, z, 0, r * (1 + strike.progress * 0.15));
          put(discs, tint(base, 0.6 + swell), x, 0.18, z, 0, r);
          if (kind === 'vent') {
            const height = 7 * (0.4 + swell * 0.6) + Math.sin(clock * 30 + k) * 0.5;
            put(columns, base, x, 0, z, clock * 3, r * 0.7, height, r * 0.7);
            put(columns, color.set(0xffd060), x, 0, z, -clock * 4, r * 0.35, height * 1.25, r * 0.35);
          } else if (kind === 'frost') {
            for (let i = 0; i < 5; i++) {
              const a = i * 1.26 + k;
              const out = i ? r * 0.6 : 0;
              put(spikes, tint(base, 1), x + Math.cos(a) * out, 0, z + Math.sin(a) * out, a, 1.4, (i ? 2.4 : 3.8) * (0.4 + swell), 1.4);
            }
          } else if (kind === 'arc') {
            for (let i = 0; i < 5; i++) {
              const jitter = Math.floor(clock * 18) * 7 + i * 13 + k;
              put(bolts, base, x + Math.sin(jitter * 1.7) * 2.2, 0, z + Math.cos(jitter * 2.3) * 2.2, jitter, 1, 0.8 + Math.abs(Math.sin(jitter)) * 3, 1);
            }
          }
        }
      }
      for (const mesh of meshes) commit(mesh, count.get(mesh) ?? 0);
    },
  };
}
