// Room shells for the walkable station: floors, walls with window strips, doorway frames, corridors,
// hull edges, wrecked rooms, the dock hub and the ship's bay. Everything draws into kits, in the
// room's own frame (origin at its centre, +z towards the camera).
import * as THREE from 'three';
import { CORRIDOR_HALF } from './interior.js?v=65cfb4c';
import { mixHex, scaleHex } from './interiorKit.js?v=65cfb4c';
import {
  STEEL, STEEL_D, STEEL_L, PLATE, WHITE, DARK, pylon, antenna, dish, solarBoom,
} from './interiorProps.js?v=65cfb4c';

const { PI } = Math;
const CH = CORRIDOR_HALF;

/** Each edge as a wall frame (wall at local z = -half, room towards +z) and the tangent coordinate u along it. */
export const EDGES = {
  far: { ry: 0, u: (x) => x, out: [0, -1], along: [1, 0] },
  left: { ry: PI / 2, u: (x, z) => -z, out: [-1, 0], along: [0, -1] },
  right: { ry: -PI / 2, u: (x, z) => z, out: [1, 0], along: [0, 1] },
  near: { ry: PI, u: (x) => -x, out: [0, 1], along: [-1, 0] },
};

export function edgeOf(dx, dz) {
  if (Math.abs(dx) >= Math.abs(dz)) return dx > 0 ? 'right' : 'left';
  return dz > 0 ? 'near' : 'far';
}

/** Distance from a room's centre-line offset `lat` until the ray (dx, dz) leaves its square of half-size `half`. */
export function leaveBox(dx, dz, lat, half) {
  const ox = dz * lat;
  const oz = -dx * lat;
  const tx = dx > 1e-6 ? (half - ox) / dx : dx < -1e-6 ? (-half - ox) / dx : Infinity;
  const tz = dz > 1e-6 ? (half - oz) / dz : dz < -1e-6 ? (-half - oz) / dz : Infinity;
  return Math.min(tx, tz);
}

/** The stretches of [lo, hi] left once the gaps `{u, h}` are removed. */
export function spansBetween(gaps, lo, hi, minimum = 0.3) {
  const spans = [];
  let at = lo;
  for (const g of [...gaps].sort((a, b) => a.u - b.u)) {
    const from = g.u - g.h;
    if (from > at) spans.push([at, Math.min(from, hi)]);
    at = Math.max(at, g.u + g.h);
  }
  if (at < hi) spans.push([at, hi]);
  return spans.filter(([a, b]) => b - a >= minimum);
}

const paneColor = (accent) => scaleHex(mixHex(accent, 0x9fd8ff, 0.5), 0.5);

/** A window onto the planet: a frame, dark glass, stars and the planet's disc. */
export function viewport(k, u, y, w, h, accent, z = 0.2, planet = true) {
  k.box('solid', DARK, w + 0.4, h + 0.4, 0.3, u, y, z - 0.05);
  k.quad('glow', 0x070b1c, w, h, u, y, z + 0.12, 0);
  for (let i = 0; i < 7; i++) {
    const sx = Math.sin(i * 12.9 + u) * 0.5 * (w - 0.3);
    const sy = Math.sin(i * 7.7 + 3) * 0.5 * (h - 0.3);
    k.quad('glow', 0xbfd0ff, 0.07, 0.07, u + sx, y + sy, z + 0.14, 0);
  }
  if (planet) {
    const radius = h * 0.62;
    const base = new THREE.Color(accent);
    k.add('glow', new THREE.CircleGeometry(radius, 24), (vx, vy, vz, c) => {
      const t = Math.min(1, Math.max(0, (vx / radius + vy / radius + 1.4) / 2.8));
      c.copy(base).multiplyScalar(0.12 + 0.85 * t);
    }, u + w * 0.18, y - h * 0.22, z + 0.16);
    k.add('holo', new THREE.RingGeometry(radius, radius * 1.1, 24), (vx, vy, vz, c) => c.copy(base).multiplyScalar(0.3), u + w * 0.18, y - h * 0.22, z + 0.17);
  }
  for (let i = 1; i < Math.round(w / 2.2); i++) k.box('solid', STEEL_D, 0.14, h, 0.2, u - w / 2 + (i * w) / Math.round(w / 2.2), y, z + 0.14);
  k.quad('glow', accent, w + 0.2, 0.06, u, y + h / 2 + 0.22, z + 0.1, 0);
}

function wallSegment(k, a, b, h, accent, z) {
  const len = b - a;
  const mid = (a + b) / 2;
  const body = 0x2b3356;
  if (h > 1.6) {
    k.box('solid', body, len, 0.8, 0.4, mid, 0.4, z);
    const panes = Math.max(1, Math.round(len / 2.4));
    const pw = len / panes;
    for (let i = 0; i < panes; i++) {
      k.quad('glow', paneColor(accent), pw - 0.2, h - 1.7, a + pw * (i + 0.5), (h + 0.9) / 2 - 0.05, z + 0.21, 0);
      k.box('solid', STEEL_D, 0.12, h - 0.85, 0.42, a + pw * i, (h + 0.85) / 2 - 0.05, z);
    }
    k.box('solid', STEEL_D, 0.12, h - 0.85, 0.42, b, (h + 0.85) / 2 - 0.05, z);
    k.box('solid', body, len, 0.3, 0.42, mid, h - 0.15, z);
    k.quad('glow', accent, len, 0.06, mid, h - 0.34, z + 0.22, 0);
    k.box('solid', STEEL_L, len, 0.08, 0.54, mid, h + 0.04, z + 0.02);
  } else {
    k.box('solid', body, len, h - 0.1, 0.4, mid, (h - 0.1) / 2, z);
    k.box('solid', STEEL_L, len, 0.1, 0.54, mid, h - 0.05, z + 0.02);
    k.quad('glow', accent, len - 0.3, 0.08, mid, h * 0.62, z + 0.21, 0);
  }
}

/** Walls along one edge (frame already turned to it), leaving gaps for the doorways. */
export function wallRun(k, half, gaps, h, accent) {
  for (const [a, b] of spansBetween(gaps, -half + 0.45, half - 0.45)) wallSegment(k, a, b, h, accent, -half + 0.2);
}

/** A doorway frame in the corridor's frame (local z along the corridor). */
export function doorFrame(k, light, big = false) {
  const w = CH + 0.2;
  const top = big ? 3.0 : 2.5;
  for (const s of [-1, 1]) {
    k.box('solid', STEEL, 0.5, top, 0.7, s * w, top / 2, 0);
  }
  k.box('solid', STEEL, 2 * w + 0.6, 0.38, 0.7, 0, top, 0);
  k.box('glow', light, 2 * w - 0.4, 0.08, 0.74, 0, top - 0.25, 0);
  // A hazard-striped threshold, just inside the room.
  k.quad('hazard', 0xb59a50, 2 * CH, 0.35, 0, 0.012, -0.75);
}

/** The corridor between two rooms, from edge to edge. `frame` is {L, t0, t1}. */
export function corridor(k, frame, usable, both, accent, rng) {
  const { L, t0, t1 } = frame;
  const z0 = -L / 2 + t0;
  const z1 = L / 2 - t1;
  const span = z1 - z0;
  if (span < 0.5) return;
  const mid = (z0 + z1) / 2;
  if (!usable) {
    k.box('solid', STEEL_D, 0.6, 0.3, span, 0, -0.28, mid);
    k.cyl('solid', mixHex(STEEL, DARK, 0.4), 0.17, 0.17, span, 6, 0, 0.1, mid, PI / 2);
    for (let z = z0 + 1; z < z1; z += 2) k.box('glow', 0x4b5f8f, 0.12, 0.08, 0.12, 0, 0.3, z);
    return;
  }
  const line = both ? accent : 0xc88a3a;
  k.quad('floor', mixHex(0x46527f, 0x2a3250, 0.2), 2 * CH, L, 0, -0.05, 0);
  k.box('solid', STEEL_D, 2 * CH + 0.3, 0.5, span, 0, -0.33, mid);
  // Light dashes either side of the walking line.
  for (const s of [-1, 1]) {
    for (let z = z0 + 0.9; z < z1 - 0.5; z += 2.2) k.quad('glow', line, 0.1, 0.9, s * 1.5, -0.035, z);
  }
  for (let z = z0 + 1.6; z < z1 - 0.8; z += 4.6) k.pool(line, 0.22, 2.2, 0, z, 0.02); // above the room floors it runs into at the doorways
  // Low bulkheads with lit tops, posts, pipes and cable runs.
  const pipeA = mixHex(accent, STEEL, 0.55);
  for (const s of [-1, 1]) {
    const x = s * (CH - 0.12);
    k.box('solid', 0x2b3356, 0.28, 0.6, span, x, 0.3, mid);
    k.quad('glow', line, 0.1, span - 0.4, x - s * 0.02, 0.62, mid);
    k.cyl('solid', pipeA, 0.11, 0.11, span, 5, x + s * 0.02, 0.98, mid, PI / 2);
    k.cyl('solid', 0xb86d3c, 0.09, 0.09, span, 5, x + s * 0.02, 1.26, mid, PI / 2);
    for (let z = z0 + 0.9; z < z1 - 0.3; z += 4.2) {
      k.box('solid', STEEL, 0.3, 1.55, 0.3, x, 0.78, z);
      k.box('glow', line, 0.14, 0.12, 0.14, x - s * 0.05, 1.65, z);
      if (rng() < 0.4) k.box('solid', STEEL_L, 0.26, 0.3, 0.4, x - s * 0.2, 0.75, z + 1.0);
    }
  }
}

/** Corner posts of a room. */
export function cornerPylons(k, half, tint, h = 1.9) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      k.push(sx * (half - 0.4), sz * (half - 0.4));
      pylon(k, tint, sz < 0 ? h : h * 0.5);
      k.pop();
    }
  }
}

/** Rim trim along each edge between the doorways, with a lit inner line. */
export function floorRim(k, half, edgeGaps, light, wide = 0.4) {
  for (const [name, edge] of Object.entries(EDGES)) {
    k.push(0, 0, edge.ry);
    for (const [a, b] of spansBetween(edgeGaps[name], -half + 0.2, half - 0.2)) {
      k.quad('solid', mixHex(STEEL, STEEL_D, 0.3), b - a, wide, (a + b) / 2, 0.025, -half + wide / 2 + 0.02);
      k.quad('glow', light, b - a - 0.3, 0.06, (a + b) / 2, 0.05, -half + wide + 0.08);
    }
    k.pop();
  }
}

/** The floor of a square room, in big plates of slightly different shade. */
export function floorPlates(k, half, base, rng, variance = 0.12) {
  const n = Math.round(half / 1.5);
  const size = (half * 2) / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const shade = 1 + (rng() - 0.5) * variance * 2;
      k.quad('floor', scaleHex(base, shade), size - 0.03, size - 0.03, -half + size * (i + 0.5), 0, -half + size * (j + 0.5));
    }
  }
}

/** Slab, underside and greebles of a room's hull. `clear(x, z)` says whether open space is free out there. */
export function hullEdges(k, r, edgeGaps, accent, rng, clear, kind = 'room') {
  const half = r.half;
  const w = half * 2;
  k.box('solid', STEEL_D, w, 0.5, w, 0, -0.27, 0);
  k.box('solid', mixHex(STEEL_D, 0x000000, 0.35), w - 0.9, 0.9, w - 0.9, 0, -0.95, 0);
  let greebles = 0;
  for (const [name, edge] of Object.entries(EDGES)) {
    if (name === 'far') continue; // that face looks away from the camera
    k.push(0, 0, edge.ry);
    for (const [a, b] of spansBetween(edgeGaps[name], -half, half, 0.8)) {
      const len = b - a;
      const mid = (a + b) / 2;
      k.quad('solid', STEEL_L, len - 0.1, 0.16, mid, -0.18, -half - 0.02, 0, PI);
      for (let u = a + 0.8; u < b - 0.3; u += 3.2) {
        k.quad('solid', STEEL, 0.2, 0.5, u, -0.28, -half - 0.03, 0, PI);
        k.quad('glow', accent, 0.12, 0.08, u + 0.25, -0.3, -half - 0.04, 0, PI);
      }
      if (len > 2.6 && greebles < 1 && rng() < 0.8) {
        const u = a + 1 + rng() * (len - 2);
        const pick = Math.floor(rng() * 4);
        const wx = r.x + edge.out[0] * (half + 3) + edge.along[0] * u;
        const wz = r.z + edge.out[1] * (half + 3) + edge.along[1] * u;
        k.push(u, -half - 0.15, PI);
        if (pick === 0) {
          antenna(k, accent, 1.2 + rng() * 1.2);
        } else if (pick === 1) {
          dish(k, accent);
        } else if (pick === 2) {
          // A thruster pod hanging off the side, glowing at the tip.
          k.cyl('solid', STEEL_L, 0.34, 0.2, 0.7, 6, 0, -0.5, 0.25, PI / 2);
          k.cyl('glow', 0x7fd8ff, 0.16, 0.16, 0.06, 6, 0, -0.5, 0.62, PI / 2);
        } else if (clear(wx, wz)) {
          solarBoom(k, 3, accent);
        } else {
          antenna(k, accent, 1.4);
        }
        k.pop();
        greebles++;
      }
    }
    k.pop();
  }
}

/** A weathered room: scorched floor, a hull breach, torn walls, girders and loose wreckage. Returns where the breach is. */
export function wreckRoom(k, fx, r, edgeGaps, rng, alive, accent) {
  const half = r.half;
  const dim = alive ? 1 : 0.55;
  for (let i = 0; i < 4; i++) {
    k.add('solid', new THREE.CircleGeometry(0.7 + rng() * 1.2, 6), alive ? 0x0d0c11 : 0x06070b,
      (rng() - 0.5) * half * 1.6, 0.026 + i * 0.006, (rng() - 0.5) * half * 1.6, -PI / 2, rng() * 6, 0);
  }
  // Glowing cracks.
  for (let i = 0; i < 4; i++) {
    k.quad('glow', scaleHex(0xff6a1f, 0.5 * dim), 0.07, 0.8 + rng() * 1.2, (rng() - 0.5) * half * 1.5, 0.04, (rng() - 0.5) * half * 1.5, -PI / 2, 0, rng() * 3);
  }
  // The breach.
  const cx = (rng() < 0.5 ? -1 : 1) * (half - 2.4 + rng() * 0.6);
  const cz = (rng() < 0.5 ? -1 : 1) * (half - 2.4 + rng() * 0.6);
  k.disc('solid', 0x010207, 1.45, 14, cx, 0.06, cz);
  k.ring('glow', scaleHex(0xff7a2a, dim), 1.35, 1.6, 20, cx, 0.07, cz);
  k.ring('holo', scaleHex(0xff5a1a, 0.5 * dim), 1.6, 2.4, 20, cx, 0.08, cz);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + rng() * 0.3;
    k.push(cx, cz, a);
    k.box('solid', mixHex(STEEL_D, RUST, rng() * 0.5), 0.5 + rng() * 0.3, 0.08, 0.7 + rng() * 0.6, 0, 0.22, 1.6, 0, -0.5 - rng() * 0.4);
    k.pop();
  }
  for (let i = 0; i < 4; i++) k.quad('glow', 0xbfd0ff, 0.07, 0.07, cx + (rng() - 0.5) * 1.8, 0.08, cz + (rng() - 0.5) * 1.8);
  // Sparks and embers around the breach.
  const sparks = alive ? 4 : 2;
  for (let i = 0; i < sparks; i++) {
    const a = rng() * PI * 2;
    fx.sparks[i % 2].octa('glow', i % 2 ? 0xffe9a0 : 0xff9a3a, 0.14, cx + Math.cos(a) * 1.5, 0.3 + rng() * 0.9, cz + Math.sin(a) * 1.5);
  }
  k.pool(0xff5a1a, 0.9 * dim, 3.2, cx, cz);
  // Torn walls and exposed girders.
  for (const [name, edge] of Object.entries(EDGES)) {
    if (name === 'near') continue;
    k.push(0, 0, edge.ry);
    for (const [a, b] of spansBetween(edgeGaps[name], -half + 0.45, half - 0.45)) {
      let u = a;
      while (u < b - 0.4) {
        const len = Math.min(b - u, 0.8 + rng() * 1.6);
        if (rng() < 0.68) {
          const h = 0.35 + rng() * (name === 'far' ? 1.5 : 0.9);
          k.box('solid', mixHex(0x2b3356, 0x151824, 0.2 + (1 - dim) * 0.6), len, h, 0.36, u + len / 2, h / 2, -half + 0.2);
          if (rng() < 0.5) k.box('glow', scaleHex(0xb02a1a, dim), len * 0.6, 0.05, 0.03, u + len / 2, h * 0.55, -half + 0.4);
        }
        if (rng() < 0.45) {
          // A girder leaning out of the break.
          const gh = 1.4 + rng() * 1.6;
          const lean = 0.15 + rng() * 0.45;
          const x = u + len / 2;
          k.push(x, -half + 0.3, 0);
          for (const [bx, bz, bw, bd] of [[0, 0, 0.1, 0.34], [0, -0.17, 0.4, 0.07]]) {
            k.box('solid', mixHex(RUST, 0x2a2a34, rng() * 0.6), bw, gh, bd, bx, gh / 2 * Math.cos(lean), bz + gh / 2 * Math.sin(lean), 0, lean);
          }
          if (alive && rng() < 0.7) fx.sparks[(rng() * 2) | 0].octa('glow', 0xffe9a0, 0.12, x, gh * Math.cos(lean), -half + 0.3 + gh * Math.sin(lean));
          k.pop();
        }
        u += len + 0.3 + rng() * 0.8;
      }
    }
    k.pop();
  }
  // Wreckage drifting over the room and off its edges.
  const count = alive ? 5 : 3;
  for (let i = 0; i < count; i++) {
    const kit = fx.debris[i % 2];
    const x = (rng() - 0.5) * (half * 2 + 6);
    const z = (rng() - 0.5) * (half * 2 + 6);
    const s = 0.3 + rng() * 0.7;
    const y = 1.6 + rng() * 3.2;
    const colour = mixHex(RUST, 0x2a2e42, rng());
    if (rng() < 0.3) kit.rock('solid', colour, s, x, y, z, 1, 0.7, 1.2, rng() * 3, rng() * 3, rng());
    else kit.box('solid', colour, s * 1.6, s * 0.4, s, x, y, z, rng() * 3, rng() * 2, rng());
  }
  const outside = alive ? 2 : 1;
  for (let i = 0; i < outside; i++) {
    const a = rng() * PI * 2;
    const d = half + 1.5 + rng() * 3;
    fx.debris[i % 2].rock('solid', mixHex(0x5a4a3c, 0x2a2e42, rng()), 0.3 + rng() * 0.6, Math.cos(a) * d, -1.5 - rng() * 3, Math.sin(a) * d, 1.3, 0.8, 1, rng() * 3, rng() * 3, 0);
  }
  return { x: cx, z: cz, r: 1.55 };
}

const RUST = 0x7a4b32;

/** The dock: a big central hub. The rotating parts are returned as kits for the caller to animate. */
export function dockHub(k, spin, half, accent) {
  const light = accent;
  // Floor emblem: rings, spokes and arrowheads.
  k.ring('glow', scaleHex(light, 0.8), 4.55, 4.7, 32, 0, 0.03, 0);
  k.ring('glow', scaleHex(light, 0.45), 3.0, 3.1, 28, 0, 0.03, 0);
  k.ring('glow', scaleHex(light, 0.6), 1.5, 1.62, 20, 0, 0.03, 0);
  k.disc('solid', 0x1a2038, 1.45, 16, 0, 0.025, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    k.push(0, 0, a);
    k.box('glow', scaleHex(light, 0.6), 0.1, 0.02, 1.4, 0, 0.035, 3.85);
    k.add('glow', new THREE.CircleGeometry(0.3, 3), light, 0, 0.04, 4.0, -PI / 2, 0, PI / 2);
    k.box('solid', STEEL_D, 0.5, 0.04, 0.5, 0, 0.02, 5.25);
    k.pop();
  }
  k.pool(light, 0.85, 7, 0, 0);
  // The turntable ring and the hologram turn.
  spin.ring.ring('solid', mixHex(STEEL_D, STEEL, 0.4), 3.35, 3.95, 24, 0, 0.1, 0);
  spin.ring.ring('glow', light, 3.35, 3.45, 24, 0, 0.14, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    spin.ring.push(Math.sin(a) * 3.65, Math.cos(a) * 3.65, a);
    // Flush with the deck: it is walked across.
    spin.ring.box('solid', STEEL, 0.9, 0.06, 0.5, 0, 0.12, 0);
    spin.ring.box('glow', light, 0.5, 0.03, 0.1, 0, 0.16, 0);
    spin.ring.pop();
  }
  spin.halo.add('holo', new THREE.TorusGeometry(1.9, 0.05, 3, 28), scaleHex(light, 0.9), 0, 2.7, 0, PI / 2 - 0.35);
  spin.halo.add('holo', new THREE.TorusGeometry(1.5, 0.04, 3, 24), scaleHex(light, 0.6), 0, 2.7, 0, PI / 2 + 0.5, 0.6);
  spin.halo.ball('holo', scaleHex(light, 0.8), 0.9, 0, 2.7, 0, 1, 1, 1, 12);
  spin.halo.ball('glow', mixHex(light, 0x000000, 0.4), 0.55, 0, 2.7, 0, 1, 1, 1, 10);
  k.cyl('solid', STEEL_D, 0.5, 0.65, 0.5, 8, 0, 0.25, 0);
  k.cyl('holo', scaleHex(light, 0.35), 0.3, 0.6, 1.7, 8, 0, 1.4, 0, 0, 0, 0, true);
  // Info pylons in the near corners.
  for (const s of [-1, 1]) {
    k.push(s * (half - 1.2), half - 1.3, 0);
    k.box('solid', STEEL_D, 0.9, 0.9, 0.7, 0, 0.45, 0);
    k.box('solid', DARK, 0.8, 0.5, 0.06, 0, 1.15, 0.2, 0, -0.5);
    k.box('glow', scaleHex(light, 0.7), 0.7, 0.4, 0.03, 0, 1.17, 0.23, 0, -0.5);
    k.pop();
  }
}

/** The ship's bay and the launch deck beyond it. Frame: bay centre. */
export function shipBay(k, lane, half, edgeGaps, accent, rng) {
  // The launch deck carries on past the near edge, where the ship sits.
  const deckLength = 10;
  k.box('solid', STEEL_D, half * 2, 0.5, deckLength, 0, -0.27, half + deckLength / 2 - 0.2);
  k.box('solid', mixHex(STEEL_D, 0x000000, 0.35), half * 2 - 0.9, 0.9, deckLength - 0.5, 0, -0.95, half + deckLength / 2 - 0.4);
  const n = 3;
  const size = (half * 2) / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      k.quad('floor', scaleHex(0x4a5680, 0.94 + rng() * 0.1), size - 0.03, size - 0.03, -half + size * (i + 0.5), 0, half + size * (j + 0.5) - 0.2);
    }
  }
  // Hazard border and the launch lane.
  for (const s of [-1, 1]) {
    k.quad('hazard', 0xb59a50, 0.7, half * 2 + deckLength, s * (half - 0.35), 0.015, (deckLength - 0.4) / 2);
    k.box('solid', STEEL, 0.4, 0.3, deckLength + half * 2, s * (half + 0.1), 0.1, (deckLength - 0.4) / 2);
    k.box('glow', accent, 0.07, 0.07, deckLength + half * 2 - 0.4, s * (half - 0.82), 0.04, (deckLength - 0.4) / 2);
  }
  for (const s of [-1, 1]) k.box('glow', scaleHex(accent, 0.8), 0.12, 0.02, deckLength + half * 1.2, s * 1.2, 0.02, half * 0.7 + deckLength / 2 - 1);
  k.quad('hazard', 0xb59a50, half * 2 - 1.4, 0.7, 0, 0.015, half + deckLength - 0.55);
  // Chevrons that run towards the nose, three phases.
  for (let i = 0; i < 9; i++) {
    const phase = lane[i % 3];
    // Above the landing pad's deck (0.05) and rings (to 0.125), so they never fight with it.
    phase.add('glow', new THREE.CircleGeometry(0.62, 3), accent, 0, 0.14, -half + 1.0 + i * 2.0, -PI / 2, 0, -PI / 2);
  }
  k.pool(accent, 0.6, 7.5, 0, 2);
  // Big viewports onto the planet in the side walls, and wall trim.
  for (const [name, edge] of Object.entries(EDGES)) {
    if (name === 'near') continue;
    k.push(0, 0, edge.ry);
    const spans = spansBetween(edgeGaps[name], -half + 0.45, half - 0.45);
    wallRun(k, half, edgeGaps[name], name === 'far' ? 2.4 : 3.2, accent);
    if (name !== 'far') {
      for (const [a, b] of spans) {
        if (b - a > 4) viewport(k, (a + b) / 2, 1.75, Math.min(5.5, b - a - 1), 1.4, accent, -half + 0.2);
      }
    }
    k.pop();
  }
  // Gantry towers at the far corners.
  for (const s of [-1, 1]) {
    k.push(s * (half + 0.9), -half + 1.5, 0);
    for (const [gx, gz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) k.box('solid', STEEL, 0.14, 4.6, 0.14, gx, 2.3, gz);
    for (let y = 0.6; y < 4.4; y += 1.0) {
      k.box('solid', STEEL_L, 1.0, 0.07, 0.07, 0, y, 0.45);
      k.box('solid', STEEL_L, 1.0, 0.07, 0.07, 0, y, -0.45);
      k.box('solid', STEEL_L, 0.07, 0.07, 1.0, 0.45, y, 0);
      k.box('solid', STEEL_L, 0.07, 0.07, 1.0, -0.45, y, 0);
      k.box('solid', STEEL_D, 1.0, 0.07, 0.07, 0, y + 0.5, 0.45, 0, 0, s * 0.8);
    }
    k.box('solid', STEEL_D, 1.1, 0.2, 1.1, 0, 4.7, 0);
    k.box('glow', accent, 0.5, 0.2, 0.5, 0, 4.95, 0);
    k.octa('glow', 0xff5a3a, 0.14, 0, 5.3, 0, 1.3);
    k.pop();
  }
  // Docking arms reaching in from the apron's sides to clamp the ship.
  for (const s of [-1, 1]) {
    for (const z of [half + 1.6, half + 5.4]) {
      k.push(s * (half - 0.6), z, 0);
      k.box('solid', STEEL_D, 0.9, 0.35, 0.9, 0, 0.18, 0);
      k.box('solid', STEEL, 0.55, 2.0, 0.55, 0, 1.2, 0);
      k.ball('solid', STEEL_L, 0.38, 0, 2.2, 0, 1, 1, 1, 8);
      k.box('solid', STEEL_L, 0.3, 0.3, 1.6, -s * 0.5, 2.3, 0.0, s * 0.5, 0, 0);
      k.box('glow', accent, 0.12, 0.12, 0.3, -s * 1.2, 2.3, 0.2, s * 0.5);
      k.pop();
    }
  }
}
