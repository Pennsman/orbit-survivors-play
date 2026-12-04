// Verdant Deep: an overgrown jungle moon. Pure rules; the looks are in view.js.
import { HAZARD_RADIUS } from '../../core/config.js?v=e6a436d';

const TAU = Math.PI * 2;

// ---- Ability: vines root everything nearby where it stands, and their thorns bite. ----
export const SNARE = Object.freeze({ radius: 17, duration: 3.6, tick: 0.5, damage: 7, bossStun: 1.4 });

const snare = {
  id: 'verdant-deep-snare',
  name: 'Vine Snare',
  duration: SNARE.duration,
  cooldown: 18,
  start(api, state) {
    const { x, z } = api.player;
    const held = new Set();
    state.data = { x, z, held, wait: 0 };
    api.forEachEnemy(x, z, SNARE.radius, (e) => {
      held.add(e.uid);
      e.stun = Math.max(e.stun, SNARE.duration);
      e.cooldown = Math.max(e.cooldown, SNARE.duration);
      e.frozen = 0;
      e.kx = e.kz = 0;
    });
    for (const s of api.structures()) {
      if (s.type === 'boss' && Math.hypot(s.x - x, s.z - z) <= SNARE.radius + 2.5) s.stun = Math.max(s.stun, SNARE.bossStun);
    }
    api.ring('field', x, z, SNARE.radius, 0.6);
    api.fx('verdant-deep-snare', x, z);
  },
  step(api, state, dt) {
    const data = state.data;
    data.wait -= dt;
    const bite = data.wait <= 0;
    if (bite) data.wait += SNARE.tick;
    const damage = api.power(SNARE.damage);
    // A little wider than the cast, so a creature jostled over the edge stays caught.
    api.forEachEnemy(data.x, data.z, SNARE.radius + 4, (e, i) => {
      if (!data.held.has(e.uid)) return;
      e.stun = Math.max(e.stun, state.active);
      e.cooldown = Math.max(e.cooldown, state.active);
      e.kx = e.kz = 0; // rooted: nothing knocks it away
      if (bite) api.damageEnemy(i, damage, 0, 0, 0);
    });
    if (!bite) return;
    for (const s of api.structures()) {
      if (Math.hypot(s.x - data.x, s.z - data.z) <= SNARE.radius + 2.5) api.damageStructure(s, damage);
    }
    api.fx('verdant-deep-thorns', data.x, data.z);
  },
};

// ---- Creatures. ----

/** Swarming bud: bounds forward in surges and curls round the sides, so a swarm closes like a net. */
const budling = {
  id: 'verdant-deep-budling',
  hp: 15, speed: 3.5, damage: 6, radius: 0.62, knockback: 1.25,
  color: 0xe0559a,
  eye: { x: 0.18, y: 0.68, z: 0.47, size: 0.1 },
  update(e, api, dt, move) {
    move.speed *= (e.age + e.uid * 0.21) % 1.2 < 0.45 ? 1.7 : 0.65;
    // Only in the open, and never while drawn to a decoy.
    if (!e.direct || move.stop <= 0 || move.distance < 3.5 || move.distance > 18) return;
    const turn = e.side * Math.min(0.85, (move.distance - 3.5) * 0.14);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const { hx, hz } = move;
    move.hx = hx * cos - hz * sin;
    move.hz = hx * sin + hz * cos;
  },
};

export const POUNCE = Object.freeze({
  near: 4, far: 11, crouch: 0.7, lock: 0.28, leap: 0.42, boost: 4.4, recover: 0.9, wait: 1.3,
});
export const STALK = 0;
export const CROUCH = 1;
export const LEAP = 2;
export const RECOVER = 3;

/** Leaping hunter: stalks close, crouches (its line is fixed just before it springs), then pounces. */
const stalker = {
  id: 'verdant-deep-stalker',
  hp: 17, speed: 4.5, damage: 7.5, radius: 0.72, xp: 2,
  color: 0xd9a22e,
  eye: { x: 0.17, y: 1.38, z: 1.02, size: 0.11 },
  init(e, api) {
    e.mode = STALK;
    e.clock = 0.4 + api.rng() * 0.8;
  },
  update(e, api, dt, move) {
    e.clock = Math.max(0, e.clock - dt);
    if (e.mode === STALK) {
      if (e.clock > 0 || !e.direct || move.stop <= 0 || move.distance < POUNCE.near || move.distance > POUNCE.far) return;
      e.mode = CROUCH;
      e.clock = POUNCE.crouch;
      e.aimX = move.hx;
      e.aimZ = move.hz;
      api.fx('verdant-deep-crouch', e.x, e.z);
      move.speed = 0;
    } else if (e.mode === CROUCH) {
      if (e.clock > POUNCE.lock) {
        e.aimX = move.hx;
        e.aimZ = move.hz;
      }
      move.hx = e.aimX;
      move.hz = e.aimZ;
      move.speed = 0;
      if (e.clock > 0) return;
      e.mode = LEAP;
      e.clock = POUNCE.leap;
      e.cooldown = 0; // the landing bites
      api.fx('verdant-deep-pounce', e.x, e.z);
    } else if (e.mode === LEAP) {
      move.hx = e.aimX;
      move.hz = e.aimZ;
      move.speed = e.speed * POUNCE.boost * (1 - e.slow);
      move.stop = 0;
      if (e.clock > 0) return;
      e.mode = RECOVER;
      e.clock = POUNCE.recover;
    } else {
      move.speed *= 0.2;
      if (e.clock > 0) return;
      e.mode = STALK;
      e.clock = POUNCE.wait;
    }
  },
};

export const CLOUD = Object.freeze({ radius: 4.2, delay: 0.9, damage: 15, chill: 2.2 });

/**
 * Heavy spore pod. Half of them (even uid) burst into a choking cloud that slows at once and stings
 * a moment later; the rest split open and drop two budlings, which carry nothing further.
 */
const pod = {
  id: 'verdant-deep-pod',
  hp: 104, speed: 1.9, damage: 14, radius: 1.4, knockback: 0.28,
  color: 0x8a56b8,
  eye: { x: 0.3, y: 1.05, z: 1.14, size: 0.13 },
  onDeath(e, api) {
    if (e.uid % 2 === 0) {
      const p = api.player;
      if (Math.hypot(p.x - e.x, p.z - e.z) <= CLOUD.radius) api.chill(CLOUD.chill);
      api.mortar(e.x, e.z, e.x, e.z, { delay: CLOUD.delay, radius: CLOUD.radius, damage: CLOUD.damage });
      api.fx('verdant-deep-cloud', e.x, e.z);
      return;
    }
    for (const side of [-1, 1]) {
      const child = api.spawn(e.x + side * 0.9, e.z, 0) ?? api.spawn(e.x, e.z, 0);
      if (!child) continue;
      child.kx = side * 11;
      child.cooldown = 0.8;
    }
    api.fx('verdant-deep-hatch', e.x, e.z);
  },
};

// ---- Hazard: blooms swell, burst, and let a choking cloud drift off. ----
export const DRIFT = 4;

const bloom = {
  id: 'verdant-deep-bloom',
  name: 'Spore blooms',
  count: 6,
  period: 6.4,
  warn: 1.5,
  active: 2.8,
  radius: 2.8,
  damage: 6.5,
  tick: 0.5,
  chill: 1.1,
  roam: false,
  position(strike, { field, hash }) {
    if (strike.stage !== 'active') return; // the bloom itself stays rooted
    const angle = hash(5) * TAU;
    const x = strike.x + Math.cos(angle) * DRIFT * strike.progress - field.x;
    const z = strike.z + Math.sin(angle) * DRIFT * strike.progress - field.z;
    // The cloud hugs the edge of its field rather than leaving it.
    const keep = Math.min(1, (HAZARD_RADIUS - strike.radius * 0.5) / (Math.hypot(x, z) || 1));
    strike.x = field.x + x * keep;
    strike.z = field.z + z * keep;
  },
};

// ---- Boss: roots erupt in a ring round the player, then seed pods rain on whoever is inside. ----
export const ROOTS = Object.freeze({
  count: 8, reach: 9, radius: 3.1, delay: 0.8, damage: 20,
  podAt: 0.6, podSpread: 5.5, podRadius: 3.2, podDelay: 1.1, podDamage: 16,
});

const rootRing = {
  name: 'Root Ring',
  windup: 1.1,
  radius: ROOTS.reach + ROOTS.radius,
  aim: 'player',
  duration: 1.1,
  fire(api, boss) {
    for (let i = 0; i < ROOTS.count; i++) {
      const a = (i / ROOTS.count) * TAU + boss.attacks * 0.4;
      const x = boss.targetX + Math.cos(a) * ROOTS.reach;
      const z = boss.targetZ + Math.sin(a) * ROOTS.reach;
      api.mortar(boss.x, boss.z, x, z, { delay: ROOTS.delay, radius: ROOTS.radius, damage: ROOTS.damage });
      api.fx('verdant-deep-root', x, z);
    }
  },
  during(api, boss, dt) {
    // Once, part way through: one pod on the player and one to each side.
    if (boss.clock > ROOTS.podAt || boss.clock + dt <= ROOTS.podAt) return;
    const p = api.player;
    const length = Math.hypot(p.x - boss.x, p.z - boss.z) || 1;
    const sideX = -(p.z - boss.z) / length;
    const sideZ = (p.x - boss.x) / length;
    for (let side = -1; side <= 1; side++) {
      const x = p.x + sideX * ROOTS.podSpread * side;
      const z = p.z + sideZ * ROOTS.podSpread * side;
      api.mortar(boss.x, boss.z, x, z, { delay: ROOTS.podDelay, radius: ROOTS.podRadius, damage: ROOTS.podDamage });
    }
    api.fx('verdant-deep-spit', boss.x, boss.z);
  },
};

// ---- Station: a climbing vine that forks and closes again at the flower. ----
const part = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, ...effects, desc });

const station = {
  name: 'Canopy Ark',
  nodes: [
    part('seed', 'Seed Mortar', [1.5, 1], 300, { add: { start_bombard: 1 } }, 'Plants a seed mortar on your suit before each drop.'),
    part('bark', 'Bark Plating', [0.25, 1.5], 450, { add: { maxHp: 40, armor: 1 } }, 'Living bark grows thick over your armour.'),
    part('sap', 'Sap Well', [2.75, 1.75], 500, { add: { regen: 1 } }, 'Healing sap seeps into your wounds as you move.'),
    part('fronds', 'Air Fronds', [3.5, 3], 600, { add: { oxygen: 50, stillAir: 0.8 } }, 'Broad leaves fill your tanks, and breathe for you when you rest.'),
    part('briar', 'Briar Watch', [0, 2.75], 650, { add: { towerGun: 18, towerChill: 0.2 } }, 'Rebuilt towers fling clinging thorns that slow whatever they hit.'),
    part('trunk', 'Root Trunk', [1.5, 2.5], 750, { mul: { cooldown: 0.92 } }, 'The great trunk pumps every weapon back to readiness sooner.'),
    part('husk', 'Husk Forge', [2.5, 3.75], 1000, { mul: { power_bombard: 1.25 } }, 'Hardened seed husks make every bombardment hit harder.'),
    part('dew', 'Dew Canopy', [0.75, 4], 1100, { add: { maxBarrier: 55, barrierRegen: 3, maxShields: 1 } }, 'A shimmering canopy of dew soaks up blows and gathers again.'),
    part('hive', 'Pollen Hive', [3.5, 5], 1550, { add: { start_hivemind: 1, pickupRadius: 2 } }, 'A pollinator Hivemind flies with you and draws gems closer.'),
    part('heart', 'Bloom Heart', [1.5, 5.25], 2500, { add: { start_bombard: 1 }, mul: { power_bombard: 1.2 } }, 'The ark flowers at last and its mortars open in full bloom.'),
  ],
  links: [
    ['dock', 'seed'], ['seed', 'bark'], ['seed', 'sap'], ['seed', 'trunk'],
    ['bark', 'briar'], ['sap', 'fronds'], ['trunk', 'husk'], ['trunk', 'dew'],
    ['husk', 'hive'], ['husk', 'heart'], ['dew', 'heart'],
  ],
};

export default {
  id: 'verdant-deep',
  name: 'Verdant Deep',
  seed: 5381,
  threat: 2.65,
  focus: 'bombard',
  floaters: false,
  colors: { sky: 0x02100d, ground: 0x1d4a3e, accent: 0x5dffc8, enemy: 0xc7468c },
  theme: {
    regionTints: [0xffffff, 0xc4f0c8, 0xb8dcee, 0xe4d8f4],
    mountain: { foot: 0x0b2418, mid: 0x1f5230, top: 0x6c9a48 },
    ravine: { rim: 0x62c89a, wall: 0x14352c, deep: 0x010604 },
    wall: { base: 0x16200f, mid: 0x44502a, alt: 0x33492a, top: 0x587a30 }, // mossy under the vine tangles
    river: { surface: 0x275f45, bank: 0x14301f, rim: 0x7fd8a0, glow: false, flow: 0.008 },
    deck: { plank: 0x6a4c30, alt: 0x523a25, post: 0xa88c54 },
    pebble: 0x2f6b4a,
    wallHeight: [1.4, 2.8],
    minimap: { ground: '#2c6a57', mountain: '#0e2b1c', ravine: '#010805', river: '#6fbf86', wall: '#b8924e', deck: '#9a7a4e' },
  },
  style: {
    borders: { open: 0.3, mountain: 0.14, ravine: 0.2, wall: 0.36 },
    rivers: 2, peaks: 5, cracks: 7, ruins: 0, clusters: 15, pocket: 'wall',
  },
  enemies: [budling, stalker, pod],
  ability: snare,
  hazard: bloom,
  boss: { name: 'Thornmaw Queen', special: rootRing },
  station,
};
