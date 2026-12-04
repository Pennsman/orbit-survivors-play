// One extra creature for every planet, each with a trick of its own. They turn up a little way into a
// run, a few at a time, among the ordinary kinds. Pure: no three, no DOM.
// Behaviour hooks are the same as for a level's creatures (see src/levels/GUIDE.md).
import { registerEnemy, WALKER, RUNNER, BRUTE } from './balance.js?v=e6a436d';

export const SPECIAL = Object.freeze({
  share: 0.09,     // of spawns, once unlocked
  after: 45,       // seconds of danger (divided by threat) before the first
  maxAlive: 5,
});

/** Counts `e.clock` down; true (and rearmed) once every `period` seconds. */
function every(e, dt, period) {
  e.clock -= dt;
  if (e.clock > 0) return false;
  e.clock += period;
  return true;
}

/** Hangs back at about `distance` from the player. */
function keepAway(move, distance) {
  if (move.distance < distance - 2) {
    move.hx = -move.hx;
    move.hz = -move.hz;
    move.stop = 0;
  } else if (move.distance < distance + 2) move.speed = 0;
}

/** Calls `fn` on every other creature within `radius` of `e`. */
const others = (api, e, radius, fn) => api.forEachEnemy(e.x, e.z, radius, (o) => { if (o.uid !== e.uid) fn(o); });

const DEFINITIONS = {
  // Steals loose gems and runs off with them; killing it returns double.
  'pale-reach': {
    id: 'special-magpie', name: 'Gem Magpie', slot: RUNNER, hp: 30, speed: 5.8, xp: 3, color: 0xffd45e,
    update(e, api, dt, move) {
      if (e.mode >= 12) { // sack full: flee
        move.hx = -move.hx;
        move.hz = -move.hz;
        move.stop = 0;
        return;
      }
      const gem = api.nearestGem(e.x, e.z, 26);
      if (!gem) return;
      const d = Math.hypot(gem.x - e.x, gem.z - e.z) || 1;
      move.hx = (gem.x - e.x) / d;
      move.hz = (gem.z - e.z) / d;
      move.stop = 0;
      e.mode += api.takeGem(e.x, e.z, 1.4);
    },
    onDeath(e, api) { if (e.mode > 0) api.dropGem(e.x, e.z, e.mode * 2); },
  },
  // Rushes in, lights its fuse and explodes, taking its neighbours with it.
  'cinder-maw': {
    id: 'special-bomber', name: 'Bomb Tick', slot: RUNNER, hp: 22, speed: 5.2, damage: 3, color: 0xff5a1f,
    update(e, api, dt, move) {
      if (e.mode === 0) {
        if (move.distance > 4) return;
        e.mode = 1;
        e.clock = 0.9;
        api.ring('hostile', e.x, e.z, 4.8, 0.9);
      }
      move.speed = 0;
      e.clock -= dt;
      if (e.clock <= 0) e.expired = true;
    },
    onDeath(e, api) {
      if (Math.hypot(api.player.x - e.x, api.player.z - e.z) < 4.8) api.hurtPlayer(20);
      api.ring('blast', e.x, e.z, 4.8, 0.45);
      api.fx('blast', e.x, e.z);
      others(api, e, 4.8, (o) => { o.dot = Math.max(o.dot, 60); o.dotTime = Math.max(o.dotTime, 0.35); });
    },
  },
  // Wraps nearby creatures in frost armour that halves the damage they take.
  'glass-hollow': {
    id: 'special-warden', name: 'Frost Warden', slot: WALKER, hp: 70, speed: 2.6, xp: 5, color: 0x9ff4ff,
    update(e, api, dt, move) {
      keepAway(move, 9);
      if (!every(e, dt, 0.5)) return;
      others(api, e, 7, (o) => { o.guarded = 0.7; });
      if ((e.mode = (e.mode + 1) % 4) === 0) api.ring('frost', e.x, e.z, 7, 0.5);
    },
  },
  // A flying welder that patches up whatever is around it.
  'iron-works': {
    id: 'special-mender', name: 'Mender', slot: RUNNER, hp: 40, speed: 3.6, xp: 5, color: 0x7dff9a, flies: true,
    update(e, api, dt, move) {
      keepAway(move, 11);
      if (!every(e, dt, 1.2)) return;
      let mended = false;
      others(api, e, 8, (o) => {
        if (o.hp >= o.maxHp) return;
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.14);
        mended = true;
      });
      if (mended) api.ring('field', e.x, e.z, 8, 0.45);
    },
  },
  // Keeps its distance and buds new creatures, three at most.
  'verdant-deep': {
    id: 'special-nursery', name: 'Nursery Bloom', slot: BRUTE, hp: 90, speed: 1.9, color: 0xff8ad8,
    update(e, api, dt, move) {
      keepAway(move, 14);
      if (e.mode >= 3 || !every(e, dt, 4)) return;
      if (e.age < 1) return;
      if (api.spawn(e.x + (api.rng() - 0.5) * 4, e.z + (api.rng() - 0.5) * 4, 0)) e.mode++;
      api.ring('burst', e.x, e.z, 3, 0.4);
    },
  },
  // Its lamp drags at your legs while you are near.
  'tidal-shelf': {
    id: 'special-angler', name: 'Lamp Angler', slot: WALKER, hp: 55, speed: 2.9, xp: 4, color: 0x2f7dff,
    update(e, api, dt, move) {
      if (move.distance > 10) return;
      api.chill(0.25);
      if (every(e, dt, 1.4)) api.ring('field', e.x, e.z, 10, 0.5);
    },
  },
  // Circles you, tightening, and strikes from the side.
  'dune-sea': {
    id: 'special-sidewinder', name: 'Sidewinder', slot: RUNNER, hp: 34, speed: 6.2, damage: 9, color: 0xc8ff4a,
    init(e) { e.mode = e.uid % 2 ? 1 : -1; },
    update(e, api, dt, move) {
      if (move.distance > 16 || e.age > 14) return;
      const inward = move.distance > 9 ? 0.8 : 0.28;
      const x = -move.hz * e.mode + move.hx * inward;
      const z = move.hx * e.mode + move.hz * inward;
      const length = Math.hypot(x, z) || 1;
      move.hx = x / length;
      move.hz = z / length;
    },
  },
  // Blows you backwards with gusts.
  'storm-spire': {
    id: 'special-gale', name: 'Gale Bellows', slot: WALKER, hp: 50, speed: 2.8, xp: 4, color: 0xd8e8ff, flies: true,
    update(e, api, dt, move) {
      keepAway(move, 8);
      if (move.distance > 13 || e.age < 1) return;
      if (e.mode > 0) { // blowing
        e.mode = Math.max(0, e.mode - dt);
        const d = move.distance || 1;
        api.pushPlayer(((api.player.x - e.x) / d) * 9 * dt, ((api.player.z - e.z) / d) * 9 * dt);
      } else if (every(e, dt, 3.2)) {
        e.mode = 0.45;
        api.ring('frost', e.x, e.z, 13, 0.45);
      }
    },
  },
  // Swells the longer it is left alive.
  'brood-hollow': {
    id: 'special-gorger', name: 'Gorger', slot: BRUTE, hp: 80, speed: 2.5, damage: 11, color: 0xffb02e,
    update(e, api, dt) {
      if (e.mode >= 12 || !every(e, dt, 1.5)) return;
      e.mode++;
      e.scale = 1 + e.mode * 0.08;
      e.radius *= 1.04;
      const gain = e.maxHp * 0.1;
      e.maxHp += gain;
      e.hp += gain * 2 < e.maxHp ? gain : 0;
      e.damage *= 1.05;
    },
  },
  // Stops far off, marks the spot, and fires one very fast shot at it.
  'neon-circuit': {
    id: 'special-sniper', name: 'Sniper Node', slot: WALKER, hp: 38, speed: 3.2, xp: 5, color: 0xff2fd0,
    update(e, api, dt, move) {
      keepAway(move, 17);
      if (e.mode === 1) {
        move.speed = 0;
        e.clock -= dt;
        if (e.clock > 0) return;
        api.enemyShot(e.x, e.z, Math.atan2(e.aimZ - e.z, e.aimX - e.x), { speed: 46, damage: 17, life: 0.9 });
        e.mode = 0;
        e.clock = 3;
      } else {
        e.clock -= dt;
        if (e.clock > 0 || move.distance > 24 || e.age < 1) return;
        e.mode = 1;
        e.clock = 1.1;
        e.aimX = api.player.x;
        e.aimZ = api.player.z;
        api.ring('hostile', e.aimX, e.aimZ, 1.6, 1.1);
      }
    },
  },
  // Siphons your oxygen while it is close.
  'wreck-yard': {
    id: 'special-airleech', name: 'Air Leech', slot: RUNNER, hp: 44, speed: 4.4, damage: 3, xp: 5, color: 0x4fffd0,
    update(e, api, dt, move) {
      if (move.distance > 8) return;
      api.drainAir(1.5 * dt);
      if (every(e, dt, 0.9)) api.ring('frost', e.x, e.z, 2.6, 0.4);
    },
  },
  // Whips the creatures around it into a charge.
  'corona-forge': {
    id: 'special-herald', name: 'Flare Herald', slot: BRUTE, hp: 75, speed: 2.7, color: 0xfff2a0,
    update(e, api, dt, move) {
      keepAway(move, 10);
      if (!every(e, dt, 0.5)) return;
      others(api, e, 8.5, (o) => { o.haste = 0.8; });
      if ((e.mode = (e.mode + 1) % 4) === 0) api.ring('burst', e.x, e.z, 8.5, 0.5);
    },
  },
};

const types = new Map(Object.entries(DEFINITIONS).map(([planetId, def]) => [planetId, registerEnemy(def)]));

/** The enemy type of a planet's extra creature, or -1 (test planets have none). */
export const specialFor = (planetId) => types.get(planetId) ?? -1;
export const SPECIALS = Object.freeze(DEFINITIONS);
