// Brood Hollow: a living hive world. Rules only: no three, no DOM.

const LARVA = 0; // the kinds this planet's creatures replace
const EGG = 1;
const SPITTER = 2;

export const TUNING = Object.freeze({
  decoy: Object.freeze({ pullRadius: 16, pullEvery: 0.4, blastRadius: 12, damage: 110 }),
  packSize: 3,
  hatchlings: 2,
  hatchlingHealth: 0.7,
  spit: Object.freeze({ near: 5, far: 22, windup: 0.8, rest: 6, shots: 3, spread: 0.24, speed: 10, damage: 8, life: 2.4 }),
  clutch: Object.freeze({ eggs: 6, enraged: 8, ring: 7, fanShots: 7, fanSpread: 0.2, fanEvery: 0.5 }),
});

// A creature's e.mode: 0 is fresh (it is reset on spawn).
const FOLLOWER = 1; // a larva that was itself spawned, so it never calls a pack
const LEADER = 2;   // a larva that has already called its pack
const SPITTING = 1; // a spitter winding up

/** Spawns a larva that cannot call a pack of its own. */
function hatch(api, x, z, tag) {
  const child = api.spawn(x, z, LARVA, tag);
  if (child) child.mode = FOLLOWER;
  return child;
}

const larva = {
  id: 'brood-hollow-larva',
  hp: 11, speed: 4.7, damage: 4.5, radius: 0.5, xp: 1, creditChance: 0.02, knockback: 1.4,
  color: 0xe9a3b4,
  eye: { x: 0.12, y: 0.42, z: 0.62, size: 0.08 },
  update(e, api, dt, move) {
    if (e.mode === 0) {
      e.mode = LEADER;
      for (let i = 1; i < TUNING.packSize; i++) {
        const a = e.phase + i * ((Math.PI * 2) / TUNING.packSize);
        hatch(api, e.x + Math.cos(a) * 1.3, e.z + Math.sin(a) * 1.3, e.tag);
      }
    }
    if (move.distance < 4) return;
    // Wriggles as it comes.
    const turn = Math.sin(e.age * 8 + e.uid) * 0.45;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const { hx, hz } = move;
    move.hx = hx * c - hz * s;
    move.hz = hx * s + hz * c;
  },
};

const eggCarrier = {
  id: 'brood-hollow-carrier',
  hp: 20, speed: 3.5, damage: 6, radius: 0.9, xp: 2, knockback: 0.9,
  color: 0xd98a35,
  eye: { x: 0.2, y: 0.62, z: 0.98, size: 0.11 },
  onDeath(e, api) {
    // Always two, across the line it was walking. Larvae do not split.
    for (let i = 0; i < TUNING.hatchlings; i++) {
      const side = i % 2 ? 1 : -1;
      const child = hatch(api, e.x + e.faceZ * side * 0.9, e.z - e.faceX * side * 0.9, e.tag)
        ?? hatch(api, e.x, e.z, e.tag); // beside a wall: where the carrier stood
      if (!child) continue;
      child.hp *= TUNING.hatchlingHealth;
      child.cooldown = 0.8; // a moment before the first bite
    }
    api.fx('brood-hollow-hatch', e.x, e.z);
  },
};

const spitter = {
  id: 'brood-hollow-spitter',
  hp: 95, speed: 2.1, damage: 15, radius: 1.4, xp: 6, knockback: 0.3,
  color: 0x86b32c,
  eye: { x: 0.2, y: 2.35, z: 1.22, size: 0.14 },
  init(e, api) {
    e.clock = 1.5 + api.rng() * 3;
  },
  update(e, api, dt, move) {
    const s = TUNING.spit;
    const lured = move.stop === 0; // chasing a decoy: it does not shoot at the player
    e.clock = Math.max(0, e.clock - dt);
    if (e.mode === SPITTING) {
      if (lured) {
        e.mode = 0;
        e.clock = 2;
        return;
      }
      // Stands still, facing the spot it chose, so the spit can be sidestepped.
      move.hx = e.aimX;
      move.hz = e.aimZ;
      move.speed = 0;
      if (e.clock > 0) return;
      const angle = Math.atan2(e.aimZ, e.aimX);
      for (let i = 0; i < s.shots; i++) {
        api.enemyShot(e.x + e.aimX * e.radius, e.z + e.aimZ * e.radius, angle + (i - (s.shots - 1) / 2) * s.spread,
          { speed: s.speed, damage: s.damage, life: s.life });
      }
      api.fx('brood-hollow-spit', e.x + e.aimX * e.radius, e.z + e.aimZ * e.radius);
      e.mode = 0;
      e.clock = s.rest + api.rng() * 2;
    } else if (e.clock <= 0 && !lured && move.distance > s.near && move.distance < s.far) {
      const { player } = api;
      e.aimX = (player.x - e.x) / move.distance;
      e.aimZ = (player.z - e.z) / move.distance;
      e.mode = SPITTING;
      e.clock = s.windup;
      api.fx('brood-hollow-gulp', e.x, e.z);
    }
  },
};

const enemies = [];
enemies[LARVA] = larva;
enemies[EGG] = eggCarrier;
enemies[SPITTER] = spitter;

/** Drags creatures in towards the hologram. */
function tug(api, x, z) {
  api.forEachEnemy(x, z, TUNING.decoy.pullRadius, (e, i, d) => {
    if (d < 3) return;
    const force = Math.min(30, (d - 2) * 8) * (e.radius > 1.2 ? 0.5 : 1);
    e.kx = ((x - e.x) / d) * force;
    e.kz = ((z - e.z) / d) * force;
  });
}

const DECOY_TIME = 3.5;

const ability = {
  id: 'brood-hollow-decoy', name: 'Decoy Burst', duration: DECOY_TIME, cooldown: 15,
  start(api, state) {
    const { x, z } = api.player;
    state.data.x = x;
    state.data.z = z;
    state.data.wait = 0;
    api.setLure(x, z, DECOY_TIME + 0.1);
    api.ring('field', x, z, TUNING.decoy.pullRadius, 0.6);
    api.fx('brood-hollow-decoy', x, z);
  },
  step(api, state, dt) {
    const { data } = state;
    data.wait -= dt;
    if (data.wait > 0) return;
    data.wait += TUNING.decoy.pullEvery;
    tug(api, data.x, data.z);
  },
  end(api, state) {
    const { x, z } = state.data;
    const { blastRadius, damage } = TUNING.decoy;
    api.clearLure();
    api.clearHostile(x, z, blastRadius);
    api.blast(x, z, blastRadius, { damage: api.power(damage), force: 45, stun: 0.8 });
    api.ring('blast', x, z, blastRadius, 0.55);
    api.fx('brood-hollow-burst', x, z);
  },
};

const hazard = {
  id: 'brood-hollow-acid', name: 'Acid pools',
  count: 7, period: 7.5, warn: 1.3, active: 3.8, radius: 2.8,
  damage: 5, tick: 0.5, chill: 0, roam: true,
};

const special = {
  name: 'Clutch', windup: 1.3, radius: 9, aim: 'player', duration: 1.2,
  /** Eggs burst round the marked spot, and acid lands in the middle of it. */
  fire(api, boss) {
    const c = TUNING.clutch;
    const eggs = boss.hp < boss.maxHp * 0.5 ? c.enraged : c.eggs;
    const turn = api.rng() * Math.PI * 2;
    for (let i = 0; i < eggs; i++) {
      const a = turn + (i / eggs) * Math.PI * 2;
      const x = boss.targetX + Math.cos(a) * c.ring;
      const z = boss.targetZ + Math.sin(a) * c.ring;
      const child = hatch(api, x, z, null);
      if (!child) continue;
      child.cooldown = 0.8;
      api.fx('brood-hollow-hatch', x, z);
    }
    api.mortar(boss.x, boss.z, boss.targetX, boss.targetZ, { delay: 0.7, radius: 4.5, damage: 24 });
    api.fx('brood-hollow-clutch', boss.targetX, boss.targetZ);
  },
  /** Then two fans of acid at wherever the player has got to. */
  during(api, boss, dt) {
    const c = TUNING.clutch;
    // One volley each time the remaining time passes a mark.
    const volley = Math.ceil(boss.clock / c.fanEvery);
    if (volley === Math.ceil((boss.clock + dt) / c.fanEvery) || volley < 1 || volley > 2) return;
    const aim = Math.atan2(api.player.z - boss.z, api.player.x - boss.x);
    const offset = volley === 1 ? c.fanSpread / 2 : 0; // the second fan fills the first one's gaps
    for (let i = 0; i < c.fanShots; i++) {
      const a = aim + (i - (c.fanShots - 1) / 2) * c.fanSpread + offset;
      api.enemyShot(boss.x + Math.cos(a) * 3, boss.z + Math.sin(a) * 3, a, { speed: 13, damage: 11, life: 3 });
    }
    api.fx('brood-hollow-spit', boss.x + Math.cos(aim) * 3, boss.z + Math.sin(aim) * 3);
  },
};

const part = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, desc, ...effects });

// A womb of chambers: two curving flanks closing on the queen's cell.
const station = {
  name: 'Hive Cradle',
  nodes: [
    part('membrane', 'Ward Membrane', [1.5, 1], 360, { add: { start_forcefield: 1 } }, 'A living field wraps your suit before each drop.'),
    part('bladder', 'Air Bladder', [0.25, 0.75], 420, { add: { oxygen: 50 } }, 'A grafted air sac keeps you breathing for longer.'),
    part('chitin', 'Chitin Hull', [0.25, 2], 640, { add: { maxHp: 40, armor: 1 } }, 'Plates of shed hive armour bolted to your suit.'),
    part('sap', 'Amber Sap', [2.75, 1.75], 720, { add: { regen: 1 } }, 'Warm resin seals your wounds as you move.'),
    part('organ', 'Pulse Organ', [1.5, 2.75], 900, { mul: { power_forcefield: 1.25 } }, 'A beating organ drives the forcefield much harder.'),
    part('quills', 'Quill Towers', [0, 3.5], 960, { add: { towerGun: 20, towerHeal: 3 } }, 'Rebuilt towers fire quills and heal you while you stand near.'),
    part('eggshell', 'Egg Shield', [3.25, 3], 1080, { add: { maxBarrier: 60, barrierRegen: 3, maxShields: 1 } }, 'A hard glowing shell that grows back after each blow.'),
    part('nest', 'Drone Nest', [2.75, 4.25], 1500, { add: { start_hivemind: 1 } }, 'A tamed Hivemind launches with you.'),
    part('venom', 'Venom Gland', [0.5, 4.75], 1900, { mul: { might: 1.12 } }, 'Coats every weapon in the brood\'s own acid.'),
    part('queen', 'Queen Cell', [1.75, 5.25], 2920, { add: { start_forcefield: 1 }, mul: { power_forcefield: 1.25 } }, 'The heart of the hive swells your forcefield to full strength.'),
  ],
  links: [
    ['dock', 'membrane'], ['dock', 'bladder'],
    ['membrane', 'chitin'], ['membrane', 'sap'], ['membrane', 'organ'],
    ['chitin', 'quills'], ['sap', 'eggshell'], ['quills', 'venom'], ['eggshell', 'nest'],
    ['organ', 'queen'], ['venom', 'queen'], ['nest', 'queen'],
  ],
};

export default {
  id: 'brood-hollow', name: 'Brood Hollow', seed: 90917, threat: 3.2, focus: 'forcefield',
  floaters: false,
  colors: { sky: 0x14040f, ground: 0x6e2c52, accent: 0xffb22e, enemy: 0xd8668c },
  theme: {
    regionTints: [0xffffff, 0xf0c0d0, 0xd8b0e8, 0xffd8c0],
    mountain: { foot: 0x4a1c34, mid: 0x9a7078, top: 0xeaddc4 }, // flesh rising to bare bone
    ravine: { rim: 0xe8b4a8, wall: 0x5a1636, deep: 0x0a0106 },
    wall: { base: 0x6a2410, mid: 0xe08a18, alt: 0xc86a10, top: 0xffd860 }, // amber egg clusters
    river: { surface: 0x9ade1c, bank: 0x3a5208, rim: 0xeaff7a, glow: true, flow: 0.035 },
    deck: { plank: 0xcab89a, alt: 0xa89478, post: 0xf0e4cc },
    pebble: 0x5a2444,
    crystals: true,
    wallHeight: [1.4, 1],
    minimap: { ground: '#7a3660', mountain: '#d2bda8', ravine: '#0c0208', river: '#a6e824', wall: '#ffb22e', deck: '#e0cca8' },
  },
  style: {
    borders: { open: 0.34, mountain: 0.24, ravine: 0.24, wall: 0.18 },
    rivers: 1, peaks: 9, cracks: 7, ruins: 2, clusters: 11, pocket: 'wall',
  },
  enemies,
  ability,
  hazard,
  boss: { name: 'The Brood Mother', special },
  station,
};
