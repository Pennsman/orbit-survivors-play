// Storm Spire: wind-blasted plateaus above endless cloud. Pure: no three, no DOM.
import { PLAYER_RADIUS, STRUCTURE_RADIUS } from '../../core/config.js?v=e2234b1';
import { isClear, reachableCells, cellX, cellZ } from '../../core/map.js?v=e2234b1';
import { walkLine } from '../../combat/math.js?v=e2234b1';

// ---- Ability: a lightning blink. ----
export const BLINK = Object.freeze({
  range: 24,       // furthest jump
  step: 0.5,       // how finely a landing spot is searched for
  width: 3.5,      // half width of the shocked path
  arrival: 7,      // burst radius where you land
  pathDamage: 48,
  arrivalDamage: 26,
  stun: 1.1,
});

const reach = new WeakMap(); // map -> the cells that can be walked to

/** True if the player may appear at (x, z): open, joined to the rest of the map, not inside a structure. */
function canLand(api, x, z) {
  const { map } = api;
  if (!isClear(map, x, z, PLAYER_RADIUS)) return false;
  let cells = reach.get(map);
  if (!cells) {
    cells = reachableCells(map, api.player.x, api.player.z);
    reach.set(map, cells);
  }
  if (!cells[cellZ(map, z) * map.cols + cellX(map, x)]) return false;
  return api.structures().every((s) => Math.hypot(s.x - x, s.z - z) >= (STRUCTURE_RADIUS[s.type] ?? 0) + PLAYER_RADIUS);
}

/** Distance from (x, z) to the segment from a to b. */
function toSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz;
  const t = length > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function blink(api, state) {
  const { player } = api;
  const length = Math.hypot(state.dirX, state.dirZ);
  const ux = length > 0.001 ? state.dirX / length : 0;
  const uz = length > 0.001 ? state.dirZ / length : -1;
  const ax = player.x;
  const az = player.z;
  // The furthest good spot wins: drops, walls and spires in between do not matter.
  let travel = BLINK.range;
  while (travel > 0 && !canLand(api, ax + ux * travel, az + uz * travel)) travel -= BLINK.step;
  travel = Math.max(0, travel);
  const bx = ax + ux * travel;
  const bz = az + uz * travel;
  player.x = bx;
  player.z = bz;
  Object.assign(state.data, { fromX: ax, fromZ: az, toX: bx, toZ: bz });

  const damage = api.power(BLINK.pathDamage);
  api.forEachEnemy((ax + bx) / 2, (az + bz) / 2, travel / 2 + BLINK.width, (e, i) => {
    if (toSegment(e.x, e.z, ax, az, bx, bz) > BLINK.width + e.radius) return;
    e.stun = Math.max(e.stun, BLINK.stun);
    e.cooldown = Math.max(e.cooldown, BLINK.stun);
    api.damageEnemy(i, damage, ux, uz, 6);
  });
  for (const s of api.structures()) {
    if (toSegment(s.x, s.z, ax, az, bx, bz) > BLINK.width + (STRUCTURE_RADIUS[s.type] ?? 2)) continue;
    api.damageStructure(s, damage * 2);
    if (s.type === 'boss') s.stun = Math.max(s.stun, 0.5);
  }
  api.blast(bx, bz, BLINK.arrival, { damage: api.power(BLINK.arrivalDamage), force: 28, stun: 0.6, structures: false });
  api.clearHostile(bx, bz, BLINK.arrival);

  const bolts = Math.ceil(travel / 6);
  for (let i = 0; i < bolts; i++) {
    const t = i / bolts;
    api.fx('storm-spire-bolt', ax + (bx - ax) * t, az + (bz - az) * t);
  }
  api.ring('frost', bx, bz, BLINK.arrival, 0.45);
  api.fx('storm-spire-arrive', bx, bz);
}

// ---- Enemies. ----
export const WISP = Object.freeze({ swing: 1.05, rate: 3.2, near: 4 });

/** Flies straight over the chasms, swinging from side to side as it comes. */
function weave(e, api, dt, move) {
  if (move.distance <= WISP.near) return;
  // The swing narrows on the last stretch so it can still reach its prey.
  const width = WISP.swing * Math.min(1, (move.distance - WISP.near) / 10);
  const turn = Math.sin(e.age * WISP.rate + e.aimX) * width;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const { hx, hz } = move;
  move.hx = hx * cos - hz * sin;
  move.hz = hx * sin + hz * cos;
}

export const HOUND = Object.freeze({ near: 6, far: 28, jump: 7.5, short: 4, tell: 0.45, wait: 3.2 });

/** Crackles for a moment, then blinks a short way toward the player. */
function houndBlink(e, api, dt, move) {
  const { player, map } = api;
  if (e.mode === 1) {
    move.speed = 0;
    e.clock -= dt;
    if (e.clock > 0) return;
    e.mode = 0;
    e.clock = HOUND.wait + api.rng() * 1.5;
    const body = Math.min(1.1, e.radius * 0.85);
    // The player may have moved since: never land on top of them, or out of reach of them.
    if (Math.hypot(e.aimX - player.x, e.aimZ - player.z) < HOUND.short - 1) return;
    if (!isClear(map, e.aimX, e.aimZ, body) || !walkLine(map, e.aimX, e.aimZ, player.x, player.z)) return;
    api.fx('storm-spire-zap', e.x, e.z);
    e.x = e.aimX;
    e.z = e.aimZ;
    e.cooldown = Math.max(e.cooldown, 0.45); // a moment to react before it bites
    api.fx('storm-spire-zap', e.x, e.z);
    return;
  }
  e.clock -= dt;
  if (e.clock > 0 || move.distance < HOUND.near || move.distance > HOUND.far) return;
  const dx = player.x - e.x;
  const dz = player.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const jump = Math.min(HOUND.jump, d - HOUND.short);
  const x = e.x + (dx / d) * jump;
  const z = e.z + (dz / d) * jump;
  if (!isClear(map, x, z, Math.min(1.1, e.radius * 0.85)) || !walkLine(map, x, z, player.x, player.z)) {
    e.clock = 0.6;
    return;
  }
  e.aimX = x;
  e.aimZ = z;
  e.mode = 1;
  e.clock = HOUND.tell;
  api.fx('storm-spire-spark', x, z);
}

export const THUNDER = Object.freeze({ radius: 6.5, warn: 1.2, wait: 4.2, trigger: 18, damage: 17 });

/** Stops, shows its reach, then discharges all around itself. */
function thunder(e, api, dt, move) {
  if (e.mode === 1) {
    move.speed = 0;
    e.clock -= dt;
    if (e.clock > 0) return;
    e.mode = 0;
    e.clock = THUNDER.wait;
    const { player } = api;
    if (Math.hypot(player.x - e.x, player.z - e.z) <= THUNDER.radius + PLAYER_RADIUS * 0.5) api.hurtPlayer(THUNDER.damage);
    api.ring('field', e.x, e.z, THUNDER.radius, 0.4);
    api.fx('storm-spire-discharge', e.x, e.z);
    return;
  }
  e.clock -= dt;
  if (e.clock > 0 || move.distance > THUNDER.trigger) return;
  e.mode = 1;
  e.clock = THUNDER.warn;
  api.ring('hostile', e.x, e.z, THUNDER.radius, 0.5);
  api.fx('storm-spire-charge', e.x, e.z);
}

// ---- Weather: the storm swells into downpours and ebbs into lulls. Pure functions of the hazard clock. ----
/** How hard it rains at `time`: 0.12 (a lull) to 1 (a downpour). */
export function stormAt(time) {
  const v = 0.5 + 0.32 * Math.sin(time * 0.07 + 3) + 0.2 * Math.sin(time * 0.19 + 4) + 0.1 * Math.sin(time * 0.5);
  return Math.max(0.12, Math.min(1, v));
}

/** Gusts of wind at `time`: how far (-1..1) the rain slants along x and z. */
export function gustAt(time, out = { x: 0, z: 0 }) {
  out.x = 0.45 + 0.35 * Math.sin(time * 0.13) + 0.3 * Math.sin(time * 0.61 + 1) * Math.max(0, Math.sin(time * 0.05));
  out.z = 0.15 * Math.sin(time * 0.17 + 2);
  return out;
}

// ---- Hazard: lightning anywhere. Marks are laid in squares all round the player; the heavier the rain,
// the more of each square's strikes are live. Every mark is on show for its whole warning and never moves. ----
export const LIGHTNING = Object.freeze({
  cell: 30, count: 4, period: 4.2, warn: 1.3, active: 0.25, radius: 3, damage: 28,
  // Rain needed before the first, second, third and fourth strike of each square come alive.
  needs: [0, 0.15, 0.4, 0.7],
  // A run opens with a tenth of the lightning; it builds to the full storm over this many seconds.
  build: 120, opening: 0.1,
});

/** The share of strikes that fall `time` seconds into a run. */
export const lightningShare = (time) => LIGHTNING.opening + (1 - LIGHTNING.opening) * Math.min(1, Math.max(0, time) / LIGHTNING.build);

/** In a lull only the first strike of a square falls; in a downpour all of them. Pure, and steady all cycle. */
function thin(strike, { time, k, hash }) {
  const quiet = LIGHTNING.period - LIGHTNING.warn - LIGHTNING.active;
  const into = strike.stage === 'idle' ? strike.progress * quiet
    : strike.stage === 'warn' ? quiet + strike.progress * LIGHTNING.warn
      : quiet + LIGHTNING.warn + strike.progress * LIGHTNING.active;
  const began = time - into;
  if (stormAt(began) < LIGHTNING.needs[k] || hash(7) >= lightningShare(began)) strike.stage = 'idle';
}

// ---- Boss: a sweeping storm of lightning marks. ----
export const TEMPEST = Object.freeze({ marks: 9, spacing: 4.2, radius: 3.6, damage: 24, delay: 0.95, stagger: 0.14, bend: 3 });

function tempest(api, boss) {
  const dx = boss.targetX - boss.x;
  const dz = boss.targetZ - boss.z;
  const d = Math.hypot(dx, dz);
  const ux = d > 0.001 ? dx / d : 1;
  const uz = d > 0.001 ? dz / d : 0;
  const side = api.rng() < 0.5 ? -1 : 1; // which way the storm sweeps
  const middle = (TEMPEST.marks - 1) / 2;
  for (let i = 0; i < TEMPEST.marks; i++) {
    const across = (i - middle) * TEMPEST.spacing * side;
    const along = Math.sin((i - middle) * 0.9) * TEMPEST.bend;
    const x = boss.targetX - uz * across + ux * along;
    const z = boss.targetZ + ux * across + uz * along;
    // It falls from the sky, so walls between the boss and the mark give no cover.
    api.mortar(x, z, x, z, { delay: TEMPEST.delay + i * TEMPEST.stagger, radius: TEMPEST.radius, damage: TEMPEST.damage });
  }
  api.fx('storm-spire-tempest', boss.x, boss.z);
}

export default {
  id: 'storm-spire', name: 'Storm Spire', seed: 80817, threat: 3.1, focus: 'hellion',
  floaters: true,
  colors: { sky: 0x1c1936, ground: 0x6f6784, accent: 0x9fd8ff, enemy: 0x8a6adf },
  theme: {
    regionTints: [0xffffff, 0xd8ccf0, 0xc8d4ee, 0xecdce8],
    mountain: { foot: 0x2c2840, mid: 0x5c5478, top: 0xc4bcdc },
    // The drops open onto a pale sea of cloud far below.
    ravine: { rim: 0xe6e0fa, wall: 0x453c66, deep: 0x8f88b8 },
    wall: { base: 0x262a38, mid: 0x6c7890, alt: 0x8a7a68, top: 0xd4ecff },
    river: { surface: 0x9fb4e8, bank: 0x4a4a78, rim: 0xeef2ff, glow: false, flow: 0.04 },
    deck: { plank: 0x6e6a7c, alt: 0x545064, post: 0xc8d0e0 },
    pebble: 0x58506c,
    crystals: true, // the walls stand as clusters of metal spires
    wallHeight: [3.4, 2.8],
    minimap: { ground: '#756c8e', mountain: '#2c2840', ravine: '#d6d0f0', river: '#9fb4e8', wall: '#9fd8ff', deck: '#b8aec8' },
  },
  style: {
    borders: { open: 0.28, mountain: 0.13, ravine: 0.54, wall: 0.05 },
    rivers: 0, peaks: 7, cracks: 22, ruins: 2, clusters: 7, pocket: 'wall',
  },
  enemies: [
    {
      id: 'storm-spire-wisp', hp: 15, speed: 3.9, damage: 7, radius: 0.7, color: 0x8fe4ff, flies: true,
      eye: { x: 0.17, y: 1.5, z: 0.52, size: 0.11 },
      init(e, api) { e.aimX = api.rng() * Math.PI * 2; },
      update: weave,
    },
    {
      id: 'storm-spire-hound', hp: 14, speed: 4.1, damage: 6, radius: 0.7, color: 0xd8bc48,
      eye: { x: 0.17, y: 0.98, z: 1.22, size: 0.1 },
      init(e, api) { e.clock = 1 + api.rng() * 2; },
      update: houndBlink,
    },
    {
      id: 'storm-spire-thunder', hp: 108, speed: 2.05, damage: 15, radius: 1.45, knockback: 0.25, color: 0x5a5cc4,
      eye: { x: 0.24, y: 1.78, z: 0.82, size: 0.15 },
      init(e, api) { e.clock = 1.5 + api.rng() * 2; },
      update: thunder,
    },
  ],
  ability: {
    id: 'storm-spire-blink', name: 'Blink', duration: 0.4, cooldown: 9,
    start: blink,
    // Untouchable while the lightning is still carrying you.
    absorb: () => true,
  },
  hazard: {
    id: 'storm-spire-lightning', name: 'Lightning storm', count: LIGHTNING.count, period: LIGHTNING.period,
    warn: LIGHTNING.warn, active: LIGHTNING.active, radius: LIGHTNING.radius, damage: LIGHTNING.damage,
    tick: 0, chill: 0, roam: true,
    global: { cell: LIGHTNING.cell },
    position: thin,
  },
  boss: {
    name: 'Tempest Roc',
    special: { name: 'Tempest', windup: 1.1, radius: 14, aim: 'player', fire: tempest },
  },
  station: {
    name: 'Bolt Spire',
    nodes: [
      { id: 'roost', name: 'Drone Roost', at: [1.5, 1], cost: 360, add: { start_hellion: 1 }, desc: 'Perches a Hellion fighter drone on your suit before each drop.' },
      { id: 'cells', name: 'Air Cells', at: [0, 1], cost: 520, add: { oxygen: 60 }, desc: 'Pressurised thin air bottled from above the clouds.' },
      { id: 'rod', name: 'Ground Rod', at: [2.75, 1.75], cost: 600, add: { maxHp: 40, armor: 1 }, desc: 'Earthed plating that shrugs off heavy blows.' },
      { id: 'vane', name: 'Wind Vane', at: [0.5, 2.25], cost: 680, add: { dodge: 0.04 }, mul: { moveSpeed: 1.1 }, desc: 'Reads the gales so every stride runs with them.' },
      { id: 'coil', name: 'Storm Coil', at: [1.75, 2.75], cost: 960, add: { maxBarrier: 55, barrierRegen: 3, maxShields: 1 }, desc: 'Turns stray charge into a recharging shield.' },
      { id: 'still', name: 'Cloud Still', at: [0.5, 3.5], cost: 1100, add: { regen: 1.1 }, desc: 'Distils healing mist from the cloud deck.' },
      { id: 'rotor', name: 'Rotor Works', at: [3, 3.25], cost: 1220, mul: { power_hellion: 1.25 }, desc: 'Charged rotors make the Hellion hit much harder.' },
      { id: 'beacon', name: 'Sky Beacon', at: [2, 4], cost: 1280, add: { towerGun: 16, towerAir: 1.5 }, desc: 'Rebuilt towers shoot back and refill your tanks nearby.' },
      { id: 'lantern', name: 'Arc Lantern', at: [0.75, 4.75], cost: 1700, add: { start_missile: 1 }, desc: 'A seeking bolt launcher, lit before each drop.' },
      { id: 'eyrie', name: 'Storm Eyrie', at: [2.25, 5.25], cost: 2480, add: { start_hellion: 1, projectiles: 1 }, mul: { power_drones: 1.2 }, desc: 'The crown of the spire: more drones and an extra shot everywhere.' },
    ],
    links: [
      ['dock', 'roost'], ['roost', 'cells'], ['roost', 'rod'], ['cells', 'vane'], ['rod', 'coil'],
      ['vane', 'still'], ['coil', 'rotor'], ['coil', 'beacon'], ['still', 'lantern'], ['beacon', 'eyrie'],
    ],
  },
};
