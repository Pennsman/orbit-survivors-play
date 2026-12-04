// Tidal Shelf: the reef flats of a drowned ocean world. Pure: no three, no DOM.
import { PLAYER_RADIUS } from '../../core/config.js?v=e2234b1';
import { ENEMY_TYPES } from '../../combat/balance.js?v=e2234b1';

export const CRAB = Object.freeze({ open: 2.4, openExtra: 1.6, tuck: 1.2, armor: 0.2, range: 26 });
export const SKIMMER = Object.freeze({ glide: 0.45, glideExtra: 0.35, glideFactor: 0.3, dart: 0.5, dartFactor: 2.3, range: 30 });
export const BLOAT = Object.freeze({ near: 6, far: 28, swell: 0.7, rest: 3.8, restExtra: 1.6, shotSpeed: 7, shotDamage: 10, shotLife: 4.2 });
export const WAVE = Object.freeze({ speed: 34, halfWidth: 9, reach: 3.5, drag: 9, damage: 26, structureDamage: 55, bossShove: 5, fling: 48, stun: 0.7 });
export const GEYSER = Object.freeze({ shove: 42 });
export const WHIRLPOOL = Object.freeze({ pull: 4.6, damage: 26 });

// ---- Creatures. ----

const crab = {
  id: 'tidal-shelf-crab', hp: 18, speed: 3.3, damage: 8, radius: 0.8,
  color: 0xe8704c, eye: { x: 0.2, y: 0.98, z: 0.66, size: 0.11 },
  init(e, api) {
    e.clock = 0.8 + api.rng() * 2.4;
  },
  /** Scuttles in a weave, and every so often tucks into its shell. */
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 1) {
      move.speed = 0;
      if (e.clock > 0) return;
      e.mode = 0;
      e.armor = 1;
      e.clock = CRAB.open + api.rng() * CRAB.openExtra;
      return;
    }
    if (e.clock <= 0 && move.distance < CRAB.range) {
      e.mode = 1;
      e.armor = CRAB.armor;
      e.clock = CRAB.tuck;
      move.speed = 0;
      return;
    }
    // Only weaves with a clear run at the player, so it never snags on the way round a wall.
    if (!e.direct || move.distance < 4) return;
    const turn = Math.sin(e.age * 4.5 + e.side * 1.6) * 0.8;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const { hx, hz } = move;
    move.hx = hx * cos - hz * sin;
    move.hz = hx * sin + hz * cos;
    move.speed *= 1.15;
  },
};

const skimmer = {
  id: 'tidal-shelf-skimmer', hp: 11, speed: 5.2, damage: 5, radius: 0.6, flies: true,
  color: 0x5fe0cc, eye: { x: 0.21, y: 1.02, z: 0.66, size: 0.1 },
  init(e, api) {
    e.clock = 0.3 + api.rng() * 0.6;
  },
  /** Hangs over the water, then darts along a fixed line, zigzagging in. */
  update(e, api, dt, move) {
    if (move.distance > SKIMMER.range) return;
    e.clock -= dt;
    if (e.mode === 0) {
      move.speed *= SKIMMER.glideFactor;
      if (e.clock > 0) return;
      const spread = move.distance > 7 ? 0.25 + api.rng() * 0.3 : 0.08;
      const angle = Math.atan2(move.hz, move.hx) + e.side * spread;
      e.side = -e.side;
      e.aimX = Math.cos(angle);
      e.aimZ = Math.sin(angle);
      e.mode = 1;
      e.clock = SKIMMER.dart;
      return;
    }
    move.hx = e.aimX;
    move.hz = e.aimZ;
    move.speed *= SKIMMER.dartFactor;
    move.stop = 0;
    if (e.clock <= 0) {
      e.mode = 0;
      e.clock = SKIMMER.glide + api.rng() * SKIMMER.glideExtra;
    }
  },
};

const bloat = {
  id: 'tidal-shelf-bloat', hp: 92, speed: 2.1, damage: 14, radius: 1.45,
  color: 0xa466c8, eye: { x: 0.42, y: 1.95, z: 0.92, size: 0.15 },
  init(e, api) {
    e.clock = 1.5 + api.rng() * 2;
  },
  /** Stops, swells, and spits a slow bolt of water. */
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === 1) {
      const dx = api.player.x - e.x;
      const dz = api.player.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      move.hx = dx / d;
      move.hz = dz / d;
      move.speed = 0;
      if (e.clock > 0) return;
      const x = e.x + move.hx * e.radius;
      const z = e.z + move.hz * e.radius;
      api.enemyShot(x, z, Math.atan2(dz, dx), { speed: BLOAT.shotSpeed, damage: BLOAT.shotDamage, life: BLOAT.shotLife });
      api.fx('tidal-shelf-spit', x, z);
      e.mode = 0;
      e.clock = BLOAT.rest + api.rng() * BLOAT.restExtra;
      return;
    }
    if (e.clock <= 0 && move.distance > BLOAT.near && move.distance < BLOAT.far) {
      e.mode = 1;
      e.clock = BLOAT.swell;
      move.speed = 0;
    }
  },
};

// ---- Ability: a wall of water that carries whatever it catches. ----

const surge = {
  id: 'tidal-shelf-surge', name: 'Tidal Wave', duration: 1.15, cooldown: 13, hint: 'Surges the way you face',
  start(api, state) {
    const length = Math.hypot(state.dirX, state.dirZ);
    if (length < 0.01) {
      state.dirX = 0;
      state.dirZ = -1;
    } else {
      state.dirX /= length;
      state.dirZ /= length;
    }
    Object.assign(state.data, { x: api.player.x, z: api.player.z, t: 0, front: 0, caught: new Set(), struck: new Set() });
    api.fx('tidal-shelf-wave', api.player.x, api.player.z);
  },
  step(api, state, dt) {
    const d = state.data;
    const { dirX, dirZ } = state;
    d.t += dt;
    d.front = WAVE.speed * d.t;
    const cx = d.x + dirX * d.front;
    const cz = d.z + dirZ * d.front;
    api.forEachEnemy(cx, cz, WAVE.halfWidth + WAVE.drag, (e, i) => {
      const along = (e.x - d.x) * dirX + (e.z - d.z) * dirZ;
      const side = Math.abs((e.z - d.z) * dirX - (e.x - d.x) * dirZ);
      if (side > WAVE.halfWidth + e.radius) return;
      const gap = d.front - along; // how far behind the crest
      if (!d.caught.has(e.uid)) {
        if (gap < -(e.radius + 0.8) || gap > WAVE.reach || along < -2.5) return;
        d.caught.add(e.uid);
        // The water knocks shells open and breaks off whatever the creature was doing.
        e.armor = 1;
        e.mode = 0;
        e.clock = 1.5;
        if (api.damageEnemy(i, api.power(WAVE.damage))) return;
      } else if (gap > WAVE.drag) return; // left behind, usually against a barrier
      e.frozen = 0;
      e.stun = Math.max(e.stun, WAVE.stun);
      e.cooldown = Math.max(e.cooldown, WAVE.stun);
      const carry = Math.min(gap + 1, WAVE.speed * 1.4 * dt);
      if (carry <= 0) return;
      if (ENEMY_TYPES[e.type].flies) {
        e.x += dirX * carry;
        e.z += dirZ * carry;
      } else api.move(e, dirX * carry, dirZ * carry, Math.min(1.1, e.radius * 0.85));
    });
    for (const s of api.structures()) {
      if (d.struck.has(s)) continue;
      const along = (s.x - d.x) * dirX + (s.z - d.z) * dirZ;
      const side = Math.abs((s.z - d.z) * dirX - (s.x - d.x) * dirZ);
      if (side > WAVE.halfWidth + 2.5 || along < -2.5 || Math.abs(d.front - along) > 3) continue;
      d.struck.add(s);
      if (s.type === 'boss') api.move(s, dirX * WAVE.bossShove, dirZ * WAVE.bossShove, 2.2);
      api.damageStructure(s, api.power(WAVE.structureDamage));
    }
    for (let off = -6; off <= 6; off += 6) api.clearHostile(cx - dirZ * off, cz + dirX * off, 3.6);
  },
  /** The wave breaks, throwing its load a little further. */
  end(api, state) {
    const d = state.data;
    if (!d.caught) return;
    const cx = d.x + state.dirX * d.front;
    const cz = d.z + state.dirZ * d.front;
    api.forEachEnemy(cx, cz, WAVE.halfWidth + WAVE.drag, (e) => {
      if (!d.caught.has(e.uid)) return;
      e.kx = state.dirX * WAVE.fling;
      e.kz = state.dirZ * WAVE.fling;
    });
    api.fx('tidal-shelf-break', cx, cz);
  },
};

// ---- Hazard: geysers. ----

const geyser = {
  id: 'tidal-shelf-geyser', name: 'Geysers', count: 7, period: 5, warn: 1.4, active: 0.7,
  radius: 3.1, damage: 11, tick: 0, chill: 0, roam: false,
  /** Throws whoever stands on it out and away. */
  inside(api, strike, dt) {
    const { player } = api;
    let dx = player.x - strike.x;
    let dz = player.z - strike.z;
    let d = Math.hypot(dx, dz);
    if (d < 0.05) {
      // Dead centre: thrown back the way they came.
      dx = -(player.dirX || 0);
      dz = -(player.dirZ || 0);
      d = Math.hypot(dx, dz);
      if (d < 0.05) {
        dx = 1;
        dz = 0;
        d = 1;
      }
    }
    const step = GEYSER.shove * dt;
    api.pushPlayer((dx / d) * step, (dz / d) * step);
  },
};

// ---- Boss. ----

const leviathan = {
  name: 'Reef Leviathan',
  special: {
    name: 'Whirlpool', windup: 1.0, radius: 11, aim: 'player', duration: 2.2,
    fire(api, boss) {
      api.ring('frost', boss.targetX, boss.targetZ, 11, 0.8);
      api.fx('tidal-shelf-whirl', boss.targetX, boss.targetZ);
    },
    /** Drags the player to the eye of the pool, then crashes down on it. */
    during(api, boss, dt) {
      const { player } = api;
      const dx = boss.targetX - player.x;
      const dz = boss.targetZ - player.z;
      const d = Math.hypot(dx, dz);
      const { radius } = leviathan.special;
      if (d <= radius + 1.5 && d > 0.05) {
        const step = Math.min(d, WHIRLPOOL.pull * dt);
        api.pushPlayer((dx / d) * step, (dz / d) * step);
      }
      if (boss.clock > 0) return;
      if (Math.hypot(boss.targetX - player.x, boss.targetZ - player.z) <= radius + PLAYER_RADIUS * 0.5) {
        api.hurtPlayer(WHIRLPOOL.damage);
      }
      api.ring('hostile', boss.targetX, boss.targetZ, radius, 0.6);
      api.fx('tidal-shelf-crash', boss.targetX, boss.targetZ);
    },
  },
};

// ---- Station: a broken atoll closing round a lagoon. ----

const station = {
  name: 'Coral Atoll',
  nodes: [
    { id: 'wheel', name: 'Tide Wheel', at: [1.5, 1], cost: 320, add: { start_orbital: 1 }, desc: 'Spins up orbiting blades before each drop.' },
    { id: 'breakwater', name: 'Breakwater', at: [0.5, 1.5], cost: 480, add: { maxHp: 40, armor: 1 }, desc: 'Reef stone shoring up the hull and your armour.' },
    { id: 'pearl', name: 'Pearl Vats', at: [2.5, 1.5], cost: 540, add: { regen: 1 }, desc: 'Living nacre knits wounds closed on the move.' },
    { id: 'kelp', name: 'Kelp Lungs', at: [0, 2.75], cost: 650, add: { oxygen: 60, airDrop: 5 }, desc: 'Farmed kelp fills bigger tanks and draws out gas carriers.' },
    { id: 'lantern', name: 'Lighthouse', at: [3, 2.75], cost: 720, add: { towerGun: 18, towerChill: 0.2 }, desc: 'Rebuilt towers fire chilling jets at nearby enemies.' },
    { id: 'shell', name: 'Shell Ward', at: [0, 4], cost: 950, add: { maxBarrier: 60, barrierRegen: 3, maxShields: 1 }, desc: 'A nautilus field that soaks up hits and regrows.' },
    { id: 'moon', name: 'Moon Pool', at: [3, 4], cost: 1040, mul: { power_orbital: 1.25 }, desc: 'Tidal pull whips the orbiting blades much harder.' },
    { id: 'current', name: 'Rip Current', at: [0.5, 5], cost: 1200, mul: { moveSpeed: 1.08, cooldown: 0.93 }, desc: 'Flow turbines quicken your stride and your weapons.' },
    { id: 'trawl', name: 'Trawl Net', at: [2.5, 5], cost: 1500, add: { pickupRadius: 3, creditGain: 0.25 }, desc: 'Drags in distant gems and salvage from the deep.' },
    { id: 'maelstrom', name: 'Maelstrom', at: [1.5, 4], cost: 2500, add: { start_orbital: 1, projectiles: 1 }, mul: { power_orbital: 1.2 }, desc: 'The lagoon churns again: stronger orbitals and an extra shot everywhere.' },
  ],
  links: [
    ['dock', 'wheel'], ['wheel', 'breakwater'], ['wheel', 'pearl'], ['breakwater', 'kelp'], ['pearl', 'lantern'],
    ['kelp', 'shell'], ['lantern', 'moon'], ['shell', 'current'], ['moon', 'trawl'],
    ['current', 'maelstrom'], ['trawl', 'maelstrom'],
  ],
};

export default {
  id: 'tidal-shelf', name: 'Tidal Shelf', seed: 6217, threat: 2.8, focus: 'orbital',
  floaters: false,
  colors: { sky: 0x06182a, ground: 0x446679, accent: 0xff8c96, enemy: 0xe86a78 },
  theme: {
    regionTints: [0xffffff, 0xc8dcf0, 0xf4d4d8, 0xc0e8e0],
    mountain: { foot: 0x182c3a, mid: 0x39566a, top: 0x93aebc },
    ravine: { rim: 0xf0a8a4, wall: 0x24485c, deep: 0x010810 },
    wall: { base: 0x5c2440, mid: 0xd8607c, alt: 0xee8a76, top: 0xffcabc },
    river: { surface: 0x11587e, bank: 0x1c3c52, rim: 0xc8f4f4, glow: false, flow: 0.05 },
    deck: { plank: 0xc99a8c, alt: 0xa87c76, post: 0xf6d8cc },
    pebble: 0xb86c76,
    crystals: false,
    wallHeight: [2, 2.6],
    minimap: { ground: '#4c7084', mountain: '#172a38', ravine: '#02090f', river: '#1788b8', wall: '#f0828e', deck: '#e0b8a4' },
  },
  style: {
    borders: { open: 0.34, mountain: 0.14, ravine: 0.22, wall: 0.3 },
    rivers: 2, peaks: 5, cracks: 7, ruins: 2, clusters: 12, pocket: 'wall',
  },
  enemies: [crab, skimmer, bloat],
  ability: surge,
  hazard: geyser,
  boss: leviathan,
  station,
};
