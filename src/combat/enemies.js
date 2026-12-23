// Enemy spawning, pathing and damage. Pure: no three, no DOM.
import { PLAYER_RADIUS, CELL_SIZE } from '../core/config.js?v=960f7a5';
import { createFlowField, reachableCells, moveCircle, isClear, cellX, cellZ, cellCenterX, cellCenterZ, beltVector } from '../core/map.js?v=960f7a5';
import * as B from './balance.js?v=960f7a5';
import { createPool, walkLine } from './math.js?v=960f7a5';
import { SPECIAL, specialFor } from './specials.js?v=960f7a5';
import './rosters/index.js?v=960f7a5';

const FLOW_STEPS = 34;
const DIRECT_RANGE = 28;
// Terrain collision uses a slimmer body, so big enemies do not snag on corners.
const bodyRadius = (e) => Math.min(1.1, e.radius * 0.85);

export function createEnemies(ctx) {
  const { game, rng } = ctx;
  const pool = createPool(B.CAPS.enemies, () => ({
    uid: 0, x: 0, z: 0, type: 0, tag: null, hp: 0, damage: 0, speed: 0, radius: 0,
    cooldown: 0, flash: 0, kx: 0, kz: 0, faceX: 0, faceZ: 1, phase: 0, side: 1,
    slow: 0, slowTime: 0, frozen: 0, stun: 0, orbitCooldown: 0, direct: false, think: 0, age: 0,
    // Free for a planet's own enemy behaviour; all reset on spawn.
    mode: 0, clock: 0, aimX: 0, aimZ: 0, armor: 1, scale: 1, expired: false,
    // Set from outside: burning or poison, blade cooldown, borrowed armour and borrowed speed.
    maxHp: 0, dot: 0, dotTime: 0, dotClock: 0, cut: 0, guarded: 0, haste: 0,
    // Weapon statuses (expansion.js): extra damage taken, weaker attacks, held, fleeing, lost, tethered, on our side.
    vuln: 0, vulnAmt: 0, shred: 0, dampen: 0, root: 0, flee: 0, blind: 0, ally: 0, allyX: 0, allyZ: 0,
    tether: 0, tetherX: 0, tetherZ: 0, infect: 0, silenced: 0, mark: 0, orbHit: 0, orbTime: 0, wave: 0, waveX: 0, waveZ: 0,
    // Ranked up (B.RANK): 1 if so, which ordinary kind it was, and its augment's clock.
    rank: 0, rankKind: 0, rankT: 0,
  }));
  const gridNext = new Int32Array(B.CAPS.enemies);
  let gridHead = new Int32Array(0);
  let map = null;
  let flow = null;
  let reachable = null;
  let farthest = 1; // distance from the pad to the farthest reachable cell
  const births = []; // walkers owed by ranked brutes that died this step
  let nextUid = 1;
  let spawnTimer = B.SPAWN.firstDelay;
  const heading = { x: 0, z: 0 };
  const probe = { x: 0, z: 0 };
  const belt = { x: 0, z: 0 };
  const steer = { hx: 0, hz: 0, speed: 0, stop: 0, distance: 0 };

  function setMap(next) {
    map = next;
    flow = createFlowField(map, FLOW_STEPS);
    reachable = reachableCells(map, map.start.x, map.start.z);
    gridHead = new Int32Array(map.cols * map.rows);
    farthest = 1;
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        if (reachable[row * map.cols + col] !== 1) continue;
        const d = Math.hypot(cellCenterX(map, col) - map.start.x, cellCenterZ(map, row) - map.start.z);
        if (d > farthest) farthest = d;
      }
    }
  }

  /** How far out (x, z) is: 0 at the landing pad, 1 at the farthest reachable spot. */
  const farness = (x, z) => Math.min(1, Math.hypot(x - map.start.x, z - map.start.z) / farthest);

  /** Makes a freshly spawned walker, runner or brute (by its ordinary `kind`) the ranked-up version. */
  function rankUp(e, kind) {
    e.rank = 1;
    e.rankKind = kind;
    e.rankT = kind === B.RUNNER ? B.RANK.pounceEvery * rng() : 0;
    e.hp *= B.RANK.hp;
    e.maxHp = e.hp;
    e.damage *= B.RANK.damage;
    e.radius *= B.RANK.scale;
    e.scale *= B.RANK.scale;
  }

  /** Walkable, reachable from the pad, and big enough for the body. */
  function canSpawn(x, z, radius) {
    const col = cellX(map, x);
    const row = cellZ(map, z);
    if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) return false;
    return reachable[row * map.cols + col] === 1 && isClear(map, x, z, radius);
  }

  function evictFarthestAmbient() {
    const { player } = game;
    let best = -1;
    let bestDist = -1;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.tag !== null) continue;
      const d = (e.x - player.x) ** 2 + (e.z - player.z) ** 2;
      if (d > bestDist) { best = i; bestDist = d; }
    }
    if (best < 0) return false;
    pool.remove(best);
    return true;
  }

  /**
   * Spawns at (x, z) if that spot is legal. A tag marks lair spawns; `rank` makes a walker, runner or brute
   * the ranked-up version. Returns the enemy or null.
   */
  function spawn(x, z, kind, tag = null, rank = false) {
    // A planet with its own creatures swaps them in for the three ordinary kinds.
    const type = game.planet.roster?.[kind] ?? kind;
    const def = B.ENEMY_TYPES[type];
    const body = Math.min(1.1, def.radius * 0.85);
    if (!canSpawn(x, z, body)) return null;
    if (pool.count >= pool.capacity && (tag === null || !evictFarthestAmbient())) return null;
    const e = pool.add();
    const threat = game.planet.threat ?? 1;
    const calm = ctx.threat();
    e.uid = nextUid++;
    e.type = type;
    e.tag = tag;
    e.radius = def.radius;
    e.hp = def.hp * B.hpScale(threat, calm);
    e.damage = def.damage * B.damageScale(threat, calm);
    e.speed = def.speed * B.speedScale(threat) * (0.9 + rng() * 0.2);
    e.x = x;
    e.z = z;
    e.side = rng() < 0.5 ? -1 : 1;
    e.cooldown = 0.35;
    e.flash = e.slow = e.slowTime = e.frozen = e.stun = e.orbitCooldown = 0;
    e.kx = e.kz = 0;
    e.faceX = 0;
    e.faceZ = 1;
    e.phase = rng() * Math.PI * 2;
    e.direct = false;
    e.think = rng() * 0.2;
    e.age = 0;
    e.mode = e.clock = e.aimX = e.aimZ = 0;
    e.armor = e.scale = 1;
    e.expired = false;
    e.maxHp = e.hp;
    e.dot = e.dotTime = e.dotClock = e.cut = e.guarded = e.haste = 0;
    e.vuln = e.vulnAmt = e.shred = e.dampen = e.root = e.flee = e.blind = e.ally = e.tether = e.infect = e.silenced = e.mark = 0;
    e.orbHit = e.orbTime = e.wave = 0;
    e.rank = e.rankKind = e.rankT = 0;
    def.init?.(e, ctx.api);
    if (rank && kind <= B.BRUTE) rankUp(e, kind);
    ctx.fx('spawn', x, z, e);
    return e;
  }

  function spawnAmbient(dt) {
    spawnTimer -= dt;
    if (spawnTimer > 0) return;
    const { player } = game;
    const threat = game.planet.threat ?? 1;
    const calm = ctx.threat();
    const time = ctx.dangerTime;
    let alive = 0;
    for (let i = 0; i < pool.count; i++) if (pool.items[i].tag === null) alive++;
    const limit = B.maxAmbient(time, threat, calm);
    const interval = 1 / B.spawnRate(time, threat, calm);
    while (spawnTimer <= 0) {
      spawnTimer += interval;
      if (alive >= limit) continue;
      if (spawnNearby(() => ambientType(time, threat), (x, z) => rng() < B.rankChance(time, farness(x, z)))) alive++;
    }
  }

  function ambientType(time, threat) {
    const special = specialFor(game.planet.id);
    if (special >= 0 && time * threat >= SPECIAL.after && rng() < SPECIAL.share) {
      let alive = 0;
      for (let i = 0; i < pool.count; i++) if (pool.items[i].type === special) alive++;
      if (alive < SPECIAL.maxAlive) return special;
    }
    return B.pickEnemyType(time, threat, rng());
  }

  /**
   * Spawns just out of sight of the player; `pickType` is asked per attempt, and `pickRank(x, z)` whether it
   * comes ranked up. Returns the enemy or null.
   */
  function spawnNearby(pickType, pickRank = () => false) {
    const { player } = game;
    for (let attempt = 0; attempt < 8; attempt++) {
      // Half of the spawns come from ahead, so running away is not free.
      const ahead = player.moving && rng() < 0.5;
      const angle = ahead
        ? Math.atan2(player.dirZ, player.dirX) + (rng() - 0.5) * 1.8
        : rng() * Math.PI * 2;
      const dist = B.SPAWN.minRadius + rng() * (B.SPAWN.maxRadius - B.SPAWN.minRadius);
      const x = player.x + Math.cos(angle) * dist;
      const z = player.z + Math.sin(angle) * dist;
      // Only where there is a reasonably short path to the player.
      if (!flow.direction(x, z, probe)) continue;
      const enemy = spawn(x, z, pickType(), null, pickRank(x, z));
      if (enemy) return enemy;
    }
    return null;
  }

  function buildGrid() {
    gridHead.fill(-1);
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const cell = cellZ(map, e.z) * map.cols + cellX(map, e.x);
      gridNext[i] = gridHead[cell];
      gridHead[cell] = i;
    }
  }

  function move(dt) {
    const { player } = game;
    // A ranked brute bursts into walkers.
    for (const b of births.splice(0)) {
      for (let k = 0; k < B.RANK.brood; k++) {
        const a = b.angle + k * Math.PI;
        const child = spawn(b.x + Math.cos(a) * 1.2, b.z + Math.sin(a) * 1.2, B.WALKER, b.tag) ?? spawn(b.x, b.z, B.WALKER, b.tag);
        if (!child) continue;
        child.kx = Math.cos(a) * 10;
        child.kz = Math.sin(a) * 10;
        child.cooldown = 0.8;
      }
    }
    flow.update(player.x, player.z);
    const far = B.SPAWN.despawnRadius ** 2;
    for (let i = pool.count - 1; i >= 0; i--) {
      const e = pool.items[i];
      if ((e.x - player.x) ** 2 + (e.z - player.z) ** 2 > far) pool.remove(i);
    }
    buildGrid();

    const decay = Math.exp(-11 * dt);
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      e.age += dt;
      e.cooldown = Math.max(0, e.cooldown - dt);
      e.flash = Math.max(0, e.flash - dt);
      e.orbitCooldown = Math.max(0, e.orbitCooldown - dt);
      e.slowTime = Math.max(0, e.slowTime - dt);
      if (e.slowTime === 0) e.slow = 0;
      e.frozen = Math.max(0, e.frozen - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.cut = Math.max(0, e.cut - dt);
      e.guarded = Math.max(0, e.guarded - dt);
      e.haste = Math.max(0, e.haste - dt);
      if (e.vuln > 0 && (e.vuln -= dt) <= 0) e.vuln = e.vulnAmt = 0;
      e.dampen = Math.max(0, e.dampen - dt);
      e.root = Math.max(0, e.root - dt);
      e.flee = Math.max(0, e.flee - dt);
      e.blind = Math.max(0, e.blind - dt);
      e.tether = Math.max(0, e.tether - dt);
      e.silenced = Math.max(0, e.silenced - dt);
      let pace = e.frozen > 0 || e.stun > 0 || e.root > 0 ? 0 : (1 - e.slow) * (e.haste > 0 ? 1.5 : 1);
      if (e.rank) pace *= augment(e, dt, pace);
      const cloaked = ctx.cloaked?.() ?? false;
      e.phase += dt * e.speed * 2 * pace;

      const tx = player.x - e.x;
      const tz = player.z - e.z;
      const dist = Math.hypot(tx, tz) || 1e-6;
      let hx = tx / dist;
      let hz = tz / dist;
      let speed = e.speed * pace;
      const def = B.ENEMY_TYPES[e.type];
      const lure = ctx.lure?.() ?? null; // a decoy draws them off
      if (cloaked) {
        // Confused: a pause, then an aimless half-speed shuffle.
        const a = ctx.wander(e.uid);
        hx = Math.cos(a);
        hz = Math.sin(a);
        speed *= ctx.cloakAge() > B.CLOAK.pause ? 0.5 : 0;
      } else if (lure) {
        const lx = lure.x - e.x;
        const lz = lure.z - e.z;
        const l = Math.hypot(lx, lz) || 1e-6;
        hx = lx / l;
        hz = lz / l;
        if (l < 2.5) speed = 0;
      } else if (def.flies) {
        e.direct = false; // straight over everything
      } else {
        e.think -= dt;
        if (e.think <= 0) {
          e.think = 0.22 + rng() * 0.1;
          e.direct = dist < DIRECT_RANGE && walkLine(map, e.x, e.z, player.x, player.z);
        }
        if (!e.direct && dist > CELL_SIZE && flow.direction(e.x, e.z, heading)) {
          hx = heading.x;
          hz = heading.z;
        }
      }
      let stop = e.radius + PLAYER_RADIUS * 0.8;
      // Weapon statuses take over where the creature goes.
      let loose = false;
      if (e.ally > 0) {
        const ax = e.allyX - e.x;
        const az = e.allyZ - e.z;
        const l = Math.hypot(ax, az) || 1e-6;
        hx = ax / l;
        hz = az / l;
        loose = true;
        if (l < e.radius + 0.6) speed = 0;
      } else if (e.blind > 0) {
        const a = ctx.wander(e.uid);
        hx = Math.cos(a);
        hz = Math.sin(a);
        speed *= 0.5;
        loose = true;
      } else if (e.flee > 0) {
        hx = -tx / dist;
        hz = -tz / dist;
        loose = true;
      }
      if (def.update && !loose && !cloaked && e.stun <= 0 && e.frozen <= 0) {
        steer.hx = hx;
        steer.hz = hz;
        steer.speed = speed;
        steer.stop = lure ? 0 : stop;
        steer.distance = dist;
        def.update(e, ctx.api, dt, steer);
        ({ hx, hz, speed, stop } = steer);
      }
      const stride = cloaked || lure || loose ? speed * dt : Math.min(speed * dt, Math.max(0, dist - stop));
      let mx = hx * stride;
      let mz = hz * stride;
      if (e.tether > 0) {
        // Dragged back to the knot it is tied to.
        const kx = e.tetherX - e.x;
        const kz = e.tetherZ - e.z;
        const l = Math.hypot(kx, kz);
        if (l > 0.3) {
          const pull = Math.min(l, 10 * dt);
          mx = mx * 0.25 + (kx / l) * pull;
          mz = mz * 0.25 + (kz / l) * pull;
        }
      }
      if (e.frozen <= 0) {
        e.faceX = hx;
        e.faceZ = hz;
      }

      // Separation from neighbours.
      const col = cellX(map, e.x);
      const row = cellZ(map, e.z);
      let sx = 0;
      let sz = 0;
      for (let r = row - 1; r <= row + 1; r++) {
        if (r < 0 || r >= map.rows) continue;
        for (let c = col - 1; c <= col + 1; c++) {
          if (c < 0 || c >= map.cols) continue;
          for (let j = gridHead[r * map.cols + c]; j >= 0; j = gridNext[j]) {
            if (j === i) continue;
            const o = pool.items[j];
            const dx = e.x - o.x;
            const dz = e.z - o.z;
            const min = (e.radius + o.radius) * 0.9;
            const d2 = dx * dx + dz * dz;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2);
            if (d < 1e-4) { sx += e.side * 0.1; continue; }
            const push = (min - d) / d;
            sx += dx * push;
            sz += dz * push;
          }
        }
      }
      const soft = Math.min(1, 6 * dt);
      mx += sx * soft + e.kx * dt;
      mz += sz * soft + e.kz * dt;
      e.kx *= decay;
      e.kz *= decay;
      if (beltVector(map, e.x, e.z, belt)) {
        mx += belt.x * dt;
        mz += belt.z * dt;
      }

      // Never overlap the player.
      const px = e.x + mx - player.x;
      const pz = e.z + mz - player.z;
      const pd = Math.hypot(px, pz);
      const min = e.radius + PLAYER_RADIUS * 0.6;
      if (pd < min && pd > 1e-4) {
        mx += (px / pd) * (min - pd);
        mz += (pz / pd) * (min - pd);
      }
      const bx = e.x;
      const bz = e.z;
      if (def.flies) {
        const edge = (map.cols / 2 - 2) * CELL_SIZE;
        e.x = Math.max(-edge, Math.min(edge, e.x + mx));
        e.z = Math.max(-edge, Math.min(edge, e.z + mz));
      } else moveCircle(map, e, mx, mz, bodyRadius(e));
      // Snagged on a corner: follow the flow field for a while.
      if (e.direct && stride > 0.02 && (e.x - bx) ** 2 + (e.z - bz) ** 2 < stride * stride * 0.1) {
        e.direct = false;
        e.think = 0.8;
      }
    }
    sweep();
  }

  /** A ranked creature's augment, run each step. Returns a speed multiplier. */
  function augment(e, dt, pace) {
    e.rankT += dt;
    if (e.rankKind === B.WALKER) {
      // Regrowth: heals once it has gone a while unhurt (damage() resets the clock).
      if (e.rankT >= B.RANK.regrowAfter && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * B.RANK.regrow * dt);
    } else if (e.rankKind === B.RUNNER) {
      // Pounce: a lunge from close by, then a wait.
      const { player } = game;
      const near = (player.x - e.x) ** 2 + (player.z - e.z) ** 2 < B.RANK.pounceRange ** 2;
      if (e.rankT >= B.RANK.pounceEvery && near && pace > 0) {
        e.rankT = 0;
        e.haste = Math.max(e.haste, B.RANK.pounceTime);
      }
      if (e.rankT < B.RANK.pounceTime && e.haste > 0) return B.RANK.pounceSpeed / 1.5;
    }
    return 1;
  }

  /** Removes creatures that ended themselves during this step. */
  function sweep() {
    for (let i = pool.count - 1; i >= 0; i--) {
      const e = pool.items[i];
      if (!e.expired) continue;
      ctx.expire(B.ENEMY_TYPES[e.type], e);
      pool.remove(i);
    }
  }

  /** Damages enemy `index`; (dirX, dirZ, force) knocks it back. Returns true if it died. */
  function damage(index, amount, dirX = 0, dirZ = 0, force = 7) {
    const e = pool.items[index];
    const def = B.ENEMY_TYPES[e.type];
    // A creature on our side only takes hurt from its own kind.
    if (e.ally > 0 && !api.allyHit) return false;
    e.lastHit = amount * e.armor * (e.guarded > 0 ? 0.5 : 1) * (1 + (e.vuln > 0 ? e.vulnAmt : 0) + e.shred);
    e.hp -= e.lastHit;
    ctx.fx('damage', e.x, e.z, e);
    e.flash = 0.12;
    if (e.rankKind === B.WALKER) e.rankT = 0; // regrowth waits
    e.kx += dirX * force * def.knockback;
    e.kz += dirZ * force * def.knockback;
    if (e.hp > 0) {
      ctx.fx('hit', e.x, e.z, e);
      return false;
    }
    ctx.onKill(e, def);
    if (e.rank && e.rankKind === B.BRUTE) births.push({ x: e.x, z: e.z, tag: e.tag, angle: rng() * Math.PI * 2 });
    pool.remove(index);
    return true;
  }

  const api = {
    pool,
    allyHit: false,
    setMap,
    spawn,
    spawnAmbient,
    spawnNearby,
    farness,
    countType(type) {
      let n = 0;
      for (let i = 0; i < pool.count; i++) if (pool.items[i].type === type) n++;
      return n;
    },
    move,
    damage,
    countTag(tag) {
      let n = 0;
      for (let i = 0; i < pool.count; i++) if (pool.items[i].tag === tag) n++;
      return n;
    },
    clear() {
      pool.clear();
      births.length = 0;
      spawnTimer = B.SPAWN.firstDelay;
    },
  };
  return api;
}
