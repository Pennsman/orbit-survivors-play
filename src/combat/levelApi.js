// What a planet's own abilities, creatures, hazards and boss moves can do. Pure: no three, no DOM.
// Everything here works in map coordinates.
import { PLAYER_RADIUS } from '../core/config.js?v=e6a436d';
import { moveCircle, isWalkable } from '../core/map.js?v=e6a436d';
import { RING, SHOT } from './arsenal.js?v=e6a436d';

const RINGS = { blast: RING.BLAST, field: RING.FIELD, burst: RING.BURST, hostile: RING.HOSTILE, frost: RING.FROST };
const BOLTS = { blaster: SHOT.BLASTER, drone: SHOT.DRONE, cryo: SHOT.CRYO };

export function createLevelApi(ctx, ai, world = {}) {
  const { game, rng } = ctx;
  /** Hostile damage grows with the planet's threat. */
  const scale = (amount) => amount * (1 + ((game.planet.threat ?? 1) - 1) * 0.4);

  const api = {
    ...world, // nearestGem(x, z, range), takeGem(x, z, range) -> value, drainAir(seconds)
    dropGem: (x, z, value) => ctx.dropGem(x, z, value),
    game,
    rng,
    get player() { return game.player; },
    get map() { return ctx.map; },
    scale,

    // ---- The player. ----
    /** `amount` is the damage on a first planet; it is scaled by threat. */
    hurtPlayer: (amount) => ctx.hurtPlayer(scale(amount)),
    /** Slows walking for a while. */
    chill(seconds) { game.player.chill = Math.max(game.player.chill ?? 0, seconds); },
    /** Shoves the player, unless an ability is steering or holding them. */
    pushPlayer(dx, dz) { if (!ctx.ability.locksMovement()) moveCircle(ctx.map, game.player, dx, dz, PLAYER_RADIUS); },
    /** Moves anything with x and z, stopping at barriers. */
    move: (entity, dx, dz, radius = PLAYER_RADIUS) => moveCircle(ctx.map, entity, dx, dz, radius),
    walkable: (x, z) => isWalkable(ctx.map, x, z),

    // ---- Hostile attacks. ----
    /** A slow, dodgeable enemy shot heading along `angle` (radians, atan2(z, x)). */
    enemyShot(x, z, angle, { speed = 12, damage = 10, life = 3 } = {}) {
      const p = ai.shots.add();
      if (!p) return;
      p.x = x;
      p.z = z;
      p.vx = Math.cos(angle) * speed;
      p.vz = Math.sin(angle) * speed;
      p.life = life;
      p.damage = scale(damage);
    },
    /** A marked spot that explodes after `delay`; walls between it and (x, z) give cover. */
    mortar(x, z, targetX, targetZ, { delay = 1.4, radius = 4, damage = 20 } = {}) {
      const m = ai.mortars.add();
      if (!m) return;
      m.ox = x;
      m.oz = z;
      m.x = targetX;
      m.z = targetZ;
      m.time = m.delay = delay;
      m.radius = radius;
      m.damage = scale(damage);
    },
    /** Spawns an enemy of ordinary kind 0 (walker), 1 (runner) or 2 (brute) as this planet's creature. */
    spawn: (x, z, kind = 0, tag = null) => ctx.enemies.spawn(x, z, kind, tag),
    /** Enemies head for this spot instead of the player for `seconds`. */
    setLure: (x, z, seconds) => ctx.ability.setLure(x, z, seconds),
    clearLure: () => ctx.ability.clearLure(),

    // ---- Hurting the other side. ----
    /** Calls `fn(enemy, index, distance)` for each enemy within `radius`. Safe if `fn` kills it. */
    forEachEnemy(x, z, radius, fn) {
      const pool = ctx.enemies.pool;
      for (let i = pool.count - 1; i >= 0; i--) {
        if (i >= pool.count) continue;
        const e = pool.items[i];
        const d = Math.hypot(e.x - x, e.z - z);
        if (d <= radius + e.radius) fn(e, i, d);
      }
    },
    damageEnemy: (index, amount, dirX = 0, dirZ = 0, force = 0) => ctx.enemies.damage(index, amount, dirX, dirZ, force),
    /** Player damage for an ability: `base` grows with the run level and might. */
    power: (base) => (base + game.run.level * base * 0.1) * game.stats.might,
    structures: () => ctx.structureList().filter((s) => !s.destroyed),
    damageStructure: (s, amount) => ctx.damageStructure(s, amount),
    /**
     * Hits everything within `radius`. `force` throws enemies outwards (negative pulls them in),
     * `stun` and `freeze` stop them, `slow` (0..1) lasts `slowTime`.
     */
    blast(x, z, radius, { damage = 0, force = 0, stun = 0, freeze = 0, slow = 0, slowTime = 2, structures = true } = {}) {
      api.forEachEnemy(x, z, radius, (e, i, d) => {
        const ux = (e.x - x) / (d || 1);
        const uz = (e.z - z) / (d || 1);
        if (stun) {
          e.stun = Math.max(e.stun, stun);
          e.cooldown = Math.max(e.cooldown, stun);
        }
        if (freeze) e.frozen = Math.max(e.frozen, freeze);
        if (slow) {
          e.slow = Math.max(e.slow, slow);
          e.slowTime = Math.max(e.slowTime, slowTime);
        }
        if (damage) ctx.enemies.damage(i, damage, ux, uz, force);
        else if (force) {
          e.kx = ux * force;
          e.kz = uz * force;
        }
      });
      if (!structures) return;
      for (const s of api.structures()) {
        if (Math.hypot(s.x - x, s.z - z) > radius + 2.5) continue;
        if (damage) ctx.damageStructure(s, damage);
        if (s.type === 'boss' && stun) s.stun = Math.max(s.stun, Math.min(1.4, stun));
      }
    },
    /** Removes enemy shots and marked mortar spots within `radius`. */
    clearHostile(x, z, radius) {
      for (const pool of [ai.shots, ai.mortars]) {
        for (let i = pool.count - 1; i >= 0; i--) {
          if (Math.hypot(pool.items[i].x - x, pool.items[i].z - z) <= radius) pool.remove(i);
        }
      }
    },
    /** One of the player's own bolts. */
    playerShot(angle, { x = game.player.x, z = game.player.z, speed = 40, range = 30, pierce = 1, damage = 10, kind = 'blaster', slow = 0, slowTime = 0 } = {}) {
      ctx.shoot(BOLTS[kind] ?? SHOT.BLASTER, x, z, angle, { speed, range, pierce, slow, slowTime }, damage);
    },

    // ---- Telling the player. ----
    /** An expanding ring: 'blast', 'field', 'burst', 'hostile' or 'frost'. */
    ring: (name, x, z, radius, life = 0.5) => ctx.ring(RINGS[name] ?? RING.BURST, x, z, radius, life),
    /** A named effect, drawn by the planet's view. */
    fx: (kind, x, z) => ctx.fx(kind, x, z, null),
    toast: (text) => ctx.queue('toast', { text }),
  };
  return api;
}
