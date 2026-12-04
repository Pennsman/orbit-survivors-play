// The weapons: targeting, firing and hit detection (the planets' own are in signature.js). Pure.
import { WEAPON_IDS, STRUCTURE_RADIUS } from '../core/config.js?v=e2234b1';
import { lineOfSight, blocksShots } from '../core/map.js?v=e2234b1';
import { CAPS, levelPower, ENEMY_TYPES } from './balance.js?v=e2234b1';
import { GUARD } from '../rescue/prisons.js?v=e2234b1';
import { WEAPONS } from './weapons.js?v=e2234b1';
import { createPool, sweptHit } from './math.js?v=e2234b1';
import { SHOT, RING, BEAM } from './kinds.js?v=e2234b1';
import { createSignature } from './signature.js?v=e2234b1';
import { createExpansion } from './expansion.js?v=e2234b1';
import { DRONE_IDS } from './catalog.js?v=e2234b1';

export { SHOT, RING };
const SHOT_RADIUS = [0.35, 0.3, 0.55, 0.5, 0.25];

const CANDIDATES = 32;
const CLOSE = 9;          // enemies this near are dealt with before a structure
const MAX_PICKS = 16;
const MIN_COOLDOWN = 0.4; // the cooldown stat cannot go below this
// Weapons fired from the gun, which kick the arm back; the rest (auras, satellites, traps, drones, strikes from
// the sky) fire on their own.
const KICKS = new Set(['blaster', 'laser', 'cryo', 'missile', 'dice', 'chakram', 'rivet', 'leech', 'arc', 'venom', 'rail',
  'saw', 'nova', 'nullray', 'implosion', 'soultether']);

export function createArsenal(ctx) {
  const { game, rng, enemies } = ctx;
  const projectiles = createPool(CAPS.projectiles, () => ({
    x: 0, z: 0, vx: 0, vz: 0, life: 0, damage: 0, kind: 0, pierce: 0,
    slow: 0, slowTime: 0, freeze: 0, hit0: 0, hit1: 0, hit2: 0, struck: null, size: 1, burst: 0, shrapnel: false,
    age: 0, gun: false, // gun: it left the player's gun, so the view starts it at the muzzle
  }));
  const bursts = []; // explosions and fragments owed by shots this step, dealt with after the shots move
  let bolts = 0;     // Blaster Overcharge counts its bolts
  const beams = createPool(CAPS.beams, () => ({ x: 0, z: 0, x2: 0, z2: 0, width: 0, life: 0, max: 0.22, kind: 0, gun: false }));
  const strikes = createPool(CAPS.strikes, () => ({ x: 0, z: 0, time: 0, delay: 1, radius: 1, damage: 0 }));
  const orbs = createPool(CAPS.orbs, () => ({ x: 0, z: 0, size: 1 }));
  const missiles = createPool(CAPS.missiles, () => ({
    x: 0, z: 0, vx: 0, vz: 0, age: 0, speed: 0, top: 30, damage: 0, radius: 3, uid: 0, structure: null, tx: 0, tz: 0, eta: 1,
  }));
  const field = { active: false, radius: 0, pulse: 0 };
  const timers = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0]));
  const cache = {};
  let orbitAngle = 0;
  let volley = 0;

  // Reusable target list: enemies and at most one structure.
  const picks = Array.from({ length: MAX_PICKS }, () => ({ x: 0, z: 0, structure: null }));
  const nearIndex = new Int32Array(CANDIDATES);
  const nearDist = new Float64Array(CANDIDATES);

  const evoOf = (id) => game.run.evos?.[id] ?? 0;
  ctx.evo = evoOf;

  /** Evolutions that only change a weapon's numbers. */
  function evolve(id, value) {
    const which = evoOf(id);
    if (!which) return value;
    const s = { ...value };
    switch (`${id}${which}`) {
      case 'blaster1': s.count += 1; s.pierce += 1; break;
      case 'flamer2': s.range *= 1.4; s.radius *= 1.4; s.arc *= 0.55; s.burn *= 2; break;
      case 'sunbeam1': s.count += 1; break;
      case 'leech2': s.count += 2; break;
      case 'saw2': s.count *= 2; s.bounces = Math.ceil(s.bounces / 2); break;
      case 'chakram2': s.count += 2; s.cross = true; break;
      case 'dice1': s.min = s.damage / 2; break;
      case 'repulsor1': s.push *= 1.5; break;
      default: break;
    }
    return s;
  }

  function weaponStats(id, level) {
    const extra = Math.max(0, Math.round(game.stats.projectiles));
    const which = evoOf(id);
    let c = cache[id];
    if (!c || c.level !== level || c.extra !== extra || c.which !== which) {
      c = cache[id] = { level, extra, which, value: evolve(id, WEAPONS[id].at(level, extra)) };
    }
    return c.value;
  }

  // Sun-stepper (Sunmarks) adds to every weapon's damage for the run.
  // power_drones is the station's boost for every drone.
  const isDrone = (id) => DRONE_IDS.includes(id);
  // Levelling up makes every weapon stronger (levelPower).
  const power = (id) => game.stats.might * levelPower(game.run.level) * game.stats[`power_${id}`] * (isDrone(id) ? game.stats.power_drones : 1) * (1 + (ctx.aura?.might ?? 0)) * (1 + (game.run.bonusMight ?? 0));
  // With a weapon id, its own cooldown stat (station capstones) applies too.
  const cooldown = (id) => Math.max(MIN_COOLDOWN, game.stats.cooldown * (id ? game.stats[`cooldown_${id}`] ?? 1 : 1));

  function nearestStructure(x, z, range) {
    let best = null;
    let bestDist = Infinity;
    for (const s of ctx.structureList()) {
      if (s.destroyed) continue;
      const d = Math.hypot(s.x - x, s.z - z) - STRUCTURE_RADIUS[s.type];
      if (d <= range && d < bestDist && lineOfSight(ctx.map, x, z, s.x, s.z)) {
        best = s;
        bestDist = d;
      }
    }
    return best;
  }

  /** Fills `nearIndex` with up to CANDIDATES enemies in range, nearest first. */
  function nearestEnemies(x, z, range) {
    const pool = enemies.pool;
    const limit = range * range;
    let found = 0;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.ally > 0) continue; // fighting for you
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d > limit || (found === CANDIDATES && d >= nearDist[found - 1])) continue;
      let j = found < CANDIDATES ? found++ : found - 1;
      while (j > 0 && nearDist[j - 1] > d) {
        nearDist[j] = nearDist[j - 1];
        nearIndex[j] = nearIndex[j - 1];
        j--;
      }
      nearDist[j] = d;
      nearIndex[j] = i;
    }
    return found;
  }

  function addPick(n, x, z, structure) {
    picks[n].x = x;
    picks[n].z = z;
    picks[n].structure = structure;
    return n + 1;
  }

  /**
   * Chooses up to `max` visible targets: close enemies, then a structure, then the rest.
   * Spare capacity (or every third volley) always includes the structure, so a swarm
   * cannot shield it for ever, and a lone shot never ignores the swarm for long.
   */
  function pickTargets(x, z, range, max, insist = false) {
    max = Math.min(max, MAX_PICKS);
    const found = nearestEnemies(x, z, range);
    const structure = nearestStructure(x, z, range);
    let n = 0;
    let used = false;
    if (structure && (insist || (structure.type === 'boss' && max > 1))) {
      n = addPick(n, structure.x, structure.z, structure);
      used = true;
    }
    for (let k = 0; k < found && n < max; k++) {
      const e = enemies.pool.items[nearIndex[k]];
      if (structure && !used && nearDist[k] > CLOSE * CLOSE) {
        n = addPick(n, structure.x, structure.z, structure);
        used = true;
        if (n >= max) break;
      }
      if (!lineOfSight(ctx.map, x, z, e.x, e.z)) continue;
      n = addPick(n, e.x, e.z, null);
    }
    if (structure && !used) {
      if (n < max) n = addPick(n, structure.x, structure.z, structure);
      else if (max > 1) addPick(n - 1, structure.x, structure.z, structure);
    }
    return n;
  }

  function shoot(kind, x, z, angle, s, damage) {
    const p = projectiles.add();
    if (!p) return;
    p.kind = kind;
    p.x = x;
    p.z = z;
    p.vx = Math.cos(angle) * s.speed;
    p.vz = Math.sin(angle) * s.speed;
    p.life = (s.range * 1.2) / s.speed;
    p.damage = damage;
    p.pierce = s.pierce ?? 0;
    p.slow = s.slow ?? 0;
    p.slowTime = s.slowTime ?? 0;
    p.freeze = s.freeze ?? 0;
    p.hit0 = p.hit1 = p.hit2 = 0;
    p.struck = null;
    p.size = 1;
    p.burst = 0;
    p.shrapnel = false;
    p.age = 0;
    p.gun = x === game.player.x && z === game.player.z;
    return p;
  }

  function ring(kind, x, z, radius, life = 0.35) {
    ctx.ring(kind, x, z, radius, life);
  }

  /** The toughest thing in range that is not already claimed: engaged structures count too. */
  function toughest(range, claimed) {
    const { player } = game;
    const pool = enemies.pool;
    let best = null;
    let hp = 0;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.hp <= hp || claimed.has(e.uid)) continue;
      if ((e.x - player.x) ** 2 + (e.z - player.z) ** 2 > range * range) continue;
      best = { x: e.x, z: e.z, uid: e.uid, structure: null };
      hp = e.hp;
    }
    for (const s of ctx.structureList()) {
      if (s.destroyed || !s.engaged || s.hp <= hp || claimed.has(s)) continue;
      if (Math.hypot(s.x - player.x, s.z - player.z) > range) continue;
      best = { x: s.x, z: s.z, uid: 0, structure: s };
      hp = s.hp;
    }
    return best;
  }

  const fire = {
    missile(s) {
      const { player } = game;
      const claimed = new Set();
      let target = null;
      let launched = 0;
      for (let i = 0; i < s.count; i++) {
        // Extra missiles spread over other targets, then double up on the last one.
        const next = toughest(s.range, claimed);
        if (next) {
          target = next;
          claimed.add(next.structure ?? next.uid);
        }
        if (!target) break;
        const m = missiles.add();
        if (!m) break;
        // Thrown out to one side, then it curves round onto the target.
        const aim = Math.atan2(target.z - player.z, target.x - player.x);
        const side = (volley + i) % 2 ? 1 : -1;
        const angle = aim + side * (1.9 + Math.floor(i / 2) * 0.35);
        m.x = player.x;
        m.z = player.z;
        m.speed = 13;
        m.top = s.speed;
        m.vx = Math.cos(angle);
        m.vz = Math.sin(angle);
        m.age = 0;
        m.damage = s.damage * power('missile');
        m.radius = s.radius;
        m.uid = target.uid;
        m.structure = target.structure;
        m.tx = target.x;
        m.tz = target.z;
        m.eta = 0.5 + Math.hypot(target.x - player.x, target.z - player.z) / 24;
        launched++;
      }
      if (!launched) return false;
      volley++;
      ctx.fx('launch', player.x, player.z, null);
      return true;
    },

    blaster(s) {
      const { player } = game;
      const found = pickTargets(player.x, player.z, s.range, s.count, volley++ % 3 === 2);
      if (!found) return false;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        // Spare shots fan out around the targets: 0, +1, -1, +2, ...
        const wave = Math.floor(i / found);
        const fan = Math.ceil(wave / 2) * (wave % 2 ? 1 : -1) * (evoOf('blaster') === 1 ? 0.2 : 0.14);
        const p = shoot(SHOT.BLASTER, player.x, player.z, Math.atan2(t.z - player.z, t.x - player.x) + fan, s, s.damage * power('blaster'));
        // Overcharge: every fifth bolt is a charged shot.
        if (p && evoOf('blaster') === 2 && ++bolts % 5 === 0) {
          p.damage *= 3;
          p.burst = 2.5;
          p.size = 1.8;
        }
      }
      ctx.fx('shot', player.x, player.z, null);
      return true;
    },

    laser(s) {
      const { player } = game;
      const found = pickTargets(player.x, player.z, s.range, s.count, volley % 4 === 3);
      if (!found) return false;
      volley++;
      for (let i = 0; i < s.count; i++) {
        const t = picks[i % found];
        const wave = Math.floor(i / found);
        const fan = Math.ceil(wave / 2) * (wave % 2 ? 1 : -1) * 0.4;
        beam(player.x, player.z, Math.atan2(t.z - player.z, t.x - player.x) + fan, s);
      }
      return true;
    },

    bombard(s) {
      const { player } = game;
      const pool = enemies.pool;
      const structure = nearestStructure(player.x, player.z, s.range);
      const found = nearestEnemies(player.x, player.z, s.range);
      if (!found && !structure) return false;
      for (let i = 0; i < s.count; i++) {
        let x;
        let z;
        if (structure && (i === 0 || !found)) {
          x = structure.x;
          z = structure.z;
        } else {
          // Aim at the most crowded of a few random candidates.
          let bestScore = -1;
          for (let tries = 0; tries < 5; tries++) {
            const e = pool.items[nearIndex[Math.floor(rng() * found)]];
            let score = 0;
            for (let j = 0; j < pool.count; j++) {
              const o = pool.items[j];
              if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < s.radius * s.radius) score++;
            }
            for (let j = 0; j < strikes.count; j++) {
              const other = strikes.items[j];
              if ((other.x - e.x) ** 2 + (other.z - e.z) ** 2 < s.radius * s.radius) score *= 0.4;
            }
            if (score > bestScore) { bestScore = score; x = e.x; z = e.z; }
          }
        }
        // Meteor Shower: three smaller meteors in a spread.
        const shower = evoOf('bombard') === 1 ? 3 : 1;
        for (let k = 0; k < shower; k++) {
          const strike = strikes.add();
          if (!strike) break;
          const a = rng() * Math.PI * 2;
          const off = shower > 1 ? s.radius * 0.8 : 0;
          strike.x = x + Math.cos(a) * off;
          strike.z = z + Math.sin(a) * off;
          strike.delay = strike.time = s.delay + i * 0.16 + k * 0.12;
          strike.radius = s.radius * (shower > 1 ? 0.6 : 1);
          strike.damage = s.damage * power('bombard') * (shower > 1 ? 0.6 : 1);
        }
      }
      return true;
    },

    cryo(s) {
      const { player } = game;
      if (!pickTargets(player.x, player.z, s.range, 1, volley % 3 === 1)) return false;
      volley++;
      const aim = Math.atan2(picks[0].z - player.z, picks[0].x - player.x);
      const step = Math.min(s.spread, 1.8 / s.count);
      for (let i = 0; i < s.count; i++) {
        shoot(SHOT.CRYO, player.x, player.z, aim + (i - (s.count - 1) / 2) * step, s, s.damage * power('cryo'));
      }
      ring(RING.FROST, player.x, player.z, 2.6, 0.25);
      return true;
    },

    forcefield(s) {
      const { player } = game;
      const pool = enemies.pool;
      let touched = false;
      const damage = s.damage * power('forcefield');
      for (let i = pool.count - 1; i >= 0; i--) {
        const e = pool.items[i];
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > s.radius + e.radius || !lineOfSight(ctx.map, player.x, player.z, e.x, e.z)) continue;
        touched = true;
        enemies.damage(i, damage, dx / d, dz / d, s.push);
      }
      for (const target of ctx.structureList()) {
        if (target.destroyed) continue;
        if (Math.hypot(target.x - player.x, target.z - player.z) > s.radius + STRUCTURE_RADIUS[target.type]) continue;
        touched = true;
        ctx.damageStructure(target, damage);
      }
      if (!touched) return false;
      field.pulse = 1;
      ring(RING.FIELD, player.x, player.z, s.radius, 0.3);
      return true;
    },
  };

  function beam(x, z, angle, s, bounced = false) {
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    // March until a wall or the range stops the beam.
    let length = 0;
    while (length < s.range && !blocksShots(ctx.map, x + dx * (length + 0.8), z + dz * (length + 0.8))) length += 0.8;
    const walled = length < s.range;
    length = Math.min(s.range, length + 0.4);
    // Ricochet: off the first wall, once.
    if (walled && !bounced && evoOf('laser') === 1) {
      const ex = x + dx * (length - 0.4);
      const ez = z + dz * (length - 0.4);
      const flipX = blocksShots(ctx.map, ex + dx * 1.2, ez);
      const flipZ = blocksShots(ctx.map, ex, ez + dz * 1.2);
      const rx = flipX || !flipZ ? -dx : dx;
      const rz = flipZ || !flipX ? -dz : dz;
      beam(ex, ez, Math.atan2(rz, rx), { ...s, range: Math.max(4, s.range - length) }, true);
    }
    // Scorch Line: the ground along the beam burns for a while.
    if (evoOf('laser') === 2) {
      for (let d = 1.5; d < length; d += 2.2) ctx.exp.zone(x + dx * d, z + dz * d, 1.1, s.damage * power('laser') * 0.5, 2, { hex: 0xff4fd8, burn: s.damage * 0.2 });
    }
    const damage = s.damage * power('laser');
    const pool = enemies.pool;
    for (let i = pool.count - 1; i >= 0; i--) {
      const e = pool.items[i];
      if (sweptHit(x, z, dx * length, dz * length, e.x, e.z, e.radius + s.width) >= 0) enemies.damage(i, damage, dx, dz, 3);
    }
    for (const target of ctx.structureList()) {
      if (target.destroyed) continue;
      const radius = STRUCTURE_RADIUS[target.type] + s.width;
      if (sweptHit(x, z, dx * length, dz * length, target.x, target.z, radius) >= 0) ctx.damageStructure(target, damage);
    }
    const b = beams.add();
    if (!b) return;
    b.x = x;
    b.z = z;
    b.x2 = x + dx * length;
    b.z2 = z + dz * length;
    b.width = s.width;
    b.kind = BEAM.LASER;
    b.gun = !bounced;
    b.life = b.max = 0.22;
    ctx.fx('beam', b.x2, b.z2, null);
  }

  function explode(strike) {
    if (evoOf('bombard') === 2) ctx.exp.zone(strike.x, strike.z, strike.radius, strike.damage * 0.25, 3, { hex: 0x8a4020, slowBy: 0.4 });
    const pool = enemies.pool;
    for (let i = pool.count - 1; i >= 0; i--) {
      const e = pool.items[i];
      const dx = e.x - strike.x;
      const dz = e.z - strike.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d <= strike.radius + e.radius) enemies.damage(i, strike.damage, dx / d, dz / d, 12);
    }
    for (const target of ctx.structureList()) {
      if (target.destroyed) continue;
      const reach = strike.radius + STRUCTURE_RADIUS[target.type];
      if ((target.x - strike.x) ** 2 + (target.z - strike.z) ** 2 <= reach * reach) ctx.damageStructure(target, strike.damage);
    }
    ring(RING.BLAST, strike.x, strike.z, strike.radius, 0.45);
    ctx.fx('blast', strike.x, strike.z, null);
  }

  function moveMissiles(dt) {
    const pool = enemies.pool;
    for (let i = missiles.count - 1; i >= 0; i--) {
      const m = missiles.items[i];
      m.age += dt;
      let reach = 1;
      if (m.structure) {
        if (m.structure.destroyed) m.structure = null;
        else {
          reach = STRUCTURE_RADIUS[m.structure.type];
          m.tx = m.structure.x; // a boss moves
          m.tz = m.structure.z;
        }
      } else if (m.uid) {
        let found = false;
        for (let j = 0; j < pool.count; j++) {
          const e = pool.items[j];
          if (e.uid !== m.uid) continue;
          m.tx = e.x;
          m.tz = e.z;
          reach = e.radius + 0.4;
          found = true;
          break;
        }
        if (!found) m.uid = 0; // it died: finish the flight to where it was
      }
      const dx = m.tx - m.x;
      const dz = m.tz - m.z;
      const distance = Math.hypot(dx, dz);
      const heading = Math.atan2(m.vz, m.vx);
      let turn = Math.atan2(dz, dx) - heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      // Steering tightens with age, so it sweeps wide first and cannot circle for ever.
      const limit = (1.5 + m.age * m.age * 14) * dt;
      const angle = heading + Math.max(-limit, Math.min(limit, turn));
      m.vx = Math.cos(angle);
      m.vz = Math.sin(angle);
      m.speed = Math.min(m.top, m.speed + 26 * dt);
      const step = m.speed * dt;
      const hit = m.age > 0.25 && distance <= reach + step;
      m.x += m.vx * step;
      m.z += m.vz * step;
      ctx.fx('trail', m.x, m.z, m);
      if (!hit && m.age < 5) continue;
      detonate(m, hit);
      missiles.remove(i);
    }
  }

  /** Full damage to the target, half to whatever else is caught in the blast. */
  function detonate(m, hit) {
    const x = hit ? m.tx : m.x;
    const z = hit ? m.tz : m.z;
    const pool = enemies.pool;
    // Swarm: four small missiles peel off onto whatever else is close.
    if (evoOf('missile') === 1) {
      let n = 0;
      for (let i = 0; i < pool.count && n < 4; i++) {
        const e = pool.items[i];
        if (e.uid === m.uid || (e.x - x) ** 2 + (e.z - z) ** 2 > 100) continue;
        const strike = strikes.add();
        if (!strike) break;
        strike.x = e.x;
        strike.z = e.z;
        strike.delay = strike.time = 0.15 + n * 0.08;
        strike.radius = 1.6;
        strike.damage = m.damage * 0.35;
        n++;
      }
    }
    const buster = evoOf('missile') === 2 ? 2 : 1; // Bunker Buster
    for (let i = pool.count - 1; i >= 0; i--) {
      const e = pool.items[i];
      const dx = e.x - x;
      const dz = e.z - z;
      const d = Math.hypot(dx, dz) || 1;
      if (e.uid === m.uid) enemies.damage(i, m.damage, m.vx, m.vz, 14);
      else if (d <= m.radius + e.radius) enemies.damage(i, m.damage * 0.5, dx / d, dz / d, 12);
    }
    for (const target of ctx.structureList()) {
      if (target.destroyed) continue;
      if (target === m.structure) ctx.damageStructure(target, m.damage * buster);
      else if (Math.hypot(target.x - x, target.z - z) <= m.radius + STRUCTURE_RADIUS[target.type]) {
        ctx.damageStructure(target, m.damage * 0.5 * buster);
      }
    }
    ring(RING.BLAST, x, z, m.radius, 0.45);
    ctx.fx('missile', x, z, null);
  }

  function updateOrbitals(dt, level) {
    orbs.clear();
    if (!level) return;
    const s = weaponStats('orbital', level);
    const { player } = game;
    orbitAngle += dt * s.spin / Math.max(0.6, cooldown('orbital'));
    flareClock += dt;
    const pool = enemies.pool;
    const damage = s.damage * power('orbital');
    const wait = s.interval * cooldown('orbital');
    // Solar Flare: every 3s the ring flings out to twice its radius and back.
    let reach = s.radius;
    if (evoOf('orbital') === 1 && flareClock % 3 < 1) reach *= 1 + Math.sin((flareClock % 3) * Math.PI);
    for (let k = 0; k < Math.min(s.count, CAPS.orbs); k++) {
      const orb = orbs.add();
      const a = orbitAngle + (k / s.count) * Math.PI * 2;
      orb.x = player.x + Math.cos(a) * reach;
      orb.z = player.z + Math.sin(a) * reach;
      orb.size = s.size;
      for (let i = pool.count - 1; i >= 0; i--) {
        const e = pool.items[i];
        if (e.orbitCooldown > 0) continue;
        const reach = e.radius + s.size + 0.25;
        if ((e.x - orb.x) ** 2 + (e.z - orb.z) ** 2 > reach * reach) continue;
        e.orbitCooldown = wait;
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        // Binary: a second orb on the same creature soon after the first sets off a small blast.
        if (evoOf('orbital') === 2) {
          if (e.orbHit && e.orbHit !== k + 1 && clock - e.orbTime < 0.7) bursts.push({ x: e.x, z: e.z, radius: 2, damage: damage * 0.8 });
          e.orbHit = k + 1;
          e.orbTime = clock;
        }
        enemies.damage(i, damage, dx / d, dz / d, 8);
        ctx.fx('orbHit', orb.x, orb.z, null);
      }
      for (const target of ctx.structureList()) {
        if (target.destroyed || target.orbitCooldown > 0) continue;
        const reach = STRUCTURE_RADIUS[target.type] + s.size;
        if ((target.x - orb.x) ** 2 + (target.z - orb.z) ** 2 > reach * reach) continue;
        // Several orbs share one contact timer, so more orbs shorten it.
        target.orbitCooldown = wait / s.count;
        ctx.damageStructure(target, damage);
      }
    }
  }

  /** True if `p` meets `e`'s shield head on: a shot flying against the way it faces. */
  function blocked(e, p, speed) {
    if (!ENEMY_TYPES[e.type]?.shield || e.stun > 0 || e.frozen > 0) return false;
    return (p.vx * e.faceX + p.vz * e.faceZ) / (speed || 1) < -GUARD.shieldArc;
  }

  /** The shield throws a shot back off its face, as a hostile shot. */
  function reflect(e, p, speed) {
    const shots = ctx.hostile?.shots;
    const back = shots?.add();
    ctx.fx('reflect', e.x + e.faceX * (e.radius + 0.4), e.z + e.faceZ * (e.radius + 0.4), e);
    if (!back) return;
    // Mirrored about the shield's facing.
    const dot = p.vx * e.faceX + p.vz * e.faceZ;
    let vx = p.vx - 2 * dot * e.faceX;
    let vz = p.vz - 2 * dot * e.faceZ;
    const pace = Math.min(speed, 24) / (Math.hypot(vx, vz) || 1);
    vx *= pace;
    vz *= pace;
    back.x = e.x + e.faceX * (e.radius + 0.7);
    back.z = e.z + e.faceZ * (e.radius + 0.7);
    back.vx = vx;
    back.vz = vz;
    back.life = 1.6;
    back.damage = Math.min(GUARD.reflectCap, p.damage * GUARD.reflectDamage);
  }

  function moveProjectiles(dt) {
    const pool = enemies.pool;
    for (let i = projectiles.count - 1; i >= 0; i--) {
      const p = projectiles.items[i];
      const mx = p.vx * dt;
      const mz = p.vz * dt;
      const speed = Math.hypot(p.vx, p.vz);
      const radius = SHOT_RADIUS[p.kind];
      let gone = false;
      for (let j = pool.count - 1; j >= 0 && !gone; j--) {
        const e = pool.items[j];
        if (e.uid === p.hit0 || e.uid === p.hit1 || e.uid === p.hit2) continue;
        if (sweptHit(p.x, p.z, mx, mz, e.x, e.z, e.radius + radius) < 0) continue;
        if (blocked(e, p, speed)) {
          reflect(e, p, speed);
          gone = true;
          break;
        }
        p.hit2 = p.hit1;
        p.hit1 = p.hit0;
        p.hit0 = e.uid;
        if (p.slow) {
          // Deep Freeze: a creature already slowed freezes solid.
          if (p.kind === SHOT.CRYO && evoOf('cryo') === 1 && e.slow > 0) e.frozen = Math.max(e.frozen, 0.7);
          e.slow = Math.max(e.slow, p.slow);
          e.slowTime = Math.max(e.slowTime, p.slowTime);
          if (p.freeze && e.type !== 2) e.frozen = Math.max(e.frozen, p.freeze);
        }
        if (p.kind === SHOT.CRYO) ctx.fx('cryoHit', e.x, e.z, null);
        if (p.burst) bursts.push({ x: e.x, z: e.z, radius: p.burst, damage: p.damage * 0.5 });
        const fx = e.x;
        const fz = e.z;
        const killed = enemies.damage(j, p.damage, p.vx / speed, p.vz / speed, p.kind === SHOT.CRYO || p.kind === SHOT.RIVET ? 2 : 6);
        if (killed && p.kind === SHOT.RIVET && evoOf('rivet') === 2 && !p.shrapnel) bursts.push({ x: fx, z: fz, shrapnel: p.damage * 0.6, vx: p.vx, vz: p.vz });
        if (p.pierce-- <= 0) gone = true;
      }
      if (!gone) {
        for (const target of ctx.structureList()) {
          if (target.destroyed || target === p.struck) continue;
          if (sweptHit(p.x, p.z, mx, mz, target.x, target.z, STRUCTURE_RADIUS[target.type] + radius) < 0) continue;
          p.struck = target;
          ctx.damageStructure(target, p.damage);
          gone = true;
          break;
        }
      }
      p.x += mx;
      p.z += mz;
      p.age += dt;
      p.life -= dt;
      if (gone || p.life <= 0 || blocksShots(ctx.map, p.x, p.z)) projectiles.remove(i);
    }
    settleBursts();
  }

  /** Blasts and fragments owed by this step's shots and orbs. */
  function settleBursts() {
    for (const b of bursts) {
      if (b.shrapnel) {
        const s = { speed: 40, range: 7, pierce: 0 };
        const heading = Math.atan2(b.vz, b.vx);
        for (let k = -1; k <= 1; k++) {
          const p = shoot(SHOT.RIVET, b.x, b.z, heading + k * 0.6, s, b.shrapnel);
          if (p) p.shrapnel = true;
        }
      } else ctx.exp.blast(b.x, b.z, b.radius, b.damage, { push: 8 });
    }
    bursts.length = 0;
  }

  const signature = createSignature(ctx, { pickTargets, picks, shoot, beams, power, cooldown });
  Object.assign(fire, signature.fire);
  const expansion = createExpansion(ctx, { pickTargets, picks, shoot, power, cooldown, weaponStats });
  ctx.exp = expansion;
  Object.assign(fire, expansion.fire);
  let clock = 0;
  let flareClock = 0;

  return {
    projectiles, beams, strikes, orbs, missiles, field,
    gadgets: signature.gadgets, zones: signature.zones, expansion,
    pickTargets, picks, shoot, weaponStats,

    step(dt) {
      clock += dt;
      const weapons = game.run.weapons;
      for (const target of ctx.structureList()) target.orbitCooldown = Math.max(0, target.orbitCooldown - dt);
      for (const id of WEAPON_IDS) {
        const level = weapons[id] ?? 0;
        if (!level || !fire[id]) continue;
        timers[id] -= dt;
        if (timers[id] > 0) continue;
        const s = weaponStats(id, level);
        // With nothing to shoot, stay ready and look again shortly.
        const shot = fire[id](s);
        // Weapons that tick many times a second fire quietly (their sounds keep their own pace), and only
        // guns kick the arm back.
        if (shot) ctx.queue('weapon:fired', { id, tick: s.interval < 0.45, recoil: s.interval >= 0.45 && KICKS.has(id) });
        // A weapon may answer with a number to hurry or delay its next shot.
        timers[id] = shot ? s.interval * cooldown(id) * (shot === true ? 1 : shot) : 0.1;
      }
      const ff = weapons.forcefield ?? 0;
      field.active = ff > 0;
      field.radius = ff ? weaponStats('forcefield', ff).radius : 0;
      field.pulse = Math.max(0, field.pulse - dt * 4);
      updateOrbitals(dt, weapons.orbital ?? 0);
      settleBursts();
      moveProjectiles(dt);
      moveMissiles(dt);
      signature.step(dt);
      expansion.step(dt);
      for (let i = beams.count - 1; i >= 0; i--) {
        beams.items[i].life -= dt;
        if (beams.items[i].life <= 0) beams.remove(i);
      }
      for (let i = strikes.count - 1; i >= 0; i--) {
        const strike = strikes.items[i];
        strike.time -= dt;
        if (strike.time > 0) continue;
        explode(strike);
        strikes.remove(i);
      }
    },

    clear() {
      for (const pool of [projectiles, beams, strikes, orbs, missiles]) pool.clear();
      for (const id of WEAPON_IDS) timers[id] = 0;
      field.active = false;
      field.pulse = 0;
      volley = 0;
      bolts = 0;
      bursts.length = 0;
      signature.clear();
      expansion.clear();
    },
  };
}
