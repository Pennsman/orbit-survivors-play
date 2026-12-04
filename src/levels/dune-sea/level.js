// Dune Sea: ochre sand, sandstone mesas, sunken ruins and chasms. Pure rules.
import { PLAYER_RADIUS } from '../../core/config.js?v=e6a436d';
import { isClear } from '../../core/map.js?v=e6a436d';
import { stormAt, twisterExists } from './storm.js?v=e6a436d';

export const BURROW = Object.freeze({ radius: 11, damage: 65, force: 85, stun: 0.9, trail: 0.12 });
export const SCARAB = Object.freeze({ crawl: 0.7, burst: 3, windup: 0.45, dash: 0.6, range: 22 });
export const BORER = Object.freeze({ hidden: 0.35, exposed: 1.35, rush: 1.3, tired: 0.4, under: 1.8, up: 2.6, near: 8, patience: 4 });
export const STINGER = Object.freeze({ hold: 13, near: 7, far: 30, windup: 0.8, delay: 1.5, radius: 3.8, damage: 17 });
export const WHIRL_PULL = 4.3; // units per second; walking (7) can still break free
export const WYRM = Object.freeze({ radius: 8, damage: 40, body: 2.2, leash: 34, shots: 10 });

// ---- Enemies. ----

/** mode 0 crawls, 1 braces, 2 charges in a straight line. */
const scarab = {
  id: 'dune-sea-scarab', hp: 21, speed: 3.2, damage: 8, radius: 0.8, color: 0x1f9e8c,
  eye: { x: 0.2, y: 0.7, z: 1.06, size: 0.11 },
  init(e, api) {
    e.clock = 0.8 + api.rng() * 1.8;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 0) {
      if (e.clock <= 0 && move.distance < SCARAB.range) {
        e.mode = 1;
        e.clock = SCARAB.windup;
      } else move.speed *= SCARAB.crawl;
    } else if (e.mode === 1) {
      move.speed = 0;
      if (e.clock <= 0) {
        e.mode = 2;
        e.clock = SCARAB.dash;
        e.aimX = move.hx;
        e.aimZ = move.hz;
      }
    } else {
      move.hx = e.aimX;
      move.hz = e.aimZ;
      move.speed *= SCARAB.burst;
      if (e.clock <= 0) {
        e.mode = 0;
        e.clock = 1.4 + api.rng() * 1.4;
      }
    }
  },
};

/** mode 0 travels half-buried (armoured, fast), 1 is up in the open (slow, soft). */
const borer = {
  id: 'dune-sea-borer', hp: 15, speed: 4.7, damage: 6, radius: 0.65, color: 0xc2415a,
  eye: { x: 0.18, y: 0.86, z: 1.08, size: 0.1 },
  init(e, api) {
    e.armor = BORER.hidden;
    e.clock = BORER.under * (0.6 + api.rng() * 0.8);
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 0) {
      // Surfaces once close to its prey, or when it has been under for too long.
      if (e.clock <= 0 && (move.distance < BORER.near || e.clock <= -BORER.patience)) {
        e.mode = 1;
        e.clock = BORER.up;
        e.armor = BORER.exposed;
        api.fx('dune-sea-surface', e.x, e.z);
      } else move.speed *= BORER.rush;
    }
    if (e.mode === 1) {
      move.speed *= BORER.tired;
      if (e.clock <= 0) {
        e.mode = 0;
        e.clock = BORER.under;
        e.armor = BORER.hidden;
        api.fx('dune-sea-surface', e.x, e.z);
      }
    }
  },
};

/** Hangs back and lobs venom: mode 1 is the wind-up. */
const stinger = {
  id: 'dune-sea-stinger', hp: 92, speed: 2.3, damage: 16, radius: 1.45, color: 0x6a2f78,
  eye: { x: 0.24, y: 1.02, z: 1.34, size: 0.14 },
  init(e, api) {
    e.clock = 2 + api.rng() * 3;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    // While decoyed (stop 0) it simply follows the decoy.
    if (e.mode === 0) {
      if (move.stop > 0) move.stop = STINGER.hold;
      if (e.clock <= 0 && move.stop > 0 && move.distance > STINGER.near && move.distance < STINGER.far) {
        e.mode = 1;
        e.clock = STINGER.windup;
      }
      return;
    }
    move.speed = 0;
    if (e.clock > 0) return;
    const { x, z } = api.player;
    api.mortar(e.x, e.z, x, z, { delay: STINGER.delay, radius: STINGER.radius, damage: STINGER.damage });
    api.fx('dune-sea-sting', e.x, e.z);
    e.mode = 0;
    e.clock = 5.5 + api.rng() * 3;
  },
};

// ---- Ability. ----
const burrow = {
  id: 'dune-sea-burrow', name: 'Burrow', duration: 2.4, cooldown: 15, hint: 'Tap to erupt',
  moveFactor: 1.75, cloaks: true, exitable: true,
  start(api, state) {
    state.data.trail = 0;
    api.fx('dune-sea-dive', api.player.x, api.player.z);
  },
  step(api, state, dt) {
    api.player.chill = 0; // nothing drags at you under the sand
    state.data.trail -= dt;
    if (state.data.trail > 0) return;
    state.data.trail = BURROW.trail;
    api.fx('dune-sea-trail', api.player.x, api.player.z);
  },
  absorb: () => true,
  end(api) {
    const { x, z } = api.player;
    api.clearHostile(x, z, BURROW.radius);
    api.blast(x, z, BURROW.radius, { damage: api.power(BURROW.damage), force: BURROW.force, stun: BURROW.stun });
    api.ring('burst', x, z, BURROW.radius, 0.55);
    api.ring('blast', x, z, BURROW.radius * 0.6, 0.4);
    api.fx('dune-sea-erupt', x, z);
  },
};

// ---- Hazard. ----
/**
 * Twisters of the dust storm: they are everywhere (every TWISTER_CELL square near the player may hold one),
 * each forms with a clear warning, then travels downwind for a while. The storm decides how many exist:
 * a light haze leaves a few, a heavy one fills nearly every square.
 */
export const TWISTER_CELL = 24;
const TWISTER = Object.freeze({ period: 17, warn: 1.6, active: 11 });
const born = {}; // scratch: the weather when a twister formed
const whirl = {
  id: 'dune-sea-whirl', name: 'Sand whirls', count: 1, ...TWISTER, radius: 4.4,
  damage: 5, tick: 0.6, chill: 0, roam: true, global: { cell: TWISTER_CELL },
  position(strike, { field, time, hash }) {
    const quiet = TWISTER.period - TWISTER.warn - TWISTER.active;
    // Seconds into this cycle, and so when it began.
    const into = strike.stage === 'idle' ? strike.progress * quiet
      : strike.stage === 'warn' ? quiet + strike.progress * TWISTER.warn
        : quiet + TWISTER.warn + strike.progress * TWISTER.active;
    stormAt(time - into, undefined, born);
    if (!twisterExists(hash(5), born.intensity)) {
      strike.stage = 'idle';
      return;
    }
    const cell = field.cell ?? TWISTER_CELL;
    // Forms at a random spot of its square, then drifts with the wind, a little off line.
    const heading = born.angle + (hash(2) - 0.5) * 1.5;
    const travel = Math.max(0, into - quiet) * (1.3 + hash(3) * 1.5 + born.intensity * 1.5);
    strike.x = field.x + (hash(1) - 0.5) * cell * 0.9 + Math.cos(heading) * travel;
    strike.z = field.z + (hash(4) - 0.5) * cell * 0.9 + Math.sin(heading) * travel;
  },
  inside(api, strike, dt) {
    const dx = strike.x - api.player.x;
    const dz = strike.z - api.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const step = Math.min(d, WHIRL_PULL * dt);
    api.pushPlayer((dx / d) * step, (dz / d) * step);
  },
};

// ---- Boss. ----
/** Surfaces at the spot it marked, or as near to it as the ground and its arena allow. */
function surface(api, boss) {
  const dx = boss.targetX - boss.x;
  const dz = boss.targetZ - boss.z;
  for (let t = 1; t > 0.05; t -= 0.1) {
    const x = boss.x + dx * t;
    const z = boss.z + dz * t;
    if (Math.hypot(x - boss.homeX, z - boss.homeZ) > WYRM.leash || !isClear(api.map, x, z, WYRM.body)) continue;
    boss.x = x;
    boss.z = z;
    return;
  }
}

const wyrm = {
  name: 'Dune Wyrm',
  special: {
    name: 'Deep Strike', windup: 1.35, radius: WYRM.radius, aim: 'player',
    fire(api, boss) {
      const x = boss.targetX;
      const z = boss.targetZ;
      surface(api, boss);
      const { player } = api;
      const d = Math.hypot(player.x - x, player.z - z);
      if (d <= WYRM.radius + PLAYER_RADIUS) {
        api.hurtPlayer(WYRM.damage);
        const ux = d > 0.05 ? (player.x - x) / d : 1;
        const uz = d > 0.05 ? (player.z - z) / d : 0;
        api.pushPlayer(ux * 4, uz * 4);
        boss.touch = Math.max(boss.touch, 0.8); // the eruption is the hit; no bite on top of it
      }
      // Flung rubble flies outwards from the crater, never appearing on top of the player.
      for (let i = 0; i < WYRM.shots; i++) {
        const a = (i / WYRM.shots) * Math.PI * 2;
        const sx = x + Math.cos(a) * 4.5;
        const sz = z + Math.sin(a) * 4.5;
        if (Math.hypot(player.x - sx, player.z - sz) < 3) continue;
        api.enemyShot(sx, sz, a, { speed: 11, damage: 11, life: 2.4 });
      }
      api.ring('hostile', x, z, WYRM.radius, 0.55);
      api.fx('dune-sea-breach', x, z);
    },
  },
};

// ---- Station: a stepped pyramid. ----
const part = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, ...effects, desc });

const station = {
  name: 'Mirage Ziggurat',
  nodes: [
    part('rack', 'Dart Rack', [1.5, 1], 330, { add: { start_missile: 1 } }, 'Loads a seeker missile launcher before each drop.'),
    part('plate', 'Stone Plate', [0, 1], 500, { add: { maxHp: 40, armor: 1 } }, 'Fused sandstone slabs thicken your armour.'),
    part('cistern', 'Cistern', [3, 1], 480, { add: { oxygen: 50 } }, 'Deep tanks hold more air for long desert walks.'),
    part('kiln', 'Fuse Kiln', [1.5, 2.4], 760, { mul: { power_missile: 1.2 } }, 'Bakes hotter charges into every missile.'),
    part('well', 'Oasis Well', [0.5, 2.25], 900, { add: { regen: 1.1 } }, 'Cool water mends you as you travel.'),
    part('bazaar', 'Bazaar', [2.5, 2.25], 850, { add: { creditGain: 0.25, pickupRadius: 2.5 } }, 'Traders fetch loose gems and pay more for salvage.'),
    part('awning', 'Sun Awning', [1, 3.5], 1200, { add: { maxBarrier: 60, barrierRegen: 3, maxShields: 1 } }, 'A shimmering canopy that shields you and quickly recovers.'),
    part('watch', 'Watch Post', [2, 3.5], 1150, { add: { towerGun: 18, towerHeal: 2.5 } }, 'Rebuilt towers open fire and shelter you nearby.'),
    part('silo', 'Deep Silo', [1.5, 4.5], 1650, { add: { start_missile: 1 }, mul: { power_missile: 1.15 } }, 'A buried silo adds a second stage to your launcher.'),
    part('capstone', 'Capstone', [1.5, 5.5], 2580, { add: { projectiles: 1 }, mul: { power_missile: 1.25 } }, 'Crowns the ziggurat: every weapon fires one more shot.'),
  ],
  links: [
    ['dock', 'rack'], ['rack', 'plate'], ['rack', 'cistern'], ['rack', 'kiln'],
    ['plate', 'well'], ['cistern', 'bazaar'], ['well', 'awning'], ['bazaar', 'watch'],
    ['kiln', 'silo'], ['silo', 'capstone'],
  ],
};

export default {
  id: 'dune-sea', name: 'Dune Sea', seed: 6173, threat: 2.95, focus: 'missile',
  floaters: false,
  colors: { sky: 0x1c0e06, ground: 0xb07a38, accent: 0xffd36a, enemy: 0x9a3a22 },
  theme: {
    regionTints: [0xffffff, 0xf2d2a8, 0xffe8b8, 0xe0b898],
    mountain: { foot: 0x6a2e16, mid: 0xb0602c, top: 0xeab070 },
    ravine: { rim: 0xf4cc84, wall: 0x6e3618, deep: 0x0c0402 },
    wall: { base: 0x6b5034, mid: 0xcaa469, alt: 0xae8650, top: 0xf2dca8 },
    river: { surface: 0x8a6030, bank: 0x5a3a1c, rim: 0xe8c080, glow: false, flow: 0 },
    deck: { plank: 0x8c6a44, alt: 0x70522f, post: 0xe4c894 },
    pebble: 0x8a5a2c,
    wallHeight: [1.4, 2.2],
    minimap: { ground: '#b8843e', mountain: '#4a2010', ravine: '#0c0402', river: '#8a6030', wall: '#f2dca8', deck: '#d0b080' },
  },
  style: { borders: { open: 0.32, mountain: 0.32, ravine: 0.26, wall: 0.1 }, rivers: 0, peaks: 11, cracks: 8, ruins: 10, clusters: 0, pocket: 'mountain' },
  enemies: [scarab, borer, stinger],
  ability: burrow,
  hazard: whirl,
  boss: wyrm,
  station,
};
