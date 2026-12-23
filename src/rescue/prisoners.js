// Prisoners: break their prison, pick them up, lead them back to the ship, or lose them where you fall.
// Pure: no three, no DOM.
// Each prison is also a structure (type 'prison') that weapons can hit; combat/structures.js runs its guns,
// guardian and blades. A prison may hold several prisoners: everyone lost together is locked up together.
import { PAD_RADIUS, MAX_PRISONERS } from '../core/config.js?v=960f7a5';
import { PLANETS } from '../core/planets.js?v=960f7a5';
import { isClear, isWalkable } from '../core/map.js?v=960f7a5';
import { canRescue } from '../player/traits.js?v=960f7a5';
import { MIN_START_GAP, PICKUP_RADIUS, prisonHp, startingLevel, MAX_PRISON_LEVEL, gunSpots } from './prisons.js?v=960f7a5';

export const FOLLOW_GAP = 2.4;   // spacing of the line behind you
const DELIVER_MARGIN = 1.5;      // delivery happens just before the station screen opens
const CRUMB = 0.6;               // distance between points of the trail
const TRAIL_POINTS = Math.ceil((FOLLOW_GAP * (MAX_PRISONERS + 1)) / CRUMB);

export const BOSS_ID = 'boss-0';

/** True once a planet's boss has been defeated. */
export const isBeaten = (save, planetId) => save.isSiteDone(planetId, BOSS_ID);

/** The first planet is always open; each later one needs the boss before it defeated. */
export const isUnlocked = (save, planetId) => {
  const index = PLANETS.findIndex((p) => p.id === planetId);
  return index === 0 || (index > 0 && isBeaten(save, PLANETS[index - 1].id));
};

/**
 * Somewhere for a new prison near (x, z), but never within MIN_START_GAP of the pad: if (x, z) is
 * too close, it is pushed straight out from the pad, then nudged about until the ground is clear.
 */
export function prisonSpot(map, x, z) {
  const { start } = map;
  let dx = x - start.x;
  let dz = z - start.z;
  let d = Math.hypot(dx, dz);
  if (d < 1e-3) {
    dx = 1;
    dz = 0;
    d = 1;
  }
  const reach = Math.max(d, MIN_START_GAP);
  const base = Math.atan2(dz, dx);
  // Out along the same line first, then fanning either side and further out.
  for (let ring = 0; ring < 12; ring++) {
    for (const turn of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8]) {
      const r = reach + ring * 3;
      const px = start.x + Math.cos(base + turn) * r;
      const pz = start.z + Math.sin(base + turn) * r;
      if (isClear(map, px, pz, 3) && isWalkable(map, px, pz)) return { x: px, z: pz };
    }
  }
  return { x: start.x + Math.cos(base) * reach, z: start.z + Math.sin(base) * reach };
}

export function createPrisoners(game) {
  let list = [];    // [{id, x, z, level, state: 'caged'|'free'|'following'|'rescued', prison}]
  let prisons = []; // structure records; a new array whenever the set changes
  let map = null;
  let trail = [];   // the player's recent positions, newest first
  const mocked = new Set(); // freed prisoners a character who will not rescue has already laughed at this run
  let serial = 0;           // keeps prison ids unique when someone is locked up again

  /** A prison structure for `held` prisoners at (x, z). */
  function makePrison(held, x, z, level) {
    const threat = game.planet.threat ?? 1;
    const maxHp = prisonHp(level, threat);
    const prison = {
      id: `prison-${held[0].id}-${serial++}`, type: 'prison', level, x, z, homeX: x, homeZ: z,
      hp: maxHp, maxHp, destroyed: false, engaged: false, friendly: false, flash: 0, orbitCooldown: 0,
      timer: 0, charge: 0, attacks: 0, stun: 0, cut: 0,
      held,
      guns: gunSpots(level).map((spot, i) => ({ ...spot, timer: 0.6 + i * 0.37, aim: 0 })),
      mortarTimer: 2.5,
      guardian: 0,          // uid of the guardian out now, or 0
      guardianDown: false,  // beaten this run
      blades: 0,            // angle of the swirling blades
      bladeHurt: 0,
    };
    // Everyone inside stands in a little circle.
    held.forEach((p, i) => {
      const a = (i / held.length) * Math.PI * 2;
      p.x = x + (held.length > 1 ? Math.cos(a) * 0.7 : 0);
      p.z = z + (held.length > 1 ? Math.sin(a) * 0.7 : 0);
      p.state = 'caged';
      p.prison = prison;
    });
    return prison;
  }

  function load() {
    map = game.map;
    const planet = game.planet.id;
    trail = [];
    mocked.clear();
    const cages = map.sites.filter((s) => s.type === 'cage');
    // The original cages get tougher the further they are from the pad.
    const order = [...cages].sort((a, b) => Math.hypot(a.x - map.start.x, a.z - map.start.z)
      - Math.hypot(b.x - map.start.x, b.z - map.start.z));
    list = cages.map(({ id, x, z }) => {
      const held = game.save.cagePosition(planet, id);
      const level = Math.min(MAX_PRISON_LEVEL, Math.max(1, held?.level ?? startingLevel(order.findIndex((c) => c.id === id), cages.length)));
      return {
        id, x: held?.x ?? x, z: held?.z ?? z, level, prison: null,
        state: game.save.isRescued(planet, id) ? 'rescued' : 'caged',
      };
    });
    // Prisoners held at the same spot share one prison.
    const groups = new Map();
    for (const p of list) {
      if (p.state !== 'caged') continue;
      const key = `${Math.round(p.x * 4)},${Math.round(p.z * 4)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    prisons = [...groups.values()].map((held) => {
      const level = Math.max(...held.map((p) => p.level));
      const at = { x: held.reduce((s, p) => s + p.x, 0) / held.length, z: held.reduce((s, p) => s + p.z, 0) / held.length };
      return makePrison(held, at.x, at.z, level);
    });
  }

  const sync = () => {
    if (map !== game.map) load();
    return list;
  };

  const followers = () => sync().filter((p) => p.state === 'following');

  /** The point `distance` back along the trail. */
  function alongTrail(distance) {
    let left = distance;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length >= left && length > 0) {
        return { x: a.x + ((b.x - a.x) * left) / length, z: a.z + ((b.z - a.z) * left) / length };
      }
      left -= length;
    }
    return trail[trail.length - 1];
  }

  function follow(dt) {
    const { player } = game;
    const head = { x: player.x, z: player.z };
    // The newest point tracks the player; a crumb is kept every CRUMB units.
    if (trail.length < 2 || Math.hypot(head.x - trail[1].x, head.z - trail[1].z) >= CRUMB) trail.unshift(head);
    else trail[0] = head;
    if (trail.length > TRAIL_POINTS) trail.length = TRAIL_POINTS;

    const speed = Math.max(10, (game.stats?.moveSpeed ?? 7) * 1.6);
    followers().forEach((p, i) => {
      const goal = alongTrail(FOLLOW_GAP * (i + 1));
      const dx = goal.x - p.x;
      const dz = goal.z - p.z;
      const distance = Math.hypot(dx, dz);
      const step = Math.min(distance, speed * dt);
      if (distance > 1e-4) {
        p.x += (dx / distance) * step;
        p.z += (dz / distance) * step;
      }
    });
  }

  /** A prison was destroyed: the people inside wait to be picked up. */
  function breakOpen(id) {
    const prison = prisons.find((s) => s.id === id);
    if (!prison) return;
    for (const p of prison.held) {
      if (p.state !== 'caged') continue;
      p.state = 'free';
      p.prison = null;
      game.events.emit('prisoner:released', { id: p.id, x: p.x, z: p.z });
    }
    const many = prison.held.length > 1;
    game.events.emit('toast', { text: `Prison broken! Pick up ${many ? 'the prisoners' : 'the prisoner'}` });
  }
  game.events.on('prison:broken', ({ id }) => breakOpen(id));

  function pickUp(p) {
    if (!followers().length) trail = [{ x: game.player.x, z: game.player.z }];
    p.state = 'following';
    game.events.emit('prisoner:freed', { id: p.id, x: p.x, z: p.z });
    game.events.emit('toast', { text: 'Prisoner picked up! Lead them back to the landing pad' });
  }

  function deliver() {
    const planet = game.planet.id;
    const arrived = followers();
    if (!arrived.length) return;
    for (const p of arrived) {
      p.state = 'rescued';
      game.save.rescuePrisoner(planet, p.id);
      game.events.emit('prisoner:rescued', { id: p.id });
    }
    game.events.emit('toast', {
      text: `${arrived.length > 1 ? `${arrived.length} prisoners` : 'Prisoner'} aboard! `
        + `+${arrived.length} crew to open station nodes`,
    });
    if (game.save.rescuedCount(planet) < list.length) return;
    game.events.emit('toast', { text: 'Everyone is aboard! Every station node can be opened' });
  }

  /**
   * The player fell: everyone following is locked up again in one new prison where the player fell (never too
   * near the pad), as strong as the strongest that held any of them. Anyone freed but not picked up is locked up
   * again where they stand at the next run.
   */
  function recapture() {
    const { player } = game;
    const lost = sync().filter((p) => p.state === 'following');
    if (!lost.length) return 0;
    const spot = prisonSpot(game.map, player.x, player.z);
    const level = Math.max(...lost.map((p) => p.level));
    for (const p of lost) p.level = level;
    const prison = makePrison(lost, spot.x, spot.z, level);
    prisons = [...prisons, prison];
    // Saved at the prison's centre, so they are locked up together again next run.
    for (const p of lost) game.save.moveCage(game.planet.id, p.id, prison.x, prison.z, level);
    game.events.emit('prison:placed', { id: prison.id, x: prison.x, z: prison.z, level });
    return lost.length;
  }

  game.events.on('player:died', recapture);

  return {
    list: sync,
    followers,
    /** The prison structures, a new array whenever one is added or the map changes (combat/structures.js). */
    prisons() {
      sync();
      return prisons;
    },
    /** A new run: anyone not delivered is locked up again where they were last held. */
    reset: load,
    update(dt) {
      const { player } = game;
      sync();
      if (!player.alive) return;
      const rescuing = canRescue(game.character);
      for (const p of list) {
        if (p.state !== 'free') continue;
        if (Math.hypot(p.x - player.x, p.z - player.z) > PICKUP_RADIUS) continue;
        if (!rescuing) {
          // Zib only points and laughs, once per prisoner per run.
          if (!mocked.has(p.id)) {
            mocked.add(p.id);
            game.events.emit('prisoner:mocked', { id: p.id, x: p.x, z: p.z });
            game.events.emit('toast', { text: 'Zib laughs at the prisoner. Ha! Ha! Ha!' });
          }
          continue;
        }
        pickUp(p);
      }
      if (!followers().length) return;
      follow(dt);
      const { start } = game.map;
      if (Math.hypot(player.x - start.x, player.z - start.z) <= PAD_RADIUS + DELIVER_MARGIN) deliver();
    },
  };
}
