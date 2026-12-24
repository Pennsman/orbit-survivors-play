// The walkable station: one room per node, joined by corridors along the station's links. Pure.
import { DOCK_ID, getStation } from './station.js?v=65cfb4c';

export const SPACING = 14;      // world units per step of a node's `at` coordinates
export const ROOM_HALF = 4.5;   // rooms are squares
export const DOCK_HALF = 6;
export const CORRIDOR_HALF = 2.2;
export const WALKER_RADIUS = 0.8;
export const SHIP_ID = 'ship';  // the docked ship's bay: stand here to leave
export const LOUNGE_ID = 'lounge'; // off the docking port: the characters not in use hang out here
export const LOUNGE_HALF = 6;

/** Spots for the lounge beside the dock, nearest first; the first that fits the station's own rooms is used. */
const LOUNGE_SPOTS = [
  [-1, 0], [1, 0], [-1, 0.55], [1, 0.55], [-1, -0.6], [1, -0.6], [-1.6, 0], [1.6, 0], [-1.6, 0.6], [1.6, 0.6],
];

/** True if a room at (x, z) of `half`, joined to the dock, clashes with nothing already laid out. */
function loungeFits(rooms, links, x, z, half) {
  for (const r of rooms.values()) {
    const gap = r.half + half + 0.8;
    if (Math.abs(x - r.x) < gap && Math.abs(z - r.z) < gap) return false;
  }
  const crosses = (a, b, r) => {
    for (let i = 0; i <= 60; i++) {
      const px = a.x + ((b.x - a.x) * i) / 60;
      const pz = a.z + ((b.z - a.z) * i) / 60;
      if (Math.abs(px - r.x) < r.half + CORRIDOR_HALF && Math.abs(pz - r.z) < r.half + CORRIDOR_HALF) return true;
    }
    return false;
  };
  const dock = rooms.get(DOCK_ID);
  const lounge = { x, z, half };
  // Its own corridor must not run through another room, and no corridor may run through it.
  for (const r of rooms.values()) if (r.id !== DOCK_ID && crosses(dock, lounge, r)) return false;
  for (const [from, to] of links) if (crosses(rooms.get(from), rooms.get(to), lounge)) return false;
  return true;
}

/**
 * `{rooms: Map(id -> {id, x, z, half}), links: [[id, id]]}`. Outward runs towards -Z, so the ship's
 * bay is nearest the camera and the station grows away from it.
 */
export function interiorLayout(planetId) {
  const station = getStation(planetId);
  const dockAt = station.node(DOCK_ID).at;
  const rooms = new Map();
  const links = [];
  for (const n of station.nodes) {
    rooms.set(n.id, {
      id: n.id,
      x: (n.at[0] - dockAt[0]) * SPACING,
      z: -(n.at[1] - dockAt[1]) * SPACING,
      half: n.id === DOCK_ID ? DOCK_HALF : ROOM_HALF,
    });
    for (const other of n.links) if (n.id < other) links.push([n.id, other]);
  }
  rooms.set(SHIP_ID, { id: SHIP_ID, x: 0, z: DOCK_HALF + 8, half: 5 });
  links.push([DOCK_ID, SHIP_ID]);
  const reach = DOCK_HALF + LOUNGE_HALF + 6;
  for (const [sx, sz] of LOUNGE_SPOTS) {
    const x = sx * reach;
    const z = sz * reach;
    if (!loungeFits(rooms, links, x, z, LOUNGE_HALF)) continue;
    rooms.set(LOUNGE_ID, { id: LOUNGE_ID, x, z, half: LOUNGE_HALF });
    links.push([DOCK_ID, LOUNGE_ID]);
    break;
  }
  return { rooms, links };
}

/**
 * Where the astronaut may stand: open rooms, rooms next to an open one (to open them), and the
 * corridors out of open rooms. `open` is the set from repairedNodes.
 */
export function walkableArea(layout, open, solids = []) {
  const powered = (id) => id === SHIP_ID || id === LOUNGE_ID || open.has(id);
  const corridors = layout.links.filter(([a, b]) => powered(a) || powered(b));
  const ids = new Set([DOCK_ID, SHIP_ID, ...open, ...corridors.flat()]);
  return {
    rooms: [...ids].map((id) => layout.rooms.get(id)),
    corridors: corridors.map(([a, b]) => [layout.rooms.get(a), layout.rooms.get(b)]),
    solids,
  };
}

function nearSegment(x, z, a, b, reach) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) <= reach;
}

export function canStand(area, x, z, radius = WALKER_RADIUS) {
  return area.rooms.some((r) => Math.abs(x - r.x) <= r.half - radius && Math.abs(z - r.z) <= r.half - radius)
    || area.corridors.some(([a, b]) => nearSegment(x, z, a, b, CORRIDOR_HALF - radius));
}


/** People come closer to furniture than to the edge of the floor. */
export const FURNITURE_GAP = 0.55;

/**
 * Furniture: `{x, z, r}` is round, `{x, z, hw, hd}` a box (half sizes; rooms are never turned). How far (x, z) is inside
 * its reach, with the way out: `{depth, nx, nz}`, or null when clear of it.
 */
function overlap(s, x, z, radius) {
  let dx = x - s.x;
  let dz = z - s.z;
  let reach = radius;
  if (s.r === undefined) {
    const cx = Math.max(-s.hw, Math.min(s.hw, dx));
    const cz = Math.max(-s.hd, Math.min(s.hd, dz));
    if (cx === dx && cz === dz) { // inside the box: out by the nearest side
      const px = s.hw - Math.abs(dx);
      const pz = s.hd - Math.abs(dz);
      return px < pz ? { depth: px + radius, nx: Math.sign(dx) || 1, nz: 0 } : { depth: pz + radius, nx: 0, nz: Math.sign(dz) || 1 };
    }
    dx -= cx;
    dz -= cz;
  } else reach += s.r;
  const d = Math.hypot(dx, dz);
  if (d >= reach) return null;
  return d > 1e-6 ? { depth: reach - d, nx: dx / d, nz: dz / d } : { depth: reach, nx: 1, nz: 0 };
}

/** True if someone at (x, z) would touch no furniture. */
export const isFree = (area, x, z, radius = FURNITURE_GAP) => !area.solids?.some((s) => overlap(s, x, z, radius));

/** Pushes `at`, which just moved by (sx, sz), back out of the furniture so that it slides round. */
function leaveFurniture(area, at, from, sx, sz) {
  for (let pass = 0; pass < 3; pass++) {
    let clear = true;
    for (const s of area.solids) {
      const hit = overlap(s, at.x, at.z, FURNITURE_GAP);
      if (!hit) continue;
      clear = false;
      at.x += hit.nx * hit.depth;
      at.z += hit.nz * hit.depth;
      // Dead centre into something round would stick: lean to one side.
      const step = Math.hypot(sx, sz);
      if (s.r !== undefined && Math.abs(hit.nx * sz - hit.nz * sx) < step * 0.25) {
        at.x -= hit.nz * step * 0.6;
        at.z += hit.nx * step * 0.6;
      }
    }
    if (clear) break;
  }
  // Never out through a wall, nor into the next piece of furniture (unless it started inside one).
  if (!canStand(area, at.x, at.z) || (!isFree(area, at.x, at.z, FURNITURE_GAP - 0.02) && isFree(area, from.x, from.z, FURNITURE_GAP - 0.02))) {
    at.x = from.x;
    at.z = from.z;
  }
}

/** Moves `at` by (dx, dz) inside the area, sliding along edges and furniture. Mutates and returns `at`. */
export function walk(area, at, dx, dz) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4));
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps;
    const sz = dz / steps;
    const from = { x: at.x, z: at.z };
    step(area, at, sx, sz);
    if (area.solids?.length) leaveFurniture(area, at, from, sx, sz);
  }
  return at;
}

function step(area, at, sx, sz) {
  if (canStand(area, at.x + sx, at.z + sz)) {
    at.x += sx;
    at.z += sz;
    return;
  }
  // Try nearby headings, so corners and slanted corridors do not snag.
  const length = Math.hypot(sx, sz);
  const heading = Math.atan2(sz, sx);
  for (const turn of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
    const x = at.x + Math.cos(heading + turn) * length * Math.cos(turn);
    const z = at.z + Math.sin(heading + turn) * length * Math.cos(turn);
    if (!canStand(area, x, z)) continue;
    at.x = x;
    at.z = z;
    return;
  }
}

/** The id of the room whose floor holds (x, z), or null in a corridor. */
export function roomAt(layout, x, z) {
  for (const r of layout.rooms.values()) {
    if (Math.abs(x - r.x) <= r.half && Math.abs(z - r.z) <= r.half) return r.id;
  }
  return null;
}

/** Pairs that break the drawing rules: overlapping rooms, or a corridor running through a third room. */
export function layoutProblems(planetId) {
  const layout = interiorLayout(planetId);
  const rooms = [...layout.rooms.values()];
  const problems = [];
  for (const a of rooms) {
    for (const b of rooms) {
      if (a.id >= b.id) continue;
      const gap = a.half + b.half + 0.8;
      if (Math.abs(a.x - b.x) < gap && Math.abs(a.z - b.z) < gap) problems.push(`rooms ${a.id} and ${b.id} overlap`);
    }
  }
  for (const [from, to] of layout.links) {
    const a = layout.rooms.get(from);
    const b = layout.rooms.get(to);
    for (const r of rooms) {
      if (r.id === from || r.id === to) continue;
      for (let i = 0; i <= 60; i++) {
        const x = a.x + ((b.x - a.x) * i) / 60;
        const z = a.z + ((b.z - a.z) * i) / 60;
        if (Math.abs(x - r.x) < r.half + CORRIDOR_HALF && Math.abs(z - r.z) < r.half + CORRIDOR_HALF) {
          problems.push(`corridor ${from}-${to} runs into ${r.id}`);
          break;
        }
      }
    }
  }
  return problems;
}
