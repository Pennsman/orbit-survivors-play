// Glass Hollow's walker, runner and brute: creatures of ice and crystal. Pure: no three, no DOM.
import { CELL_SIZE } from '../../core/config.js?v=e6a436d';

export const SHATTER = Object.freeze({ radius: 2.8, chill: 0.8, seen: 8 });
export const GLIDE = Object.freeze({ turn: 2.2, lunge: 8, near: 3.5, slow: 0.85, fast: 1.2, build: 0.7, straight: 0.35 });
export const BASTION = Object.freeze({
  turn: 0.75, pathTurn: 3.2,        // radians a second: in the open, and rounding barriers
  guard: 0.5, exposed: 1.25,        // damage taken multipliers
  open: 0.5, close: 0.7,            // cosine of the angle between its facing and you
});

/** Off its straight line to you, following the way round a barrier. */
const pathing = (e, move) => !e.direct && move.distance > CELL_SIZE;

/**
 * Turns the heading kept in `e.aimX/Z` towards the wanted one, by at most `limit` radians, and makes it
 * the heading walked. Returns how far off it was beforehand, in radians.
 */
function swing(e, move, limit) {
  if (!e.aimX && !e.aimZ) {
    e.aimX = move.hx;
    e.aimZ = move.hz;
  }
  const off = Math.atan2(e.aimX * move.hz - e.aimZ * move.hx, e.aimX * move.hx + e.aimZ * move.hz);
  const turn = Math.max(-limit, Math.min(limit, off));
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const x = e.aimX * cos - e.aimZ * sin;
  e.aimZ = e.aimX * sin + e.aimZ * cos;
  e.aimX = x;
  move.hx = x;
  move.hz = e.aimZ;
  return Math.abs(off);
}

/** Breaks apart when killed; anyone standing close is slowed by the spray of ice. */
const husk = {
  id: 'glass-hollow-walker', name: 'Rime Husk',
  color: 0xcfe0ff, eye: { x: 0.16, y: 0.94, z: 0.94, size: 0.11 },
  onDeath(e, api) {
    const d = Math.hypot(api.player.x - e.x, api.player.z - e.z);
    // Distant ones break without a ring, which keeps the shared rings for what matters.
    if (d > SHATTER.seen) return;
    api.ring('frost', e.x, e.z, SHATTER.radius, 0.35);
    if (d <= SHATTER.radius) api.chill(SHATTER.chill);
  },
};

/** Skates: quickens on a straight line but turns wide, so a sidestep sends it sweeping past. */
const skate = {
  id: 'glass-hollow-runner', name: 'Shard Skater',
  color: 0xff74c8, eye: { x: 0.15, y: 0.82, z: 0.76, size: 0.1 },
  update(e, api, dt, move) {
    if (pathing(e, move)) { // picks its way round barriers like anything else
      e.aimX = move.hx;
      e.aimZ = move.hz;
      e.clock = 0;
      move.speed *= GLIDE.slow;
      return;
    }
    // Right beside you it can turn sharply, so it never circles without striking.
    const rate = move.distance < GLIDE.near ? GLIDE.lunge : GLIDE.turn;
    const off = swing(e, move, rate * dt);
    // `clock` is its momentum, 0..1.
    const gain = off < GLIDE.straight ? GLIDE.build : -2 * GLIDE.build;
    e.clock = Math.max(0, Math.min(1, e.clock + gain * dt));
    move.speed *= GLIDE.slow + (GLIDE.fast - GLIDE.slow) * e.clock;
  },
};

/**
 * Carries a wall of facets that turns damage aside while it faces you. It comes about slowly: get round
 * its side and the unguarded core takes extra. `mode` is 1 while exposed.
 */
const bastion = {
  id: 'glass-hollow-brute', name: 'Facet Bastion',
  hp: 62, // tougher than it looks from the front, frailer from behind
  knockback: 0.25,
  color: 0x9a6cf0, eye: { x: 0.2, y: 1.9, z: 1.2, size: 0.15 },
  init(e) {
    e.armor = BASTION.guard;
  },
  update(e, api, dt, move) {
    const px = api.player.x - e.x;
    const pz = api.player.z - e.z;
    const d = Math.hypot(px, pz) || 1;
    if (!e.aimX && !e.aimZ) { // arrives shield first
      e.aimX = px / d;
      e.aimZ = pz / d;
    }
    const around = pathing(e, move);
    const off = swing(e, move, (around ? BASTION.pathTurn : BASTION.turn) * dt);
    // Nearly stops to come about, instead of walking off the wrong way.
    if (!around) move.speed *= Math.max(0.15, Math.cos(off));
    const facing = (e.aimX * px + e.aimZ * pz) / d;
    if (e.mode === 0 && facing < BASTION.open) {
      e.mode = 1;
      e.armor = BASTION.exposed;
      if (d < 20) api.ring('burst', e.x, e.z, e.radius * 1.5, 0.3);
    } else if (e.mode === 1 && facing > BASTION.close) {
      e.mode = 0;
      e.armor = BASTION.guard;
    }
  },
};

export default [husk, skate, bastion];
