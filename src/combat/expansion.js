// The expansion weapons and drones (catalog.js), weapon statuses, evolutions that need their own things in
// the world, and drone health. Pure: no three, no DOM. Drawn by expansionView.js through `paint`.
import { STRUCTURE_RADIUS, PLAYER_RADIUS } from '../core/config.js?v=65cfb4c';
import { lineOfSight, blocksShots } from '../core/map.js?v=65cfb4c';
import { ATTACK_COOLDOWN } from './balance.js?v=65cfb4c';
import { WEAPONS } from './weapons.js?v=65cfb4c';
import { createPool, sweptHit } from './math.js?v=65cfb4c';
import { RING } from './kinds.js?v=65cfb4c';
import { DRONE_IDS, DRONE_RESPAWN } from './catalog.js?v=65cfb4c';

const TAU = Math.PI * 2;
const TICK = 0.25;           // ground zones hurt this often
const BODY_RADIUS = 0.7;     // how close an enemy has to be to hit a drone
const ALLY = 1e9;            // e.ally for a creature that stays ours until released

export function createExpansion(ctx, kit) {
  const { game, rng, enemies } = ctx;
  const { pickTargets, picks, power, cooldown, weaponStats } = kit;

  const things = createPool(700, () => ({
    kind: '', x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 0, tx: 0, tz: 0, age: 0, life: 0, damage: 0, radius: 1,
    a: 0, b: 0, c: 0, n: 0, uid: 0, flag: false, hex: 0xffffff, size: 1, h0: 0, h1: 0, h2: 0, tick: 0, ref: null, owner: null,
    struck: null, ex: 0, ez: 0, look: '',
  }));
  const st = {};             // per weapon state (drone bodies, beams, timers)
  const cds = new Map();     // `${victim}|${key}` -> time it may be hit again
  let clock = 0;
  let source = null;         // the weapon whose damage is being dealt, for kill effects
  let guard = 0;             // Aether Field: seconds of half damage left
  let overShield = 0;        // Leech Overgrowth: barrier above the cap
  let lastAttacker = 0;      // uid of the last creature that hurt you

  // ---------------------------------------------------------------- helpers
  const P = () => game.player;
  const lv = (id) => game.run.weapons[id] ?? 0;
  const evo = (id) => game.run.evos?.[id] ?? 0;
  const statsOf = (id) => weaponStats(id, lv(id));
  const dmgOf = (id, s) => s.damage * power(id);
  const color = (id) => parseInt(WEAPONS[id].color.slice(1), 16);
  const structures = () => ctx.structureList().filter((s) => !s.destroyed && !s.friendly);
  const reachOf = (s) => STRUCTURE_RADIUS[s.type];

  function ready(victim, key, wait) {
    const k = `${victim}|${key}`;
    if ((cds.get(k) ?? 0) > clock) return false;
    cds.set(k, clock + wait);
    return true;
  }

  function spawnThing(kind, x, z, fields = null) {
    const t = things.add();
    if (!t) return null;
    t.kind = kind;
    t.x = t.fx = t.tx = x;
    t.z = t.fz = t.tz = z;
    t.vx = t.vz = t.age = t.a = t.b = t.c = t.n = t.uid = t.tick = t.h0 = t.h1 = t.h2 = 0;
    t.life = 1;
    t.damage = 0;
    t.radius = 1;
    t.size = 1;
    t.flag = false;
    t.hex = 0xffffff;
    t.ref = t.owner = t.struck = null;
    t.look = '';
    if (fields) Object.assign(t, fields);
    return t;
  }

  const indexOf = (e) => {
    const i = enemies.pool.items.indexOf(e);
    return i >= 0 && i < enemies.pool.count ? i : -1;
  };
  function byUid(uid) {
    if (!uid) return null;
    const pool = enemies.pool;
    for (let i = 0; i < pool.count; i++) if (pool.items[i].uid === uid) return pool.items[i];
    return null;
  }
  /** Hurts one creature; true if it died. */
  function hurt(e, amount, dx = 0, dz = 0, push = 0) {
    const i = indexOf(e);
    if (i < 0 || e.ally > 0) return false;
    return enemies.damage(i, amount, dx, dz, push);
  }

  /**
   * Hurts everything within `r` of (x, z): creatures, then structures unless `structures` is false.
   * `key`/`wait` stop one victim being hit more often than `wait`. Returns the damage dealt.
   */
  function area(x, z, r, damage, { push = 6, each = null, key = null, wait = 0, hitStructures = true, filter = null } = {}) {
    const pool = enemies.pool;
    let dealt = 0;
    for (let i = pool.count - 1; i >= 0; i--) {
      if (i >= pool.count) continue;
      const e = pool.items[i];
      if (e.ally > 0) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const d = Math.hypot(dx, dz);
      if (d > r + e.radius || (filter && !filter(e))) continue;
      if (key !== null && !ready(e.uid, key, wait)) continue;
      each?.(e);
      if (!(damage > 0)) continue;
      dealt += Math.min(Math.max(0, e.hp), damage);
      enemies.damage(i, damage, dx / (d || 1), dz / (d || 1), push);
    }
    if (hitStructures && damage > 0) {
      for (const s of structures()) {
        if (Math.hypot(s.x - x, s.z - z) > r + reachOf(s)) continue;
        if (key !== null && !ready(s.id, key, wait)) continue;
        dealt += Math.min(s.hp, damage);
        ctx.damageStructure(s, damage);
      }
    }
    return dealt;
  }

  /** Hurts everything touching the segment (x1, z1) -> (x2, z2). */
  function segment(x1, z1, x2, z2, width, damage, opts = {}) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const pool = enemies.pool;
    let dealt = 0;
    const len = Math.hypot(dx, dz) || 1;
    for (let i = pool.count - 1; i >= 0; i--) {
      if (i >= pool.count) continue;
      const e = pool.items[i];
      if (e.ally > 0 || (opts.filter && !opts.filter(e))) continue;
      if (sweptHit(x1, z1, dx, dz, e.x, e.z, e.radius + width) < 0) continue;
      if (opts.key && !ready(e.uid, opts.key, opts.wait ?? 0)) continue;
      opts.each?.(e);
      dealt += Math.min(Math.max(0, e.hp), damage);
      enemies.damage(i, damage, -dz / len, dx / len, opts.push ?? 0);
    }
    if (opts.hitStructures !== false) {
      for (const s of structures()) {
        if (sweptHit(x1, z1, dx, dz, s.x, s.z, reachOf(s) + width) < 0) continue;
        if (opts.key && !ready(s.id, opts.key, opts.wait ?? 0)) continue;
        dealt += Math.min(s.hp, damage);
        ctx.damageStructure(s, damage);
      }
    }
    return dealt;
  }

  /** Drags creatures within `reach` toward (x, z). */
  function pull(x, z, reach, strength, dt, each = null) {
    const pool = enemies.pool;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.ally > 0) continue;
      const dx = x - e.x;
      const dz = z - e.z;
      const d = Math.hypot(dx, dz);
      if (d > reach + e.radius || d < 0.3) continue;
      e.kx += (dx / d) * strength * 11 * dt;
      e.kz += (dz / d) * strength * 11 * dt;
      each?.(e);
    }
  }

  function nearest(x, z, range, filter = null) {
    const pool = enemies.pool;
    let best = null;
    let near = range * range;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.ally > 0 || (filter && !filter(e))) continue;
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d < near) { near = d; best = e; }
    }
    return best;
  }
  function healthiest(x, z, range, filter = null) {
    const pool = enemies.pool;
    let best = null;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.ally > 0 || (filter && !filter(e))) continue;
      if ((e.x - x) ** 2 + (e.z - z) ** 2 > range * range) continue;
      if (!best || e.hp > best.hp) best = e;
    }
    return best;
  }
  function nearestStructure(x, z, range) {
    let best = null;
    let near = range;
    for (const s of structures()) {
      const d = Math.hypot(s.x - x, s.z - z) - reachOf(s);
      if (d < near) { near = d; best = s; }
    }
    return best;
  }
  /** The most crowded spot among a few creatures in range, else the nearest structure, else null. */
  function densest(x, z, range) {
    const pool = enemies.pool;
    let best = null;
    let score = -1;
    let seen = 0;
    for (let tries = 0; tries < 24 && seen < 6; tries++) {
      if (!pool.count) break;
      const e = pool.items[Math.floor(rng() * pool.count)];
      if (e.ally > 0 || (e.x - x) ** 2 + (e.z - z) ** 2 > range * range) continue;
      seen++;
      let n = 0;
      for (let j = 0; j < pool.count; j++) {
        const o = pool.items[j];
        if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 16) n++;
      }
      if (n > score) { score = n; best = { x: e.x, z: e.z }; }
    }
    if (!best) {
      const e = nearest(x, z, range);
      if (e) best = { x: e.x, z: e.z };
    }
    if (!best) {
      const s = nearestStructure(x, z, range);
      if (s) best = { x: s.x, z: s.z };
    }
    return best;
  }
  const afflict = (e, dps, time) => {
    e.dot = Math.max(e.dot, dps);
    e.dotTime = Math.max(e.dotTime, time);
  };
  const slow = (e, amount, time) => {
    e.slow = Math.max(e.slow, amount);
    e.slowTime = Math.max(e.slowTime, time);
  };
  const vulnerable = (e, amount, time) => {
    e.vulnAmt = Math.max(e.vuln > 0 ? e.vulnAmt : 0, amount);
    e.vuln = Math.max(e.vuln, time);
  };
  function heal(amount) {
    const { player, stats } = game;
    if (amount > 0 && player.alive) player.hp = Math.min(stats.maxHp, player.hp + amount);
  }
  /** A spot on open ground near (x, z), or the player's spot. */
  function open(x, z) {
    return blocksShots(ctx.map, x, z) ? { x: P().x, z: P().z } : { x, z };
  }
  const ring = (kind, x, z, r, life = 0.35) => ctx.ring(kind, x, z, r, life);

  // ---------------------------------------------------------------- generic things
  /** A ground patch: hurts (dps), and may slow, poison, burn or weaken what stands in it. */
  function zone(x, z, radius, dps, life, { hex = 0xffffff, slowBy = 0, vulnBy = 0, burn = 0, poison = 0, blind = 0, id = null } = {}) {
    return spawnThing('zone', x, z, { radius, damage: dps, life, hex, a: slowBy, b: vulnBy, c: burn || poison, flag: !!poison, n: blind, ref: id });
  }
  /** A travelling shot. `pierce` -1 goes through everything. */
  /** `look` names a model from weaponModels.js to draw it as; without one it is a glowing orb. */
  function shot(x, z, angle, speed, damage, { radius = 0.4, pierce = 0, push = 5, life = 1.2, hex = 0xffffff, size = 1, homing = 0, back = null, each = null, id = null, look = '' } = {}) {
    return spawnThing('shot', x, z, {
      vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed, damage, radius, n: pierce, a: push, life, hex, size, uid: homing,
      owner: back, ref: each, c: speed, tx: id, look,
    });
  }
  /** Something thrown in an arc that does `land(thing)` on arrival. */
  function lob(x, z, tx, tz, time, land, fields = {}) {
    return spawnThing('lob', x, z, { tx, tz, life: time, ref: land, ...fields });
  }
  function blast(x, z, radius, damage, { push = 12, hex = 0xff9a3d, each = null } = {}) {
    area(x, z, radius, damage, { push, each });
    ring(RING.BLAST, x, z, radius, 0.45);
    ctx.fx('blast', x, z, null);
    spawnThing('flash', x, z, { radius, life: 0.3, hex });
  }

  // ---------------------------------------------------------------- drone bodies
  /** Keeps `count` bodies for a drone, each with health; dead ones wait out their respawn. */
  function bodies(id, s, count, make = () => ({})) {
    const S = (st[id] ??= { bodies: [] });
    const list = S.bodies;
    while (list.length > count) list.pop();
    while (list.length < count) {
      list.push({ x: P().x + (rng() - 0.5) * 2, z: P().z + (rng() - 0.5) * 2, hp: s.hp ?? 1, maxHp: s.hp ?? 1, dead: 0, id, k: list.length, hidden: false, armor: 1, t: 0, ...make() });
    }
    for (const b of list) {
      if (s.hp && b.maxHp !== s.hp) {
        b.hp *= s.hp / b.maxHp;
        b.maxHp = s.hp;
      }
    }
    return list;
  }
  const respawnTime = () => DRONE_RESPAWN * (lv('supportotron') && evo('supportotron') === 1 ? 0.5 : 1);
  function destroy(b) {
    if (b.dead > 0) return;
    b.hp = 0;
    b.dead = respawnTime();
    ctx.fx('blast', b.x, b.z, null);
    onBodyDestroyed(b);
  }
  function revive(b, dt) {
    if (b.dead <= 0) return true;
    b.dead -= dt;
    if (b.dead > 0) return false;
    b.dead = 0;
    b.hp = b.maxHp;
    b.x = P().x + (rng() - 0.5) * 2;
    b.z = P().z + (rng() - 0.5) * 2;
    b.latch = 0;
    b.vx = b.vz = 0;
    b.homeX = b.homeZ = undefined;
    ctx.fx('spawn', b.x, b.z, { type: 0, radius: 0.6 });
    return true;
  }
  const allBodies = () => {
    const out = [];
    for (const id of DRONE_IDS) {
      if (!lv(id) || !st[id]?.bodies) continue;
      for (const b of st[id].bodies) if (b.dead <= 0 && !b.hidden) out.push(b);
    }
    return out;
  };
  /** Creatures in reach of a drone hit it instead of you. */
  function brawl() {
    const list = allBodies();
    if (!list.length) return;
    const pool = enemies.pool;
    for (const b of list) {
      if (b.latch) continue;
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        if (e.cooldown > 0 || e.frozen > 0 || e.stun > 0 || e.ally > 0) continue;
        const reach = e.radius + BODY_RADIUS;
        if ((e.x - b.x) ** 2 + (e.z - b.z) ** 2 > reach * reach) continue;
        e.cooldown = ATTACK_COOLDOWN;
        b.hp -= e.damage * 0.6 * b.armor * (e.dampen > 0 ? 0.75 : 1);
        ctx.fx('hit', b.x, b.z, null);
        if (b.id === 'hellion') barrage(b, e);
        if (b.hp <= 0) { destroy(b); break; }
      }
    }
  }
  function hurtBody(b, amount) {
    if (b.dead > 0 || b.hidden) return;
    b.hp -= amount * b.armor;
    if (b.hp <= 0) destroy(b);
  }
  function healBodies(x, z, r, amount) {
    for (const b of allBodies()) {
      if ((b.x - x) ** 2 + (b.z - z) ** 2 <= r * r) b.hp = Math.min(b.maxHp, b.hp + amount);
    }
  }
  /** Moves a body toward (tx, tz) at `speed`, sliding round walls only if it flies. */
  /**
   * Flies a body toward a point in the world with momentum: it eases up to full speed (slowly at first,
   * then faster), and slows down as it arrives. Returns the distance still to go.
   */
  function steer(b, tx, tz, speed, dt) {
    const dx = tx - b.x;
    const dz = tz - b.z;
    const d = Math.hypot(dx, dz);
    b.vx ??= 0;
    b.vz ??= 0;
    if (d > 60) { b.x = tx; b.z = tz; b.vx = b.vz = 0; return 0; }
    // Wanted velocity: full speed, easing off over the last stretch.
    const want = d < 0.05 ? 0 : Math.min(speed, d * 2.5);
    const wx = d < 0.05 ? 0 : (dx / d) * want;
    const wz = d < 0.05 ? 0 : (dz / d) * want;
    // Acceleration grows with speed already made, so starting off is a curve rather than a jump.
    const frac = Math.min(1, Math.hypot(b.vx, b.vz) / speed);
    const accel = speed * (1.5 + 4 * frac * frac) * dt;
    const ex = wx - b.vx;
    const ez = wz - b.vz;
    const gap = Math.hypot(ex, ez);
    const k = gap > accel ? accel / gap : 1;
    b.vx += ex * k;
    b.vz += ez * k;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    if (b.vx * b.vx + b.vz * b.vz > 0.04) b.yaw = Math.atan2(b.vx, b.vz);
    return Math.hypot(tx - b.x, tz - b.z);
  }

  /**
   * Keeps a body near the player without tying it to them: it flies to a spot in the world (the player plus
   * `ox`, `oz` when picked) and stays there until the player has moved `leash` away from that spot's offset.
   */
  function hangOut(b, ox, oz, leash, speed, dt) {
    const { x, z } = P();
    const tx = x + ox;
    const tz = z + oz;
    if (b.homeX === undefined || (b.homeX - tx) ** 2 + (b.homeZ - tz) ** 2 > leash * leash) {
      b.homeX = tx;
      b.homeZ = tz;
    }
    return steer(b, b.homeX, b.homeZ, speed, dt);
  }

  function onBodyDestroyed(b) {
    const s = statsOf(b.id);
    if (b.id === 'grubgrub') {
      if (evo('grubgrub') === 1) {
        blast(b.x, b.z, 4, dmgOf('grubgrub', s) * 2, { push: 4, hex: 0x9aff3a, each: (e) => { afflict(e, dmgOf('grubgrub', s), 3); slow(e, 0.4, 3); } });
      } else if (evo('grubgrub') === 2) {
        spawnThing('butterfly', b.x, b.z, { life: 5, damage: dmgOf('grubgrub', s) * 1.5, hex: 0xffb0ff });
      }
    } else if (b.id === 'webspinner' && evo('webspinner') === 2) {
      const host = nearest(b.x, b.z, 7);
      if (host) {
        b.latch = host.uid;
        b.dead = 0; // stays in play as a web node until the host dies
        b.hp = 1;
      }
    } else if (b.id === 'wormholer' && !b.blown) {
      hole(b.x, b.z, s, 1);
    } else if (b.id === 'miner' && b.loot && evo('miner') === 1) {
      spawnThing('lockbox', b.x, b.z, { life: 60, damage: b.loot, n: s.credits });
      b.loot = 0;
    } else if (b.id === 'hivemind') {
      b.gone = true;
      if (st.hivemind) st.hivemind.wait = respawnTime();
    }
  }

  // ---------------------------------------------------------------- weapons fired on a timer
  const aimFrom = (range, max = 1) => pickTargets(P().x, P().z, range, max);

  const fire = {
    nova(s) {
      const id = 'nova';
      const spot = densest(P().x, P().z, s.range);
      if (!spot) return false;
      for (let i = 0; i < s.count; i++) {
        const tx = spot.x + (i ? (rng() - 0.5) * s.radius * 2 : 0);
        const tz = spot.z + (i ? (rng() - 0.5) * s.radius * 2 : 0);
        const flight = 0.45 + Math.hypot(tx - P().x, tz - P().z) / 30;
        lob(P().x, P().z, tx, tz, flight, (t) => {
          const big = 1 + 0.3 * t.life;
          if (evo(id) === 2) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * TAU + rng();
              const p = open(t.x + Math.cos(a) * 2.6, t.z + Math.sin(a) * 2.6);
              spawnThing('swell', p.x, p.z, { life: 0.5, damage: t.damage * 0.6, radius: t.radius * 0.6 * big, hex: 0xfff3b0, ref: id, look: 'star' });
            }
          } else {
            spawnThing('swell', t.x, t.z, { life: 0.5, damage: t.damage, radius: t.radius * big, hex: 0xfff3b0, ref: id, n: evo(id) === 1 ? 2 : 0, look: 'star' });
          }
        }, { damage: dmgOf(id, s), radius: s.radius, hex: 0xfff3b0, size: 0.6, look: 'star' });
      }
      return true;
    },

    sunmarks(s) {
      const id = 'sunmarks';
      const found = aimFrom(s.range, s.count);
      if (!found) return false;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const p = open(t.x + (i >= found ? (rng() - 0.5) * 4 : 0), t.z + (i >= found ? (rng() - 0.5) * 4 : 0));
        spawnThing('mark', p.x, p.z, { life: s.life, radius: s.radius, damage: dmgOf(id, s), a: s.heal, hex: 0xffd84a });
      }
      return true;
    },

    corona(s) {
      const id = 'corona';
      const bonus = 1 + (game.run.coronaBonus ?? 0);
      const damage = dmgOf(id, s) * bonus;
      const { x, z } = P();
      let flares = 0;
      source = id;
      const dealt = area(x, z, s.radius, damage, { push: 1, each: () => { if (rng() < s.flare) flares++; } });
      for (let i = 0; i < flares; i++) {
        area(x, z, s.radius * 2, damage, { push: 6 });
        ring(RING.BURST, x, z, s.radius * 2, 0.4);
        if (evo(id) === 2) game.run.coronaBonus = (game.run.coronaBonus ?? 0) + 0.01;
      }
      source = null;
      return dealt > 0;
    },

    nullray(s) {
      const id = 'nullray';
      const S = (st[id] ??= { beams: [], last: clock });
      const elapsed = Math.min(0.3, clock - S.last || s.interval);
      S.last = clock;
      while (S.beams.length < s.count) S.beams.push({ uid: 0, t: 0, x: 0, z: 0, on: false, structure: null });
      S.beams.length = s.count;
      const { x, z } = P();
      const taken = new Set(S.beams.map((b) => b.uid));
      let any = false;
      for (const beam of S.beams) {
        let target = byUid(beam.uid);
        const keep = target && Math.hypot(target.x - x, target.z - z) <= s.range + 2 && lineOfSight(ctx.map, x, z, target.x, target.z);
        if (!keep) {
          if (!(beam.uid && !target && evo(id) === 1)) beam.t = 0; // Event Horizon keeps the ramp
          target = nearest(x, z, s.range, (e) => !taken.has(e.uid) && lineOfSight(ctx.map, x, z, e.x, e.z));
          beam.uid = target?.uid ?? 0;
          if (target) taken.add(target.uid);
        }
        beam.structure = null;
        if (!target) {
          const st2 = nearestStructure(x, z, s.range);
          beam.on = !!st2;
          if (st2) {
            beam.structure = st2;
            beam.x = st2.x;
            beam.z = st2.z;
            beam.t += elapsed;
            ctx.damageStructure(st2, dmgOf(id, s) * elapsed * (1 + Math.min(1, beam.t / 3) * s.ramp));
            any = true;
          }
          continue;
        }
        beam.on = true;
        beam.t += elapsed;
        beam.x = target.x;
        beam.z = target.z;
        const ramp = 1 + Math.min(1, beam.t / 3) * s.ramp;
        const died = hurt(target, dmgOf(id, s) * elapsed * ramp, 0, 0, 0);
        any = true;
        if (died) {
          if (evo(id) === 2 && beam.t >= 3) spawnThing('implode', target.x, target.z, { life: 0.7, radius: 5, damage: dmgOf(id, s) * 4, n: 0.7, hex: 0x9a5cff });
          beam.uid = 0;
          if (evo(id) === 1) beam.uid = -1; // marks "keep the ramp" for the next pick
          else beam.t = 0;
        }
      }
      return any;
    },

    implosion(s) {
      const id = 'implosion';
      const spot = densest(P().x, P().z, s.range);
      if (!spot) return false;
      const deep = evo(id) === 1;
      for (let i = 0; i < s.count; i++) {
        const tx = spot.x + (i ? (rng() - 0.5) * s.radius * 2 : 0);
        const tz = spot.z + (i ? (rng() - 0.5) * s.radius * 2 : 0);
        lob(P().x, P().z, tx, tz, 0.5 + Math.hypot(tx - P().x, tz - P().z) / 34, (t) => {
          spawnThing('implode', t.x, t.z, {
            life: s.pull + (deep ? 2 : 0), n: s.pull + (deep ? 2 : 0), radius: t.radius * (deep ? 2 : 1), damage: t.damage, hex: 0xb070ff,
            flag: evo(id) === 2, b: t.radius,
          });
        }, { damage: dmgOf(id, s), radius: s.radius, hex: 0xb070ff, size: 0.55 });
      }
      return true;
    },

    tetherknot(s) {
      const id = 'tetherknot';
      const { x, z, dirX, dirZ } = P();
      const e = nearest(x, z, 20);
      const back = e ? Math.atan2(z - e.z, x - e.x) : Math.atan2(-(dirZ || 1), -(dirX || 0));
      for (let i = 0; i < s.count; i++) {
        const a = back + (i - (s.count - 1) / 2) * 0.7;
        const p = open(x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6);
        spawnThing('knot', p.x, p.z, { life: s.life, radius: s.radius, damage: dmgOf(id, s), a: s.hold, hex: 0xc86aff });
      }
      return true;
    },

    burrower(s) {
      const id = 'burrower';
      if (!aimFrom(s.range)) return false;
      const eggs = countThings('egg');
      if (eggs >= 6 + s.count * 2) return 0.5;
      const { x, z } = P();
      const aim = Math.atan2(picks[0].z - z, picks[0].x - x);
      const reach = Math.min(6, Math.hypot(picks[0].x - x, picks[0].z - z));
      for (let i = 0; i < s.count; i++) {
        const a = aim + (i - (s.count - 1) / 2) * 0.8;
        const p = open(x + Math.cos(a) * reach, z + Math.sin(a) * reach);
        spawnThing('egg', p.x, p.z, { life: s.life, radius: s.radius, damage: dmgOf(id, s), hex: 0xd8b060 });
      }
      return true;
    },

    laserfence(s) {
      const id = 'laserfence';
      const { x, z, dirX, dirZ } = P();
      const e = nearest(x, z, s.range) ?? null;
      const st2 = e ? null : nearestStructure(x, z, s.range);
      const target = e ?? st2;
      const aim = target ? Math.atan2(target.z - z, target.x - x) : Math.atan2(dirZ || 1, dirX || 0);
      if (!target && rng() < 0.6) return 0.5;
      const ahead = target ? Math.min(5, Math.max(2.5, Math.hypot(target.x - x, target.z - z) - 1)) : 4;
      for (let i = 0; i < s.count; i++) {
        const d = ahead + i * 2.2;
        const cx = x + Math.cos(aim) * d;
        const cz = z + Math.sin(aim) * d;
        const px = -Math.sin(aim) * s.length / 2;
        const pz = Math.cos(aim) * s.length / 2;
        const a = open(cx + px, cz + pz);
        const b = open(cx - px, cz - pz);
        spawnThing('fence', a.x, a.z, { tx: b.x, tz: b.z, life: s.life, damage: dmgOf(id, s), hex: 0xff3a3a });
      }
      return true;
    },

    nanite(s) {
      const id = 'nanite';
      const { x, z } = P();
      let inside = 0;
      const pool = enemies.pool;
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        if (e.ally <= 0 && Math.hypot(e.x - x, e.z - z) <= s.radius + e.radius) inside++;
      }
      const damage = dmgOf(id, s) * Math.min(3, 1 + s.scale * inside);
      source = id;
      const dealt = area(x, z, s.radius, damage, { push: 0.5 });
      source = null;
      return dealt > 0;
    },

    symbiote(s) {
      const id = 'symbiote';
      const S = (st[id] ??= { last: clock });
      const elapsed = Math.min(1, clock - S.last || s.interval);
      S.last = clock;
      const { x, z } = P();
      const pool = enemies.pool;
      let dealt = 0;
      for (let i = pool.count - 1; i >= 0; i--) {
        if (i >= pool.count) continue;
        const e = pool.items[i];
        if (e.ally > 0) continue;
        const inside = Math.hypot(e.x - x, e.z - z) <= s.radius + e.radius;
        if (inside) {
          e.infect = Math.max(e.infect, s.infect);
          e.dampen = Math.max(e.dampen, e.infect);
          continue;
        }
        if (e.infect <= 0) continue;
        e.infect = Math.max(0, e.infect - elapsed);
        e.dampen = Math.max(e.dampen, e.infect);
        if (evo(id) === 1) {
          for (let j = 0; j < pool.count; j++) {
            const o = pool.items[j];
            if (o === e || o.infect >= 3 || o.ally > 0) continue;
            const reach = e.radius + o.radius + 0.3;
            if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= reach * reach) { o.infect = 3; o.dampen = Math.max(o.dampen, 3); }
          }
        }
        const amount = dmgOf(id, s) * elapsed / s.interval;
        dealt += Math.min(e.hp, amount);
        enemies.damage(i, amount, 0, 0, 0);
      }
      // Structures cannot be infected: the cloud gnaws at any it touches.
      for (const t of structures()) {
        if (Math.hypot(t.x - x, t.z - z) <= s.radius + reachOf(t)) ctx.damageStructure(t, dmgOf(id, s) * 0.5);
      }
      if (evo(id) === 2) heal(dealt * 0.01);
      return true;
    },

    soultether(s) {
      const id = 'soultether';
      const S = (st[id] ??= { chains: [], last: clock, structure: null });
      const elapsed = Math.min(0.5, clock - S.last || s.interval);
      S.last = clock;
      const { x, z } = P();
      const shackled = evo(id) === 2;
      S.chains = S.chains.filter((uid) => {
        const e = byUid(uid);
        if (!e) return false;
        const d = Math.hypot(e.x - x, e.z - z);
        if (shackled) return d <= s.range + 6;
        return d <= s.range + 1;
      });
      while (S.chains.length < s.count) {
        const e = nearest(x, z, s.range, (o) => !S.chains.includes(o.uid) && lineOfSight(ctx.map, x, z, o.x, o.z));
        if (!e) break;
        S.chains.push(e.uid);
      }
      const amount = dmgOf(id, s) * elapsed * 1.6; // damage is per second, per chain
      let any = false;
      for (const uid of [...S.chains]) {
        const e = byUid(uid);
        if (!e) continue;
        any = true;
        e.mark = Math.max(e.mark, 0.6); // tethered: a soul to harvest
        if (shackled) {
          slow(e, 0.3, 0.4);
          if (Math.hypot(e.x - x, e.z - z) > s.range) { e.tether = 0.3; e.tetherX = x; e.tetherZ = z; }
        }
        hurt(e, amount, 0, 0, 0);
      }
      S.structure = null;
      if (S.chains.length < s.count) {
        const t = nearestStructure(x, z, s.range);
        if (t) {
          S.structure = t;
          ctx.damageStructure(t, amount);
          any = true;
        }
      }
      return any;
    },

    deathknell(s) {
      const id = 'deathknell';
      const spot = densest(P().x, P().z, s.range);
      if (!spot) return false;
      for (let i = 0; i < s.count; i++) {
        const p = i ? open(spot.x + (rng() - 0.5) * 8, spot.z + (rng() - 0.5) * 8) : spot;
        spawnThing('bell', p.x, p.z, { life: evo(id) === 1 ? 2.2 : 1.6, radius: s.radius, damage: dmgOf(id, s), n: 0, hex: 0xc0b0ff });
      }
      return true;
    },

    summoning(s) {
      const id = 'summoning';
      const spot = densest(P().x, P().z, s.range);
      if (!spot) return false;
      for (let i = 0; i < s.count; i++) {
        const p = i ? open(spot.x + (rng() - 0.5) * 7, spot.z + (rng() - 0.5) * 7) : spot;
        spawnThing('sigil', p.x, p.z, { life: s.delay + (evo(id) === 1 ? 0.75 : 0.25), a: s.delay, radius: s.radius, damage: dmgOf(id, s), hex: 0xff7ad8 });
      }
      return true;
    },

    hauntpack(s) {
      const id = 'hauntpack';
      const { x, z } = P();
      const pool = enemies.pool;
      const inside = [];
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        if (e.ally <= 0 && Math.hypot(e.x - x, e.z - z) <= s.radius + e.radius) inside.push(e);
      }
      const strike = (e) => {
        vulnerable(e, s.vuln, 2);
        spawnThing('flash', e.x, e.z, { radius: 1, life: 0.25, hex: 0xa890ff });
        hurt(e, dmgOf(id, s), e.x - x, e.z - z, 2);
      };
      if (!inside.length) {
        const t = nearestStructure(x, z, s.radius);
        if (!t) return false;
        ctx.damageStructure(t, dmgOf(id, s));
        return true;
      }
      for (let k = 0; k < s.count; k++) strike(inside[Math.floor(rng() * inside.length)]);
      if (evo(id) === 1) {
        const top = inside.reduce((a, b) => (b.hp > a.hp ? b : a));
        if (indexOf(top) >= 0) strike(top);
      }
      return true;
    },
  };

  function countThings(kind) {
    let n = 0;
    for (let i = 0; i < things.count; i++) if (things.items[i].kind === kind) n++;
    return n;
  }

  // ---------------------------------------------------------------- weapons that run every frame
  function satellites(id, dt) {
    // Satellites never "fire", so they report their own sound (audio paces it).
    const heard = () => ctx.queue('weapon:fired', { id, tick: true, recoil: false });
    const s = statsOf(id);
    const { x, z } = P();
    const S = (st[id] ??= { angle: rng() * TAU, spins: 0, timer: 0, stop: 0, hits: 0, broken: [], fling: 0 });
    const wait = s.interval * cooldown(id);
    const damage = dmgOf(id, s);

    if (id === 'eclipse') {
      const S2 = S;
      if (S2.stop > 0) S2.stop -= dt;
      else {
        const before = S2.angle;
        S2.angle += dt * s.spin;
        if (evo(id) === 1 && Math.floor(before / TAU) !== Math.floor(S2.angle / TAU)) S2.stop = 1.5;
      }
      // Each moon is pulled toward its orbit slot by a soft spring, so it trails and swings
      // back slowly when you move toward or away from it.
      S2.moons ??= [];
      S2.pos = [];
      for (let k = 0; k < s.count; k++) {
        const a = S2.angle + (k / s.count) * TAU;
        const tx = x + Math.cos(a) * s.radius;
        const tz = z + Math.sin(a) * s.radius;
        const m = (S2.moons[k] ??= { x: tx, z: tz, vx: 0, vz: 0 });
        const step = Math.min(dt, 0.05);
        m.vx += (tx - m.x) * 20 * step;
        m.vz += (tz - m.z) * 20 * step;
        const drag = Math.exp(-4.5 * step);
        m.vx *= drag;
        m.vz *= drag;
        m.x += m.vx * step;
        m.z += m.vz * step;
        const mx = m.x;
        const mz = m.z;
        S2.pos.push({ x: mx, z: mz });
        if (area(mx, mz, s.size, damage, { push: 10, key: 'eclipse', wait }) > 0) heard();
        if (S2.stop > 0) area(mx, mz, 4, 0, { push: 0, hitStructures: false, each: (e) => slow(e, 0.5, 0.3), key: null });
        if (evo(id) === 2) pull(mx, mz, 4.5, 4, dt);
      }
      return;
    }

    if (id === 'thornring') {
      S.angle += dt * s.spin;
      S.pos = [];
      for (let k = 0; k < s.count; k++) {
        const a0 = S.angle + (k / s.count) * TAU;
        S.pos.push(a0);
        const hits = (tx, tz, r) => {
          const d = Math.hypot(tx - x, tz - z);
          if (Math.abs(d - s.radius) > 0.8 + r) return false;
          const off = Math.atan2(tz - z, tx - x) - a0;
          const wrapped = ((off % TAU) + TAU) % TAU;
          return wrapped <= s.length + r / Math.max(1, d);
        };
        const pool = enemies.pool;
        for (let i = pool.count - 1; i >= 0; i--) {
          if (i >= pool.count) continue;
          const e = pool.items[i];
          if (e.ally > 0 || !hits(e.x, e.z, e.radius) || !ready(e.uid, 'thorn', wait)) continue;
          if (evo(id) === 2) e.root = Math.max(e.root, 0.5);
          if (evo(id) === 1 && ++S.hits % 10 === 0) zone(e.x, e.z, 2, damage * 1.2, 4, { hex: 0x3a9a2a, id });
          enemies.damage(i, damage, e.x - x, e.z - z, 3);
          heard();
        }
        for (const t of structures()) if (hits(t.x, t.z, reachOf(t)) && ready(t.id, 'thorn', wait)) ctx.damageStructure(t, damage);
      }
      return;
    }

    if (id === 'shardbelt') {
      S.angle += dt * s.spin;
      S.timer += dt;
      let reach = s.radius;
      if (evo(id) === 1) {
        const cycle = S.timer % 4;
        if (cycle < 1) reach = s.radius * (1 + 1.6 * Math.sin(cycle * Math.PI));
      }
      S.broken = S.broken.map((t) => t - dt).filter((t) => t > 0);
      const whole = Math.max(0, s.count - S.broken.length);
      S.pos = [];
      for (let k = 0; k < whole; k++) {
        const a = S.angle + (k / s.count) * TAU;
        const sx = x + Math.cos(a) * reach;
        const sz = z + Math.sin(a) * reach;
        S.pos.push({ x: sx, z: sz });
        if (area(sx, sz, 0.45, damage, { push: 3, key: 'shard', wait }) > 0) heard();
      }
      S.whole = whole;
      return;
    }

    if (id === 'rotorhalo') {
      heard(); // the blades whirr all the time
      S.angle += dt * s.spin;
      S.pos = [];
      for (let k = 0; k < s.count; k++) {
        const a = S.angle + (k / s.count) * TAU;
        // Each blade runs outward from its hub, `s.blade` long.
        const inner = s.radius - 1.8;
        const ix = x + Math.cos(a) * inner;
        const iz = z + Math.sin(a) * inner;
        const ox = x + Math.cos(a) * (inner + s.blade);
        const oz = z + Math.sin(a) * (inner + s.blade);
        S.pos.push(a);
        segment(ix, iz, ox, oz, 0.3, damage, { key: 'rotor', wait, push: 4 });
      }
      if (evo(id) === 1) {
        const shots = ctx.hostile?.shots;
        for (let i = shots ? shots.count - 1 : -1; i >= 0; i--) {
          const p = shots.items[i];
          if (Math.hypot(p.x - x, p.z - z) <= s.radius - 1.5 + s.blade) {
            spawnThing('flash', p.x, p.z, { radius: 0.6, life: 0.2, hex: 0xd8dde8 });
            shots.remove(i);
          }
        }
      } else if (evo(id) === 2) {
        S.timer += dt;
        if (S.timer >= 3) {
          const e = nearest(x, z, 12);
          if (e) {
            S.timer = 0;
            const a = Math.atan2(e.z - z, e.x - x);
            spawnThing('buzz', x, z, { vx: Math.cos(a) * 20, vz: Math.sin(a) * 20, life: 2.5, damage: damage * 1.5, radius: 0.8, hex: 0xd8dde8, a: 10 });
          }
        }
      }
      return;
    }

    if (id === 'spirits') {
      S.angle += dt * 1.4;
      S.pos ??= [];
      S.timer += dt;
      while (S.pos.length < s.count) S.pos.push({ x, z, hunt: 0, uid: 0 });
      S.pos.length = s.count;
      for (let k = 0; k < s.count; k++) {
        const g = S.pos[k];
        const wobble = 0.65 + 0.35 * Math.sin(clock * 0.7 + k * 1.7);
        const a = S.angle + (k / s.count) * TAU + 0.4 * Math.sin(clock * 1.3 + k);
        let gx = x + Math.cos(a) * s.radius * wobble;
        let gz = z + Math.sin(a) * s.radius * wobble;
        if (evo(id) === 1) {
          if (g.hunt <= 0 && (S.timer + k * 0.7) % 4 < dt) {
            const e = nearest(g.x, g.z, 10);
            if (e) { g.hunt = 1.2; g.uid = e.uid; }
          }
          if (g.hunt > 0) {
            g.hunt -= dt;
            const e = byUid(g.uid);
            if (e) { gx = e.x; gz = e.z; } else g.hunt = 0;
          }
        }
        const follow = 1 - Math.exp(-8 * dt);
        g.x += (gx - g.x) * follow;
        g.z += (gz - g.z) * follow;
        area(g.x, g.z, 0.7, damage, { push: 2, key: 'spirit', wait, each: evo(id) === 2 ? (e) => slow(e, 0.25, 1) : null });
      }
    }
  }

  // ---------------------------------------------------------------- drones
  /** A drone's shot, for the ears: heard from where it stands. */
  const droneFired = (id, b) => ctx.queue('weapon:fired', { id, x: b.x, z: b.z, tick: true, recoil: false });

  function barrage(b, attacker) {
    if (!attacker || b.dead > 0 || (b.energy ?? 0) < 0.15) return;
    const s = statsOf('hellion');
    const n = 3 + Math.round(9 * b.energy);
    const a = Math.atan2(attacker.z - b.z, attacker.x - b.x);
    for (let i = 0; i < n; i++) {
      shot(b.x, b.z, a + (rng() - 0.5) * 0.5, 30, dmgOf('hellion', s), { radius: 0.35, push: 7, life: 1, hex: 0x8a5cff, size: 0.8, look: 'darkmatter' });
    }
    b.energy = 0;
    droneFired('hellion', b);
    if (evo('hellion') === 1) { b.vendetta = attacker.uid; b.vendettaWait = 0.5; }
  }

  function hole(x, z, s, stage) {
    spawnThing('hole', x, z, { life: s.hold, n: s.hold, radius: s.radius * (stage === 2 ? 1.4 : 1), damage: dmgOf('wormholer', s), a: stage, hex: 0x6a3aff });
  }

  const drones = {
    webspinner(s, dt) {
      const list = bodies('webspinner', s, s.count);
      const nodes = [];
      for (const b of list) {
        if (b.latch) {
          const host = byUid(b.latch);
          if (!host) { b.latch = 0; b.dead = respawnTime(); b.hp = 0; continue; }
          b.x = host.x;
          b.z = host.z;
          nodes.push(b);
          continue;
        }
        if (!revive(b, dt)) continue;
        // Wanders between spots in the world around the player, out to twice its web radius; a new spot
        // every few seconds, or sooner once the player has left the old one far behind.
        b.t -= dt;
        const wander = s.radius * 2;
        const far = b.gx === undefined || (b.gx - P().x) ** 2 + (b.gz - P().z) ** 2 > (wander + 3) ** 2;
        if (b.t <= 0 || far) {
          b.t = 1.5 + rng() * 1.5;
          const a = rng() * TAU;
          const r = 3 + rng() * (wander - 3);
          b.gx = P().x + Math.cos(a) * r;
          b.gz = P().z + Math.sin(a) * r;
        }
        steer(b, b.gx, b.gz, 9, dt);
        nodes.push(b);
      }
      const S = st.webspinner;
      S.links = [];
      for (let i = 0; i < nodes.length; i++) {
        const j = (i + 1) % nodes.length;
        if (nodes.length < 2 || (nodes.length === 2 && i === 1)) break;
        S.links.push([nodes[i], nodes[j]]);
      }
      S.tick = (S.tick ?? 0) - dt;
      if (S.tick > 0) return;
      S.tick = s.interval * cooldown('webspinner');
      for (const [a, b] of S.links) {
        segment(a.x, a.z, b.x, b.z, 0.35, dmgOf('webspinner', s), { push: 0, each: evo('webspinner') === 1 ? (e) => vulnerable(e, 0.25, 0.35 + S.tick) : null });
      }
      for (const b of nodes) if (b.latch) { const host = byUid(b.latch); if (host) hurt(host, dmgOf('webspinner', s)); }
    },

    hellion(s, dt) {
      const list = bodies('hellion', s, s.count, () => ({ energy: 0 }));
      const { x, z, dirX, dirZ } = P();
      for (const b of list) {
        if (!revive(b, dt)) continue;
        b.energy = Math.min(1, b.energy + dt * s.charge * (1 + 3 * b.energy));
        if (b.vendetta) {
          const target = byUid(b.vendetta);
          if (!target) b.vendetta = 0;
          else if ((b.vendettaWait -= dt) <= 0) {
            steer(b, target.x, target.z, 11, dt);
            if (Math.hypot(target.x - b.x, target.z - b.z) <= target.radius + 1) hurt(target, dmgOf('hellion', s) * 3 * dt);
            continue;
          }
        }
        const side = (b.k % 2 ? 1 : -1) * Math.floor((b.k + 1) / 2) * 1.4;
        hangOut(b, -(dirX || 0) * 2.6 - (dirZ || 0) * side, -(dirZ || 1) * 2.6 + (dirX || 0) * side, 3, 10, dt);
        if (evo('hellion') === 2 && b.energy >= 1) {
          b.t -= dt;
          if (b.t <= 0) {
            const e = nearest(b.x, b.z, s.range);
            if (e) {
              b.t = s.interval * cooldown('hellion');
              shot(b.x, b.z, Math.atan2(e.z - b.z, e.x - b.x), 30, dmgOf('hellion', s), { radius: 0.35, push: 5, hex: 0x8a5cff, size: 0.8, look: 'darkmatter' });
            }
          }
        }
      }
    },

    grubgrub(s, dt) {
      const list = bodies('grubgrub', s, s.count);
      const { x, z, moving, dirX, dirZ } = P();
      for (const b of list) {
        if (!revive(b, dt)) continue;
        // Trails behind while the player walks; settles round them when they stop.
        if (moving) {
          const back = 1.8 + b.k * 1.3;
          const side = Math.sin(b.k * 2.3) * 1.4;
          hangOut(b, -(dirX || 0) * back - (dirZ || 0) * side, -(dirZ || 1) * back + (dirX || 0) * side, 2.5, 8, dt);
        } else {
          const a = (b.k / list.length) * TAU + 0.7;
          hangOut(b, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 2.5, 8, dt);
        }
        b.t -= dt;
        if (b.t <= 0) {
          b.t = s.interval * cooldown('grubgrub');
          zone(b.x, b.z, s.radius, dmgOf('grubgrub', s), 3, { hex: 0x9ad04a, slowBy: 0.3, poison: dmgOf('grubgrub', s) * 0.5, id: 'grubgrub' });
        }
      }
    },

    flarelayer(s, dt) {
      const list = bodies('flarelayer', s, s.count);
      const { x, z, dirX, dirZ } = P();
      const poi = nearestStructure(x, z, 60);
      for (const b of list) {
        if (!revive(b, dt)) continue;
        const goal = poi ?? { x: x + (dirX || 0) * 10, z: z + (dirZ || 1) * 10 };
        const f = 0.5 + 0.4 * Math.sin(clock * 0.8 + b.k * 1.9);
        hangOut(b, (goal.x - x) * f, (goal.z - z) * f, 4, 11, dt);
        b.t -= dt;
        if (b.t <= 0) {
          b.t = s.interval * cooldown('flarelayer');
          if (!blocksShots(ctx.map, b.x, b.z)) spawnThing('flare', b.x, b.z, { life: s.life, radius: s.radius, damage: dmgOf('flarelayer', s), hex: 0xffb84a });
        }
        if (evo('flarelayer') === 2) {
          for (const t of structures()) {
            if (!t.charge && Math.hypot(t.x - b.x, t.z - b.z) <= reachOf(t) + 4) {
              t.charge = dmgOf('flarelayer', s) * 3;
              spawnThing('flash', t.x, t.z, { radius: 2, life: 0.4, hex: 0xffb84a });
            }
          }
        }
      }
    },

    wormholer(s, dt) {
      const list = bodies('wormholer', s, s.count);
      const { x, z } = P();
      for (const b of list) {
        if (!revive(b, dt)) { b.blown = false; continue; }
        b.t -= dt;
        if (b.t <= 0 || !b.goal) {
          b.t = 0.5;
          b.goal = densest(b.x, b.z, 18);
        }
        if (!b.goal) { hangOut(b, 2, 2, 3, 6, dt); continue; }
        const left = steer(b, b.goal.x, b.goal.z, 6.5, dt);
        const crowd = nearest(b.x, b.z, s.radius * 0.6) || nearestStructure(b.x, b.z, 2);
        if (left < 1.5 && crowd) {
          b.blown = true;
          hole(b.x, b.z, s, 1);
          b.hp = 0;
          b.dead = respawnTime();
          b.goal = null;
        }
      }
    },

    hivemind(s, dt) {
      const S = (st.hivemind ??= { bodies: [], wait: 0, pending: 0 });
      S.wait = Math.max(0, S.wait - dt);
      S.bodies = S.bodies.filter((h) => !h.gone && h.dead <= 0 && (h.life -= dt) > 0);
      if (S.pending > 0 && S.wait <= 0) {
        const near = S.bodies.find((h) => Math.hypot(h.x - P().x, h.z - P().z) < 12);
        if (near) near.wasps = Math.min(s.wasps, near.wasps + S.pending);
        else if (S.bodies.length < s.count) {
          S.bodies.push({ id: 'hivemind', k: S.bodies.length, x: P().x, z: P().z, hp: s.hp, maxHp: s.hp, dead: 0, hidden: false, armor: 1, t: 0, life: 20, wasps: Math.min(s.wasps, 2 + S.pending), angle: 0, chase: 0 });
          ctx.fx('deploy', P().x, P().z, null);
        }
        S.pending = 0;
      }
      const wait = s.interval * cooldown('hivemind');
      for (const h of S.bodies) {
        h.angle += dt * 3;
        h.chase = Math.max(0, h.chase - dt);
        const target = evo('hivemind') === 1 && h.chase > 0 ? byUid(lastAttacker) : null;
        h.pos = [];
        const n = Math.max(1, Math.floor(h.wasps));
        for (let k = 0; k < n; k++) {
          const a = h.angle + (k / n) * TAU;
          let wx = h.x + Math.cos(a) * s.radius;
          let wz = h.z + Math.sin(a) * s.radius;
          if (target && Math.hypot(target.x - h.x, target.z - h.z) < 16) {
            wx = target.x + Math.cos(a) * 1.2;
            wz = target.z + Math.sin(a) * 1.2;
          }
          h.pos.push({ x: wx, z: wz });
          area(wx, wz, 0.5, dmgOf('hivemind', s), { push: 1, key: `wasp${h.k}`, wait });
        }
        if (evo('hivemind') === 2 && Math.hypot(P().x - h.x, P().z - h.z) < 4) heal((2 + 0.25 * lv('hivemind')) * dt);
      }
    },

    miner(s, dt) {
      const list = bodies('miner', s, s.count, () => ({ mode: 0, loot: 0 }));
      for (const b of list) {
        if (!revive(b, dt)) { b.mode = 0; b.loot = 0; b.hidden = false; continue; }
        if (b.mode === 0) {
          b.spot ??= findWall(b.k);
          if (steer(b, b.spot.x, b.spot.z, 7, dt) < 0.4) { b.mode = 1; b.t = s.interval; b.hidden = true; b.throwT = 0; }
        } else if (b.mode === 1) {
          b.t -= dt;
          if (evo('miner') === 2 && (b.throwT -= dt) <= 0) {
            b.throwT = 1;
            const e = nearest(b.x, b.z, 12);
            if (e) shot(b.x, b.z, Math.atan2(e.z - b.z, e.x - b.x), 16, dmgOf('miner', s), { radius: 0.6, push: 10, hex: 0x9a8060, size: 1.4, look: 'rock' });
          }
          if (b.t <= 0) { b.mode = 2; b.hidden = false; b.loot = s.xp; }
        } else {
          if (steer(b, P().x, P().z, 8, dt) < PLAYER_RADIUS + 0.6) {
            ctx.dropGem(P().x + 0.5, P().z, b.loot);
            ctx.scatterCredits(P().x, P().z, s.credits, 2);
            b.loot = 0;
            b.mode = 0;
            b.spot = findWall(b.k + Math.floor(clock));
          }
        }
      }
    },

    lineholder(s, dt) {
      const lairs = ctx.structureList().filter((t) => t.type === 'lair' && t.destroyed).slice(0, s.count);
      const S = (st.lineholder ??= { bodies: [], volley: 0 });
      // One holder per destroyed lair, kept by lair id.
      S.bodies = lairs.map((lair) => {
        let b = S.bodies.find((o) => o.lair === lair.id);
        if (!b) {
          b = { id: 'lineholder', k: 0, lair: lair.id, x: lair.x, z: lair.z + 1, hp: s.hp, maxHp: s.hp, dead: 0, hidden: false, armor: 0.5, t: rng() * s.interval };
          ctx.fx('deploy', b.x, b.z, null);
        }
        b.maxHp = s.hp;
        return b;
      });
      S.volley += dt;
      const barrage = evo('lineholder') === 2 && S.volley >= 10;
      if (barrage) S.volley = 0;
      for (const b of S.bodies) {
        if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0) { b.dead = 0; b.hp = b.maxHp; } continue; }
        if (evo('lineholder') === 1) {
          const pool = enemies.pool;
          for (let i = 0; i < pool.count; i++) {
            const e = pool.items[i];
            const dx = e.x - b.x;
            const dz = e.z - b.z;
            const d = Math.hypot(dx, dz);
            if (d < 6.5 && d > 0.1 && e.ally <= 0) { e.kx += (dx / d) * 60 * dt; e.kz += (dz / d) * 60 * dt; }
          }
        }
        const shell = (tx, tz) => lob(b.x, b.z, tx, tz, 0.9, (t) => blast(t.x, t.z, t.radius, t.damage, { hex: 0xd0a070 }), { damage: dmgOf('lineholder', s), radius: s.radius, hex: 0xd0a070, size: 0.5 });
        if (barrage) {
          for (let k = 0; k < 6; k++) {
            const e = nearest(b.x + (rng() - 0.5) * 20, b.z + (rng() - 0.5) * 20, s.range);
            if (e) shell(e.x + (rng() - 0.5) * 3, e.z + (rng() - 0.5) * 3);
          }
        }
        b.t -= dt;
        if (b.t > 0) continue;
        const spot = densest(b.x, b.z, s.range);
        if (!spot) { b.t = 0.5; continue; }
        b.t = s.interval * cooldown('lineholder');
        shell(spot.x, spot.z);
        droneFired('lineholder', b);
      }
    },

    parasite(s, dt) {
      const list = bodies('parasite', s, s.count * (evo('parasite') === 1 ? 2 : 1), () => ({ host: 0 }));
      const { x, z } = P();
      const eff = evo('parasite') === 2 ? 1 : s.efficiency;
      for (const b of list) {
        if (!revive(b, dt)) continue;
        let host = byUid(b.host);
        if (b.host && !host) {
          // The host died: back to you, and a while before it takes another.
          b.host = 0;
          b.dead = respawnTime();
          continue;
        }
        b.t -= dt;
        if (!host || b.t <= 0) {
          const taken = new Set(list.map((o) => o.host));
          const next = healthiest(x, z, s.range, (e) => !taken.has(e.uid) && e !== host);
          if (next) {
            if (host) {
              host.ally = 0;
              const i = evo('parasite') === 2 ? indexOf(host) : -1;
              if (i >= 0) enemies.damage(i, host.hp * 10 + 10, 0, 0, 0); // Burnout: the old host is spent
            }
            next.ally = ALLY;
            b.host = next.uid;
            host = next;
            b.t = s.interval;
            spawnThing('flash', next.x, next.z, { radius: 1.4, life: 0.35, hex: 0xc050ff });
          } else if (!host) {
            b.x = x;
            b.z = z;
            b.t = 0.5;
            continue;
          } else b.t = 0.5;
        }
        // The host hunts the nearest of its old friends.
        const prey = nearest(host.x, host.z, 16);
        host.allyX = prey ? prey.x : x + 2;
        host.allyZ = prey ? prey.z : z + 2;
        b.x = host.x;
        b.z = host.z;
        if (prey && Math.hypot(prey.x - host.x, prey.z - host.z) <= host.radius + prey.radius + 0.4 && ready(host.uid, 'host', 0.8)) {
          hurt(prey, host.damage * eff * (1 + 0.1 * (lv('parasite') - 1)) + dmgOf('parasite', s) * 0.5, prey.x - host.x, prey.z - host.z, 6);
        }
        // Its old friends fight back.
        const pool = enemies.pool;
        for (let i = 0; i < pool.count; i++) {
          const e = pool.items[i];
          if (e === host || e.ally > 0 || e.cooldown > 0) continue;
          const reach = e.radius + host.radius + 0.2;
          if ((e.x - host.x) ** 2 + (e.z - host.z) ** 2 > reach * reach) continue;
          e.cooldown = ATTACK_COOLDOWN;
          hurtAlly(host, e.damage);
          if (!byUid(b.host)) break;
        }
      }
    },

    supportotron(s, dt) {
      const list = bodies('supportotron', s, 1, () => ({ meter: 0 }));
      const b = list[0];
      if (!revive(b, dt)) return;
      const { player, stats } = game;
      const S = st.supportotron;
      const bubble = S.bubble && S.bubble.kind === 'bubble' && S.bubble.age < S.bubble.life ? S.bubble : null;
      if (!bubble || evo('supportotron') === 2) hangOut(b, -(player.dirX || 0) * 1.8, -(player.dirZ || 1) * 1.8, 2.5, 10, dt);
      // Eats the xp gems near it: you still get the xp, and it heals you.
      const gems = ctx.gems;
      for (let i = gems ? gems.count - 1 : -1; i >= 0; i--) {
        const g = gems.items[i];
        if ((g.x - b.x) ** 2 + (g.z - b.z) ** 2 > 6.25) continue;
        const value = g.value;
        gems.remove(i);
        ctx.gainXp(value);
        heal(value * 0.3);
        b.meter = Math.min(s.meter, b.meter + value);
      }
      if (!bubble && b.meter >= s.meter && player.hp < stats.maxHp * 0.5) {
        b.meter = 0;
        S.bubble = spawnThing('bubble', player.x, player.z, { life: 10, radius: s.radius, damage: (dmgOf('supportotron', s) + stats.maxHp * 0.2) / 10, hex: 0xbfe8ff });
        ctx.fx('ward', player.x, player.z, null);
      }
      if (evo('supportotron') === 1) healBodies(b.x, b.z, 5, 4 * dt);
    },

    poltergeist(s, dt) {
      const list = bodies('poltergeist', s, 1, () => ({ seen: 0 }));
      const b = list[0];
      if (!revive(b, dt)) return;
      const { x, z } = P();
      hangOut(b, Math.cos(clock * 0.6) * 2.2, Math.sin(clock * 0.6) * 2.2, 3, 8, dt);
      b.seen = Math.max(0, b.seen - dt);
      b.hidden = b.seen <= 0; // cloaked: only targetable just after a throw
      b.t -= dt;
      if (b.t > 0) return;
      const found = pickTargets(b.x, b.z, s.range, s.count);
      if (!found) { b.t = 0.2; return; }
      b.t = s.interval * cooldown('poltergeist');
      b.seen = 0.6;
      droneFired('poltergeist', b);
      b.hidden = false;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const a = Math.atan2(t.z - b.z, t.x - b.x) + (i >= found ? (rng() - 0.5) * 0.6 : 0);
        const back = evo('poltergeist') === 2 ? b : null;
        if (evo('poltergeist') === 1 && rng() < 0.12) {
          shot(b.x, b.z, a, 14, dmgOf('poltergeist', s) * 4, { radius: 1.8, pierce: -1, push: 14, life: 2, hex: 0xffd040, size: 3.2, back, look: 'safe' });
          continue;
        }
        const tier = Math.floor(rng() * 3);
        shot(b.x, b.z, a, s.speed * [1.3, 1, 0.7][tier], dmgOf('poltergeist', s) * [0.6, 1, 1.8][tier], {
          radius: [0.4, 0.7, 1.1][tier], push: [3, 6, 11][tier], life: (s.range * 1.3) / (s.speed * [1.3, 1, 0.7][tier]), hex: [0xc0c8d8, 0xb08860, 0xe04040][tier], size: [0.7, 1.1, 1.7][tier], back, look: ['can', 'crate', 'barrel'][tier],
        });
      }
    },

    welder(s, dt) {
      const list = bodies('welder', s, s.count, () => ({ uid: 0 }));
      const { x, z } = P();
      for (const b of list) {
        if (!revive(b, dt)) continue;
        let target = byUid(b.uid);
        b.t -= dt;
        if (!target || b.t <= 0 || Math.hypot(target.x - x, target.z - z) > s.range + 4) {
          const claimed = new Set(list.filter((o) => o !== b).map((o) => o.uid));
          target = healthiest(x, z, s.range, (e) => !claimed.has(e.uid));
          b.uid = target?.uid ?? 0;
          b.t = 1;
        }
        const goal = target ?? nearestStructure(x, z, s.range);
        if (!goal) { hangOut(b, 1.5 * (b.k ? -1 : 1), -1.5, 3, 10, dt); b.on = false; continue; }
        const a = Math.atan2(b.z - goal.z, b.x - goal.x);
        const stand = (goal.radius ?? reachOf(goal)) + s.reach * 0.6;
        steer(b, goal.x + Math.cos(a) * stand, goal.z + Math.sin(a) * stand, 12, dt);
        b.on = Math.hypot(goal.x - b.x, goal.z - b.z) <= stand + s.reach;
        b.tx = goal.x;
        b.tz = goal.z;
        if (!b.on) continue;
        b.tick = (b.tick ?? 0) - dt;
        if (b.tick > 0) continue;
        b.tick = s.interval * cooldown('welder');
        droneFired('welder', b);
        const amount = dmgOf('welder', s) * 1.5 * b.tick; // damage is per second
        if (target) {
          if (evo('welder') === 2) target.shred = Math.min(0.6, target.shred + 0.02);
          if (evo('welder') === 1) afflict(target, dmgOf('welder', s) * 0.8, 2);
          hurt(target, amount, 0, 0, 0);
        } else ctx.damageStructure(goal, amount);
      }
    },
  };

  /** Hurts a creature that fights for you (its old friends' blows, or a burnt-out parasite). */
  function hurtAlly(e, amount) {
    const i = indexOf(e);
    if (i < 0) return;
    e.ally = 0;
    const died = enemies.damage(i, amount, 0, 0, 0);
    if (!died) e.ally = ALLY;
  }

  /** A spot to dig: the nearest wall in one of a spread of directions, or open ground a way off. */
  function findWall(seed) {
    const { x, z } = P();
    let best = null;
    let bestD = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + seed * 0.37;
      for (let d = 2; d < 20; d += 1) {
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        if (!blocksShots(ctx.map, px, pz)) continue;
        if (d < bestD) {
          bestD = d;
          best = { x: x + Math.cos(a) * (d - 1), z: z + Math.sin(a) * (d - 1) };
        }
        break;
      }
    }
    if (best) return best;
    const a = rng() * TAU;
    return open(x + Math.cos(a) * 8, z + Math.sin(a) * 8);
  }

  // ---------------------------------------------------------------- things in the world
  function advance(t, dt) {
    t.age += dt;
    const { player } = game;
    switch (t.kind) {
      case 'flash':
        return t.age >= t.life;
      case 'lob': {
        const k = Math.min(1, t.age / t.life);
        t.x = t.fx + (t.tx - t.fx) * k;
        t.z = t.fz + (t.tz - t.fz) * k;
        if (k < 1) return false;
        t.ref?.(t);
        return true;
      }
      case 'swell': {
        if (t.age < t.life) return false;
        blast(t.x, t.z, t.radius, t.damage, { hex: t.hex });
        if (t.n > 0) spawnThing('swell', t.x, t.z, { life: 0.6, damage: t.damage * (t.n === 2 ? 0.5 : 0.5), radius: t.radius * 0.8, hex: t.hex, n: t.n - 1, look: t.look });
        return true;
      }
      case 'zone': {
        t.tick -= dt;
        if (t.tick <= 0) {
          t.tick += TICK;
          area(t.x, t.z, t.radius, t.damage * TICK, {
            push: 0,
            each: (e) => {
              if (t.a) slow(e, t.a, 0.5);
              if (t.b) vulnerable(e, t.b, 0.5);
              if (t.c) afflict(e, t.c, 1.5);
              if (t.n) e.blind = Math.max(e.blind, t.n);
            },
          });
        }
        return t.age >= t.life;
      }
      case 'shot': {
        if (t.uid) {
          const e = byUid(t.uid);
          if (e) {
            const a = Math.atan2(e.z - t.z, e.x - t.x);
            t.vx += (Math.cos(a) * t.c - t.vx) * Math.min(1, 6 * dt);
            t.vz += (Math.sin(a) * t.c - t.vz) * Math.min(1, 6 * dt);
          }
        }
        if (t.owner && t.age > t.life * 0.5 && !t.flag) {
          // Boomerang: turn back toward the drone that threw it, and forget who was hit.
          t.flag = true;
          t.h0 = t.h1 = t.h2 = 0;
        }
        if (t.flag && t.owner) {
          const dx = t.owner.x - t.x;
          const dz = t.owner.z - t.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 1) return true;
          t.vx = (dx / d) * t.c;
          t.vz = (dz / d) * t.c;
        }
        const mx = t.vx * dt;
        const mz = t.vz * dt;
        const speed = Math.hypot(t.vx, t.vz) || 1;
        const pool = enemies.pool;
        let gone = false;
        for (let j = pool.count - 1; j >= 0 && !gone; j--) {
          const e = pool.items[j];
          if (e.ally > 0 || e.uid === t.h0 || e.uid === t.h1 || e.uid === t.h2) continue;
          if (sweptHit(t.x, t.z, mx, mz, e.x, e.z, e.radius + t.radius) < 0) continue;
          t.h2 = t.h1;
          t.h1 = t.h0;
          t.h0 = e.uid;
          t.ref?.(e);
          enemies.damage(j, t.damage, t.vx / speed, t.vz / speed, t.a);
          if (t.n === 0) gone = true;
          else if (t.n > 0) t.n--;
        }
        if (!gone) {
          for (const s of structures()) {
            if (s === t.struck || sweptHit(t.x, t.z, mx, mz, s.x, s.z, reachOf(s) + t.radius) < 0) continue;
            t.struck = s;
            ctx.damageStructure(s, t.damage);
            gone = t.n !== -1 && !t.owner;
            break;
          }
        }
        t.x += mx;
        t.z += mz;
        return gone || t.age >= t.life * (t.owner ? 2.5 : 1) || (!t.owner && blocksShots(ctx.map, t.x, t.z));
      }
      case 'mark': {
        t.tick -= dt;
        if (t.tick <= 0) {
          t.tick += TICK;
          area(t.x, t.z, t.radius, t.damage * TICK, { push: 0 });
          healBodies(t.x, t.z, t.radius, t.a * TICK);
        }
        if (Math.hypot(player.x - t.x, player.z - t.z) <= t.radius + PLAYER_RADIUS) {
          heal(t.a * dt);
          if (evo('sunmarks') === 1 && !t.flag) {
            t.flag = true;
            game.run.bonusMight = (game.run.bonusMight ?? 0) + 0.01;
            ctx.queue('toast', { text: `Sun-stepper: +${Math.round(game.run.bonusMight * 100)}% damage` });
          }
        }
        if (t.age < t.life) return false;
        if (evo('sunmarks') === 2) {
          area(t.x, t.z, 9, 0, { push: 0, hitStructures: false, each: (e) => { e.blind = Math.max(e.blind, 1); } });
          ring(RING.BURST, t.x, t.z, 9, 0.4);
        }
        return true;
      }
      case 'implode': {
        const pulling = t.age < t.n;
        if (pulling) {
          pull(t.x, t.z, t.radius * 1.6, 7, dt);
          return false;
        }
        blast(t.x, t.z, t.b || t.radius, t.damage, { push: 4, hex: t.hex });
        if (t.flag) {
          const spot = densest(t.x, t.z, 12);
          if (spot) {
            lob(t.x, t.z, spot.x, spot.z, 0.6, (o) => spawnThing('implode', o.x, o.z, { life: 0.9, n: 0.9, radius: o.radius, b: o.radius, damage: o.damage, hex: 0xb070ff }), {
              damage: t.damage * 0.6, radius: (t.b || t.radius) * 0.8, hex: 0xb070ff, size: 0.45,
            });
          }
        }
        return true;
      }
      case 'knot': {
        if (t.age < 0.3) return false;
        const trip = nearest(t.x, t.z, t.radius);
        const struct = nearestStructure(t.x, t.z, t.radius);
        if (!trip && !struct) return t.age >= t.life;
        const hold = (e) => {
          e.tether = t.a;
          e.tetherX = t.x;
          e.tetherZ = t.z;
          if (evo('tetherknot') === 2) vulnerable(e, 0.25, t.a);
        };
        if (evo('tetherknot') === 1) blast(t.x, t.z, 3.5, t.damage, { push: 0, hex: 0xc86aff, each: hold });
        else if (trip) {
          hold(trip);
          hurt(trip, t.damage);
          spawnThing('flash', t.x, t.z, { radius: 1.2, life: 0.3, hex: 0xc86aff });
        } else ctx.damageStructure(struct, t.damage);
        return true;
      }
      case 'egg': {
        if (t.age < 0.4) return false;
        const trip = nearest(t.x, t.z, t.radius) ?? (nearestStructure(t.x, t.z, t.radius) ? { x: t.x, z: t.z } : null);
        if (!trip) return t.age >= t.life;
        // The worm bursts up here, then arcs over to a second spot and dives on it.
        worm(t.x, t.z, t.damage, t.radius);
        const next = nearest(t.x, t.z, 9, (e) => Math.hypot(e.x - t.x, e.z - t.z) > 2.5);
        const a = next ? Math.atan2(next.z - t.z, next.x - t.x) : rng() * TAU;
        const p = open(t.x + Math.cos(a) * 5, t.z + Math.sin(a) * 5);
        spawnThing('worm', t.x, t.z, { tx: p.x, tz: p.z, life: 0.55, damage: t.damage, radius: t.radius, hex: 0xd8b060 });
        return true;
      }
      case 'worm': {
        const k = Math.min(1, t.age / t.life);
        t.x = t.fx + (t.tx - t.fx) * k;
        t.z = t.fz + (t.tz - t.fz) * k;
        if (k < 1) return false;
        worm(t.x, t.z, t.damage, t.radius);
        if (evo('burrower') === 1 && countThings('egg') < 14) {
          for (let i = 0; i < 2; i++) {
            const p = open(t.x + (rng() - 0.5) * 4, t.z + (rng() - 0.5) * 4);
            spawnThing('egg', p.x, p.z, { life: 14, radius: t.radius, damage: t.damage, hex: 0xd8b060 });
          }
        }
        return true;
      }
      case 'fence': {
        if (t.a > 0) {
          // Stretch: a pylon follows whoever walked through.
          t.a -= dt;
          const who = t.ref ?? player;
          if (t.b === 0) { t.x = who.x; t.z = who.z; } else { t.tx = who.x; t.tz = who.z; }
        }
        segment(t.x, t.z, t.tx, t.tz, 0.35, t.damage, {
          key: 'fence', wait: 0.4, push: 2,
          each: evo('laserfence') === 2 ? (e) => { if (ready(e.uid, 'fstun', 99) && rng() < 0.5) e.stun = Math.max(e.stun, 3); } : null,
        });
        const crossing = (b) => sweptHit(t.x, t.z, t.tx - t.x, t.tz - t.z, b.x, b.z, 0.6) >= 0;
        if (crossing(player) && t.a <= 0) {
          if (evo('laserfence') === 1) {
            t.a = 5;
            t.ref = null;
            t.b = Math.hypot(player.x - t.x, player.z - t.z) < Math.hypot(player.x - t.tx, player.z - t.tz) ? 0 : 1;
          } else if (ready('player', 'fence', 1)) ctx.hurtPlayer(t.damage * 0.1);
        }
        for (const b of allBodies()) {
          if (!crossing(b) || t.a > 0) continue;
          if (evo('laserfence') === 1) {
            t.a = 5;
            t.ref = b;
            t.b = Math.hypot(b.x - t.x, b.z - t.z) < Math.hypot(b.x - t.tx, b.z - t.tz) ? 0 : 1;
          } else if (ready(`${b.id}${b.k}`, 'fence', 1)) hurtBody(b, t.damage * 0.2);
        }
        return t.age >= t.life;
      }
      case 'bell': {
        const tolls = evo('deathknell') === 1 ? 4 : 3;
        const at = [0.3, 0.9, 1.5, 2.1];
        while (t.n < tolls && t.age >= at[t.n]) {
          const r = t.radius * (1 + 0.3 * t.n);
          blast(t.x, t.z, r, t.damage, {
            push: 3, hex: 0xc0b0ff,
            each: evo('deathknell') === 2 ? (e) => { e.flee = Math.max(e.flee, 1); } : null,
          });
          t.n++;
        }
        return t.n >= tolls;
      }
      case 'sigil': {
        const slams = [t.a, t.a + 0.5];
        const count = evo('summoning') === 1 ? 2 : 1;
        while (t.n < count && t.age >= slams[t.n]) {
          blast(t.x, t.z, t.radius, t.damage, { push: 2, hex: 0xff7ad8 });
          if (evo('summoning') === 2 && t.n === 0) {
            const grab = healthiest(t.x, t.z, t.radius);
            if (grab) grab.root = Math.max(grab.root, 3);
          }
          t.n++;
        }
        return t.age >= t.life && t.n >= count;
      }
      case 'flare': {
        if (t.age < 0.4) return t.age >= t.life;
        const trip = nearest(t.x, t.z, 0.9) || nearestStructure(t.x, t.z, 1);
        if (!trip) return t.age >= t.life;
        blast(t.x, t.z, t.radius, t.damage, {
          push: 6, hex: 0xffd080,
          each: evo('flarelayer') === 1 ? (e) => { e.blind = Math.max(e.blind, 3 + rng() * 2); } : null,
        });
        return true;
      }
      case 'hole': {
        const stage2 = t.a === 2;
        if (t.age < t.n) {
          const caught = (e) => {
            if (evo('wormholer') === 2) { vulnerable(e, 0.25, 6); slow(e, 0.6, 0.4); }
          };
          pull(t.x, t.z, t.radius * 1.6, 8, dt, caught);
          t.tick -= dt;
          if (t.tick <= 0) {
            t.tick += TICK;
            area(t.x, t.z, t.radius * 0.6, t.damage * 0.05 * TICK, { push: 0 });
          }
          return false;
        }
        blast(t.x, t.z, t.radius, t.damage, { push: 10, hex: 0x8a5cff });
        if (!stage2 && evo('wormholer') === 1) hole(t.x, t.z, statsOf('wormholer'), 2);
        return true;
      }
      case 'butterfly': {
        const e = nearest(t.x, t.z, 10);
        t.uid = e?.uid ?? 0;
        if (e) {
          t.ex = e.x;
          t.ez = e.z;
          hurt(e, t.damage * dt);
        }
        return t.age >= t.life;
      }
      case 'bubble': {
        if (evo('supportotron') === 2) { t.x = player.x; t.z = player.z; }
        if (Math.hypot(player.x - t.x, player.z - t.z) <= t.radius) heal(t.damage * dt);
        area(t.x, t.z, t.radius, 0, { push: 0, hitStructures: false, each: (e) => slow(e, 0.4, 0.3) });
        const shots = ctx.hostile?.shots;
        for (let i = shots ? shots.count - 1 : -1; i >= 0; i--) {
          const p = shots.items[i];
          if (Math.hypot(p.x - t.x, p.z - t.z) <= t.radius) shots.remove(i);
        }
        return t.age >= t.life;
      }
      case 'lockbox': {
        if (Math.hypot(player.x - t.x, player.z - t.z) > PLAYER_RADIUS + 1.2) return t.age >= t.life;
        ctx.dropGem(t.x, t.z, t.damage * 2);
        ctx.scatterCredits(t.x, t.z, t.n * 3, 5);
        return true;
      }
      case 'shade': {
        t.tick -= dt;
        if (t.tick <= 0) {
          t.tick = 0.4;
          const e = nearest(t.x, t.z, 5);
          if (e) {
            spawnThing('flash', e.x, e.z, { radius: 0.9, life: 0.2, hex: 0xa890ff });
            hurt(e, t.damage, e.x - t.x, e.z - t.z, 2);
          }
        }
        return t.age >= t.life;
      }
      case 'buzz': {
        // A rotor blade thrown out and back.
        if (!t.flag && Math.hypot(t.x - t.fx, t.z - t.fz) >= t.a) t.flag = true;
        if (t.flag) {
          const dx = player.x - t.x;
          const dz = player.z - t.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 1) return true;
          t.vx = (dx / d) * 20;
          t.vz = (dz / d) * 20;
        }
        const mx = t.vx * dt;
        const mz = t.vz * dt;
        segment(t.x, t.z, t.x + mx, t.z + mz, t.radius, t.damage, { key: 'buzz', wait: 0.3, push: 4 });
        t.x += mx;
        t.z += mz;
        return t.age >= t.life;
      }
      case 'wave': {
        // Tidal Wave: hurts a shoved creature that slams into a wall.
        const e = byUid(t.uid);
        if (!e) return true;
        if (blocksShots(ctx.map, e.x + t.vx * (e.radius + 0.7), e.z + t.vz * (e.radius + 0.7))) {
          hurt(e, t.damage, 0, 0, 0);
          spawnThing('flash', e.x, e.z, { radius: 1.2, life: 0.25, hex: 0x5ad8ff });
          return true;
        }
        return t.age >= t.life;
      }
      case 'undertow': {
        if (t.age < 0.45) return false;
        pull(t.x, t.z, t.radius, 6, dt);
        return t.age >= t.life;
      }
      default:
        return true;
    }
  }

  function worm(x, z, damage, radius) {
    const swallow = evo('burrower') === 2;
    blast(x, z, radius, damage, {
      push: 9, hex: 0xd8b060,
      each: swallow ? (e) => { if (e.hp < e.maxHp / 3 && e.tag === null) e.hp = Math.min(e.hp, 0.0001); } : null,
    });
  }

  // ---------------------------------------------------------------- hooks
  const hooks = {
    /** Called by sim.onKill for every creature that dies (before it leaves the pool). */
    onKill(e) {
      const { x, z } = P();
      if (lv('corona') && evo('corona') === 1 && source === 'corona') {
        const s = statsOf('corona');
        zone(e.x, e.z, s.radius * 0.5, dmgOf('corona', s) / s.interval, 3, { hex: 0xff9a3a, id: 'corona' });
      }
      if (lv('nanite') && evo('nanite') && Math.hypot(e.x - x, e.z - z) <= statsOf('nanite').radius + e.radius) {
        const s = statsOf('nanite');
        if (evo('nanite') === 1) zone(e.x, e.z, 2, dmgOf('nanite', s) / s.interval * 0.6, 3, { hex: 0xc8d0e0, id: 'nanite' });
        else heal(Math.max(1, game.stats.maxHp * 0.005));
      }
      if (lv('hauntpack') && evo('hauntpack') === 2 && Math.hypot(e.x - x, e.z - z) <= statsOf('hauntpack').radius + e.radius) {
        spawnThing('shade', e.x, e.z, { life: 3, damage: dmgOf('hauntpack', statsOf('hauntpack')) * 0.6, hex: 0xa890ff });
      }
      if (lv('soultether') && evo('soultether') === 1 && e.mark > 0) {
        const next = nearest(e.x, e.z, 14, (o) => o !== e);
        if (next) {
          shot(e.x, e.z, Math.atan2(next.z - e.z, next.x - e.x), 16, dmgOf('soultether', statsOf('soultether')) * 2, {
            radius: 0.5, push: 2, life: 2, hex: 0x6affd8, homing: next.uid,
          });
        }
      }
      if (lv('cryo') && evo('cryo') === 2 && e.slow > 0) {
        const s = statsOf('cryo');
        for (let k = 0; k < 6; k++) shot(e.x, e.z, (k / 6) * TAU + rng(), 22, dmgOf('cryo', s) * 1.5, { radius: 0.3, push: 2, life: 0.18, hex: 0x9ff4ff, size: 0.7 });
      }
      if (lv('webspinner') || lv('hivemind') || lv('parasite')) {
        // Nothing to do: bodies look their hosts up each frame.
      }
    },

    /** Before a hit lands on you: may block it (0) or soften it. */
    beforeHurt(amount, attacker) {
      if (lv('shardbelt') && evo('shardbelt') === 2) {
        const S = st.shardbelt;
        const s = statsOf('shardbelt');
        if (S && S.broken.length < s.count) {
          S.broken.push(3);
          ctx.fx('ward', P().x, P().z, null);
          return 0;
        }
      }
      if (lv('forcefield') && guard > 0) amount *= statsOf('forcefield').guard ?? 0.5;
      if (overShield > 0) {
        const used = Math.min(overShield, amount);
        overShield -= used;
        amount -= used;
      }
      return amount;
    },

    /** After a hit has hurt you. */
    afterHurt(amount, attacker) {
      if (lv('forcefield')) {
        guard = 1;
        if (evo('forcefield') === 1 && attacker && attacker.uid) attacker.frozen = Math.max(attacker.frozen, 2);
      }
      if (attacker?.uid) lastAttacker = attacker.uid;
      if (lv('hellion') && attacker?.uid) for (const b of st.hellion?.bodies ?? []) barrage(b, attacker);
      if (lv('hivemind')) {
        const S = (st.hivemind ??= { bodies: [], wait: 0, pending: 0 });
        S.pending += Math.max(1, amount / 6);
        for (const h of S.bodies) h.chase = 3;
      }
    },

    /** Leech Overgrowth: healing past full becomes barrier above the cap. */
    overheal(amount) {
      overShield = Math.min(40, overShield + amount);
    },
    get overShield() { return overShield; },
    get guard() { return guard; },
  };

  // Flare Layer's Demolition: a charged structure blows the next time it is hit.
  const plainDamage = ctx.damageStructure;
  ctx.damageStructure = (s, amount) => {
    plainDamage(s, amount);
    if (s.charge > 0 && !s.destroyed) {
      const extra = s.charge;
      s.charge = 0;
      plainDamage(s, extra);
      ring(RING.BLAST, s.x, s.z, reachOf(s) + 3, 0.5);
      ctx.fx('missile', s.x, s.z, null);
    }
  };

  return {
    fire,
    things,
    st,
    ...hooks,
    // Helpers the older weapons' evolutions use (arsenal.js and signature.js).
    zone,
    shot,
    blast,
    area,
    pull,
    spawnThing,
    evo,

    step(dt) {
      clock += dt;
      guard = Math.max(0, guard - dt);
      if (cds.size > 4000) for (const [k, v] of cds) if (v < clock) cds.delete(k);
      for (const id of ['eclipse', 'thornring', 'shardbelt', 'rotorhalo', 'spirits']) if (lv(id)) satellites(id, dt);
      for (const id of DRONE_IDS) {
        if (lv(id)) drones[id](statsOf(id), dt);
        else if (st[id]) {
          if (id === 'parasite') for (const b of st[id].bodies ?? []) { const h = byUid(b.host); if (h) h.ally = 0; }
          delete st[id];
        }
      }
      brawl();
      if (lv('forcefield') && evo('forcefield') === 2) {
        const r = statsOf('forcefield').radius;
        area(P().x, P().z, r, 0, { push: 0, hitStructures: false, each: (e) => { e.silenced = 0.3; } });
      }
      for (let i = things.count - 1; i >= 0; i--) if (advance(things.items[i], dt)) things.remove(i);
    },

    clear() {
      things.clear();
      for (const key of Object.keys(st)) delete st[key];
      cds.clear();
      guard = overShield = 0;
      lastAttacker = 0;
      source = null;
    },

    /**
     * Describes what to draw. `draw` has: orb(x, z, y, size, hex), ring(x, z, r, hex, a), disc(x, z, r, hex, a),
     * line(x1, z1, x2, z2, width, hex, y), pillar(x, z, r, h, hex, a), blade(x, z, y, length, width, yaw, hex),
     * box(x, z, y, sx, sy, sz, yaw, hex). All in world units.
     */
    paint(draw, time) {
      const { x: px, z: pz } = P();
      // Auras.
      for (const id of ['corona', 'symbiote', 'nanite', 'hauntpack']) {
        if (!lv(id)) continue;
        const s = statsOf(id);
        const pulse = 0.85 + 0.15 * Math.sin(time * 5);
        draw.disc(px, pz, s.radius, color(id), id === 'corona' ? 0.22 * pulse : 0.14);
        draw.ring(px, pz, s.radius, color(id), 0.7);
        // A wave rolling out to the edge, so the aura reads as working.
        const wave = (time * 0.7) % 1;
        draw.ring(px, pz, s.radius * (0.2 + 0.8 * wave), color(id), 0.5 * (1 - wave));
        if (id === 'nanite' || id === 'symbiote') {
          for (let k = 0; k < 10; k++) {
            const a = time * (id === 'nanite' ? 2.5 : 0.8) + k * 2.4;
            const r = s.radius * (0.3 + 0.65 * ((k * 0.37 + time * 0.2) % 1));
            draw.orb(px + Math.cos(a) * r, pz + Math.sin(a) * r, 0.6 + 0.4 * Math.sin(time * 3 + k), 0.18, color(id));
          }
        }
      }
      if (lv('forcefield') && guard > 0) draw.ring(px, pz, 1.6, 0x9ab0ff, guard);
      if (overShield > 0) draw.ring(px, pz, 1.3, 0x6dff6a, Math.min(1, overShield / 20));
      // Satellites.
      const S = st;
      if (lv('eclipse') && S.eclipse?.pos) {
        const s = statsOf('eclipse');
        for (const m of S.eclipse.pos) {
          draw.orb(m.x, m.z, 1.4, s.size, 0x1a1030);
          draw.ring(m.x, m.z, s.size * 1.1, 0x9a7aff, 0.9);
          if (S.eclipse.stop > 0) draw.disc(m.x, m.z, 4, 0x2a1a50, 0.35);
        }
      }
      if (lv('thornring') && S.thornring?.pos) {
        const s = statsOf('thornring');
        for (const a0 of S.thornring.pos) {
          for (let k = 0; k <= 4; k++) {
            const a = a0 + (k / 4) * s.length;
            const x = px + Math.cos(a) * s.radius;
            const z = pz + Math.sin(a) * s.radius;
            if (k < 4) {
              // A vine strung between the knots.
              const b = a0 + ((k + 1) / 4) * s.length;
              draw.line(x, z, px + Math.cos(b) * s.radius, pz + Math.sin(b) * s.radius, 0.08, 0x2a6a1a, 0.55);
            }
            draw.model('thorn', x, z, 0.55, time * 3 + k, 1.1);
          }
        }
      }
      if (lv('shardbelt') && S.shardbelt?.pos) {
        let k = 0;
        for (const p of S.shardbelt.pos) draw.model('shard', p.x, p.z, 0.9 + 0.15 * Math.sin(time * 4 + k), time * 2 + k, 1, 1, 0.3, 0.2 * Math.sin(time * 3 + k++));
      }
      if (lv('rotorhalo') && S.rotorhalo?.pos) {
        const s = statsOf('rotorhalo');
        for (const a of S.rotorhalo.pos) {
          const mid = s.radius - 1.8 + s.blade / 2;
          draw.model('rotor', px + Math.cos(a) * mid, pz + Math.sin(a) * mid, 1.1, Math.atan2(Math.cos(a), Math.sin(a)), 1, 1, 0, 0, [0.36, 0.2, s.blade]);
          // Afterimages sweep behind each blade.
          for (let k = 1; k <= 3; k++) {
            const g = a - k * 0.11 * Math.sign(s.spin || 1);
            draw.ghost(px + Math.cos(g) * mid, pz + Math.sin(g) * mid, 1.1, s.blade, 0.25, Math.atan2(Math.cos(g), Math.sin(g)), 0x9ad8ff, 0.7 - k * 0.2);
          }
        }
      }
      if (lv('spirits') && S.spirits?.pos) {
        for (const g of S.spirits.pos) draw.model('ghost', g.x, g.z, 1.3 + 0.3 * Math.sin(time * 4 + g.x), Math.atan2(g.x - px, g.z - pz) + Math.PI / 2, 0.9, 0.9 + 0.2 * Math.sin(time * 7 + g.z));
      }
      if (lv('nullray') && S.nullray?.beams) {
        for (const b of S.nullray.beams) if (b.on) draw.line(px, pz, b.x, b.z, 0.18 + Math.min(0.5, b.t * 0.12), 0x9a5cff, 1.1);
      }
      if (lv('soultether') && S.soultether?.chains) {
        for (const uid of S.soultether.chains) {
          const e = byUid(uid);
          if (e) draw.line(px, pz, e.x, e.z, 0.14, 0x6affd8, 1);
        }
        if (S.soultether.structure) draw.line(px, pz, S.soultether.structure.x, S.soultether.structure.z, 0.14, 0x6affd8, 1);
      }
      // Drones.
      for (const id of DRONE_IDS) {
        if (!lv(id) || !st[id]?.bodies) continue;
        for (const b of st[id].bodies) {
          if (b.dead > 0) continue;
          const bob = 1.4 + 0.15 * Math.sin(time * 4 + b.k);
          const yaw = b.yaw ?? 0;
          // Fliers bank into their turns and pitch forward with speed.
          const speed = Math.min(1, Math.hypot(b.vx ?? 0, b.vz ?? 0) / 12);
          const bank = 0.25 * Math.sin(time * 2 + b.k) * speed;
          const blink = 0.8 + 0.2 * Math.sin(time * 6 + b.k * 1.7);
          if (id === 'poltergeist') {
            // Hidden, it is a faint shimmer; it flares up as it throws.
            draw.model('ghost', b.x, b.z, bob, yaw, 1.1, b.hidden ? 0.18 : 1, 0, 0.15 * Math.sin(time * 3 + b.k));
            continue;
          }
          if (id === 'parasite') { draw.model('parasite', b.x, b.z, 2.2 + 0.1 * Math.sin(time * 5 + b.k), time * 0.8, 1, blink); continue; }
          if (id === 'hivemind') {
            draw.model('hive', b.x, b.z, 0, time * 0.2, 1, blink);
            for (const w of b.pos ?? []) {
              draw.model('wasp', w.x, w.z, 1.2 + 0.2 * Math.sin(time * 9 + w.x), Math.atan2(w.x - b.x, w.z - b.z) + Math.PI / 2, 1.1, 1, 0, 0.4);
            }
          } else if (id === 'lineholder') {
            draw.model('holderBase', b.x, b.z, 0, 0, 1, blink);
            draw.model('holderHead', b.x, b.z, 1.4, time * 0.3, 1, blink);
            if (evo('lineholder') === 1) draw.ring(b.x, b.z, 6.5, 0xd0a070, 0.5);
          } else if (id === 'grubgrub') draw.model('grub', b.x, b.z, 0.26, yaw, 1, blink, 0, 0.08 * Math.sin(time * 14 + b.k));
          else if (id === 'wormholer') draw.model('worm', b.x, b.z, 0.3, yaw, 1.1, blink, 0, time * 6);
          else if (id === 'miner') { if (!b.hidden) draw.model('miner', b.x, b.z, 0, yaw, 1, blink, 0, 0.04 * Math.sin(time * 20)); }
          else if (id === 'hellion') {
            draw.model('guard', b.x, b.z, bob, yaw, 1.1, 0.6 + 0.8 * (b.energy ?? 0), speed * 0.2, bank);
            draw.ring(b.x, b.z, 0.5 + 0.5 * (b.energy ?? 0), 0x8a5cff, 0.4 + 0.6 * (b.energy ?? 0));
          } else if (id === 'flarelayer') draw.model('layer', b.x, b.z, bob, yaw, 1, 1, speed * 0.15, bank * 2);
          else if (id === 'supportotron') draw.model('bot', b.x, b.z, bob, yaw, 1, blink);
          else if (id === 'welder') draw.model('welder', b.x, b.z, bob, yaw, 1, b.on ? 1.3 : 0.8, speed * 0.25, bank);
          else draw.model('spinner', b.x, b.z, bob, yaw, 1.1, blink, speed * 0.2, bank);
          if (id === 'welder' && b.on) draw.line(b.x, b.z, b.tx, b.tz, 0.22, 0x6ab8ff, 1);
          if (b.hp < b.maxHp && !b.hidden) draw.line(b.x - 0.6, b.z + 1.2, b.x - 0.6 + 1.2 * Math.max(0, b.hp / b.maxHp), b.z + 1.2, 0.08, 0x60ff80, 2.4);
          if (id === 'supportotron') draw.ring(b.x, b.z, 0.3 + 0.6 * ((b.meter ?? 0) / statsOf(id).meter), 0x9fe8ff, 0.8);
        }
      }
      if (lv('webspinner') && st.webspinner?.links) for (const [a, b] of st.webspinner.links) draw.line(a.x, a.z, b.x, b.z, 0.12, 0xffe680, 1.2);
      // Things.
      for (let i = 0; i < things.count; i++) {
        const t = things.items[i];
        const fade = Math.min(1, (t.life - t.age) * 3);
        switch (t.kind) {
          case 'flash': draw.disc(t.x, t.z, t.radius * (0.6 + t.age / t.life), t.hex, 0.6 * (1 - t.age / t.life)); break;
          case 'lob': {
            const k = Math.min(1, t.age / t.life);
            if (t.look === 'star') draw.star(t.x, t.z, 1 + Math.sin(k * Math.PI) * 4, t.size * 0.8, t.hex, 0.15);
            else draw.orb(t.x, t.z, 1 + Math.sin(k * Math.PI) * 4, t.size, t.hex);
            draw.ring(t.tx, t.tz, 0.4 + (1 - k) * 1.4, t.hex, 0.25 + k * 0.6); // where it will land
            break;
          }
          case 'swell': {
            const k = t.age / t.life;
            if (t.look === 'star') {
              // Swelling and trembling, ever hotter, until it goes nova.
              const tremble = 1 + 0.12 * k * Math.sin(time * 70 + i);
              draw.star(t.x, t.z, 1.2, (0.4 + k * k * 1.6) * tremble, t.hex, 0.3 + k * 1.2);
              draw.ring(t.x, t.z, t.radius * (1.15 - k * 0.15), t.hex, 0.3 + k * 0.5);
              draw.disc(t.x, t.z, t.radius * k, 0xffe8a0, 0.12 + k * 0.2);
            } else {
              draw.orb(t.x, t.z, 1, 0.3 + k * 1.2, t.hex);
              draw.ring(t.x, t.z, t.radius, t.hex, 0.5);
            }
            break;
          }
          case 'zone': draw.disc(t.x, t.z, t.radius, t.hex, 0.3 * fade); break;
          case 'shot':
            if (t.look) {
              // Thrown things tumble end over end and leave a faint wake.
              draw.model(t.look, t.x, t.z, 1 + t.size * 0.2, Math.atan2(t.vx, t.vz), t.size * (t.look === 'darkmatter' ? 1 : 0.8), 1, t.look === 'darkmatter' ? 0 : t.age * 9, t.look === 'darkmatter' ? time * 6 : 0);
              draw.streak(t.x, t.z, 1 + t.size * 0.2, t.vx, t.vz, t.size * 0.18, t.hex);
            } else draw.streak(t.x, t.z, 1, t.vx, t.vz, t.size * 0.45, t.hex);
            break;
          case 'mark':
            draw.disc(t.x, t.z, t.radius, 0xffd84a, 0.3 * fade);
            draw.pillar(t.x, t.z, t.radius * 0.7, 7, 0xffe890, 0.4 * fade);
            break;
          case 'implode': draw.orb(t.x, t.z, 1.2, 0.5 + 0.4 * Math.sin(time * 20), 0x2a1050); draw.ring(t.x, t.z, t.radius * 1.6 * (1 - (t.age % 0.5)), t.hex, 0.7); break;
          case 'knot': draw.orb(t.x, t.z, 0.4, 0.35, 0xc86aff); draw.ring(t.x, t.z, t.radius, 0x6a2a9a, 0.5); break;
          case 'egg': draw.model('egg', t.x, t.z, 0, i * 1.3, 1, 1, 0, 0.08 * Math.sin(time * 5 + i)); break;
          case 'worm': draw.orb(t.x, t.z, 0.5 + Math.sin((t.age / t.life) * Math.PI) * 3.5, 0.9, 0xd8b060); break;
          case 'fence':
            draw.model('pylon', t.x, t.z, 0, 0, 1, 0.85 + 0.25 * Math.sin(time * 18));
            draw.model('pylon', t.tx, t.tz, 0, 0, 1, 0.85 + 0.25 * Math.sin(time * 18 + 1));
            draw.line(t.x, t.z, t.tx, t.tz, 0.12, 0xff3a3a, 1.58);
            draw.line(t.x, t.z, t.tx, t.tz, 0.08, 0xff3a3a, 0.9);
            break;
          case 'bell': draw.model('bell', t.x, t.z, 5, 0, 2.2, 1, 0, 0.35 * Math.sin(t.age * 9) * (1 - t.age / t.life)); draw.ring(t.x, t.z, t.radius * (1 + 0.3 * Math.max(0, t.n - 1)), 0x8a7aff, 0.5); break;
          case 'sigil':
            draw.ring(t.x, t.z, t.radius, 0xff7ad8, Math.min(1, t.age / t.a));
            draw.disc(t.x, t.z, t.radius * Math.min(1, t.age / t.a), 0x7a2a5a, 0.3);
            if (t.age > t.a - 0.25) draw.box(t.x, t.z, Math.max(0.6, 6 - (t.age - t.a + 0.25) * 22), t.radius * 1.2, 0.6, t.radius * 1.6, 0, 0xffb0e8);
            break;
          case 'flare': draw.model('flare', t.x, t.z, 0, 0, 1, 0.8 + 0.3 * Math.sin(time * 12 + i)); break;
          case 'hole': draw.orb(t.x, t.z, 1, 0.9, 0x0a0418); draw.ring(t.x, t.z, t.radius * 1.6 * (1 - ((t.age * 1.5) % 1)), 0x6a3aff, 0.8); break;
          case 'butterfly':
            {
              const flap = 0.9 * Math.sin(time * 22 + i);
              const yaw = Math.atan2(t.ex - t.x, t.ez - t.z) || i;
              draw.model('wing', t.x, t.z, 2.2, yaw, 1.4, 1, 0, flap);
              draw.model('wing', t.x, t.z, 2.2, yaw + Math.PI, 1.4, 1, 0, flap);
              draw.orb(t.x, t.z, 2.2, 0.08, 0x3a1a3a);
            }
            if (t.uid) draw.line(t.x, t.z, t.ex, t.ez, 0.1, 0xffb0ff, 2);
            break;
          case 'bubble': draw.disc(t.x, t.z, t.radius, 0x9fe8ff, 0.18 * fade); draw.ring(t.x, t.z, t.radius, 0xbfe8ff, 0.8 * fade); break;
          case 'lockbox': draw.model('chest', t.x, t.z, 0.1 + 0.1 * Math.abs(Math.sin(time * 3 + i)), i, 1.1, 0.7 + 0.4 * Math.sin(time * 5 + i)); break;
          case 'shade': draw.model('ghost', t.x, t.z, 1.2 + 0.2 * Math.sin(time * 5 + i), time + i, 1, fade); break;
          case 'buzz': draw.model('saw', t.x, t.z, 1, time * 25, 1.3, 1, 0.15); break;
          default: break;
        }
      }
    },
  };
}
