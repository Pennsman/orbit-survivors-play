import { NEW_IDS } from '../combat/catalog.js?v=e2234b1';

export const CELL_SIZE = 4;              // world units per terrain cell
export const MAP_CELLS = 240;            // maps are MAP_CELLS x MAP_CELLS cells (960 x 960 units)
export const MAP_LAYOUT = 4;             // raise when maps change shape: saved fog and cage spots are dropped
export const VIEW_RADIUS = 110;          // nothing is drawn further than this from the player
export const PAD_RADIUS = 5;             // walk onto the landing pad to end the run at the station
export const PLAYER_RADIUS = 0.8;
export const STRUCTURE_RADIUS = Object.freeze({ lair: 3.5, tower: 2.5, boss: 3.2, prison: 2.4 });
export const REVEAL_RADIUS = 45;         // minimap fog cleared around the player
export const TOWER_REVEAL_RADIUS = 130;  // sight given by a rebuilt tower
export const TOWER_AURA_RADIUS = 22;     // station tower buffs apply this close to a rebuilt tower
export const REBUILD_RADIUS = 10;        // how close to a ruined tower the rebuild offer appears

export const WEAPON_IDS = Object.freeze([
  'blaster', 'laser', 'orbital', 'bombard', 'forcefield', 'cryo', 'missile',
  // One from each planet, in travel order (see weapons.js).
  'dice', 'flamer', 'chakram', 'rivet', 'leech', 'repulsor', 'mine', 'arc', 'venom', 'rail', 'saw', 'sunbeam',
  // The expansion: weapons and drones offered once their planet can be reached (see catalog.js).
  ...NEW_IDS,
]);
export const MAX_WEAPONS = 5;            // weapons that can be carried at once

export const MAX_PRISONERS = 15;         // the most any planet holds (see planets.js)
export const HAZARD_RADIUS = 12;         // size of a hazard field
export const MAX_SHIELDS = 5;            // most shield charges that can be held
export const DODGE_CAP = 0.6;
export const BELT_SPEED = 3.2;           // conveyor belts carry whatever stands on them

export const BASE_STATS = Object.freeze({
  maxHp: 100,
  regen: 0,            // hp per second
  ability: 0,          // level of the planet ability (0 = not unlocked)
  armor: 0,            // every hit does this much less damage
  dodge: 0,            // chance a hit misses outright (capped at DODGE_CAP)
  maxShields: 0,       // shield charges: each blocks one whole hit, and returns after a while
  maxBarrier: 0,       // the barrier absorbs damage before hp
  barrierRegen: 6,     // barrier per second, once unhurt for a long stretch
  moveSpeed: 7,        // units per second
  pickupRadius: 5,     // gems inside this fly to the player
  might: 1,            // damage multiplier for every weapon
  cooldown: 1,         // weapon cooldown multiplier (lower is faster)
  abilityCooldown: 1,  // planet ability recharge multiplier (station capstones lower it)
  projectiles: 0,      // extra projectiles / beams / orbs / drones
  luck: 0,             // shifts upgrade rolls toward higher rarity (0..~1)
  creditGain: 1,       // multiplier on credits earned
  // Character traits (player/traits.js).
  xpGain: 1,           // multiplier on gem xp
  missingHpXp: 0,      // extra gem xp per point of missing hp
  cardXp: 0,           // share of the next level paid by picking a card that is not a weapon
  // What rebuilt towers do (station components raise these).
  towerGun: 0,         // damage per shot fired at nearby enemies (0 = unarmed)
  towerChill: 0,       // slow applied by tower shots (0..1)
  towerHeal: 0,        // hp per second while inside the tower aura
  towerMight: 0,       // extra weapon damage fraction while inside the tower aura
  // Air. A run ends when it is used up.
  oxygen: 90,          // seconds per run
  airDrop: 0,          // seconds in each gas carrier's air sac (0 = no carriers appear)
  towerAir: 0,         // seconds restored per second inside a rebuilt tower's aura
  stillAir: 0,         // seconds restored per second while standing still
  // Per weapon: damage multiplier, cooldown multiplier, and the level it starts a run at (0 = not equipped).
  ...Object.fromEntries(WEAPON_IDS.map((id) => [`power_${id}`, 1])),
  power_drones: 1,     // damage multiplier for every drone (station drone bays)
  ...Object.fromEntries(WEAPON_IDS.map((id) => [`cooldown_${id}`, 1])),
  ...Object.fromEntries(WEAPON_IDS.map((id) => [`start_${id}`, 0])),
});
