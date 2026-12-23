// Lairs and towers: state, spawning, tower attacks, destruction. Pure: no three, no DOM.
import { STRUCTURE_RADIUS, TOWER_AURA_RADIUS } from '../core/config.js?v=960f7a5';
import { lineOfSight, blocksShots, isWalkable } from '../core/map.js?v=960f7a5';
import * as B from './balance.js?v=960f7a5';
import { RING, SHOT } from './arsenal.js?v=960f7a5';
import { createPool, sweptHit } from './math.js?v=960f7a5';
import { createBossAI, resetBoss } from './boss.js?v=960f7a5';
import { LAIR_CREDITS, LAIR_COINS } from '../world/sites.js?v=960f7a5';
import { PRISON, GUARDIAN, hasGuardian, hasMortar, hasBlades } from '../rescue/prisons.js?v=960f7a5';

/**
 * Structure records for the current map. The array and its objects keep their identity
 * until the map changes, so other modules may hold on to them.
 */
export function createStructureList(game) {
  let list = [];
  let map = null;
  let planetId = null;
  // Lairs, towers and the boss, then the prisons (owned by rescue/prisoners.js), in one array that keeps
  // its identity until either part changes.
  let combined = list;
  let prisonsSeen = null;
  let listSeen = null;

  function withPrisons() {
    const prisons = game.prisoners?.prisons?.() ?? null;
    if (prisons !== prisonsSeen || list !== listSeen) {
      prisonsSeen = prisons;
      listSeen = list;
      combined = prisons?.length ? [...list, ...prisons] : list;
    }
    return combined;
  }

  function reset(s) {
    const done = game.save.isSiteDone(game.planet.id, s.id);
    s.maxHp = B.structureHp(s.type, game.planet.threat ?? 1);
    s.hp = done ? 0 : s.maxHp;
    s.engaged = false;
    s.destroyed = done;
    s.friendly = done && s.type === 'tower' && (game.save.isRebuilt?.(game.planet.id, s.id) ?? false);
    s.timer = s.type === 'lair' ? 1.5 : 1;
    s.charge = 0;
    s.attacks = 0;
    s.orbitCooldown = 0;
    s.flash = 0;
    if (s.type === 'boss') resetBoss(s);
  }

  function sync() {
    if (map === game.map && planetId === game.planet.id) return list;
    map = game.map;
    planetId = game.planet.id;
    list = map.sites
      .filter((site) => site.type === 'lair' || site.type === 'tower' || site.type === 'boss')
      .map(({ id, type, x, z }) => {
        const s = { id, type, x, z, homeX: x, homeZ: z };
        reset(s);
        return s;
      });
    return list;
  }

  return {
    get() {
      sync();
      return withPrisons();
    },
    reset() {
      for (const s of sync()) reset(s);
    },
    threat() {
      let destroyed = 0;
      let total = 0;
      for (const s of sync()) {
        if (s.type !== 'lair') continue;
        total++;
        if (s.destroyed) destroyed++;
      }
      return B.threatFromLairs(destroyed, total);
    },
  };
}

/** Behaviour of the structures during a run. */
export function createStructureAI(ctx) {
  const { game, rng, enemies } = ctx;
  const shots = createPool(B.CAPS.towerShots, () => ({ x: 0, z: 0, vx: 0, vz: 0, life: 0, damage: 0 }));
  const mortars = createPool(B.CAPS.mortars, () => ({ x: 0, z: 0, ox: 0, oz: 0, time: 0, delay: 1, radius: 1, damage: 0 }));

  const damageFactor = () => 1 + ((game.planet.threat ?? 1) - 1) * 0.55;
  const updateBoss = createBossAI(ctx, { shots, spawnBrood: (s, count) => spawnAround(s, count, true) });

  /** Spawns `count` lair enemies on legal ground around the lair. Returns how many appeared. */
  function spawnAround(s, count, burst) {
    let spawned = 0;
    const turn = rng() * Math.PI * 2;
    for (let attempt = 0; spawned < count && attempt < count * 5; attempt++) {
      const angle = turn + attempt * 2.4;
      const dist = STRUCTURE_RADIUS.lair + 1.2 + rng() * (burst ? 9 : 3);
      const x = s.x + Math.cos(angle) * dist;
      const z = s.z + Math.sin(angle) * dist;
      let type;
      if (burst) type = spawned % 10 === 9 ? B.BRUTE : spawned % 4 === 3 ? B.RUNNER : B.WALKER;
      else type = B.pickEnemyType(ctx.dangerTime + 45, game.planet.threat ?? 1, rng());
      // Lairs out in the far reaches (and any lair late in a run) send ranked-up creatures.
      const rank = rng() < B.rankChance(ctx.dangerTime, enemies.farness(x, z));
      const e = enemies.spawn(x, z, type, s.id, rank);
      if (!e) continue;
      spawned++;
      if (burst) {
        // Thrown outward by the eruption.
        e.kx = Math.cos(angle) * 14;
        e.kz = Math.sin(angle) * 14;
        e.cooldown = 0.8;
      }
    }
    return spawned;
  }

  function erupt(s) {
    const threat = game.planet.threat ?? 1;
    spawnAround(s, Math.round(B.LAIR.burst + (threat - 1) * 14), true);
    ctx.ring(RING.BURST, s.x, s.z, 16, 0.9);
    ctx.ring(RING.BURST, s.x, s.z, 10, 0.6);
    ctx.fx('erupt', s.x, s.z, null);
    game.events.emit('toast', { text: 'The lair erupts!' });
  }

  /** A prison broken open: rubble, a few gems, and the prisoners inside step out (rescue/prisoners.js). */
  function breakPrison(s) {
    s.destroyed = true;
    s.engaged = false;
    s.hp = 0;
    ctx.ring(RING.BURST, s.x, s.z, 10 + s.level * 2, 0.8);
    ctx.fx('destroy', s.x, s.z, null);
    ctx.fx('prisonBreak', s.x, s.z, s);
    const gems = PRISON.gems[s.level];
    for (let i = 0; i < gems; i++) {
      const angle = (i / gems) * Math.PI * 2;
      const x = s.x + Math.cos(angle) * 3.5;
      const z = s.z + Math.sin(angle) * 3.5;
      const open = isWalkable(ctx.map, x, z);
      ctx.dropGem(open ? x : s.x, open ? z : s.z, 3);
    }
    ctx.queue('prison:broken', { id: s.id, x: s.x, z: s.z, level: s.level });
  }

  function destroy(s) {
    if (s.type === 'prison') {
      breakPrison(s);
      return;
    }
    s.destroyed = true;
    s.engaged = false;
    s.hp = 0;
    const tower = s.type === 'tower';
    const boss = s.type === 'boss';
    const spec = boss ? B.BOSS : tower ? B.TOWER : B.LAIR;
    ctx.ring(RING.BURST, s.x, s.z, 18, 1);
    ctx.ring(RING.BLAST, s.x, s.z, 9, 0.7);
    ctx.fx('destroy', s.x, s.z, null);
    for (let i = 0; i < spec.gems; i++) {
      const angle = (i / spec.gems) * Math.PI * 2;
      const dist = 3 + (i % 3) * 1.6;
      const x = s.x + Math.cos(angle) * dist;
      const z = s.z + Math.sin(angle) * dist;
      const open = isWalkable(ctx.map, x, z);
      ctx.dropGem(open ? x : s.x, open ? z : s.z, spec.gemValue);
    }
    if (tower) {
      game.player.barrier = game.stats.maxBarrier;
      game.player.shields = Math.floor(game.stats.maxShields);
    }
    s.friendly = false;
    if (game.save.completeSite(game.planet.id, s.id)) {
      // A lair holds a little money, paid once.
      if (s.type === 'lair') ctx.scatterCredits(s.x, s.z, Math.round(LAIR_CREDITS * (game.planet.threat ?? 1)), LAIR_COINS);
      const text = boss
        ? `${game.planet.boss ?? 'The boss'} is defeated! The way onward is open`
        : tower
          ? 'Tower destroyed! Rebuild it to see from it'
          : `Lair destroyed! Threat now ${Math.round(ctx.threat() * 100)}%`;
      ctx.queue('toast', { text });
    }
    ctx.queue('structure:destroyed', { id: s.id, type: s.type, x: s.x, z: s.z });
  }

  function damage(s, amount) {
    if (s.destroyed || !(amount > 0)) return;
    const first = !s.engaged;
    s.engaged = true;
    s.lastHit = amount;
    s.hp = Math.max(0, s.hp - amount);
    ctx.fx('damage', s.x, s.z, s);
    if (s.flash <= 0) {
      s.flash = 0.15;
      ctx.fx('structureHit', s.x, s.z, s);
    }
    if (s.hp <= 0) destroy(s);
    else if (first && s.type === 'lair') erupt(s);
  }

  /** A rebuilt tower shoots the nearest enemy it can see, if the station has armed it. */
  function updateFriendly(s, dt, distance) {
    const { stats } = game;
    if (distance <= TOWER_AURA_RADIUS) {
      ctx.aura.near = true;
      ctx.aura.might = stats.towerMight;
    }
    if (!(stats.towerGun > 0) || distance > B.TOWER_SUPPORT.activeRadius) return;
    s.timer -= dt;
    if (s.timer > 0) return;
    const pool = enemies.pool;
    let best = null;
    let bestDist = B.TOWER_SUPPORT.range ** 2;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2;
      if (d < bestDist && lineOfSight(ctx.map, s.x, s.z, e.x, e.z)) {
        best = e;
        bestDist = d;
      }
    }
    if (!best) {
      s.timer = 0.2;
      return;
    }
    s.timer = B.TOWER_SUPPORT.interval;
    const chill = Math.min(0.7, stats.towerChill);
    ctx.shoot(chill ? SHOT.CRYO : SHOT.DRONE, s.x, s.z, Math.atan2(best.z - s.z, best.x - s.x), {
      speed: B.TOWER_SUPPORT.speed, range: B.TOWER_SUPPORT.range, pierce: 1, slow: chill, slowTime: chill ? 2 : 0,
    }, stats.towerGun);
  }

  /** Turns a ruined tower friendly for good. `reason`: 'unknown' or 'credits' on failure. */
  function rebuild(id) {
    const s = ctx.structureList().find((t) => t.id === id);
    if (!s || s.type !== 'tower' || !s.destroyed || s.friendly) return { ok: false, reason: 'unknown' };
    if (!game.save.spend(B.rebuildCost(game.planet.threat ?? 1))) return { ok: false, reason: 'credits' };
    game.save.rebuildSite(game.planet.id, s.id);
    s.friendly = true;
    s.timer = 0.5;
    ctx.ring(RING.FROST, s.x, s.z, TOWER_AURA_RADIUS, 1.2);
    ctx.fx('rebuild', s.x, s.z, null);
    game.events.emit('tower:rebuilt', { id: s.id, x: s.x, z: s.z });
    return { ok: true };
  }

  function updateLair(s, dt, distance) {
    if (distance > B.LAIR.activationRadius) return;
    s.timer -= dt;
    if (s.timer > 0) return;
    const threat = game.planet.threat ?? 1;
    s.timer = B.LAIR.spawnInterval / (1 + (threat - 1) * 0.5);
    if (enemies.countTag(s.id) < Math.round(B.LAIR.maxAlive * threat)) spawnAround(s, 1, false);
  }

  function fireVolley(s) {
    const { player } = game;
    const enraged = s.hp < s.maxHp * 0.5;
    const count = B.TOWER.volley + (enraged ? 2 : 0) + ((game.planet.threat ?? 1) >= 2 ? 2 : 0);
    const aim = Math.atan2(player.z - s.z, player.x - s.x);
    for (let i = 0; i < count; i++) {
      const p = shots.add();
      if (!p) break;
      const a = aim + (i - (count - 1) / 2) * B.TOWER.spread;
      const edge = STRUCTURE_RADIUS.tower;
      p.x = s.x + Math.cos(a) * edge;
      p.z = s.z + Math.sin(a) * edge;
      p.vx = Math.cos(a) * B.TOWER.shotSpeed;
      p.vz = Math.sin(a) * B.TOWER.shotSpeed;
      p.life = (B.TOWER.range * 1.4) / B.TOWER.shotSpeed;
      p.damage = B.TOWER.shotDamage * damageFactor();
    }
  }

  function mortar(s, x, z, delay) {
    const m = mortars.add();
    if (!m) return;
    m.x = x;
    m.z = z;
    m.ox = s.x;
    m.oz = s.z;
    m.time = m.delay = delay;
    m.radius = B.TOWER.mortarRadius;
    m.damage = B.TOWER.mortarDamage * damageFactor();
  }

  function updateTower(s, dt, distance) {
    const { player } = game;
    const sees = distance <= B.TOWER.range
      && !ctx.cloaked?.()
      && lineOfSight(ctx.map, s.x, s.z, player.x, player.z);
    if (!sees) {
      // Losing sight cancels the wind-up.
      s.charge = 0;
      s.timer = Math.max(s.timer, 0.5);
      return;
    }
    if (!s.engaged) {
      s.engaged = true;
      game.events.emit('toast', { text: 'A tower has locked on to you' });
    }
    if (s.charge > 0) {
      s.charge -= dt;
      if (s.charge > 0) return;
      s.charge = 0;
      s.attacks++;
      if (s.attacks % 3 === 0) {
        const lead = player.moving ? game.stats.moveSpeed * 0.8 : 0;
        mortar(s, player.x, player.z, B.TOWER.mortarDelay);
        if (lead) mortar(s, player.x + player.dirX * lead, player.z + player.dirZ * lead, B.TOWER.mortarDelay + 0.25);
        else if (s.hp < s.maxHp * 0.5) mortar(s, player.x + 6, player.z, B.TOWER.mortarDelay + 0.4);
      } else {
        fireVolley(s);
      }
      s.timer = B.TOWER.interval * (s.hp < s.maxHp * 0.5 ? 0.75 : 1);
      return;
    }
    s.timer -= dt;
    if (s.timer <= 0) s.charge = B.TOWER.charge;
  }

  // ---- Prisons: blasters on top, a mortar, a shield guardian and swirling blades, by level. ----

  /** One shot from a prison gun at `spot`, aimed at the player. */
  function prisonShot(s, gun) {
    const { player } = game;
    const p = shots.add();
    if (!p) return;
    const x = s.x + gun.x;
    const z = s.z + gun.z;
    const a = Math.atan2(player.z - z, player.x - x);
    gun.aim = a;
    p.x = x + Math.cos(a) * 0.9;
    p.z = z + Math.sin(a) * 0.9;
    p.vx = Math.cos(a) * PRISON.shotSpeed;
    p.vz = Math.sin(a) * PRISON.shotSpeed;
    p.life = (PRISON.range * 1.4) / PRISON.shotSpeed;
    p.damage = PRISON.shotDamage * damageFactor();
    ctx.fx('prisonShot', x, z, gun);
  }

  /** Whether the prison's guardian is still out there, alive. */
  function guardianAlive(s) {
    if (!s.guardian) return false;
    const pool = enemies.pool;
    for (let i = 0; i < pool.count; i++) if (pool.items[i].uid === s.guardian) return true;
    return false;
  }

  function updatePrison(s, dt, distance) {
    const { player } = game;
    s.blades = (s.blades + dt * PRISON.bladeSpin) % (Math.PI * 2);
    s.bladeHurt = Math.max(0, s.bladeHurt - dt);
    // The blades sweep whether or not anyone is near.
    if (hasBlades(s.level) && player.alive && distance < PRISON.bladeRadius + PRISON.bladeLength) {
      for (let i = 0; i < PRISON.blades && s.bladeHurt <= 0; i++) {
        const a = s.blades + (i / PRISON.blades) * Math.PI * 2;
        const inner = PRISON.bladeRadius - PRISON.bladeLength / 2;
        const ax = s.x + Math.cos(a) * inner;
        const az = s.z + Math.sin(a) * inner;
        const bx = s.x + Math.cos(a) * (inner + PRISON.bladeLength);
        const bz = s.z + Math.sin(a) * (inner + PRISON.bladeLength);
        if (sweptHit(ax, az, bx - ax, bz - az, player.x, player.z, 0.9) < 0) continue;
        s.bladeHurt = PRISON.bladeHurtGap;
        ctx.hurtPlayer(PRISON.bladeDamage * damageFactor());
        ctx.fx('slice', player.x, player.z, { dirX: -Math.sin(a), dirZ: Math.cos(a) });
      }
    }
    // The guardian steps out as the player comes near, once per run unless beaten.
    if (hasGuardian(s.level) && !s.guardianDown && distance <= PRISON.guardianRange && !guardianAlive(s)) {
      // In front: on the side the player comes from.
      const ux = (player.x - s.x) / (distance || 1);
      const uz = (player.z - s.z) / (distance || 1);
      const e = enemies.spawn(s.x + ux * 4.5, s.z + uz * 4.5, GUARDIAN, s.id)
        ?? enemies.spawn(s.x - uz * 4.5, s.z + ux * 4.5, GUARDIAN, s.id);
      if (e) {
        e.faceX = ux;
        e.faceZ = uz;
      }
      if (e) {
        s.guardian = e.uid;
        e.aimX = s.x;
        e.aimZ = s.z;
      } else s.guardian = 0;
    }
    const sees = distance <= PRISON.range && player.alive && !ctx.cloaked?.()
      && lineOfSight(ctx.map, s.x, s.z, player.x, player.z);
    if (!sees) return;
    if (!s.engaged && (s.guns.length || hasMortar(s.level))) {
      s.engaged = true;
      game.events.emit('toast', { text: 'The prison guns open fire' });
    }
    for (const gun of s.guns) {
      gun.timer -= dt;
      if (gun.timer > 0) continue;
      gun.timer = PRISON.gunInterval * (0.85 + rng() * 0.3);
      prisonShot(s, gun);
    }
    if (hasMortar(s.level)) {
      s.mortarTimer -= dt;
      if (s.mortarTimer <= 0) {
        s.mortarTimer = PRISON.mortarInterval;
        const lead = player.moving ? game.stats.moveSpeed * 0.6 : 0;
        const m = mortars.add();
        if (m) {
          m.x = player.x + player.dirX * lead;
          m.z = player.z + player.dirZ * lead;
          m.ox = s.x;
          m.oz = s.z;
          m.time = m.delay = PRISON.mortarDelay;
          m.radius = PRISON.mortarRadius;
          m.damage = PRISON.mortarDamage * damageFactor();
          ctx.fx('prisonMortar', s.x, s.z, s);
        }
      }
    }
  }

  // A beaten guardian stays down for the rest of the run.
  game.events.on('enemy:killed', ({ tag }) => {
    if (typeof tag !== 'string' || !tag.startsWith('prison-')) return;
    const s = ctx.structureList().find((t) => t.id === tag);
    if (s) {
      s.guardianDown = true;
      s.guardian = 0;
    }
  });

  function moveShots(dt) {
    const { player } = game;
    for (let i = shots.count - 1; i >= 0; i--) {
      const p = shots.items[i];
      const mx = p.vx * dt;
      const mz = p.vz * dt;
      const hit = sweptHit(p.x, p.z, mx, mz, player.x, player.z, B.TOWER.shotRadius + 0.6) >= 0;
      p.x += mx;
      p.z += mz;
      p.life -= dt;
      if (hit) ctx.hurtPlayer(p.damage);
      if (hit || p.life <= 0 || blocksShots(ctx.map, p.x, p.z)) shots.remove(i);
    }
    for (let i = mortars.count - 1; i >= 0; i--) {
      const m = mortars.items[i];
      m.time -= dt;
      if (m.time > 0) continue;
      const near = (player.x - m.x) ** 2 + (player.z - m.z) ** 2 <= m.radius * m.radius;
      if (near && lineOfSight(ctx.map, m.ox, m.oz, player.x, player.z)) ctx.hurtPlayer(m.damage);
      ctx.ring(RING.HOSTILE, m.x, m.z, m.radius, 0.45);
      ctx.fx('mortar', m.x, m.z, null);
      mortars.remove(i);
    }
  }

  return {
    shots, mortars, damage, rebuild,
    step(dt) {
      const { player } = game;
      ctx.aura.near = false;
      ctx.aura.might = 0;
      for (const s of ctx.structureList()) {
        s.flash = Math.max(0, s.flash - dt);
        if (s.destroyed && !s.friendly) continue;
        const distance = Math.hypot(s.x - player.x, s.z - player.z);
        if (s.friendly) updateFriendly(s, dt, distance);
        else if (s.type === 'prison') updatePrison(s, dt, distance);
        else if (s.type === 'boss') updateBoss(s, dt);
        else if (s.type === 'lair') updateLair(s, dt, distance);
        else updateTower(s, dt, distance);
      }
      moveShots(dt);
    },
    clear() {
      shots.clear();
      mortars.clear();
    },
  };
}
