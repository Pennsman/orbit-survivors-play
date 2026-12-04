// Prisoners: open a cage, lead the prisoner back to the ship, or lose them where you fall.
// Pure: no three, no DOM.
import { PAD_RADIUS, MAX_PRISONERS } from '../core/config.js?v=e6a436d';
import { PLANETS } from '../core/planets.js?v=e6a436d';
import { isClear } from '../core/map.js?v=e6a436d';
import { canRescue } from '../player/traits.js?v=e6a436d';

export const OPEN_RADIUS = 5;    // stand this close to a cage to break it open
export const OPEN_SECONDS = 1.5;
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

export function createPrisoners(game) {
  let list = [];    // [{id, x, z, state: 'caged'|'following'|'rescued', progress}]
  let map = null;
  let trail = [];   // the player's recent positions, newest first
  const mocked = new Set(); // cages a character who will not rescue has already laughed at this run

  function load() {
    map = game.map;
    const planet = game.planet.id;
    trail = [];
    mocked.clear();
    list = map.sites.filter((s) => s.type === 'cage').map(({ id, x, z }) => {
      const held = game.save.cagePosition(planet, id) ?? { x, z };
      return {
        id, x: held.x, z: held.z, progress: 0,
        state: game.save.isRescued(planet, id) ? 'rescued' : 'caged',
      };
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

  function free(p) {
    if (!followers().length) trail = [{ x: game.player.x, z: game.player.z }];
    p.state = 'following';
    p.progress = 0;
    game.events.emit('prisoner:freed', { id: p.id, x: p.x, z: p.z });
    game.events.emit('toast', { text: 'Prisoner freed! Lead them back to your ship' });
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

  /** The player fell: everyone following is caged again right there. */
  function recapture() {
    const { player } = game;
    const lost = followers();
    lost.forEach((p, i) => {
      // Spread several cages out, where the ground allows it.
      const angle = (i / Math.max(1, lost.length)) * Math.PI * 2;
      const x = player.x + (lost.length > 1 ? Math.cos(angle) * 3 : 0);
      const z = player.z + (lost.length > 1 ? Math.sin(angle) * 3 : 0);
      const open = isClear(game.map, x, z, 1);
      p.x = open ? x : player.x;
      p.z = open ? z : player.z;
      p.state = 'caged';
      p.progress = 0;
      game.save.moveCage(game.planet.id, p.id, p.x, p.z);
    });
    return lost.length;
  }

  game.events.on('player:died', recapture);

  return {
    list: sync,
    followers,
    /** A new run: anyone not delivered goes back to where they were last held. */
    reset: load,
    update(dt) {
      const { player } = game;
      sync();
      if (!player.alive) return;
      const rescuing = canRescue(game.character);
      for (const p of list) {
        if (p.state !== 'caged') continue;
        const near = Math.hypot(p.x - player.x, p.z - player.z) <= OPEN_RADIUS;
        if (!rescuing) {
          // Zib only points and laughs, once per cage per run.
          if (near && !mocked.has(p.id)) {
            mocked.add(p.id);
            game.events.emit('prisoner:mocked', { id: p.id, x: p.x, z: p.z });
            game.events.emit('toast', { text: 'Zib laughs at the prisoner. Ha! Ha! Ha!' });
          }
          continue;
        }
        p.progress = near ? p.progress + dt / OPEN_SECONDS : Math.max(0, p.progress - dt);
        if (p.progress >= 1) free(p);
      }
      if (!followers().length) return;
      follow(dt);
      const { start } = game.map;
      if (Math.hypot(player.x - start.x, player.z - start.z) <= PAD_RADIUS + DELIVER_MARGIN) deliver();
    },
  };
}
