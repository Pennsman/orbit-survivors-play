// Pale Reach's walker, runner and brute: moon fauna that lope, hop and roll in the low gravity.
// Pure: no three, no DOM. This is the first planet, so every trick is slow to start and easy to read.
// The view cannot lift a creature off the ground, so `e.scale` stands in for height under a high camera.

export const LOPE = Object.freeze({ sway: 0.3, rate: 4.2, lift: 0.07 });
export const HOP = Object.freeze({ near: 3.5, range: 16, crouch: 0.45, air: 0.6, speed: 2, land: 0.35, walk: 0.6, squat: 0.82, lift: 0.4 });
export const ROLL = Object.freeze({
  near: 5, range: 18, windup: 0.9, time: 1.5, speed: 2.5, turn: 0.7, armor: 0.5,
  daze: 1.2, soft: 1.3, crawl: 0.25, rest: 3.5, restExtra: 2, ring: 2.4,
});

// ---- Walker: nearly plain, with a floating, surging gait. ----

const delver = {
  id: 'pale-reach-walker', name: 'Dust Delver',
  color: 0xc9586e, eye: { x: 0.22, y: 0.82, z: 0.74, size: 0.11 },
  update(e, api, dt, move) {
    const bound = Math.sin(e.age * LOPE.rate + e.uid * 2.4);
    // The surges average out to the ordinary walking speed.
    move.speed *= 1 + LOPE.sway * bound;
    e.scale = 1 + LOPE.lift * Math.max(0, bound);
  },
};

// ---- Runner: crouches, then leaps to where you stood. ----

/** mode 0 scrabbles, 1 crouches, 2 is in the air along (aimX, aimZ), whose length is the leap's pace. */
const flea = {
  id: 'pale-reach-runner', name: 'Crater Flea',
  color: 0xd2b49c, eye: { x: 0.17, y: 0.9, z: 0.86, size: 0.1 },
  init(e, api) {
    e.clock = 0.4 + api.rng() * 0.8;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 0) {
      e.scale = 1;
      // Only leaps with a clear run, so it never hops into a wall on the way round.
      if (!e.direct || move.distance < HOP.near || move.distance > HOP.range) return;
      if (e.clock > 0) {
        move.speed *= HOP.walk;
        return;
      }
      e.mode = 1;
      e.clock = HOP.crouch;
    }
    if (e.mode === 1) {
      e.scale = HOP.squat;
      if (e.clock > 0) {
        move.speed = 0;
        return;
      }
      // The landing spot is fixed at take-off: stepping aside dodges it. Short leaps do not overshoot.
      const pace = Math.min(HOP.speed, move.distance / (e.speed * HOP.air));
      e.aimX = move.hx * pace;
      e.aimZ = move.hz * pace;
      e.mode = 2;
      e.clock = HOP.air;
    }
    const pace = Math.hypot(e.aimX, e.aimZ) || 1;
    move.hx = e.aimX / pace;
    move.hz = e.aimZ / pace;
    move.speed *= pace;
    e.scale = 1 + HOP.lift * Math.sin(Math.PI * Math.max(0, Math.min(1, e.clock / HOP.air)));
    if (e.clock <= 0) {
      e.mode = 0;
      e.clock = HOP.land;
      e.scale = 1;
    }
  },
};

// ---- Brute: curls up, rolls at you in a wide curve, and lies winded afterwards. ----

/** mode 0 trudges, 1 curls up, 2 rolls along (aimX, aimZ), 3 is winded. */
const roller = {
  id: 'pale-reach-brute', name: 'Crater Roller',
  color: 0x9468bc, eye: { x: 0.26, y: 1, z: 1.76, size: 0.14 },
  init(e, api) {
    e.clock = 1.5 + api.rng() * 2.5;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 0) {
      if (e.clock > 0 || !e.direct || move.distance < ROLL.near || move.distance > ROLL.range) return;
      e.mode = 1;
      e.clock = ROLL.windup;
      api.ring('hostile', e.x, e.z, ROLL.ring, ROLL.windup);
    }
    if (e.mode === 1) {
      move.speed = 0;
      e.scale = 0.84;
      if (e.clock > 0) return;
      e.mode = 2;
      e.clock = ROLL.time;
      e.armor = ROLL.armor;
      e.aimX = move.hx;
      e.aimZ = move.hz;
      return;
    }
    if (e.mode === 2) {
      // Momentum: it can only bend its path a little towards its prey.
      const wanted = Math.atan2(e.aimX * move.hz - e.aimZ * move.hx, e.aimX * move.hx + e.aimZ * move.hz);
      const turn = Math.max(-ROLL.turn * dt, Math.min(ROLL.turn * dt, wanted));
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const x = e.aimX * cos - e.aimZ * sin;
      e.aimZ = e.aimX * sin + e.aimZ * cos;
      e.aimX = x;
      move.hx = e.aimX;
      move.hz = e.aimZ;
      move.speed *= ROLL.speed;
      move.stop = 0;
      // Bouncing as it tumbles.
      e.scale = 0.9 + 0.16 * Math.abs(Math.sin(e.clock * 11));
      if (e.clock > 0) return;
      e.mode = 3;
      e.clock = ROLL.daze;
      e.armor = ROLL.soft;
      e.scale = 1;
      return;
    }
    move.speed *= ROLL.crawl;
    if (e.clock > 0) return;
    e.mode = 0;
    e.armor = 1;
    e.clock = ROLL.rest + api.rng() * ROLL.restExtra;
  },
};

export default [delver, flea, roller];
