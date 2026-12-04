// Corona Forge, the finale: the mega-forge of the giants, still burning under a star-lit furnace sky.
// Colossal swords stand in the ground, anvils and ingot stacks are the walls, channels of molten metal
// are the rivers. (Ids keep the old names so saves stay valid.) Pure: no three, no DOM.
import { PLAYER_RADIUS, STRUCTURE_RADIUS } from '../../core/config.js?v=e2234b1';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---- Slag crawlers (id: ember): the closer they get, the hotter and faster they come. ----
export const EMBER = Object.freeze({ near: 4, far: 22, boost: 0.8 });

// ---- Ember sprites (id: moth): flutter in, hang for a moment, dive in a straight line, pull away. ----
export const MOTH = Object.freeze({
  FLUTTER: 0, POISE: 1, DIVE: 2, CLIMB: 3,
  reach: 10, poise: 0.55, dive: 0.7, diveSpeed: 3, climb: 0.8, rest: 1.4,
});

function mothUpdate(e, api, dt, move) {
  e.clock -= dt;
  if (e.mode === MOTH.POISE) {
    move.speed = 0;
    if (e.clock > 0) return;
    // The line of the dive is fixed here, so stepping aside dodges it.
    e.mode = MOTH.DIVE;
    e.clock = MOTH.dive;
    e.aimX = move.hx;
    e.aimZ = move.hz;
  } else if (e.mode === MOTH.DIVE) {
    move.hx = e.aimX;
    move.hz = e.aimZ;
    move.speed *= MOTH.diveSpeed;
    move.stop = 0;
    if (e.clock > 0) return;
    e.mode = MOTH.CLIMB;
    e.clock = MOTH.climb;
  } else if (e.mode === MOTH.CLIMB) {
    // Peels off to one side of the way it came.
    const turn = e.uid % 2 ? 0.7 : -0.7;
    const x = -e.aimX * Math.cos(turn) + e.aimZ * Math.sin(turn);
    const z = -e.aimX * Math.sin(turn) - e.aimZ * Math.cos(turn);
    move.hx = x;
    move.hz = z;
    move.stop = 0;
    if (e.clock > 0) return;
    e.mode = MOTH.FLUTTER;
    e.clock = MOTH.rest;
  } else if (e.clock <= 0 && move.distance < MOTH.reach && move.distance > 3) {
    e.mode = MOTH.POISE;
    e.clock = MOTH.poise;
    move.speed = 0;
    api.fx('corona-forge-poise', e.x, e.z);
  } else {
    // An unsteady, weaving flight.
    const sway = Math.sin(e.age * 4.5 + e.uid) * 0.75;
    const { hx, hz } = move;
    move.hx = hx * Math.cos(sway) - hz * Math.sin(sway);
    move.hz = hx * Math.sin(sway) + hz * Math.cos(sway);
  }
}

// ---- Hammer golems (id: golem): plate armour that only stays off while it keeps being hit, then reforges. ----
export const GOLEM = Object.freeze({
  armour: 0.3,   // share of damage that gets through fresh plating
  hold: 0.9,     // seconds without a hit before the plating grows back
  erode: 0.55,   // per second, while under steady fire
  regrow: 0.8,   // per second, once left alone
  burst: Object.freeze({ delay: 0.9, radius: 4.5, damage: 22 }),
});

// e.aimX remembers the last health seen; e.clock is the time since it last dropped.
function golemUpdate(e, api, dt) {
  if (e.hp < e.aimX) e.clock = 0;
  else e.clock += dt;
  e.aimX = e.hp;
  if (e.clock < GOLEM.hold) {
    e.armor = Math.min(1, e.armor + GOLEM.erode * dt);
    if (e.armor >= 1 && e.mode === 0) {
      e.mode = 1;
      api.fx('corona-forge-crack', e.x, e.z);
    }
  } else if (e.armor > GOLEM.armour) {
    if (e.armor > 0.6 && e.armor - GOLEM.regrow * dt <= 0.6) api.fx('corona-forge-reforge', e.x, e.z);
    e.mode = 0;
    e.armor = Math.max(GOLEM.armour, e.armor - GOLEM.regrow * dt);
  }
}

// ---- Ability: a heat sink that soaks every blow, then lets it all go as one white-hot burst. ----
export const WARD = Object.freeze({ cap: 300, radius: 11, maxRadius: 24, base: 40, perDamage: 3.5 });
export const novaRadius = (stored = 0) => Math.min(WARD.maxRadius, WARD.radius + stored * 0.12);

const ability = {
  id: 'corona-forge-ward', name: 'Heat Sink', duration: 3.5, cooldown: 18,
  exitable: true, moveFactor: 1.15, hint: 'Soak hits, then burst',
  start(api, state) {
    state.data.stored = 0;
    api.ring('blast', api.player.x, api.player.z, 5, 0.4);
    api.fx('corona-forge-ward', api.player.x, api.player.z);
  },
  absorb(api, state, amount) {
    state.data.stored = Math.min(WARD.cap, (state.data.stored ?? 0) + amount);
    api.fx('corona-forge-soak', api.player.x, api.player.z);
    return true;
  },
  end(api, state) {
    const { x, z } = api.player;
    const stored = state.data.stored ?? 0;
    const radius = novaRadius(stored);
    api.blast(x, z, radius, {
      damage: api.power(WARD.base) + stored * WARD.perDamage,
      force: 40 + stored * 0.2,
      stun: 0.5,
    });
    api.clearHostile(x, z, radius);
    api.ring('blast', x, z, radius, 0.6);
    api.ring('burst', x, z, radius * 0.6, 0.45);
    api.fx('corona-forge-nova', x, z);
  },
};

// ---- Hazard: molten splash. Two fans of molten metal in turn, each flung out from the middle of the field. ----
export const FLARE = Object.freeze({ segments: 5, spread: 0.34, from: 2.4, to: 11.2 });

const hazard = {
  id: 'corona-forge-flare', name: 'Molten splash',
  count: FLARE.segments * 2, period: 4.8, warn: 1.1, active: 2.1, radius: 1.9, damage: 11, tick: 0.6,
  // Even and odd strikes keep time together (the two arcs), half a period apart.
  grid: true,
  position(strike, { field, k, cycle }) {
    const arc = k % 2;
    const segment = Math.floor(k / 2) - (FLARE.segments - 1) / 2;
    // A new direction every cycle, shared by the whole arc.
    const angle = cycle * 2.39996 + arc * 2.6 + field.x * 0.37 + field.z * 0.23 + segment * FLARE.spread;
    const travel = strike.stage === 'active' ? clamp01(strike.progress) : 0;
    const reach = FLARE.from + (FLARE.to - FLARE.from) * travel;
    strike.x = field.x + Math.cos(angle) * reach;
    strike.z = field.z + Math.sin(angle) * reach;
  },
};

// ---- Boss: the Forge Colossus brings its hammer down; rings of fire roll out, each with two gaps that creep round. ----
export const RINGS = Object.freeze({ slots: 28, gap: 3, count: 3, every: 0.8, speed: 9, damage: 11, life: 3.4, drift: 2 });

function emitRing(api, boss) {
  const step = (Math.PI * 2) / RINGS.slots;
  const half = RINGS.slots / 2;
  const turn = boss.ringAim + boss.ringsFired * RINGS.drift * step * boss.ringSide;
  const edge = STRUCTURE_RADIUS.boss + PLAYER_RADIUS * 0.5;
  for (let i = 0; i < RINGS.slots; i++) {
    // Slots 0, 1 and the last of each half are left open.
    const slot = (i + 1) % half;
    if (slot < RINGS.gap) continue;
    const a = turn + i * step;
    api.enemyShot(boss.x + Math.cos(a) * edge, boss.z + Math.sin(a) * edge, a,
      { speed: RINGS.speed, damage: RINGS.damage, life: RINGS.life });
  }
  boss.ringsFired++;
  api.ring('hostile', boss.x, boss.z, 8, 0.4);
  api.fx('corona-forge-rings', boss.x, boss.z);
}

const boss = {
  name: 'Forge Colossus',
  special: {
    name: 'Anvil Rings', windup: 1.1, radius: 7, aim: 'self',
    duration: (RINGS.count - 1) * RINGS.every + 0.2,
    fire(api, b) {
      b.ringSide = api.rng() < 0.5 ? -1 : 1;
      // The first gap opens a short step to one side of the player.
      b.ringAim = Math.atan2(api.player.z - b.z, api.player.x - b.x) - b.ringSide * 0.55;
      b.ringsFired = 0;
      emitRing(api, b);
    },
    during(api, b) {
      const elapsed = this.duration - b.clock;
      while (b.ringsFired < RINGS.count && elapsed >= b.ringsFired * RINGS.every) emitRing(api, b);
    },
  },
};

// ---- Station: the giants' workshop, room by room, down to the star's heart. ----
const part = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, desc, ...effects });

const station = {
  name: 'Mega Forge',
  nodes: [
    part('forge', 'Great Forge', [1.5, 1], 400, { add: { start_blaster: 1 } },
      'A giant-sized hearth casts a plasma blaster for your suit before each drop.'),
    part('hull', 'Plate Rack', [0.5, 2], 700, { add: { maxHp: 40, armor: 1 } },
      'Racks of hammered plate toughen both the station and your armour.'),
    part('still', 'Bellows Hall', [2.5, 2], 800, { add: { oxygen: 60 } },
      'Great bellows pump fresh air into your tanks so you can stay out longer.'),
    part('crucible', 'Crucible', [1.5, 2.75], 1000, { mul: { power_blaster: 1.2 } },
      'White-hot molten metal makes every blaster bolt hit harder.'),
    part('mantle', 'Quench Trough', [0, 3], 1100, { add: { maxBarrier: 60, barrierRegen: 3, maxShields: 1 } },
      'A steaming trough that soaks damage and quickly recharges your barrier.'),
    part('beacon', 'Beacon Fire', [3, 3], 1200, { add: { towerGun: 24, towerAir: 2 } },
      'Rebuilt towers gain cannons and pipe air to you nearby.'),
    part('clinic', 'Cooling Bath', [0.5, 4.25], 1500, { add: { regen: 1.1 } },
      'Warm oil baths in your suit close wounds as you fight.'),
    part('foundry', 'Spear Foundry', [2.5, 4.25], 1700, { add: { start_missile: 1 } },
      'Casts seeking spear-missiles that launch with you.'),
    part('anvil', 'Twin Anvil', [1.5, 4.5], 1900, { add: { start_blaster: 1 }, mul: { power_blaster: 1.15 } },
      'A second anvil hammers out a stronger starting blaster.'),
    part('heart', 'Star Heart', [1.5, 5.5], 2600, { add: { projectiles: 1 }, mul: { power_blaster: 1.25 } },
      'The captive star that fired the forge burns again: every weapon splits.'),
  ],
  links: [
    ['dock', 'forge'], ['forge', 'hull'], ['forge', 'still'], ['forge', 'crucible'],
    ['hull', 'mantle'], ['still', 'beacon'], ['mantle', 'clinic'], ['beacon', 'foundry'],
    ['crucible', 'anvil'], ['clinic', 'anvil'], ['foundry', 'anvil'], ['anvil', 'heart'],
  ],
};

export default {
  id: 'corona-forge', name: 'Corona Forge', seed: 12012, threat: 3.5, focus: 'blaster',
  floaters: false,
  colors: { sky: 0x170806, ground: 0x66504f, accent: 0xfff0b0, enemy: 0xe8923c },
  theme: {
    // Lit by furnace light: white-gold, warm slag, and steel-blue shadow patches.
    regionTints: [0xffffff, 0xffd9b0, 0xb4c0dc, 0xf0c8a0],
    // Slag heaps: black clinker, rust, and a dull heat at the top.
    mountain: { foot: 0x161014, mid: 0x4c2c26, top: 0xc8683a },
    // Quench pits: a glowing lip over dark, heat-stained walls.
    ravine: { rim: 0xffc070, wall: 0x4a1c12, deep: 0x2a0802 },
    // Forged blocks: quenched steel with a heated, ember-lit top face.
    wall: { base: 0x14111a, mid: 0x3a4660, alt: 0x262c42, top: 0x8a4224 },
    river: { surface: 0xf26a10, bank: 0x6a1204, rim: 0xfff0b8, glow: true, flow: 0.07 },
    // Plated crossings over the molten channels, with lamp posts.
    deck: { plank: 0x4a4658, alt: 0x322f40, post: 0xffb454 },
    pebble: 0x2c2024,
    wallHeight: [3.6, 2.8],
    minimap: { ground: '#8a6a5c', mountain: '#3a2018', ravine: '#2a0802', river: '#ff7a1a', wall: '#6f84b4', deck: '#ffd890' },
  },
  // Aisles between giant anvils (wall clusters), halls of ingots (ruins) and long forge walls.
  style: {
    borders: { open: 0.12, mountain: 0.08, ravine: 0.2, wall: 0.6 },
    rivers: 2, peaks: 4, cracks: 7, ruins: 10, clusters: 34, pocket: 'wall',
  },
  enemies: [
    {
      id: 'corona-forge-ember', hp: 17, speed: 2.5, damage: 8, radius: 0.7, color: 0xd8501a,
      eye: { x: 0.18, y: 0.78, z: 0.62, size: 0.12 },
      update(e, api, dt, move) {
        move.speed *= 1 + EMBER.boost * clamp01((EMBER.far - move.distance) / (EMBER.far - EMBER.near));
      },
    },
    {
      id: 'corona-forge-moth', hp: 12, speed: 4.6, damage: 8, radius: 0.7, color: 0xffc040, flies: true,
      eye: { x: 0.2, y: 1.55, z: 0.78, size: 0.13 },
      init(e) { e.clock = 0.6; },
      update: mothUpdate,
    },
    {
      id: 'corona-forge-golem', hp: 80, speed: 2.1, damage: 18, radius: 1.5, color: 0xb8683a, knockback: 0.25,
      eye: { x: 0.24, y: 2.42, z: 0.68, size: 0.15 },
      init(e) {
        e.armor = GOLEM.armour;
        e.aimX = e.hp;
        e.clock = GOLEM.hold;
      },
      update: golemUpdate,
      onDeath(e, api) {
        // Its core goes up a moment later, inside a marked circle.
        api.mortar(e.x, e.z, e.x, e.z, GOLEM.burst);
        api.fx('corona-forge-burst', e.x, e.z);
      },
    },
  ],
  ability,
  hazard,
  boss,
  station,
};
