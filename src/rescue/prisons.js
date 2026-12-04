// Prison levels: how tough each is and what guards it. Pure: no three, no DOM.
// 1 a plain cage; 2 adds a blaster on top; 3 two blasters and a shield guardian in front;
// 4 a square bunker with four blasters, a mortar in the middle and the guardian;
// 5 a star fort with five blasters, the mortar, the guardian and blades swirling around it.
import { registerEnemy, BRUTE } from '../combat/balance.js?v=e2234b1';

export const MAX_PRISON_LEVEL = 5;
export const PRISON_RADIUS = 2.4;   // what weapons must reach to hit it
export const MIN_START_GAP = 45;    // a new prison is never put closer than this to the landing pad
export const PICKUP_RADIUS = 2.6;   // walk this close to a freed prisoner to pick them up

export const PRISON = Object.freeze({
  hp: Object.freeze([0, 260, 620, 1050, 1700, 2500]),
  guns: Object.freeze([0, 0, 1, 2, 4, 5]),
  range: 30,          // blasters and the mortar fire at the player this close
  gunInterval: 1.9,   // each blaster, staggered
  shotSpeed: 13,
  shotDamage: 11,
  mortarInterval: 4.6,
  mortarDelay: 1.6,
  mortarRadius: 4.5,
  mortarDamage: 26,
  guardianRange: 38,  // the guardian steps out when the player is this close
  guardianLeash: 9,   // and never strays further than this from the prison
  blades: 3,
  bladeRadius: 7.5,   // the blades sweep this far out
  bladeLength: 3.2,
  bladeSpin: 1.5,     // radians per second
  bladeDamage: 22,
  bladeHurtGap: 0.7,  // seconds between blade hits on the player
  gems: Object.freeze([0, 4, 7, 10, 14, 18]),
});

/** The tower guns: where each sits, relative to the prison's centre, and how high. */
export function gunSpots(level) {
  if (level === 2) return [{ x: 0, z: 0, y: 3.6 }];
  if (level === 3) return [{ x: -1.1, z: 0, y: 3.6 }, { x: 1.1, z: 0, y: 3.6 }];
  if (level === 4) return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ x: x * 3.4, z: z * 3.4, y: 2.9 }));
  if (level === 5) {
    return Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * 5.2, z: Math.sin(a) * 5.2, y: 2.6 };
    });
  }
  return [];
}

export const hasGuardian = (level) => level >= 3;
export const hasMortar = (level) => level >= 4;
export const hasBlades = (level) => level >= 5;

/** Health for a prison of `level` on a planet of `threat`. */
export const prisonHp = (level, threat = 1) => Math.round(PRISON.hp[level] * (1 + (threat - 1) * 0.6));

/**
 * The level of the `rank`-th nearest of `count` original cages (0 nearest): the closest are plain cages,
 * the furthest star forts, spread evenly between.
 */
export function startingLevel(rank, count) {
  if (count <= 1) return 1;
  return Math.min(MAX_PRISON_LEVEL, 1 + Math.floor((rank / count) * MAX_PRISON_LEVEL));
}

// ---- The guardian: a slow robot behind a big shield that throws projectiles back. ----

export const GUARD = Object.freeze({
  turn: 1.1,          // radians per second: slow to turn, so it can be walked around
  pace: 0.55,         // of its own speed while closing in
  shieldArc: 0.3,     // a shot whose heading opposes the facing by more than this is turned back
  reflectDamage: 0.45,
  reflectCap: 24,
});

const guardian = {
  id: 'prison-guardian', name: 'Warden', slot: BRUTE,
  hp: 820, speed: 2.2, damage: 18, radius: 1.45, xp: 14, creditChance: 1, credits: 20, knockback: 0.05,
  color: 0x8f9bbd, eye: { x: 0.2, y: 2.35, z: 0.55, size: 0.12 },
  shield: true,
  init(e) {
    // aimX/aimZ hold the prison it guards.
    e.aimX = e.x;
    e.aimZ = e.z;
  },
  update(e, api, dt, move) {
    const homeX = e.aimX;
    const homeZ = e.aimZ;
    const away = Math.hypot(e.x - homeX, e.z - homeZ);
    // Wanted heading: at the player (the path the steering found), or back home when too far out.
    let wx = move.hx;
    let wz = move.hz;
    if (away > PRISON.guardianLeash) {
      wx = (homeX - e.x) / away;
      wz = (homeZ - e.z) / away;
    }
    // Turns slowly from where it faces now.
    const now = Math.atan2(e.faceZ, e.faceX);
    const want = Math.atan2(wz, wx);
    const diff = Math.atan2(Math.sin(want - now), Math.cos(want - now));
    const turned = now + Math.max(-GUARD.turn * dt, Math.min(GUARD.turn * dt, diff));
    move.hx = Math.cos(turned);
    move.hz = Math.sin(turned);
    // Plods forward only while facing roughly where it wants to go.
    move.speed *= Math.abs(diff) < 0.6 ? GUARD.pace : 0.15;
    if (away > PRISON.guardianLeash) move.stop = 0;
    // Planted: knockback barely moves it.
    e.kx *= 0.2;
    e.kz *= 0.2;
  },
};

export const GUARDIAN = registerEnemy(guardian);
