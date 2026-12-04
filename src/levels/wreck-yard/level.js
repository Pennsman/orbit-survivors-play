// Wreck Yard: a graveyard moon of crashed starships. Pure: no three, no DOM.
import { HAZARD_RADIUS, PLAYER_RADIUS } from '../../core/config.js?v=9b25b7f';
import { ENEMY_TYPES } from '../../combat/balance.js?v=9b25b7f';

/** The gravity well: thrown ahead, it drags enemies to one point, crushes them, then collapses. */
export const WELL = Object.freeze({
  reach: 13,      // how far ahead it is thrown
  flight: 0.3,    // seconds before it opens
  radius: 14,     // enemies this close are dragged in
  speed: 22,      // how fast they are dragged
  crush: 5,       // enemies this close to the middle are crushed
  tick: 0.35,
  crushDamage: 12,
  burst: 8,       // the collapse
  burstDamage: 55,
});
export const GHOST = Object.freeze({ period: 4.2, solid: 2.3, armor: 0.2, rush: 1.25 });
export const MAGNET = Object.freeze({ range: 13, hold: 15, pull: 3.2, on: 1.5, off: 3.2 });
export const REBUILD = Object.freeze({ stun: 1, hp: 0.4, speed: 0.85, damage: 0.7, size: 0.8 });
export const PURGE = Object.freeze({ radius: 12, reach: 26, pull: 5, near: 4, damage: 38 });

const ability = {
  id: 'wreck-yard-well', name: 'Grav Well', duration: 2.4, cooldown: 15,
  start(api, state) {
    const { player } = api;
    // As far ahead as there is open ground to open it on.
    let reach = WELL.reach;
    while (reach > 0 && !api.walkable(player.x + state.dirX * reach, player.z + state.dirZ * reach)) reach -= 1;
    reach = Math.max(0, reach);
    Object.assign(state.data, {
      x: player.x + state.dirX * reach, z: player.z + state.dirZ * reach,
      fromX: player.x, fromZ: player.z, age: 0, wait: 0, open: false,
    });
  },
  step(api, state, dt) {
    const well = state.data;
    well.age += dt;
    if (well.age < WELL.flight) return;
    if (!well.open) {
      well.open = true;
      api.fx('wreck-yard-well', well.x, well.z);
      api.ring('field', well.x, well.z, WELL.radius, 0.5);
    }
    api.forEachEnemy(well.x, well.z, WELL.radius, (e, i, d) => {
      e.stun = Math.max(e.stun, 0.12);
      e.cooldown = Math.max(e.cooldown, 0.12);
      e.armor = 1; // nothing stays faded inside it
      e.kx = e.kz = 0;
      if (d < 0.05) return;
      const travel = Math.min(d, WELL.speed * dt);
      const dx = ((well.x - e.x) / d) * travel;
      const dz = ((well.z - e.z) / d) * travel;
      if (ENEMY_TYPES[e.type].flies) {
        e.x += dx;
        e.z += dz;
      } else api.move(e, dx, dz, Math.min(1.1, e.radius * 0.85));
    });
    api.clearHostile(well.x, well.z, WELL.crush);
    well.wait -= dt;
    if (well.wait > 0) return;
    well.wait += WELL.tick;
    api.ring('field', well.x, well.z, WELL.crush, 0.3);
    const damage = api.power(WELL.crushDamage);
    api.forEachEnemy(well.x, well.z, WELL.crush, (e, i) => api.damageEnemy(i, damage));
  },
  end(api, state) {
    const well = state.data;
    api.blast(well.x, well.z, WELL.burst, { damage: api.power(WELL.burstDamage), force: 45, stun: 0.5 });
    api.ring('blast', well.x, well.z, WELL.burst, 0.5);
    api.fx('wreck-yard-collapse', well.x, well.z);
  },
};

/** Skitters in zigzag bursts, and pulls itself together once after it is destroyed. */
const scrapbot = {
  id: 'wreck-yard-scrapbot', hp: 14, speed: 3.6, damage: 6, radius: 0.7, color: 0xb0774a,
  eye: { x: 0.16, y: 0.82, z: 0.62, size: 0.1 },
  init(e, api) {
    e.clock = api.rng();
  },
  update(e, api, dt, move) {
    e.clock = (e.clock + dt) % 0.9;
    if (e.clock > 0.62) {
      move.speed *= 0.15;
      return;
    }
    move.speed *= 1.4;
    if (move.distance < 6) return;
    // Alternating sidesteps.
    const turn = (e.clock < 0.31 ? 0.55 : -0.55) * e.side;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const { hx, hz } = move;
    move.hx = hx * cos - hz * sin;
    move.hz = hx * sin + hz * cos;
  },
  onDeath(body, api) {
    if (body.mode !== 0) return; // a rebuilt one stays dead
    const e = api.spawn(body.x, body.z, 0, body.tag);
    if (!e) return;
    e.mode = 1;
    e.hp *= REBUILD.hp;
    e.speed *= REBUILD.speed;
    e.damage *= REBUILD.damage;
    e.radius *= REBUILD.size;
    e.stun = e.cooldown = REBUILD.stun; // lies in a heap while it reassembles
    api.fx('wreck-yard-reassemble', e.x, e.z);
  },
};

/** Drifts through walls. While faded it takes little damage, but cannot touch you. */
const ghost = {
  id: 'wreck-yard-phantom', hp: 14, speed: 4.4, damage: 7, radius: 0.65, color: 0x63c9a0, flies: true,
  eye: { x: 0.15, y: 1.55, z: 0.42, size: 0.11 },
  init(e, api) {
    e.clock = api.rng() * GHOST.period;
    e.mode = e.clock > GHOST.solid ? 1 : 0;
    e.armor = e.mode ? GHOST.armor : 1;
  },
  update(e, api, dt, move) {
    e.clock = (e.clock + dt) % GHOST.period;
    e.mode = e.clock > GHOST.solid ? 1 : 0;
    e.armor = e.mode ? GHOST.armor : 1;
    if (!e.mode) return;
    e.cooldown = Math.max(e.cooldown, 0.1);
    move.speed *= GHOST.rush;
  },
};

/** In pulses it drags the player towards itself. Several at once share the same total pull. */
const hulk = {
  id: 'wreck-yard-maghulk', hp: 100, speed: 2, damage: 16, radius: 1.4, color: 0x8a4a3a,
  eye: { x: 0.24, y: 1.75, z: 0.95, size: 0.16 },
  init(e, api) {
    e.clock = 0.5 + api.rng() * 2;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 0) {
      if (e.clock > 0 || move.distance > MAGNET.range) return;
      e.mode = 1;
      e.clock = MAGNET.on;
      api.fx('wreck-yard-tug', e.x, e.z);
    }
    if (e.clock <= 0) {
      e.mode = 0;
      e.clock = MAGNET.off;
      return;
    }
    move.speed *= 0.35;
    const d = move.distance;
    if (d > MAGNET.hold || d < e.radius + PLAYER_RADIUS + 0.5) return;
    const { player } = api;
    let pulling = 0;
    api.forEachEnemy(player.x, player.z, MAGNET.hold, (o) => {
      if (o.type === e.type && o.mode === 1 && o.stun <= 0 && o.frozen <= 0) pulling++;
    });
    const travel = (MAGNET.pull / Math.max(1, pulling)) * dt;
    api.pushPlayer(((e.x - player.x) / d) * travel, ((e.z - player.z) / d) * travel);
  },
};

const hazard = {
  id: 'wreck-yard-cells', name: 'Reactor cells', count: 8, period: 4.2, warn: 1.1, active: 0.4,
  radius: 3.1, damage: 18, tick: 0, chill: 0, roam: false,
  // The cells stand round the field in the order they blow, so each blast sets off the next.
  position(strike, { field, k, time }) {
    const { period, warn, active, radius } = hazard;
    const quiet = period - warn - active;
    const at = strike.progress * (strike.stage === 'idle' ? quiet : strike.stage === 'warn' ? warn : active)
      + (strike.stage === 'idle' ? 0 : strike.stage === 'warn' ? quiet : quiet + warn);
    const phase = ((((at - time) / period) % 1) + 1) % 1; // fixed for each cell
    const angle = -phase * Math.PI * 2;
    const reach = (HAZARD_RADIUS - radius * 0.6) * (k % 2 ? 0.95 : 0.55);
    strike.x = field.x + Math.cos(angle) * reach;
    strike.z = field.z + Math.sin(angle) * reach;
  },
};

const boss = {
  name: 'Dreadnought Husk',
  special: {
    name: 'Mag Purge', windup: 1.2, radius: PURGE.radius, aim: 'self', duration: 1.7,
    fire(api, s) {
      api.fx('wreck-yard-tug', s.x, s.z);
      api.ring('field', s.x, s.z, PURGE.reach, 0.6);
    },
    during(api, s, dt) {
      const { player } = api;
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (s.clock > 0) {
        if (d < PURGE.reach && d > PURGE.near) {
          api.pushPlayer(((s.x - player.x) / d) * PURGE.pull * dt, ((s.z - player.z) / d) * PURGE.pull * dt);
        }
        if (Math.ceil((s.clock + dt) / 0.4) !== Math.ceil(s.clock / 0.4)) api.ring('hostile', s.x, s.z, PURGE.radius, 0.35);
        return;
      }
      if (d <= PURGE.radius + PLAYER_RADIUS) api.hurtPlayer(PURGE.damage);
      api.ring('hostile', s.x, s.z, PURGE.radius, 0.6);
      api.ring('blast', s.x, s.z, PURGE.radius * 0.7, 0.45);
      api.fx('wreck-yard-purge', s.x, s.z);
    },
  },
};

const part = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, desc, ...effects });

// A snapped keel: ribs on both sides, bent over towards the old reactor.
const station = {
  name: 'Salvage Keel',
  nodes: [
    part('injector', 'Coolant Tap', [1.5, 1], 360, { add: { start_cryo: 1 } }, 'Taps frozen reactor coolant to load cryo shells before each drop.'),
    part('plating', 'Hull Scrap', [0.25, 1.5], 560, { add: { maxHp: 40, armor: 1 } }, 'Bolts salvaged starship plate over your suit.'),
    part('scrubber', 'Air Scrubber', [2.75, 1.5], 620, { add: { stillAir: 1.4 } }, 'A salvaged scrubber cleans your air whenever you stand still.'),
    part('surgery', 'Med Locker', [1.75, 2.25], 700, { add: { regen: 0.9 } }, 'Old ship medicine patches you up on the move.'),
    part('coil', 'Cryo Coil', [3.25, 2.75], 1000, { mul: { power_cryo: 1.25 } }, 'A superconducting coil makes cryo shells bite harder.'),
    part('shield', 'Deflector', [0.25, 3], 1100, { add: { maxBarrier: 60, barrierRegen: 3, maxShields: 1 } }, 'A deflector pulled from a wreck wraps you in a shield.'),
    part('sentry', 'Sentry Rig', [2, 3.5], 1250, { add: { towerGun: 16, towerChill: 0.25 } }, 'Rebuilt towers fire chilling slugs at enemies in reach.'),
    part('launcher', 'Torpedo Bay', [1, 4.25], 1550, { add: { start_missile: 1 } }, 'A salvaged torpedo tube launches hunter missiles from the start.'),
    part('reactor', 'Cold Core', [3.25, 4.5], 2260, { add: { start_cryo: 1 }, mul: { power_cryo: 1.2 } }, 'A chilled reactor core upgrades your starting cryo.'),
    part('bridge', 'Ghost Bridge', [2.25, 5.25], 3000, { add: { projectiles: 1 }, mul: { might: 1.12 } }, 'The old command deck wakes: stronger weapons and an extra shot.'),
  ],
  links: [
    ['dock', 'injector'], ['injector', 'plating'], ['injector', 'scrubber'], ['injector', 'surgery'],
    ['scrubber', 'coil'], ['plating', 'shield'], ['surgery', 'sentry'], ['shield', 'launcher'],
    ['coil', 'reactor'], ['reactor', 'bridge'], ['sentry', 'bridge'],
  ],
};

export default {
  id: 'wreck-yard', name: 'Wreck Yard', seed: 11427, threat: 3.4, focus: 'cryo',
  floaters: true,
  colors: { sky: 0x070a0b, ground: 0x696c6e, accent: 0x7dff4a, enemy: 0xa86a48 },
  theme: {
    regionTints: [0xffffff, 0xd8d0c8, 0xc8dcc8, 0xc4ccd8],
    mountain: { foot: 0x1c1a1b, mid: 0x494548, top: 0x8f8b8c },
    ravine: { rim: 0xb8b0a4, wall: 0x2e2622, deep: 0x021004 },
    wall: { base: 0x2b1912, mid: 0x8a4a2a, alt: 0x6a5048, top: 0xc27a46 },
    river: { surface: 0x58d62a, bank: 0x1c4a12, rim: 0xd8ff9a, glow: true, flow: 0.03 },
    deck: { plank: 0x6e5a4e, alt: 0x544640, post: 0xc2a088 },
    pebble: 0x46464a,
    wallHeight: [2.2, 2.6],
    minimap: { ground: '#66686a', mountain: '#201e20', ravine: '#031205', river: '#6be83a', wall: '#c27a46', deck: '#b59a86' },
  },
  style: {
    borders: { open: 0.3, mountain: 0.14, ravine: 0.3, wall: 0.26 },
    rivers: 1, peaks: 5, cracks: 11, ruins: 12, clusters: 7, pocket: 'wall',
  },
  enemies: [scrapbot, ghost, hulk],
  ability,
  hazard,
  boss,
  station,
};
