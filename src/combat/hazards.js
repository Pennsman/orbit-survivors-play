// Hazard fields: each planet has one kind of timed danger. A field is a `hazard` site on the map; its
// strikes are worked out from the clock, so the picture and the damage always agree. Pure.
import { HAZARD_RADIUS, PLAYER_RADIUS } from '../core/config.js?v=9b25b7f';

/**
 * `period` is one cycle of a strike: a warning, then `active` seconds of danger, then quiet.
 * `tick` > 0 hurts repeatedly while active; otherwise one hit per cycle.
 */
export const HAZARDS = {
  meteor: Object.freeze({ name: 'Meteor shower', count: 6, period: 3.2, warn: 1.4, active: 0.2, radius: 3.4, damage: 22, tick: 0, chill: 0, roam: true }),
  vent: Object.freeze({ name: 'Lava vents', count: 8, period: 4.4, warn: 1.1, active: 1.4, radius: 2.5, damage: 11, tick: 0.4, chill: 0, roam: false }),
  frost: Object.freeze({ name: 'Ice spikes', count: 9, period: 3.8, warn: 1.0, active: 0.35, radius: 2.4, damage: 14, tick: 0, chill: 2.2, roam: false }),
  arc: Object.freeze({ name: 'Arc floor', count: 9, period: 3.6, warn: 0.9, active: 1.4, radius: 2.7, damage: 9, tick: 0.4, chill: 0, roam: false, grid: true }),
};

/** A planet's own hazard: the fields above, plus optional `position` and `inside` hooks. */
export function registerHazard(kind, spec) {
  HAZARDS[kind] ??= Object.freeze({ tick: 0, chill: 0, roam: false, ...spec });
}

const KIND_BY_TERRAIN = { craters: 'meteor', volcanic: 'vent', ice: 'frost', industrial: 'arc' };
export const hazardKind = (planet) => planet.hazard ?? KIND_BY_TERRAIN[planet.terrain] ?? 'meteor';

/** A repeatable value in [0, 1) from whole numbers. */
function hash(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const seedOf = (id) => [...id].reduce((sum, ch) => (Math.imul(sum, 31) + ch.charCodeAt(0)) | 0, 7);

// A field is a blob, not a circle: its edge swells and pinches round the compass, in one of a few shapes.
export const BLOB_VARIANTS = 6;
const BLOB_WAVES = [[2, 0.2], [3, 0.14], [5, 0.08]]; // [lobes, strength]
// Strikes spread well beyond the map's hazard site, so a field is an area to cross, not a ring to avoid.
export const HAZARD_SPREAD = 1.6;
const BLOB_MIN = 0.42; // never pinched below this fraction of HAZARD_RADIUS

/** The blob's edge, as a fraction of HAZARD_RADIUS, at `angle` measured in the blob's own frame. */
export function blobEdge(variant, angle) {
  let edge = 0.68;
  BLOB_WAVES.forEach(([lobes, strength], i) => {
    edge += Math.sin(angle * lobes + hash(variant, i, 9) * Math.PI * 2) * strength;
  });
  return Math.max(BLOB_MIN, Math.min(1, edge));
}

/** Which shape a field has and how it is turned: `{variant, yaw}`. */
export function blobOf(field) {
  const seed = seedOf(field.id);
  return { variant: Math.floor(hash(seed, 0, 5) * BLOB_VARIANTS), yaw: hash(seed, 0, 6) * Math.PI * 2 };
}

/** The distance from a field's centre to its edge in the world direction `angle` (radians from +x). */
export function blobRadius(field, angle) {
  if (field.global) return field.cell / 2;
  const { variant, yaw } = blobOf(field);
  return HAZARD_RADIUS * HAZARD_SPREAD * blobEdge(variant, angle - yaw);
}

/**
 * Strike `k` of a field at `time`: `{x, z, radius, stage: 'idle'|'warn'|'active', progress, cycle}`.
 * `progress` runs 0..1 through the current stage.
 */
export function strikeAt(field, kind, k, time, out = {}) {
  const spec = HAZARDS[kind];
  const seed = seedOf(field.id);
  // Grid pads fire as two alternating halves; everything else is staggered at random.
  const offset = spec.grid ? ((k % 2) * spec.period) / 2 : hash(seed, k, 1) * spec.period;
  const local = time + offset;
  const cycle = Math.floor(local / spec.period);
  const at = local - cycle * spec.period;
  if (spec.grid) {
    out.x = field.x + ((k % 3) - 1) * 6.2;
    out.z = field.z + (Math.floor(k / 3) - 1) * 6.2;
  } else {
    // Spread round the field; meteors fall somewhere new every cycle.
    const moves = spec.roam ? cycle : 0;
    const angle = ((k + hash(seed, k + moves * 31, 2) * 0.9) / spec.count) * Math.PI * 2;
    const edge = field.global ? field.cell * 0.46 : blobRadius(field, angle);
    const reach = Math.max(0, edge - spec.radius * 0.6) * Math.sqrt(k % 3 === 0 ? hash(seed, k + moves * 17, 3) * 0.2 : 0.2 + hash(seed, k + moves * 17, 3) * 0.8);
    out.x = field.x + Math.cos(angle) * reach;
    out.z = field.z + Math.sin(angle) * reach;
  }
  out.radius = spec.radius;
  out.cycle = cycle;
  const quiet = spec.period - spec.warn - spec.active;
  if (at < quiet) {
    out.stage = 'idle';
    out.progress = at / quiet;
  } else if (at < quiet + spec.warn) {
    out.stage = 'warn';
    out.progress = (at - quiet) / spec.warn;
  } else {
    out.stage = 'active';
    out.progress = (at - quiet - spec.warn) / spec.active;
  }
  // A hazard may place or move its strikes itself.
  spec.position?.(out, { field, k, time, cycle, hash: (n) => hash(seed, k * 131 + n, cycle) });
  // Whatever placed it, a strike stays inside its blob; planets' own placements are spread to match.
  if (!spec.grid && !field.global) {
    const stretch = spec.position ? HAZARD_SPREAD : 1;
    const dx = (out.x - field.x) * stretch;
    const dz = (out.z - field.z) * stretch;
    out.x = field.x + dx;
    out.z = field.z + dz;
    const d = Math.hypot(dx, dz);
    const limit = Math.max(1, blobRadius(field, Math.atan2(dz, dx)) - out.radius * 0.5);
    if (d > limit) {
      out.x = field.x + (dx / d) * limit;
      out.z = field.z + (dz / d) * limit;
    }
  }
  return out;
}

/**
 * Hazards with `global: {cell}` are not tied to the map's fields: every square of that size, wherever the
 * player is, acts as a field. Returns the squares whose centres are within `range` of (x, z).
 */
export function globalFields(spec, x, z, range) {
  const { cell } = spec.global;
  const out = [];
  const reach = Math.ceil(range / cell) + 1;
  const i0 = Math.floor(x / cell);
  const j0 = Math.floor(z / cell);
  for (let i = i0 - reach; i <= i0 + reach; i++) {
    for (let j = j0 - reach; j <= j0 + reach; j++) {
      const cx = (i + 0.5) * cell;
      const cz = (j + 0.5) * cell;
      if (Math.hypot(cx - x, cz - z) <= range + cell * 0.5) out.push({ id: `g${i}:${j}`, x: cx, z: cz, global: true, cell });
    }
  }
  return out;
}

const AWAKE = 60; // fields this close to the player are simulated

export function createHazards(ctx) {
  const { game } = ctx;
  const strike = {};
  const struck = new Map(); // "field:k" -> the cycle that already hit
  let fields = [];
  let map = null;
  let time = 0;
  let tickWait = 0;

  function sync() {
    if (map !== ctx.map) {
      map = ctx.map;
      fields = (map.sites ?? []).filter((s) => s.type === 'hazard');
    }
    return fields;
  }

  return {
    fields: sync,
    /** The fields worth thinking about from (x, z): the map's, or for a global hazard the squares round it. */
    near(x, z, range) {
      const spec = HAZARDS[hazardKind(game.planet)];
      if (spec.global) return globalFields(spec, x, z, range);
      return sync().filter((f) => Math.hypot(f.x - x, f.z - z) <= range);
    },
    get time() { return time; },
    clear() {
      struck.clear();
      time = tickWait = 0;
      map = null;
    },
    step(dt) {
      const { player } = game;
      time += dt;
      tickWait = Math.max(0, tickWait - dt);
      player.chill = Math.max(0, (player.chill ?? 0) - dt);
      const kind = hazardKind(game.planet);
      const spec = HAZARDS[kind];
      const scale = 1 + ((game.planet.threat ?? 1) - 1) * 0.4;
      for (const field of this.near(player.x, player.z, AWAKE)) {
        for (let k = 0; k < spec.count; k++) {
          strikeAt(field, kind, k, time, strike);
          if (strike.stage !== 'active') continue;
          const key = `${field.id}:${k}`;
          // The first moment of a strike is announced once, for effects.
          const fresh = struck.get(key) !== strike.cycle;
          if (fresh) {
            struck.set(key, strike.cycle);
            ctx.fx(`hazard-${kind}`, strike.x, strike.z, null);
          }
          if (Math.hypot(strike.x - player.x, strike.z - player.z) > strike.radius + PLAYER_RADIUS * 0.5) continue;
          spec.inside?.(ctx.api, strike, dt);
          if (spec.tick) {
            if (tickWait > 0) continue;
            tickWait = spec.tick;
          } else {
            const hitKey = `${key}:hit`;
            if (struck.get(hitKey) === strike.cycle) continue;
            struck.set(hitKey, strike.cycle);
          }
          if (spec.chill) player.chill = spec.chill;
          if (spec.damage) ctx.hurtPlayer(spec.damage * scale);
        }
      }
    },
  };
}
