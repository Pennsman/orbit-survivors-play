// The planet's boss: chases inside its arena and uses telegraphed attacks. It is kept among the
// structures, so every weapon can target it; this module moves it. Pure.
import { PLAYER_RADIUS, STRUCTURE_RADIUS } from '../core/config.js?v=e6a436d';
import { moveCircle } from '../core/map.js?v=e6a436d';
import * as B from './balance.js?v=e6a436d';
import { RING } from './arsenal.js?v=e6a436d';

const BODY = 2.2;  // terrain collision radius
const STANDOFF = 7.5; // how close it walks, so its jaws do not swallow the view of the player

export function resetBoss(s) {
  s.x = s.homeX;
  s.z = s.homeZ;
  s.mode = 'sleep';  // sleep | chase | slam | charge | dash | barrage
  s.clock = 0;       // time left in the current mode
  s.wait = 1.5;      // until the next attack
  s.attacks = 0;
  s.summons = 0;
  s.stun = 0;
  s.touch = 0;
  s.volleys = 0;
  s.dirX = 0;
  s.dirZ = 1;
  s.hitDash = false;
  s.targetX = s.homeX; // where a planet's own move is aimed
  s.targetZ = s.homeZ;
}

export function createBossAI(ctx, { shots, spawnBrood }) {
  const { game, rng } = ctx;
  const damageFactor = () => 1 + ((game.planet.threat ?? 1) - 1) * 0.45;
  const enraged = (s) => s.hp < s.maxHp * 0.5;
  const hurt = (amount) => ctx.hurtPlayer(amount * damageFactor());

  function turnTo(s, x, z) {
    const length = Math.hypot(x - s.x, z - s.z) || 1;
    s.dirX = (x - s.x) / length;
    s.dirZ = (z - s.z) / length;
  }

  /** Moves, but never out of the arena. */
  function walk(s, dx, dz) {
    const bx = s.x;
    const bz = s.z;
    moveCircle(ctx.map, s, dx, dz, BODY);
    if (Math.hypot(s.x - s.homeX, s.z - s.homeZ) > B.BOSS.leash) {
      s.x = bx;
      s.z = bz;
    }
  }

  function begin(s, mode, seconds) {
    s.mode = mode;
    s.clock = seconds;
  }

  function rest(s) {
    s.mode = 'chase';
    s.wait = B.BOSS.interval * (enraged(s) ? 0.65 : 1);
  }

  function ringOfShots(s, offset) {
    const count = B.BOSS.barrageShots + (enraged(s) ? 4 : 0);
    for (let i = 0; i < count; i++) {
      const p = shots.add();
      if (!p) break;
      const a = ((i + offset) / count) * Math.PI * 2;
      p.x = s.x + Math.cos(a) * STRUCTURE_RADIUS.boss;
      p.z = s.z + Math.sin(a) * STRUCTURE_RADIUS.boss;
      p.vx = Math.cos(a) * B.BOSS.shotSpeed;
      p.vz = Math.sin(a) * B.BOSS.shotSpeed;
      p.life = 3.4;
      p.damage = B.BOSS.shotDamage * damageFactor();
    }
    ctx.fx('mortar', s.x, s.z, null);
  }

  /** Calls in a brood each time its health crosses a third. */
  function summon(s) {
    const due = s.hp < s.maxHp / 3 ? 2 : s.hp < (s.maxHp * 2) / 3 ? 1 : 0;
    if (due <= s.summons) return;
    s.summons++;
    spawnBrood(s, B.BOSS.brood);
    ctx.ring(RING.BURST, s.x, s.z, 18, 0.9);
    ctx.fx('erupt', s.x, s.z, null);
    ctx.queue('toast', { text: `${game.planet.boss ?? 'The boss'} calls its brood!` });
  }

  function attack(s, distance) {
    const spec = B.BOSS;
    turnTo(s, game.player.x, game.player.z);
    s.attacks++;
    const special = game.planet.bossSpecial;
    if (special && s.attacks % 3 === 0) {
      const own = special.aim !== 'player';
      s.targetX = own ? s.x : game.player.x;
      s.targetZ = own ? s.z : game.player.z;
      begin(s, 'special', special.windup);
      ctx.queue('toast', { text: `${game.planet.boss}: ${special.name}!` });
    } else if (distance < spec.slamRadius - 1) begin(s, 'slam', spec.slamWindup);
    else if (s.attacks % 2) begin(s, 'charge', spec.chargeWindup);
    else {
      s.volleys = enraged(s) ? 3 : 2;
      begin(s, 'barrage', spec.barrageWindup);
    }
  }

  function act(s, dt, distance) {
    const { player } = game;
    const spec = B.BOSS;
    if (s.mode === 'chase') {
      turnTo(s, player.x, player.z);
      if (distance > STANDOFF) {
        const pace = (enraged(s) ? spec.rageSpeed : spec.speed) * dt;
        walk(s, s.dirX * pace, s.dirZ * pace);
      }
      s.wait -= dt;
      if (s.wait <= 0) attack(s, distance);
      return;
    }
    s.clock -= dt;
    if (s.mode === 'special') {
      if (s.clock > 0) return;
      const special = game.planet.bossSpecial;
      special.fire?.(ctx.api, s);
      if (special.duration) begin(s, 'unleash', special.duration);
      else rest(s);
    } else if (s.mode === 'unleash') {
      game.planet.bossSpecial.during?.(ctx.api, s, dt);
      if (s.clock <= 0) rest(s);
    } else if (s.mode === 'charge') {
      // Follows its prey until just before it launches, so there is a moment to step aside.
      if (s.clock > spec.chargeLock) turnTo(s, player.x, player.z);
      if (s.clock <= 0) {
        s.hitDash = false;
        begin(s, 'dash', spec.dashTime);
      }
    } else if (s.mode === 'dash') {
      walk(s, s.dirX * spec.dashSpeed * dt, s.dirZ * spec.dashSpeed * dt);
      if (!s.hitDash && Math.hypot(player.x - s.x, player.z - s.z) < STRUCTURE_RADIUS.boss + PLAYER_RADIUS + 0.6) {
        s.hitDash = true;
        hurt(spec.dashDamage);
      }
      if (s.clock <= 0) rest(s);
    } else if (s.mode === 'slam' && s.clock <= 0) {
      if (Math.hypot(player.x - s.x, player.z - s.z) <= spec.slamRadius + PLAYER_RADIUS) hurt(spec.slamDamage);
      ctx.ring(RING.HOSTILE, s.x, s.z, spec.slamRadius, 0.5);
      ctx.fx('missile', s.x, s.z, null);
      rest(s);
    } else if (s.mode === 'barrage' && s.clock <= 0) {
      ringOfShots(s, (s.volleys % 2) * 0.5);
      if (--s.volleys > 0) s.clock = 0.55;
      else rest(s);
    }
  }

  return function updateBoss(s, dt) {
    const { player } = game;
    const spec = B.BOSS;
    const distance = Math.hypot(s.x - player.x, s.z - player.z);
    const home = Math.hypot(s.homeX - player.x, s.homeZ - player.z);
    const away = home > spec.giveUp;
    if (s.mode === 'sleep') {
      if (away || (distance > spec.wake && !s.engaged)) return;
      s.engaged = true;
      s.mode = 'chase';
      s.wait = 1.2;
      ctx.queue('toast', { text: `${game.planet.boss ?? 'The boss'} awakens!` });
      ctx.fx('erupt', s.x, s.z, null);
    }
    if (away) {
      // Left alone, it goes home and heals.
      s.engaged = false;
      s.hp = s.maxHp;
      resetBoss(s);
      return;
    }
    s.touch = Math.max(0, s.touch - dt);
    if (s.stun > 0) {
      s.stun -= dt;
      return;
    }
    if (ctx.cloaked?.()) {
      // Lost sight of its prey: it stands, then blunders about.
      if (s.mode !== 'dash') s.mode = 'chase';
      s.wait = Math.max(s.wait, 0.8);
      if (ctx.cloakAge() > B.CLOAK.pause) {
        const a = ctx.wander(1);
        walk(s, Math.cos(a) * spec.speed * 0.5 * dt, Math.sin(a) * spec.speed * 0.5 * dt);
      }
      if (s.mode === 'dash') act(s, dt, distance);
    } else {
      summon(s);
      act(s, dt, distance);
    }
    const gap = Math.hypot(player.x - s.x, player.z - s.z);
    const body = STRUCTURE_RADIUS.boss + PLAYER_RADIUS;
    if (s.touch <= 0 && gap < body + 0.3) {
      s.touch = 0.8;
      hurt(spec.contactDamage);
    }
    // The two can never overlap: the smaller one is shoved out.
    if (gap < body && gap > 0.01) {
      moveCircle(ctx.map, player, ((player.x - s.x) / gap) * (body - gap), ((player.z - s.z) / gap) * (body - gap), PLAYER_RADIUS);
    }
  };
}
