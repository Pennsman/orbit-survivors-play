// Tuning numbers for enemies, spawning and structures. Weapons are in weapons.js. Pure.

// Coins bursting out of a cache or lair.
export const SCATTER = Object.freeze({ near: 4, far: 9, flight: 0.6 });

export const CAPS = Object.freeze({
  enemies: 260,
  ambient: 200,        // the rest of the enemy pool is left for lairs
  projectiles: 220,
  gems: 320,
  credits: 60,
  beams: 64,
  missiles: 24,
  strikes: 24,
  air: 16,
  rings: 48,
  orbs: 12,
  towerShots: 80,
  gadgets: 60,
  zones: 16,
  mortars: 24,
});

// Planets can add their own kinds with registerEnemy; the index in this list is an enemy's `type`.
export const ENEMY_TYPES = [
  Object.freeze({ id: 'walker', hp: 26, speed: 3.1, damage: 7, radius: 0.75, xp: 1, creditChance: 0.045, credits: 3, knockback: 1 }),
  Object.freeze({ id: 'runner', hp: 13, speed: 5.4, damage: 5, radius: 0.6, xp: 2, creditChance: 0.06, credits: 3, knockback: 1.2 }),
  Object.freeze({ id: 'brute', hp: 84.5, speed: 2.3, damage: 15, radius: 1.35, xp: 6, creditChance: 0.18, credits: 6, knockback: 0.35 }),
  // Appears only while a station component calls for it; carries a sac of air.
  Object.freeze({ id: 'carrier', hp: 52, speed: 2.7, damage: 6, radius: 0.95, xp: 3, creditChance: 0, credits: 0, knockback: 0.8 }),
];
export const WALKER = 0;
export const RUNNER = 1;
export const BRUTE = 2;
export const CARRIER = 3;

/**
 * Adds a planet's own enemy and returns its type index. `def.slot` (WALKER, RUNNER or BRUTE) is the
 * kind it replaces on that planet; any stat left out is taken from that kind.
 */
export function registerEnemy(def) {
  const existing = ENEMY_TYPES.findIndex((t) => t.id === def.id);
  if (existing >= 0) return existing;
  ENEMY_TYPES.push(Object.freeze({ ...ENEMY_TYPES[def.slot], ...def }));
  return ENEMY_TYPES.length - 1;
}

export const AIR = Object.freeze({
  carrierFirst: 12,    // seconds away from the pad before the first carrier
  carrierInterval: 25,
  maxCarriers: 2,
  stillDelay: 0.6,     // how long you must stand before still-air starts
  warnings: Object.freeze([30, 15, 5]),
});

export const SPAWN = Object.freeze({
  minRadius: 28,
  maxRadius: 40,
  despawnRadius: 80,
  firstDelay: 0.8,
});

export const PLAYER = Object.freeze({
  hurtCooldown: 0.4,   // invulnerability after a contact hit
  barrierDelay: 15,    // seconds unhurt before the barrier recharges
  shieldTime: 10,      // seconds to win back each spent shield charge
  levelHeal: 0.08,     // fraction of max hp restored on level up
});
export const ATTACK_COOLDOWN = 0.9; // per enemy

export const LAIR = Object.freeze({
  hp: 1300,
  activationRadius: 48,
  spawnInterval: 2.4,
  maxAlive: 12,        // slow spawns stop while this many of the lair's enemies live
  burst: 22,
  gems: 16,
  gemValue: 3,
});

export const TOWER = Object.freeze({
  hp: 1950,
  range: 34,
  charge: 0.8,         // visible wind-up before every attack
  interval: 2.1,       // from one attack to the start of the next wind-up
  volley: 3,
  spread: 0.24,
  shotSpeed: 12,
  shotRadius: 0.7,
  shotDamage: 17,
  mortarDelay: 1.7,
  mortarRadius: 5,
  mortarDamage: 34,
  gems: 24,
  gemValue: 4,
});

export const BOSS = Object.freeze({
  hp: 5200,
  speed: 3.8,
  rageSpeed: 5.2,       // below half health
  wake: 34,             // the player this close rouses it
  giveUp: 70,           // the player this far from the arena ends the fight and heals it
  leash: 34,            // it stays this close to home
  interval: 2.1,        // between attacks
  contactDamage: 18,
  slamRadius: 11,
  slamWindup: 1.0,
  slamDamage: 40,
  chargeWindup: 1.1,
  chargeLock: 0.4,      // it stops turning this long before it launches
  dashSpeed: 34,
  dashTime: 0.8,
  dashDamage: 34,
  barrageWindup: 0.8,
  barrageShots: 18,
  shotSpeed: 13,
  shotDamage: 15,
  brood: 8,
  gems: 40,
  gemValue: 6,
});
export const CLOAK = Object.freeze({ pause: 0.9 }); // enemies stand this long, then wander at half speed

const RUNNER_UNLOCK = 40;
const BRUTE_UNLOCK = 95;

/** Credits to rebuild a destroyed tower into a friendly one. */
export const rebuildCost = (threat = 1) => Math.round((220 * threat) / 10) * 10;
export const TOWER_SUPPORT = Object.freeze({ range: 26, interval: 0.7, speed: 34, activeRadius: 70 });

/** XP needed to go from `level` to `level + 1`. */
export function xpForLevel(level) {
  const n = Math.max(0, level - 1);
  // Cheap early levels: tough fodder is slow to kill, and levelling is what makes it pop.
  return Math.round(3 + n * 1.5 + n * n * 0.45);
}

/** Ambient enemies spawned per second. `threat` is the planet's, `calm` the lair multiplier (0..1]. */
export function spawnRate(time, threat = 1, calm = 1) {
  const base = 0.9 + time * 0.01 + (time / 170) ** 2;
  return Math.min(14, base * (1 + (threat - 1) * 0.35)) * calm;
}

/** Most ambient enemies alive at once. */
export function maxAmbient(time, threat = 1, calm = 1) {
  return Math.min(CAPS.ambient, Math.floor((14 + time * 0.45) * (1 + (threat - 1) * 0.35) * calm));
}

/** Enemy toughness multiplier from destroyed lairs: 1 with all alive, lower as `calm` drops. */
export const calmToughness = (calm) => 0.5 + 0.5 * calm;

/**
 * Ranked-up walkers, runners and brutes: the same creature, bigger, tougher and harder-hitting, with a
 * crimson hide and one augment each (enemies.js): a walker regrows, a runner pounces, a brute bursts into
 * walkers. They come late in a run and in the far reaches of a planet.
 */
export const RANK = Object.freeze({
  scale: 1.5,        // 50% bigger
  hp: 3,             // +200% health
  damage: 2,         // +100% damage
  xp: 3,             // worth three of the ordinary kind
  credits: 2,        // twice the chance of dropping credits
  regrow: 0.06,      // walker: share of max health healed per second, once unhurt for `regrowAfter` seconds
  regrowAfter: 2,
  pounceRange: 9,    // runner: lunges from this close
  pounceEvery: 3.5,
  pounceTime: 0.7,
  pounceSpeed: 2.6,  // speed multiplier while lunging
  brood: 2,          // brute: walkers released on death
});

/**
 * Chance that a walker, runner or brute arrives ranked up. `far` is how far out the spawn is: 0 at the
 * landing pad, 1 at the reachable spot farthest from it. Late in a run up to 1 in 5; in the far reaches up to 2 in 5.
 */
export function rankChance(time, far = 0) {
  const late = Math.min(1, Math.max(0, (time - 150) / 450)) * 0.2;
  const outer = Math.min(1, Math.max(0, (far - 0.55) / 0.35)) * 0.4;
  return Math.max(late, outer);
}

/** Every enemy and boss has this many times the health its numbers here say (structures do not). */
export const ENEMY_HEALTH = 2;

/**
 * Weapon damage multiplier from the player's level: +25% a level up to level 5, so levelling is what makes
 * walkers pop. It stops at x2, matching ENEMY_HEALTH.
 */
export const levelPower = (level) => 1 + 0.25 * Math.min(level - 1, 4);

// Enemies do not grow over a run: a walker at 10 minutes is the walker of the first second. Runs get harder
// through how many come and what kinds (spawnRate, maxAmbient, pickEnemyType), and planets through threat.
export function hpScale(threat = 1, calm = 1) {
  return ENEMY_HEALTH * (1 + (threat - 1) * 0.5) * calmToughness(calm);
}

export function damageScale(threat = 1, calm = 1) {
  return (1 + (threat - 1) * 0.4) * calmToughness(calm);
}

/** Dangerous planets have quicker enemies. */
export const speedScale = (threat = 1) => 1 + (threat - 1) * 0.05;

/** Picks an enemy type index; `roll` is in [0, 1). */
export function pickEnemyType(time, threat, roll) {
  const t = time * threat; // dangerous planets unlock variants sooner
  // Enemies do not grow, so a long run gets harder by sending more brutes.
  const brute = t < BRUTE_UNLOCK ? 0 : Math.min(0.45, 0.04 + (t - BRUTE_UNLOCK) / 1100);
  const runner = t < RUNNER_UNLOCK ? 0 : Math.min(0.32, 0.12 + (t - RUNNER_UNLOCK) / 700);
  if (roll < brute) return BRUTE;
  if (roll < brute + runner) return RUNNER;
  return WALKER;
}

export const structureHp = (type, threat = 1) => {
  const base = type === 'boss' ? BOSS.hp * ENEMY_HEALTH : type === 'tower' ? TOWER.hp : LAIR.hp;
  // Bosses grow more gently: their attacks already grow with the planet.
  return Math.round(base * (1 + (threat - 1) * (type === 'boss' ? 0.4 : 0.7)));
};

/** Ambient threat multiplier: 1 with every lair alive, 0.4 with all destroyed. */
export const threatFromLairs = (destroyed, total) => (total ? 1 - 0.6 * (destroyed / total) : 1);
