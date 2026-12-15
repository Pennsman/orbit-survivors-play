// This planet's walker, runner and brute: factory machines. Pure: no three, no DOM.

/** Saw: halts and revs, then lunges in the direction it had locked on to. */
export const SAW = Object.freeze({
  near: 3, far: 7,  // it only winds up from this far off
  windup: 0.6,
  lunge: 0.4,
  rush: 3.2,        // speed multiplier while lunging
  rest: 2.6,        // at least this long between lunges (plus up to `spread`)
  spread: 1.6,
  swell: 0.2,       // how much it swells while revving
});
/** Ram: picks up speed in a straight line, but turns badly. */
export const RAM = Object.freeze({
  turn: 1.9,        // radians per second
  slow: 0.65,       // speed multiplier with no momentum
  fast: 1.5,        // and with full momentum
  build: 1.6,       // seconds to full momentum
  aligned: 0.45,    // radians off line within which momentum builds
  hit: 0.4,         // extra contact damage at full momentum
  range: 22,        // further off than this it drives like anything else
  close: 2.2,       // this close it just turns on the spot to face you
});
/** Hulk: armoured and slow until half its health is gone, then bare and quick. */
export const PLATE = Object.freeze({
  shed: 0.5,        // share of health at which the plating drops
  armor: 0.6,       // damage taken while plated
  bare: 1.25,       // and once stripped
  plodding: 0.85,
  hurried: 1.35,
  size: 0.9,        // it looks smaller without its plating
});

const saw = {
  id: 'iron-works-walker',
  name: 'Saw Skitter',
  color: 0xd9741c,
  eye: { x: 0.14, y: 0.98, z: 0.42, size: 0.1 },
  init(e, api) {
    e.clock = 0.5 + api.rng() * SAW.spread;
    e.spin = api.rng() * 6.28;
  },
  update(e, api, dt, move) {
    // The blade idles slowly, then whirls up through the wind-up and stays fast through the lunge.
    const wind = e.mode === 1 ? Math.max(0, Math.min(1, 1 - e.clock / SAW.windup)) : e.mode === 2 ? 1 : 0;
    e.spin = ((e.spin ?? 0) + dt * (1.5 + 38 * wind * wind)) % 6.2832;
    if (move.stop === 0) { // drawn off by a decoy
      e.mode = 0;
      e.scale = 1;
      return;
    }
    if (e.mode === 0) {
      e.clock -= dt;
      if (e.clock > 0 || !e.direct || move.distance < SAW.near || move.distance > SAW.far) return;
      e.mode = 1;
      e.clock = SAW.windup;
      e.aimX = move.hx;
      e.aimZ = move.hz;
      api.ring('hostile', e.x, e.z, 1.5, SAW.windup);
    }
    e.clock -= dt;
    move.hx = e.aimX;
    move.hz = e.aimZ;
    if (e.mode === 1) { // revving
      move.speed = 0;
      e.scale = 1 + SAW.swell * Math.max(0, Math.min(1, 1 - e.clock / SAW.windup));
      if (e.clock > 0) return;
      e.mode = 2;
      e.clock = SAW.lunge;
      e.scale = 1;
      return;
    }
    move.speed *= SAW.rush;
    if (e.clock > 0) return;
    e.mode = 0;
    e.clock = SAW.rest + api.rng() * SAW.spread;
  },
};

// e.mode is momentum (0..1), e.clock the heading in radians, e.aimX the contact damage it spawned with.
const rammer = {
  id: 'iron-works-runner',
  name: 'Tread Rammer',
  color: 0xc93a24,
  eye: { x: 0.14, y: 0.9, z: 0.24, size: 0.09 },
  init(e, api) {
    e.clock = Math.atan2(api.player.z - e.z, api.player.x - e.x);
    e.aimX = e.damage;
  },
  update(e, api, dt, move) {
    const wanted = Math.atan2(move.hz, move.hx);
    // Round walls, after decoys and nose to nose it steers freely, without momentum.
    if (move.stop === 0 || !e.direct || move.distance > RAM.range || move.distance < RAM.close) {
      e.clock = wanted;
      e.mode = 0;
      e.damage = e.aimX;
      return;
    }
    const off = Math.atan2(Math.sin(wanted - e.clock), Math.cos(wanted - e.clock));
    const turn = RAM.turn * dt;
    e.clock += Math.max(-turn, Math.min(turn, off));
    const straight = Math.abs(off) < RAM.aligned;
    e.mode = straight ? Math.min(1, e.mode + dt / RAM.build) : Math.max(0, e.mode - (dt * 3) / RAM.build);
    move.hx = Math.cos(e.clock);
    move.hz = Math.sin(e.clock);
    move.speed *= RAM.slow + (RAM.fast - RAM.slow) * e.mode;
    // Driving past is allowed: only a nose-first approach halts at arm's length.
    if (Math.abs(off) > Math.PI / 2) move.stop = 0;
    e.damage = e.aimX * (1 + RAM.hit * e.mode);
  },
};

// e.mode is 1 once the plating has gone; mending does not put it back.
const hulk = {
  id: 'iron-works-brute',
  name: 'Plate Hulk',
  color: 0xc29a22,
  eye: { x: 0.22, y: 2.5, z: 0.6, size: 0.14 },
  init(e) {
    e.armor = PLATE.armor;
  },
  update(e, api, dt, move) {
    if (e.mode === 0 && e.hp <= e.maxHp * PLATE.shed) {
      e.mode = 1;
      e.scale = PLATE.size;
      api.ring('burst', e.x, e.z, 3, 0.45);
      api.fx('burst', e.x, e.z);
    }
    e.armor = e.mode ? PLATE.bare : PLATE.armor;
    move.speed *= e.mode ? PLATE.hurried : PLATE.plodding;
  },
};

export default [saw, rammer, hulk];
