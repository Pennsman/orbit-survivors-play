// The planets' own weapons (their numbers are in weapons.js): how each one aims and hurts, the things
// they leave in the world, and damage over time. Pure: no three, no DOM.
import { STRUCTURE_RADIUS, PLAYER_RADIUS } from '../core/config.js?v=e2234b1';
import { lineOfSight, blocksShots } from '../core/map.js?v=e2234b1';
import { CAPS } from './balance.js?v=e2234b1';
import { WEAPONS } from './weapons.js?v=e2234b1';
import { createPool, sweptHit } from './math.js?v=e2234b1';
import { SHOT, RING, BEAM } from './kinds.js?v=e2234b1';

export const GADGET = Object.freeze({ MINE: 0, CHAKRAM: 1, SAW: 2, GLOB: 3, SWEEP: 4 });
export const ZONE = Object.freeze({ VENOM: 0 });

const BURN_TICK = 0.3;
const ZONE_TICK = 0.4;
const LEECH_CAP = 0.07; // most health a second, as a share of the maximum

export function createSignature(ctx, kit) {
  const { game, rng, enemies } = ctx;
  const { pickTargets, picks, shoot, beams, power, cooldown } = kit;
  const gadgets = createPool(CAPS.gadgets, () => ({
    kind: 0, x: 0, z: 0, vx: 0, vz: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, age: 0, life: 0,
    damage: 0, radius: 1, range: 0, bounces: 0, dps: 0, zoneLife: 0, angle: 0, spin: 0, back: false,
  }));
  const zones = createPool(CAPS.zones, () => ({ kind: 0, x: 0, z: 0, radius: 1, life: 0, max: 1, dps: 0, tick: 0, acid: false }));
  let spin = 0;       // rivet gun: 0 cold .. 1 flat out
  let sinceRivet = 9;
  let leeched = 0;    // healing used up from this second's allowance
  let rails = 0;      // Rail Capacitor counts its shots
  let burnClock = 0;  // Wildfire spreads on its own beat
  const evo = (id) => game.run.evos?.[id] ?? 0;

  const damageOf = (id, s) => s.damage * power(id);
  const aimAt = (x, z) => Math.atan2(z - game.player.z, x - game.player.x);

  /** Sets a creature smouldering (or poisoned): the strongest effect wins. */
  function afflict(e, dps, time) {
    e.dot = Math.max(e.dot, dps);
    e.dotTime = Math.max(e.dotTime, time);
  }

  /**
   * Hurts everything `touches(x, z, radius)` accepts. `each(enemy)` runs before the damage. Returns the
   * health actually taken from creatures and structures.
   */
  function hit(damage, touches, { push = 6, from = game.player, each = null } = {}) {
    const pool = enemies.pool;
    let dealt = 0;
    for (let i = pool.count - 1; i >= 0; i--) {
      if (i >= pool.count) continue;
      const e = pool.items[i];
      if (!touches(e.x, e.z, e.radius, e)) continue;
      each?.(e);
      const dx = e.x - from.x;
      const dz = e.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      dealt += Math.min(e.hp, damage);
      enemies.damage(i, damage, dx / d, dz / d, push);
    }
    for (const s of ctx.structureList()) {
      if (s.destroyed || !touches(s.x, s.z, STRUCTURE_RADIUS[s.type], s)) continue;
      dealt += Math.min(s.hp, damage);
      ctx.damageStructure(s, damage);
    }
    return dealt;
  }

  const within = (x, z, reach) => (tx, tz, radius) => Math.hypot(tx - x, tz - z) <= reach + radius;

  /** A wedge in front of the player, blocked by walls. */
  function cone(angle, halfWidth, range) {
    const { player } = game;
    return (x, z, radius) => {
      const dx = x - player.x;
      const dz = z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > range + radius) return false;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - angle), Math.cos(Math.atan2(dz, dx) - angle)));
      if (off > halfWidth + Math.atan2(radius, Math.max(d, 0.5))) return false;
      return lineOfSight(ctx.map, player.x, player.z, x, z);
    };
  }

  function bolt(kind, x, z, x2, z2, width, life = 0.18) {
    const b = beams.add();
    if (!b) return;
    b.kind = kind;
    b.x = x;
    b.z = z;
    b.x2 = x2;
    b.z2 = z2;
    b.width = width;
    b.life = b.max = life;
    b.gun = x === game.player.x && z === game.player.z;
  }

  function gadget(kind, x, z) {
    const g = gadgets.add();
    if (!g) return null;
    g.kind = kind;
    g.x = g.fromX = x;
    g.z = g.fromZ = z;
    g.vx = g.vz = g.age = g.angle = g.spin = g.bounces = g.range = g.dps = g.zoneLife = 0;
    g.back = false;
    return g;
  }

  /** Targets for weapons that send one thing at each: false when there is nothing about. */
  const aim = (range, max = 1) => pickTargets(game.player.x, game.player.z, range, max);

  const fire = {
    dice(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const roll = rng();
        const jackpot = evo('dice') === 2 && roll > 0.9;
        const damage = (s.min + roll * (s.damage - s.min)) * power('dice') * (jackpot ? 3 : 1);
        const p = shoot(SHOT.DICE, player.x, player.z, aimAt(t.x, t.z) + (i >= found ? (rng() - 0.5) * 0.5 : 0), s, damage);
        if (p) p.size = 0.55 + roll * 1.1 + (jackpot ? 0.6 : 0); // big rolls look big
        if (p && jackpot) p.burst = 2.5;
      }
      ctx.fx('shot', player.x, player.z, null);
      return true;
    },

    rivet(s) {
      if (!aim(s.range)) return false;
      const { player } = game;
      spin = evo('rivet') === 1 ? 1 : Math.min(1, spin + 0.045); // Full Auto
      sinceRivet = 0;
      for (let i = 0; i < s.count; i++) {
        const angle = aimAt(picks[0].x, picks[0].z) + (rng() - 0.5) * 0.09 + (i - (s.count - 1) / 2) * 0.07;
        shoot(SHOT.RIVET, player.x, player.z, angle, s, damageOf('rivet', s));
      }
      return 1 - spin * 0.5; // up to twice as fast once warmed up
    },

    flamer(s) {
      if (!aim(s.range * 0.95)) return false;
      const { player } = game;
      const angle = aimAt(picks[0].x, picks[0].z);
      const burn = s.burn * power('flamer');
      hit(damageOf('flamer', s), cone(angle, s.arc, s.range), { push: 1, each: (e) => afflict(e, burn, s.burnTime) });
      ctx.fx('flame', player.x, player.z, { angle, arc: s.arc, range: s.range });
      return true;
    },

    repulsor(s) {
      if (!aim(s.range)) return false;
      const { player } = game;
      const angle = aimAt(picks[0].x, picks[0].z);
      const tidal = evo('repulsor') === 1;
      hit(damageOf('repulsor', s), cone(angle, s.arc, s.range), {
        push: s.push,
        each: tidal ? (e) => {
          const d = Math.hypot(e.x - player.x, e.z - player.z) || 1;
          ctx.exp.spawnThing('wave', e.x, e.z, { uid: e.uid, vx: (e.x - player.x) / d, vz: (e.z - player.z) / d, damage: damageOf('repulsor', s), life: 0.8 });
        } : null,
      });
      if (evo('repulsor') === 2) {
        ctx.exp.spawnThing('undertow', player.x + Math.cos(angle) * s.range * 0.55, player.z + Math.sin(angle) * s.range * 0.55, { radius: s.range * 0.7, life: 1.3 });
      }
      for (let i = -3; i <= 3; i++) {
        const a = angle + (i / 3) * s.arc;
        bolt(BEAM.WAVE, player.x + Math.cos(a) * 2, player.z + Math.sin(a) * 2,
          player.x + Math.cos(a) * s.range, player.z + Math.sin(a) * s.range, 0.35, 0.16);
      }
      ctx.fx('repulse', player.x, player.z, { angle, arc: s.arc, range: s.range });
      return true;
    },

    leech(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player, stats } = game;
      const damage = damageOf('leech', s);
      let dealt = 0;
      for (let i = 0; i < Math.min(found, s.count); i++) {
        const t = picks[i];
        bolt(BEAM.VINE, player.x, player.z, t.x, t.z, 0.28, 0.25);
        // The vine bites whatever is at its tip.
        dealt += hit(damage, within(t.x, t.z, 0.6), { push: -4 });
      }
      const heal = Math.max(0, Math.min(dealt * s.steal, stats.maxHp * LEECH_CAP - leeched));
      if (heal > 0 && player.hp < stats.maxHp) {
        const over = player.hp + heal - stats.maxHp;
        player.hp = Math.min(stats.maxHp, player.hp + heal);
        leeched += heal;
        if (over > 0 && evo('leech') === 1) ctx.exp.overheal(over);
        ctx.fx('leech', player.x, player.z, null);
      } else if (heal > 0 && evo('leech') === 1) {
        // Overgrowth: healing past full becomes barrier.
        ctx.exp.overheal(heal);
        leeched += heal;
      }
      return true;
    },

    arc(s) {
      if (!aim(s.range)) return false;
      const damage = damageOf('arc', s);
      const struck = new Set();
      for (let chain = 0; chain < s.count; chain++) {
        let from = game.player;
        let reach = s.range;
        let strength = damage;
        for (let jump = 0; jump <= s.jumps; jump++) {
          let best = null;
          let near = reach * reach;
          const consider = (t) => {
            const d = (t.x - from.x) ** 2 + (t.z - from.z) ** 2;
            if (d < near && !struck.has(t.uid ?? t) && lineOfSight(ctx.map, from.x, from.z, t.x, t.z)) {
              near = d;
              best = t;
            }
          };
          for (let i = 0; i < enemies.pool.count; i++) consider(enemies.pool.items[i]);
          for (const t of ctx.structureList()) if (!t.destroyed) consider(t);
          if (!best) break;
          const key = best.uid ?? best;
          struck.add(key);
          const at = { x: best.x, z: best.z };
          bolt(BEAM.SPARK, from.x, from.z, at.x, at.z, 0.3, 0.45); // lingers, crackling
          if (best.uid) {
            const index = enemies.pool.items.indexOf(best);
            if (index >= 0 && index < enemies.pool.count) enemies.damage(index, strength, 0, 0, 0);
          } else ctx.damageStructure(best, strength);
          // Static: each jump leaves a charged spot.
          if (evo('arc') === 2) ctx.exp.zone(at.x, at.z, 1.6, damage * 0.4, 2, { hex: 0xc8b8ff });
          from = at;
          reach = s.hop;
          if (evo('arc') !== 1) strength *= 0.85; // Superconductor: no falloff
        }
      }
      ctx.fx('shot', game.player.x, game.player.z, null);
      return true;
    },

    rail(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const angle = aimAt(t.x, t.z) + (i >= found ? (i % 2 ? 0.2 : -0.2) : 0);
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        let length = 0;
        while (length < s.range && !blocksShots(ctx.map, player.x + dx * (length + 0.8), player.z + dz * (length + 0.8))) length += 0.8;
        length = Math.min(s.range, length + 0.4);
        // Capacitor: every third shot is a sure critical.
        const critical = (evo('rail') === 2 && ++rails % 3 === 0) || rng() < s.crit;
        const damage = damageOf('rail', s) * (critical ? 3 : 1);
        if (evo('rail') === 1) {
          // Overpenetration: the slug gains damage for each creature it has gone through.
          const along = [];
          for (let k = 0; k < enemies.pool.count; k++) {
            const e = enemies.pool.items[k];
            const f = sweptHit(player.x, player.z, dx * length, dz * length, e.x, e.z, e.radius + s.width);
            if (f >= 0) along.push([f, e]);
          }
          along.sort((a, b) => a[0] - b[0]);
          along.forEach(([, e], n) => {
            const index = enemies.pool.items.indexOf(e);
            if (index >= 0 && index < enemies.pool.count) enemies.damage(index, damage * (1 + 0.15 * n), dx, dz, 9);
          });
          hit(damage, (x, z, radius, victim) => !victim.uid && sweptHit(player.x, player.z, dx * length, dz * length, x, z, radius + s.width) >= 0, { push: 9 });
        } else hit(damage, (x, z, radius) => sweptHit(player.x, player.z, dx * length, dz * length, x, z, radius + s.width) >= 0, { push: 9 });
        bolt(critical ? BEAM.CRIT : BEAM.RAIL, player.x, player.z, player.x + dx * length, player.z + dz * length,
          s.width * (critical ? 1.9 : 1), 0.3);
        if (critical) ctx.fx('crit', player.x + dx * Math.min(length, 9), player.z + dz * Math.min(length, 9), null);
      }
      return true;
    },

    mine(s) {
      if (!aim(s.range)) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        // Seeded between the player and the threat, fanned out.
        const angle = aimAt(picks[0].x, picks[0].z) + (i - (s.count - 1) / 2) * 0.9;
        const reach = Math.min(5, Math.hypot(picks[0].x - player.x, picks[0].z - player.z));
        let x = player.x + Math.cos(angle) * reach;
        let z = player.z + Math.sin(angle) * reach;
        if (blocksShots(ctx.map, x, z)) ({ x, z } = player);
        const g = gadget(GADGET.MINE, x, z);
        if (!g) break;
        g.life = s.life;
        g.radius = s.radius;
        g.damage = damageOf('mine', s);
      }
      return true;
    },

    chakram(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        let angle = aimAt(t.x, t.z) + (i >= found ? (i % 2 ? 0.7 : -0.7) * Math.ceil(i / 2) : 0);
        // Crossing Paths: the two extra rings leave on either side and swing across each other.
        if (s.cross && i >= s.count - 2) angle = aimAt(t.x, t.z) + (i === s.count - 1 ? 0.45 : -0.45);
        const g = gadget(GADGET.CHAKRAM, player.x, player.z);
        if (!g) break;
        g.vx = Math.cos(angle) * s.speed;
        g.vz = Math.sin(angle) * s.speed;
        g.range = s.range;
        g.radius = s.radius;
        g.damage = damageOf('chakram', s);
        g.life = 5;
      }
      return true;
    },

    saw(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const angle = aimAt(t.x, t.z) + (i >= found ? (rng() - 0.5) * 1.4 : 0);
        const g = gadget(GADGET.SAW, player.x, player.z);
        if (!g) break;
        g.vx = Math.cos(angle) * s.speed;
        g.vz = Math.sin(angle) * s.speed;
        g.radius = s.radius;
        g.bounces = s.bounces;
        g.damage = damageOf('saw', s);
        g.life = 4;
      }
      return true;
    },

    venom(s) {
      const found = aim(s.range, s.count);
      if (!found) return false;
      const { player } = game;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const spread = i >= found ? s.radius : 0;
        // Splatter: three smaller pools instead of one.
        const parts = evo('venom') === 2 ? 3 : 1;
        for (let k = 0; k < parts; k++) {
          const g = gadget(GADGET.GLOB, player.x, player.z);
          if (!g) break;
          const off = parts > 1 ? s.radius * 0.9 : 0;
          const a = (k / parts) * Math.PI * 2 + rng();
          g.toX = t.x + (rng() - 0.5) * spread * 2 + Math.cos(a) * off;
          g.toZ = t.z + (rng() - 0.5) * spread * 2 + Math.sin(a) * off;
          g.life = 0.55;
          g.radius = s.radius * (parts > 1 ? 0.6 : 1);
          g.dps = damageOf('venom', s);
          g.zoneLife = s.life;
        }
      }
      return true;
    },

    sunbeam(s) {
      if (!aim(s.length)) return false;
      const base = aimAt(picks[0].x, picks[0].z);
      for (let i = 0; i < s.count; i++) {
        const g = gadget(GADGET.SWEEP, game.player.x, game.player.z);
        if (!g) break;
        // Starts just behind the target, so the sweep reaches it at once.
        g.angle = base - 0.5 + (i / s.count) * Math.PI * 2;
        g.spin = s.spin;
        g.range = s.length;
        g.radius = s.width;
        g.life = s.duration;
        g.damage = damageOf('sunbeam', s);
        g.dps = s.burn * power('sunbeam');
      }
      return true;
    },
  };

  /** Cuts whatever a blade or beam passes over, no more often than `wait` per victim. */
  function slice(g, touches, wait, push) {
    return hit(g.damage, (x, z, radius, victim) => {
      if (victim.cut > 0 || !touches(x, z, radius)) return false;
      victim.cut = wait;
      return true;
    }, { push, from: g });
  }

  function explodeMine(g) {
    hit(g.damage, within(g.x, g.z, g.radius), { push: 16, from: g });
    ctx.ring(RING.BLAST, g.x, g.z, g.radius, 0.45);
    ctx.fx('blast', g.x, g.z, null);
    // Quicksand: the blast leaves sand that bogs creatures down.
    if (evo('mine') === 1) ctx.exp.zone(g.x, g.z, g.radius, 0, 3, { hex: 0xc8a060, slowBy: 0.6 });
    // Chain Reaction: nearby mines go off too, bigger.
    if (evo('mine') === 2) {
      for (let i = 0; i < gadgets.count; i++) {
        const o = gadgets.items[i];
        if (o === g || o.kind !== GADGET.MINE || o.back || Math.hypot(o.x - g.x, o.z - g.z) > g.radius * 1.5) continue;
        o.back = true; // chained
        o.radius *= 1.5;
        o.age = Math.max(o.age, 0.35);
        o.life = Math.min(o.life, o.age + 0.12);
      }
    }
  }

  /** Moves one thing on; true when it is finished. */
  function advance(g, dt) {
    const { player } = game;
    g.age += dt;
    if (g.kind === GADGET.MINE) {
      if (g.age < 0.35) return false; // arming
      let trigger = g.age >= g.life;
      const reach = g.radius * 0.6;
      for (let i = 0; i < enemies.pool.count && !trigger; i++) {
        const e = enemies.pool.items[i];
        trigger = Math.hypot(e.x - g.x, e.z - g.z) <= reach + e.radius;
      }
      for (const s of ctx.structureList()) {
        trigger ||= !s.destroyed && Math.hypot(s.x - g.x, s.z - g.z) <= reach + STRUCTURE_RADIUS[s.type];
      }
      if (!trigger) return false;
      explodeMine(g);
      return true;
    }
    if (g.kind === GADGET.GLOB) {
      const t = Math.min(1, g.age / g.life);
      g.x = g.fromX + (g.toX - g.fromX) * t;
      g.z = g.fromZ + (g.toZ - g.fromZ) * t;
      if (t < 1) return false;
      const zone = zones.add();
      if (zone) {
        zone.acid = evo('venom') === 1;
        zone.kind = ZONE.VENOM;
        zone.x = g.x;
        zone.z = g.z;
        zone.radius = g.radius;
        zone.life = zone.max = g.zoneLife;
        zone.dps = g.dps;
        zone.tick = 0;
      }
      ctx.fx('splash', g.x, g.z, null);
      return true;
    }
    if (g.kind === GADGET.SWEEP) {
      g.x = player.x;
      g.z = player.z;
      g.angle += g.spin * dt;
      const dx = Math.cos(g.angle) * g.range;
      const dz = Math.sin(g.angle) * g.range;
      // Scorched Earth: the sweep leaves a burning arc behind it.
      if (evo('sunbeam') === 2 && Math.floor(g.age * 10) !== Math.floor((g.age - dt) * 10)) {
        for (const f of [0.45, 0.9]) {
          if (!blocksShots(ctx.map, g.x + dx * f, g.z + dz * f)) ctx.exp.zone(g.x + dx * f, g.z + dz * f, 1.3, g.dps * 0.6, 2, { hex: 0xff8a1a, burn: g.dps * 0.3 });
        }
      }
      hit(g.damage, (x, z, radius, victim) => {
        if (victim.cut > 0 || sweptHit(g.x, g.z, dx, dz, x, z, radius + g.radius) < 0) return false;
        victim.cut = 0.35;
        return true;
      }, { push: 2, each: (e) => afflict(e, g.dps, 1.5) });
      return g.age >= g.life;
    }
    if (g.kind === GADGET.CHAKRAM) {
      const speed = Math.hypot(g.vx, g.vz);
      if (!g.back && (Math.hypot(g.x - g.fromX, g.z - g.fromZ) >= g.range || blocksShots(ctx.map, g.x + g.vx * dt, g.z + g.vz * dt))) {
        g.back = true;
      }
      if (g.back && !g.zoneLife && evo('chakram') === 1) {
        // Shatter: on the turn, the ring throws off three shards.
        g.zoneLife = 1;
        for (let k = 0; k < 3; k++) {
          const a = Math.atan2(g.vz, g.vx) + Math.PI + (k - 1) * 0.7;
          ctx.exp.shot(g.x, g.z, a, 26, g.damage * 0.6, { radius: 0.35, push: 3, life: 0.4, hex: 0xbfe8ff, size: 0.7 });
        }
      }
      if (g.back) {
        const dx = player.x - g.x;
        const dz = player.z - g.z;
        const d = Math.hypot(dx, dz);
        if (d < PLAYER_RADIUS + 0.8) return true;
        const pace = Math.hypot(g.vx, g.vz);
        g.vx = (dx / d) * pace;
        g.vz = (dz / d) * pace;
      }
      const mx = g.vx * dt;
      const mz = g.vz * dt;
      // A separate cooldown on the way back, so each pass cuts once.
      if (slice(g, (x, z, radius) => sweptHit(g.x, g.z, mx, mz, x, z, radius + g.radius) >= 0, g.back ? 0.22 : 0.3, 4) > 0) {
        ctx.fx('slice', g.x, g.z, { dirX: g.vx / (speed || 1), dirZ: g.vz / (speed || 1) });
      }
      g.x += mx;
      g.z += mz;
      return g.age >= g.life && speed > 0;
    }
    // Saw: flies straight, glances off walls, and leaps from each victim to the next.
    if (blocksShots(ctx.map, g.x + g.vx * dt, g.z)) {
      g.vx = -g.vx;
      g.bounces--;
    }
    if (blocksShots(ctx.map, g.x, g.z + g.vz * dt)) {
      g.vz = -g.vz;
      g.bounces--;
    }
    const mx = g.vx * dt;
    const mz = g.vz * dt;
    const cut = slice(g, (x, z, radius) => sweptHit(g.x, g.z, mx, mz, x, z, radius + g.radius) >= 0, 0.5, 5);
    g.x += mx;
    g.z += mz;
    if (cut > 0) {
      g.bounces--;
      if (evo('saw') === 1) g.damage *= 1.1; // Frenzy
      let best = null;
      let near = 14 * 14;
      for (let i = 0; i < enemies.pool.count; i++) {
        const e = enemies.pool.items[i];
        const d = (e.x - g.x) ** 2 + (e.z - g.z) ** 2;
        if (e.cut <= 0 && d < near) {
          near = d;
          best = e;
        }
      }
      if (best) {
        const speed = Math.hypot(g.vx, g.vz);
        const d = Math.sqrt(near) || 1;
        g.vx = ((best.x - g.x) / d) * speed;
        g.vz = ((best.z - g.z) / d) * speed;
      }
    }
    return g.bounces < 0 || g.age >= g.life;
  }

  function smoulder(dt) {
    const pool = enemies.pool;
    // Wildfire: burning creatures set alight whatever they rub against.
    burnClock += dt;
    if (evo('flamer') === 1 && (game.run.weapons.flamer ?? 0) > 0 && burnClock >= BURN_TICK) {
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        if (e.dotTime <= 0.2) continue;
        for (let j = 0; j < pool.count; j++) {
          const o = pool.items[j];
          if (o === e || o.dotTime > 0.5) continue;
          const reach = e.radius + o.radius + 0.4;
          if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= reach * reach) afflict(o, e.dot * 0.8, 1.5);
        }
      }
    }
    if (burnClock >= BURN_TICK) burnClock = 0;
    for (let i = pool.count - 1; i >= 0; i--) {
      if (i >= pool.count) continue;
      const e = pool.items[i];
      if (e.dotTime <= 0) continue;
      e.dotTime -= dt;
      e.dotClock += dt;
      if (e.dotTime <= 0) {
        const rest = e.dot * e.dotClock;
        e.dot = e.dotTime = e.dotClock = 0;
        if (rest > 0) enemies.damage(i, rest, 0, 0, 0);
      } else if (e.dotClock >= BURN_TICK) {
        const amount = e.dot * e.dotClock;
        e.dotClock = 0;
        enemies.damage(i, amount, 0, 0, 0);
      }
    }
  }

  return {
    fire,
    gadgets,
    zones,
    step(dt) {
      const { stats } = game;
      leeched = Math.max(0, leeched - stats.maxHp * LEECH_CAP * dt);
      sinceRivet += dt;
      if (sinceRivet > 0.6) spin = Math.max(0, spin - dt * 1.5);
      for (const s of ctx.structureList()) s.cut = Math.max(0, (s.cut ?? 0) - dt);
      for (let i = gadgets.count - 1; i >= 0; i--) if (advance(gadgets.items[i], dt)) gadgets.remove(i);
      for (let i = zones.count - 1; i >= 0; i--) {
        const z = zones.items[i];
        z.life -= dt;
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick += ZONE_TICK;
          hit(z.dps * ZONE_TICK, within(z.x, z.z, z.radius), {
            push: 0, from: z,
            each: (e) => {
              e.slow = Math.max(e.slow, 0.25);
              e.slowTime = Math.max(e.slowTime, 0.6);
              // Acid: creatures in the pool take more from everything.
              if (z.acid) { e.vulnAmt = Math.max(e.vuln > 0 ? e.vulnAmt : 0, 0.25); e.vuln = Math.max(e.vuln, 0.6); }
            },
          });
        }
        if (z.life <= 0) zones.remove(i);
      }
      smoulder(dt);
    },
    clear() {
      gadgets.clear();
      zones.clear();
      spin = leeched = rails = burnClock = 0;
      sinceRivet = 9;
    },
  };
}


