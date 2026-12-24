// What the refugees do all day: mostly work at their consoles, but every so often one gets up to talk to a friend, do
// push-ups, fix something, paint a wall, mop, nap against a wall, stretch, or do what only their own people do.
// Pure: it only decides who is where and doing what (pastimes.js poses them).

const SPEED = 2.9;
const GREET_RANGE = 2.7;

/** `where` each takes place and for how long. */
export const PASTIMES = Object.freeze({
  talk: { where: 'friend', seconds: [9, 15], weight: 3 },
  pushups: { where: 'floor', seconds: [9, 14], weight: 1.5 },
  fix: { where: 'home', seconds: [9, 14], weight: 1.5 },
  paint: { where: 'wall', seconds: [13, 17], weight: 2 },
  mop: { where: 'floor', seconds: [12, 18], weight: 1.5 },
  own: { where: 'floor', seconds: [12, 18], weight: 3 },
  nap: { where: 'wall', seconds: [18, 30], weight: 1.5 },
  stretch: { where: 'floor', seconds: [7, 10], weight: 1 },
});

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * `people`: `[{home: {x, z, face}, room, from?: {x, z}}]`. `rooms`: `[{id, x, z, half, walls: [{x, z, face, width}]}]`, where a wall
 * spot is on the wall and faces into the room. `paths` from interiorPaths.js. `lively`: some are already up and about.
 */
export function createLife({ people, rooms, paths, rng = Math.random, lively = true }) {
  const between = ([a, b]) => a + (b - a) * rng();
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const crew = people.map((p, index) => ({
    index, home: p.home, room: p.room, x: p.home.x, z: p.home.z, face: p.home.face,
    mode: 'work', clock: 0, until: 4 + rng() * 16, last: null, act: null, spot: null, route: null, then: null,
    partner: null, speaking: false, run: 0, stride: 0, greeted: 20, wait: 0,
  }));

  /** Free floor near a point, away from everyone else's place. */
  function floorSpot(p) {
    for (let i = 0; i < 24; i++) {
      const room = rng() < 0.55 ? rooms.find((r) => r.id === p.room) ?? pick(rooms) : pick(rooms);
      const x = room.x + (rng() * 2 - 1) * (room.half - 1.4), z = room.z + (rng() * 2 - 1) * (room.half - 1.4);
      if (![[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([dx, dz]) => paths.standable(x + dx, z + dz))) continue;
      if (crew.some((o) => o !== p && Math.hypot((o.spot ?? o).x - x, (o.spot ?? o).z - z) < 1.7)) continue;
      return { x, z, face: (rng() - 0.5) * 1.6 }; // more or less towards the camera
    }
    return null;
  }

  function wallSpot(p, name) {
    let free = rooms.flatMap((r) => r.walls).filter((w) => !crew.some((o) => o !== p && o.spot?.wall === w));
    if (name === 'paint') {
      // The far walls are the ones that can be seen. A bare one if there is one; otherwise over something old.
      if (free.some((w) => w.tall)) free = free.filter((w) => w.tall);
      if (free.some((w) => !w.painted)) free = free.filter((w) => !w.painted);
    }
    const near = free.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 5);
    if (!near.length) return null;
    const wall = pick(near), off = name === 'nap' ? 0.6 : 1.0;
    return { x: wall.x + Math.sin(wall.face) * off, z: wall.z + Math.cos(wall.face) * off, face: name === 'nap' ? wall.face : wall.face + Math.PI, wall };
  }

  function friendSpot(p) {
    const free = crew.filter((o) => o !== p && o.mode === 'work' && !o.partner && Math.hypot(o.x - p.x, o.z - p.z) < 45);
    if (!free.length) return null;
    const friend = pick(free);
    for (let i = 0; i < 10; i++) {
      const a = friend.face + Math.PI + (rng() - 0.5) * 3.4; // from behind, or the side
      const x = friend.x + Math.sin(a) * 1.35, z = friend.z + Math.cos(a) * 1.35;
      if (paths.standable(x, z)) return { x, z, face: a + Math.PI, friend };
    }
    return null;
  }

  function walkTo(p, spot, then) {
    const route = paths.path(p, spot);
    if (!route) return false;
    Object.assign(p, { mode: 'walk', route, then, spot });
    return true;
  }

  function goHome(p) {
    p.act = null;
    if (Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.1 || !walkTo(p, { ...p.home }, 'work')) {
      Object.assign(p, { x: p.home.x, z: p.home.z });
      work(p);
    }
    p.spot = null;
  }

  function work(p) {
    Object.assign(p, { mode: 'work', act: null, spot: null, clock: 0, until: 18 + rng() * 26 });
  }

  function act(p) {
    if (p.act === 'talk') {
      const { friend } = p.spot;
      if (friend.partner !== p) return goHome(p);
      Object.assign(friend, { mode: 'talk', clock: 0 });
      p.partner = friend;
    }
    Object.assign(p, { mode: p.act, clock: 0, until: between(PASTIMES[p.act].seconds) });
    if (p.act === 'paint') p.spot.wall.painted = true;
    return undefined;
  }

  /** Sends someone off to do `name`; `there`: they are already at it. False when there is nowhere to. */
  function begin(p, name, there = false) {
    const { where } = PASTIMES[name];
    const spot = where === 'home' ? { ...p.home } : where === 'floor' ? floorSpot(p) : where === 'wall' ? wallSpot(p, name) : friendSpot(p);
    if (!spot) return false;
    p.act = name;
    if (there) Object.assign(p, { x: spot.x, z: spot.z, face: spot.face, spot });
    else if (!walkTo(p, spot, name)) { p.act = null; return false; }
    p.last = name;
    if (spot.friend) spot.friend.partner = p;
    if (there) act(p);
    return true;
  }

  function choose(p, there = false) {
    const names = Object.keys(PASTIMES).filter((n) => n !== p.last);
    for (let tries = 0; tries < 4 && names.length; tries++) {
      let roll = rng() * names.reduce((sum, n) => sum + PASTIMES[n].weight, 0);
      const i = Math.max(0, names.findIndex((n) => (roll -= PASTIMES[n].weight) < 0));
      if (begin(p, names[i], there)) return;
      names.splice(i, 1);
    }
    work(p);
  }

  function part(p) {
    const other = p.partner;
    p.partner = null;
    p.speaking = false;
    if (other?.partner === p) {
      other.partner = null;
      other.speaking = false;
      if (other.mode === 'talk') work(other);
    }
  }

  function step(p, dt, player) {
    p.clock += dt;
    p.greeted += dt;
    let want = p.face;
    if (p.mode === 'walk') {
      let left = SPEED * dt;
      while (left > 0 && p.route.length) {
        const [next] = p.route, dx = next.x - p.x, dz = next.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.02) want = Math.atan2(dx, dz);
        if (d <= left) { p.x = next.x; p.z = next.z; p.route.shift(); left -= d; } else { p.x += (dx / d) * left; p.z += (dz / d) * left; left = 0; }
      }
      p.stride += dt * SPEED * 2.9;
      if (!p.route.length) { if (p.then === 'work') work(p); else act(p); }
    } else if (p.mode === 'work') {
      want = p.home.face;
      if (p.partner) p.until = Math.max(p.until, p.clock + 1); // someone is on their way over
      else if (player && p.greeted > 18 && Math.hypot(player.x - p.x, player.z - p.z) < GREET_RANGE) Object.assign(p, { mode: 'greet', greeted: 0, clock: 0 });
      else if (p.clock > p.until) choose(p);
    } else if (p.mode === 'greet') {
      if (player) want = Math.atan2(player.x - p.x, player.z - p.z);
      if (p.clock > 2.4) p.mode = 'work';
    } else if (p.mode === 'talk') {
      const other = p.partner;
      if (!other) goHome(p);
      else {
        want = Math.atan2(other.x - p.x, other.z - p.z);
        if (p.spot?.friend) {
          // The visitor keeps time: they take turns.
          p.speaking = Math.floor(p.clock / 2.6) % 2 === 0;
          other.speaking = !p.speaking;
          if (p.clock > p.until) { part(p); goHome(p); }
        }
      }
    } else {
      if (p.spot) want = p.spot.face;
      if (p.clock > p.until) goHome(p);
    }
    p.run += ((p.mode === 'walk' ? 0.55 : 0) - p.run) * (1 - Math.exp(-9 * dt));
    p.face += wrap(want - p.face) * (1 - Math.exp(-9 * dt));
  }

  // Some are already at it when the hero walks in. After a rebuild everyone carries on from where they were.
  crew.forEach((p, i) => {
    const from = people[i].from;
    if (from && paths.standable(from.x, from.z)) { Object.assign(p, { x: from.x, z: from.z }); goHome(p); }
    else if (lively && rng() < 0.55 && !p.partner) choose(p, true);
  });

  return {
    crew,
    begin,
    update(dt, player) { for (const p of crew) step(p, Math.min(dt, 0.1), player); },
  };
}
