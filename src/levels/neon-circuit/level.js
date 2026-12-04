// Neon Circuit: a derelict machine city. Rules only: no three, no DOM.

const STOP_REACH = 90;    // time stands still this far round the player (past anything that can matter)
const STOP_HOLD = 0.12;   // freeze topped up every frame; also how long it lingers afterwards
const STOP_GRACE = 0.35;  // thawed creatures cannot bite for this long

// ---- Hovering drone: circles at arm's length, then darts in. ----
export const DRONE = Object.freeze({ cycle: 4.4, strafe: 2.9, ring: 8.5, engage: 22 });
// ---- Glitch runner: jinks left and right. ----
export const GLITCH = Object.freeze({ segment: 0.42, angle: 0.95, straight: 4 });
// ---- Sentinel: shielded, then open while it fires. ----
export const SENTINEL = Object.freeze({
  guard: 4.8, open: 2.2, tell: 0.6, shield: 0.2, exposed: 1.25, range: 18, shots: 3, spread: 0.3,
});
// ---- Laser grid: each half of the nodes lines up along a row (even) or a column (odd). ----
export const GRID = Object.freeze({ perLine: 5, spacing: 4.4, lanes: Object.freeze([-6, 0, 6]) });
// ---- Rogue core: spiral beams. ----
export const SPIRAL = Object.freeze({ arms: 3, interval: 0.16, turn: 1.5, duration: 3.2, speed: 11, damage: 9, reach: 9 });

/** Which lane a half of a field charges in a cycle: 0..2, never the same twice running. */
export function laneOf(field, group, cycle) {
  const base = Math.abs(Math.round(field.x * 3 + field.z * 7)) + group;
  return (base + cycle * (group ? 2 : 1)) % GRID.lanes.length;
}

const timeStop = {
  id: 'neon-circuit-stop',
  name: 'Time Stop',
  duration: 4.5,
  cooldown: 22,
  hint: 'Time is stopped',
  start(api) {
    const { x, z } = api.player;
    api.clearHostile(x, z, STOP_REACH);
    api.ring('frost', x, z, 30, 0.6);
    api.fx('neon-circuit-stop', x, z);
  },
  step(api) {
    const { x, z } = api.player;
    // Rules cannot hold a shot still, so anything in the air (or newly fired) is wiped.
    api.clearHostile(x, z, STOP_REACH);
    api.forEachEnemy(x, z, STOP_REACH, (e) => {
      e.frozen = Math.max(e.frozen, STOP_HOLD);
      e.cooldown = Math.max(e.cooldown, STOP_GRACE);
      e.kx = 0;
      e.kz = 0;
    });
    for (const s of api.structures()) {
      if (s.type === 'boss' && Math.hypot(s.x - x, s.z - z) <= STOP_REACH) s.stun = Math.max(s.stun, STOP_HOLD);
    }
  },
  end(api) {
    api.ring('burst', api.player.x, api.player.z, 18, 0.4);
    api.fx('neon-circuit-resume', api.player.x, api.player.z);
  },
};

const drone = {
  id: 'neon-circuit-drone',
  hp: 15, speed: 4.2, damage: 7, radius: 0.65,
  color: 0x1c9fc4,
  eye: { x: 0.18, y: 1.32, z: 0.66, size: 0.11 },
  flies: true,
  init(e, api) {
    e.clock = api.rng() * DRONE.cycle;
  },
  update(e, api, dt, move) {
    e.clock = (e.clock + dt) % DRONE.cycle;
    if (move.distance > DRONE.engage) return;
    if (e.clock >= DRONE.strafe) { // the dart
      move.speed *= 1.35;
      return;
    }
    const toX = move.hx;
    const toZ = move.hz;
    // Mostly sideways, leaning in or out to hold the ring.
    const lean = Math.max(-0.8, Math.min(0.8, (move.distance - DRONE.ring) / 5));
    const hx = -toZ * e.side + toX * lean;
    const hz = toX * e.side + toZ * lean;
    const length = Math.hypot(hx, hz) || 1;
    move.hx = hx / length;
    move.hz = hz / length;
    move.speed *= 1.15;
    move.stop = 0;
  },
};

const glitch = {
  id: 'neon-circuit-glitch',
  hp: 12, speed: 6, damage: 5, radius: 0.6,
  color: 0xc4248f,
  eye: { x: 0.14, y: 1.02, z: 0.7, size: 0.1 },
  init(e, api) {
    e.mode = e.side;
    e.clock = api.rng() * GLITCH.segment;
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.clock <= 0) {
      e.clock += GLITCH.segment;
      e.mode = -e.mode;
    }
    if (move.distance <= GLITCH.straight) return;
    const cos = Math.cos(GLITCH.angle);
    const sin = Math.sin(GLITCH.angle) * e.mode;
    const { hx, hz } = move;
    move.hx = hx * cos - hz * sin;
    move.hz = hx * sin + hz * cos;
    move.speed *= 1.2;
  },
};

const GUARDING = 0;
const OPENED = 1;
const FIRED = 2;

const sentinel = {
  id: 'neon-circuit-sentinel',
  hp: 72, speed: 2.2, damage: 14, radius: 1.3, knockback: 0.3,
  color: 0x6450c8,
  eye: { x: 0.24, y: 2.15, z: 0.82, size: 0.15 },
  init(e, api) {
    e.mode = GUARDING;
    e.armor = SENTINEL.shield;
    e.clock = SENTINEL.guard * (0.4 + api.rng() * 0.6);
  },
  update(e, api, dt, move) {
    e.clock -= dt;
    if (e.mode === GUARDING) {
      if (e.clock > 0) return;
      e.mode = OPENED;
      e.armor = SENTINEL.exposed;
      e.clock = SENTINEL.open;
      return;
    }
    move.speed *= 0.35; // it plants itself while the shield is down
    if (e.mode === OPENED && e.clock <= SENTINEL.open - SENTINEL.tell) {
      e.mode = FIRED;
      if (move.distance <= SENTINEL.range) {
        const aim = Math.atan2(api.player.z - e.z, api.player.x - e.x);
        for (let i = 0; i < SENTINEL.shots; i++) {
          api.enemyShot(e.x, e.z, aim + (i - (SENTINEL.shots - 1) / 2) * SENTINEL.spread, { speed: 11, damage: 8, life: 2 });
        }
        api.fx('neon-circuit-volley', e.x, e.z);
      }
    }
    if (e.clock <= 0) {
      e.mode = GUARDING;
      e.armor = SENTINEL.shield;
      e.clock = SENTINEL.guard;
    }
  },
};

const laserGrid = {
  id: 'neon-circuit-grid',
  name: 'Laser grid',
  count: GRID.perLine * 2,
  period: 3.6,
  warn: 1.15,
  active: 0.5,
  radius: 2.2,
  damage: 15,
  tick: 0.6,        // longer than `active`: overlapping beam segments hit only once
  chill: 0,
  roam: false,
  grid: true,       // the two halves fire half a period apart
  position(strike, { field, k, cycle }) {
    const group = k % 2;
    const along = (Math.floor(k / 2) - (GRID.perLine - 1) / 2) * GRID.spacing;
    const across = GRID.lanes[laneOf(field, group, cycle)];
    strike.x = field.x + (group ? across : along);
    strike.z = field.z + (group ? along : across);
  },
};

function spiralVolley(api, boss, n) {
  const spin = boss.attacks % 2 ? 1 : -1;
  const base = n * SPIRAL.interval * SPIRAL.turn * spin;
  for (let arm = 0; arm < SPIRAL.arms; arm++) {
    const angle = base + (arm / SPIRAL.arms) * Math.PI * 2;
    api.enemyShot(boss.x + Math.cos(angle) * 3, boss.z + Math.sin(angle) * 3, angle,
      { speed: SPIRAL.speed, damage: SPIRAL.damage, life: 2.4 });
  }
}

const rogueCore = {
  name: 'Rogue Core',
  special: {
    name: 'Spiral Beams',
    windup: 1.2,
    radius: SPIRAL.reach,
    aim: 'self',
    duration: SPIRAL.duration,
    fire(api, boss) {
      if (Math.hypot(api.player.x - boss.x, api.player.z - boss.z) <= SPIRAL.reach) api.hurtPlayer(22);
      api.ring('hostile', boss.x, boss.z, SPIRAL.reach, 0.5);
      api.fx('neon-circuit-core', boss.x, boss.z);
    },
    during(api, boss, dt) {
      // The count of volleys due is read from the clock, so a stunned boss simply pauses.
      const elapsed = Math.min(SPIRAL.duration, SPIRAL.duration - boss.clock);
      const due = Math.floor(elapsed / SPIRAL.interval);
      if (due > Math.floor(Math.max(0, elapsed - dt) / SPIRAL.interval)) spiralVolley(api, boss, due);
    },
  },
};

const node = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, desc, ...effects });

// A circuit board: a central bus with a trace down each side, joined again at the top.
const station = {
  name: 'Logic Mainframe',
  nodes: [
    node('emitter', 'Pulse Emitter', [1.5, 1], 390, { add: { start_laser: 1 } }, 'Boots a suit laser before every drop.'),
    node('sink', 'Heat Sink', [0, 1], 600, { add: { regen: 0.9 } }, 'Bleeds off waste heat so your suit can mend itself.'),
    node('firewall', 'Firewall', [3, 1], 700, { add: { maxBarrier: 45, maxShields: 1 } }, 'A hardened screen that soaks up incoming hits.'),
    node('optics', 'Fiber Optics', [1.5, 2.25], 800, { mul: { power_laser: 1.2 } }, 'Clean glass carries more power into every beam.'),
    node('chassis', 'Chassis', [0, 2.5], 950, { add: { maxHp: 45, armor: 1 } }, 'Salvaged alloy frames reinforce your armour.'),
    node('daemon', 'Watch Daemon', [3, 2.5], 850, { add: { towerGun: 22, towerMight: 0.1 } }, 'Rebuilt towers gun down enemies and boost your weapons nearby.'),
    node('overclock', 'Overclock', [1.5, 3.5], 1550, { mul: { cooldown: 0.9 } }, 'Runs every weapon past its rated speed.'),
    node('purifier', 'Air Cache', [0, 4], 1500, { add: { oxygen: 60, towerAir: 1.5 } }, 'Spare tanks, and rebuilt towers refill them while you stay close.'),
    node('swarm', 'Swarm Node', [3, 4], 2000, { add: { start_wormholer: 1 } }, 'A captured Wormholer drone flies at your side from the start.'),
    node('prism', 'Prime Lens', [1.5, 4.75], 2560, { add: { start_laser: 1, projectiles: 1 }, mul: { power_laser: 1.25 } }, 'The master lens: a stronger starting laser and one more shot everywhere.'),
  ],
  links: [
    ['dock', 'emitter'], ['emitter', 'sink'], ['emitter', 'firewall'], ['emitter', 'optics'],
    ['sink', 'chassis'], ['firewall', 'daemon'], ['optics', 'overclock'],
    ['chassis', 'purifier'], ['daemon', 'swarm'], ['overclock', 'prism'], ['purifier', 'prism'],
  ],
};

export default {
  id: 'neon-circuit', name: 'Neon Circuit', seed: 31337, threat: 3.3, focus: 'laser',
  floaters: false,
  colors: { sky: 0x02030a, ground: 0x0d111c, accent: 0x28f0ff, enemy: 0xd8249c },
  theme: {
    regionTints: [0xffffff, 0xc4d4ff, 0xffd0f4, 0xc8fff8],
    mountain: { foot: 0x05060c, mid: 0x141a30, top: 0x3a2a6a },
    ravine: { rim: 0xff2fd0, wall: 0x1a0c30, deep: 0x010006 },
    wall: { base: 0x07090f, mid: 0x141e34, alt: 0x241236, top: 0x22cfe8 },
    river: { surface: 0x18c8e0, bank: 0x0a2a40, rim: 0xa0faff, glow: true, flow: 0.08 },
    deck: { plank: 0x1c2438, alt: 0x121828, post: 0x28f0ff },
    pebble: 0x1b2540,
    wallHeight: [1.8, 3.2],
    minimap: { ground: '#27324f', mountain: '#0b0d1c', ravine: '#4a0c40', river: '#18c8e0', wall: '#22cfe8', deck: '#5a6a90', belt: '#8a2a8a' },
  },
  style: { borders: { open: 0.3, mountain: 0.04, ravine: 0.28, wall: 0.38 }, rivers: 0, peaks: 2, cracks: 9, ruins: 18, clusters: 5, belts: 22, pocket: 'wall' },
  enemies: [drone, glitch, sentinel],
  ability: timeStop,
  hazard: laserGrid,
  boss: rogueCore,
  station,
};
