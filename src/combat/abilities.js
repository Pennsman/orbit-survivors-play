// Each planet's special ability. Pure: no three, no DOM.
import { PLAYER_RADIUS } from '../core/config.js?v=96c8b47';
import { moveCircle } from '../core/map.js?v=96c8b47';
import * as B from './balance.js?v=96c8b47';
import { RING, SHOT } from './arsenal.js?v=96c8b47';

// A planet can add its own with registerAbility: see src/levels/GUIDE.md.
export const ABILITIES = {
  jet: Object.freeze({ name: 'Jet Roll', duration: 0.45, cooldown: 6, speed: 40 }),
  cloak: Object.freeze({ name: 'Cloak', duration: 5, cooldown: 18 }),
  sonic: Object.freeze({ name: 'Sonic Blast', duration: 0.5, cooldown: 10, radius: 22, force: 170, stun: 0.9 }),
  turret: Object.freeze({
    name: 'Turret', duration: 9, cooldown: 24, interval: 0.055, range: 34, speed: 44, spread: 0.12,
    exitable: true, aimable: true, locksMovement: true, hint: 'Drag to aim',
  }),
};

/**
 * Share of the full cooldown at each level of the station's ability room, times `capstones`
 * (stats.abilityCooldown: every ability-room signal from another planet takes off 5%).
 */
export const abilityRecharge = (level, capstones = 1) => (1 - 0.17 * Math.max(0, Math.min(3, level) - 1)) * capstones;

/** Every ability's listed cooldown is doubled in play; Nova's trait halves it back. */
export const ABILITY_COOLDOWN_SCALE = 2;

export function registerAbility(id, spec) {
  ABILITIES[id] ??= Object.freeze({ ...spec });
}

export const turretHealth = (level, maxHp) => Math.round(140 + level * 8 + maxHp * 0.6);

export function createAbilities(ctx) {
  const { game, rng, enemies } = ctx;
  const state = {
    id: null,
    active: 0,     // seconds of the ability left
    cooldown: 0,   // seconds until it can be used again
    hp: 0, maxHp: 0,
    dirX: 0, dirZ: -1, // roll direction, or where the turret aims
    serial: 0,     // counts uses, so effects can tell them apart
    data: {},      // scratch space for the ability, emptied on every use
    recharge: 0,   // length of the cooldown now running
  };
  let decoy = null; // {x, z, time}: enemies head here instead of at the player
  let fireWait = 0;

  const spec = () => ABILITIES[state.id];
  const running = (id) => state.id === id && state.active > 0;

  function finish() {
    if (state.id === 'turret') ctx.fx('blast', game.player.x, game.player.z, null);
    state.active = 0;
    state.cooldown = state.recharge = spec().cooldown * ABILITY_COOLDOWN_SCALE * abilityRecharge(game.stats.ability, game.stats.abilityCooldown ?? 1);
    spec().end?.(ctx.api, state);
  }

  function sonic() {
    const { player } = game;
    const s = ABILITIES.sonic;
    const pool = enemies.pool;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > s.radius) continue;
      // Closer things are thrown harder.
      const force = s.force * (1 - (d / s.radius) * 0.5);
      e.kx = (dx / (d || 1)) * force;
      e.kz = (dz / (d || 1)) * force;
      e.frozen = 0;
      e.cooldown = Math.max(e.cooldown, s.stun);
      e.stun = s.stun;
    }
    // Shots in the air are blown away too.
    for (const hostile of [ctx.hostile.shots, ctx.hostile.mortars]) {
      for (let i = hostile.count - 1; i >= 0; i--) {
        const p = hostile.items[i];
        if (Math.hypot(p.x - player.x, p.z - player.z) <= s.radius) hostile.remove(i);
      }
    }
    for (const t of ctx.structureList()) {
      if (t.type !== 'boss' || t.destroyed) continue;
      const dx = t.x - player.x;
      const dz = t.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > s.radius) continue;
      moveCircle(ctx.map, t, (dx / (d || 1)) * 8, (dz / (d || 1)) * 8, 2.2);
      t.stun = s.stun * 1.4;
      t.mode = 'chase';
    }
    ctx.ring(RING.FROST, player.x, player.z, s.radius, 0.55);
    ctx.ring(RING.BURST, player.x, player.z, s.radius * 0.65, 0.4);
    ctx.fx('sonic', player.x, player.z, null);
  }

  return {
    state,
    reset() {
      // Only once its room on the station is open.
      state.id = game.stats.ability > 0 && ABILITIES[game.planet.ability] ? game.planet.ability : null;
      state.active = state.cooldown = state.recharge = state.hp = state.maxHp = 0;
      state.data = {};
      decoy = null;
      fireWait = 0;
    },
    /** Triggers the ability; pressing again leaves the turret early. */
    use() {
      const { player } = game;
      if (!state.id || !player.alive) return false;
      if (state.active > 0 && spec().exitable && state.active < spec().duration - 0.6) {
        finish();
        return true;
      }
      if (state.active > 0 || state.cooldown > 0) return false;
      state.active = spec().duration;
      state.serial++;
      state.dirX = player.dirX;
      state.dirZ = player.dirZ;
      state.data = {};
      if (spec().start || spec().step) spec().start?.(ctx.api, state);
      else if (state.id === 'jet') ctx.fx('jet', player.x, player.z, null);
      else if (state.id === 'cloak') ctx.fx('cloak', player.x, player.z, null);
      else if (state.id === 'sonic') sonic();
      else {
        state.hp = state.maxHp = turretHealth(game.run.level, game.stats.maxHp);
        fireWait = 0.25;
        ctx.fx('deploy', player.x, player.z, null);
      }
      return true;
    },
    /** Aims an ability that can be aimed with the stick; ignored otherwise. */
    aim(x, z) {
      const length = Math.hypot(x, z);
      if (state.active <= 0 || !spec().aimable || length < 0.15) return;
      state.dirX = x / length;
      state.dirZ = z / length;
    },
    /** True while the ability decides how the player moves (or that they cannot). */
    locksMovement: () => state.active > 0 && (state.id === 'jet' || Boolean(spec().locksMovement)),
    /** True while the stick aims rather than walks. */
    aiming: () => state.active > 0 && Boolean(spec().aimable),
    /** Walking speed multiplier while the ability lasts. */
    moveFactor: () => (state.active > 0 ? spec().moveFactor ?? 1 : 1),
    cloaked: () => state.active > 0 && (state.id === 'cloak' || Boolean(spec().cloaks)),
    lure: () => decoy,
    /** Draws enemies to a point for `seconds`. */
    setLure(x, z, seconds) { decoy = { x, z, time: seconds }; },
    clearLure() { decoy = null; },
    /** Seconds since the cloak went on. */
    cloakAge: () => (state.active > 0 && (state.id === 'cloak' || spec().cloaks) ? spec().duration - state.active : 0),
    /** True if the ability soaked up the damage (a turret takes it in the player's place). */
    absorb(amount) {
      if (state.active > 0 && spec().absorb) return spec().absorb(ctx.api, state, amount) === true;
      if (!running('turret')) return false;
      state.hp = Math.max(0, state.hp - amount);
      ctx.fx('barrier', game.player.x, game.player.z, null);
      if (state.hp <= 0) {
        finish();
        ctx.queue('toast', { text: 'Turret destroyed!' });
      }
      return true;
    },
    step(dt) {
      const { player } = game;
      if (decoy && (decoy.time -= dt) <= 0) decoy = null;
      if (state.active <= 0) {
        state.cooldown = Math.max(0, state.cooldown - dt);
        return;
      }
      if (spec().step) spec().step(ctx.api, state, Math.min(dt, state.active));
      if (state.id === 'jet') {
        const travel = spec().speed * Math.min(dt, state.active);
        moveCircle(ctx.map, player, state.dirX * travel, state.dirZ * travel, PLAYER_RADIUS);
      } else if (state.id === 'turret') {
        player.dirX = state.dirX;
        player.dirZ = state.dirZ;
        fireWait -= dt;
        const s = spec();
        const damage = (6 + game.run.level * 0.7) * game.stats.might;
        while (fireWait <= 0) {
          fireWait += s.interval;
          const angle = Math.atan2(state.dirZ, state.dirX) + (rng() - 0.5) * s.spread * 2;
          ctx.shoot(SHOT.BLASTER, player.x + state.dirX * 1.6, player.z + state.dirZ * 1.6, angle,
            { speed: s.speed, range: s.range, pierce: 1 }, damage);
        }
      }
      state.active -= dt;
      if (state.active <= 0) finish();
    },
  };
}
