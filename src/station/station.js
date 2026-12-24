// Orbital station graphs, opening and upgrade rules, and stat modifiers. Pure.
// A crew member (one per rescued prisoner) opens a node at level 1; credits upgrade it.
import { planetById } from '../core/planets.js?v=96c8b47';
import { ABILITIES, abilityRecharge } from '../combat/abilities.js?v=96c8b47';
import { WEAPONS } from '../combat/weapons.js?v=96c8b47';

export const DOCK_ID = 'dock';
export const ABILITY_ID = 'ability';   // the room that gives the planet's special ability
const ABILITY_AT = Object.freeze([0.4, -0.5]); // beside the dock on every station
export const MAX_NODE_LEVEL = 3;
// Price of each level, as a multiple of the component's base cost. Level 1 takes crew, not credits.
const LEVEL_COST = Object.freeze([0, 1.6, 2.4]);
export const PRICE_SCALE = 1.25; // applied to every price

const WEAPON_NAMES = Object.freeze({
  blaster: 'Blaster', laser: 'Laser', orbital: 'Orbital', bombard: 'Meteor Magnet',
  forcefield: 'Forcefield', cryo: 'Cryo', missile: 'Missile',
  drones: 'Drone', // power_drones: every drone
});
const nameOf = (id) => WEAPON_NAMES[id] ?? WEAPONS[id]?.name ?? id;

// `at` is [across, outward] on the station plan: the dock is at outward 0 and the ship sits below it.
// Two nodes must be at least 1 apart on one of the axes, and no link may cross a third node.
const node = (id, name, at, cost, effects, desc) => ({ id, name, at, cost, desc, ...effects });
const dock = (at) => node(DOCK_ID, 'Docking Port', at, 0, {}, 'Your ship is clamped here. The station is rebuilt outward from it.');

const DEFINITIONS = {
  // A long spine with fins, like a gun barrel.
  'pale-reach': {
    name: 'Lance Array',
    nodes: [
      dock([1.5, 0]),
      node('emitter', 'Beam Emitter', [1.5, 1], 90, { add: { start_laser: 1 } }, 'Mounts a laser on your suit before each drop.'),
      node('hull', 'Hull Frame', [0.5, 2], 140, { add: { maxHp: 25, armor: 1 } }, 'Braces the port fin and your armour.'),
      node('lens', 'Focus Lens', [1.5, 2], 180, { mul: { power_laser: 1.2 } }, 'Ground crystal tightens every beam.'),
      node('tractor', 'Tractor Dish', [2.5, 2], 120, { add: { pickupRadius: 2 } }, 'Pulls loose gems in from further away.'),
      node('medbay', 'Med Bay', [0, 3], 240, { add: { regen: 0.6 } }, 'Nanite drips patch you up on the move.'),
      node('capacitor', 'Capacitor Bank', [1.5, 3], 280, { mul: { cooldown: 0.92 } }, 'Stored charge cycles weapons faster.'),
      node('salvage', 'Salvage Arm', [3, 3], 220, { add: { creditGain: 0.2 } }, 'Strips more value from every wreck.'),
      node('deflector', 'Deflector Coil', [0, 4], 420, { add: { maxBarrier: 40, barrierRegen: 2, maxShields: 1 } }, 'Wraps you in a recharging shield.'),
      node('prism', 'Prism Foundry', [1.5, 4], 510, { add: { start_laser: 1 }, mul: { power_laser: 1.15 } }, 'Cuts flawless prisms for a stronger starting laser.'),
      node('hangar', 'Drone Hangar', [2.5, 4], 480, { add: { start_hellion: 1 } }, 'A Hellion fighter drone launches with you.'),
      node('sunlance', 'Sunlance Core', [1.5, 5], 900, { add: { projectiles: 1 }, mul: { power_laser: 1.25 } }, 'The spine fires whole again: every weapon splits.'),
      node('mast', 'Targeting Mast', [3, 5], 570, { add: { luck: 0.15 } }, 'Long range scans turn up rarer upgrades.'),
      node('relay', 'Relay Cannon', [0, 1], 240, { add: { towerGun: 14 } }, 'Arms rebuilt towers: they shoot enemies within reach.'),
      node('tanks', 'Air Tanks', [2.75, 1], 130, { add: { oxygen: 45 } }, 'Bigger tanks keep you out on the surface for longer.'),
    ],
    links: [
      ['dock', 'emitter'], ['emitter', 'hull'], ['emitter', 'lens'], ['emitter', 'tractor'],
      ['hull', 'medbay'], ['lens', 'capacitor'], ['tractor', 'salvage'],
      ['medbay', 'deflector'], ['capacitor', 'deflector'], ['capacitor', 'prism'], ['capacitor', 'hangar'],
      ['salvage', 'hangar'], ['prism', 'sunlance'], ['hangar', 'mast'], ['hull', 'relay'], ['emitter', 'tanks'],
    ],
  },
  // Two arcs closing into a shield ring around a reactor spoke.
  'cinder-maw': {
    name: 'Bulwark Ring',
    nodes: [
      dock([1.5, 0]),
      node('ward', 'Ward Projector', [1.5, 1], 120, { add: { start_forcefield: 1 } }, 'Surrounds you with a burning forcefield from the start.'),
      node('slag', 'Slag Plating', [0.5, 1.5], 180, { add: { maxHp: 30, armor: 1 } }, 'Cooled lava rock bolted over the hull.'),
      node('coolant', 'Coolant Loop', [2.5, 1.5], 200, { add: { regen: 0.7 } }, 'Keeps your suit and body from cooking.'),
      node('reactor', 'Core Reactor', [1.5, 2.5], 270, { mul: { might: 1.12 } }, 'Restarts the central spoke to feed all weapons.'),
      node('barrier', 'Barrier Coil', [0, 2.75], 330, { add: { maxBarrier: 40 } }, 'First coil of the ring: a personal shield.'),
      node('cargo', 'Cargo Forge', [3, 2.75], 320, { add: { creditGain: 0.25 } }, 'Smelts scrap into tradable ingots.'),
      node('thruster', 'Thrust Nozzle', [1.5, 3.75], 390, { add: { dodge: 0.04 }, mul: { moveSpeed: 1.1 } }, 'Suit jets tuned for ash storms.'),
      node('resonance', 'Resonance Arc', [0, 4], 540, { mul: { power_forcefield: 1.3 } }, 'Harmonics make the forcefield hit much harder.'),
      node('mortar', 'Mortar Deck', [3, 4], 570, { add: { start_bombard: 1 } }, 'Orbital mortars shell the ground around you.'),
      node('aegis', 'Aegis Vault', [0.5, 5.25], 780, { add: { maxBarrier: 60, barrierRegen: 4, maxShields: 1 } }, 'A deep shield reserve that refills quickly.'),
      node('siphon', 'Magma Siphon', [2.5, 5.25], 690, { add: { pickupRadius: 3, regen: 0.8 } }, 'Draws heat and loose gems back to you.'),
      node('citadel', 'Citadel Core', [1.5, 5.5], 1200, { add: { start_forcefield: 1 }, mul: { power_forcefield: 1.25, cooldown: 0.9 } }, 'Closes the ring and brings the Bulwark to full strength.'),
      node('beacon', 'Hearth Beacon', [3, 0.4], 270, { add: { towerHeal: 3, towerMight: 0.12 } }, 'Rebuilt towers heal you and stoke your weapons while you stand near.'),
      node('spores', 'Spore Lure', [0, 0.4], 180, { add: { airDrop: 6 } }, 'Draws out bloated gas carriers. Burst them and collect their air.'),
    ],
    links: [
      ['dock', 'ward'], ['ward', 'slag'], ['ward', 'coolant'], ['ward', 'reactor'],
      ['slag', 'barrier'], ['coolant', 'cargo'], ['reactor', 'thruster'],
      ['barrier', 'resonance'], ['cargo', 'mortar'], ['resonance', 'aegis'], ['mortar', 'siphon'],
      ['aegis', 'citadel'], ['siphon', 'citadel'], ['coolant', 'beacon'], ['ward', 'spores'],
    ],
  },
  // Six arms branching from a central crystal.
  'glass-hollow': {
    name: 'Snowflake Spire',
    nodes: [
      dock([1.5, 0]),
      node('injector', 'Frost Injector', [1.5, 1], 150, { add: { start_cryo: 1 } }, 'Loads cryo shells before each drop.'),
      node('heart', 'Crystal Heart', [1.5, 2.25], 270, { add: { maxHp: 20, armor: 1 }, mul: { might: 1.08 } }, 'The hub that every arm grows from.'),
      node('icehull', 'Ice Hull', [0.5, 1.75], 360, { add: { maxHp: 40, armor: 1 } }, 'Layered ice armour, harder than steel.'),
      node('fins', 'Glide Fins', [2.5, 1.75], 330, { add: { dodge: 0.04 }, mul: { moveSpeed: 1.1 } }, 'Skate across the hollows.'),
      node('rime', 'Rime Screen', [0.5, 3.25], 420, { add: { maxBarrier: 45 } }, 'A frozen mist that soaks up hits.'),
      node('chill', 'Deep Chill', [1.5, 3.5], 540, { mul: { power_cryo: 1.3 } }, 'Colder shells that bite far harder.'),
      node('facet', 'Lucky Facet', [2.5, 3.25], 400, { add: { luck: 0.15 } }, 'Refracted signals reveal rarer upgrades.'),
      node('thaw', 'Thaw Vats', [0, 0.5], 630, { add: { regen: 1 } }, 'Revives frozen tissue as fast as it is lost.'),
      node('magnet', 'Shard Magnet', [3, 0.5], 570, { add: { pickupRadius: 3, creditGain: 0.25 } }, 'Gathers gems and valuable shards.'),
      node('glacier', 'Glacier Wall', [0, 4.25], 810, { add: { maxBarrier: 60, barrierRegen: 4, maxShields: 1 } }, 'A thick, fast healing shield.'),
      node('zero', 'Zero Chamber', [1.5, 4.75], 1280, { add: { start_cryo: 1, projectiles: 1 }, mul: { power_cryo: 1.2 } }, 'Absolute zero: stronger cryo and an extra shot everywhere.'),
      node('halo', 'Halo Lattice', [3, 4.25], 900, { add: { start_orbital: 1 } }, 'Orbiting ice blades circle you from the start.'),
      node('sentry', 'Frost Sentry', [0.5, 5.4], 480, { add: { towerGun: 8, towerChill: 0.3, towerMight: 0.06 } }, 'Rebuilt towers fire chilling shards and sharpen your aim nearby.'),
      node('aerator', 'Air Spire', [4, 1], 220, { add: { towerAir: 1.5 } }, 'Rebuilt towers refill your tanks while you stand in their ring.'),
    ],
    links: [
      ['dock', 'injector'], ['injector', 'heart'],
      ['heart', 'icehull'], ['heart', 'fins'], ['heart', 'rime'], ['heart', 'chill'], ['heart', 'facet'],
      ['icehull', 'thaw'], ['fins', 'magnet'], ['rime', 'glacier'], ['chill', 'zero'], ['facet', 'halo'], ['rime', 'sentry'], ['injector', 'aerator'],
    ],
  },
  // A factory frame: two gantries either side of a drive shaft.
  'iron-works': {
    name: 'Gear Works',
    nodes: [
      dock([1.5, 0]),
      node('bay', 'Drone Bay', [1.5, 1], 220, { add: { start_hellion: 1 } }, 'Assembles a Hellion fighter drone before each drop.'),
      node('rebreather', 'Rebreather', [0.5, 1.5], 300, { add: { stillAir: 1.2 } }, 'Scrubs your air whenever you stop moving, even while a belt carries you.'),
      node('rivets', 'Rivet Armor', [2.5, 1.5], 360, { add: { maxHp: 35, armor: 1 } }, 'Heavy plate, riveted straight onto the suit.'),
      node('gears', 'Gear Train', [1.5, 2.5], 470, { mul: { cooldown: 0.93 } }, 'Drives every weapon a little faster.'),
      node('welder', 'Arc Welder', [0, 2.75], 500, { add: { regen: 0.9 } }, 'Patches suit and skin as you go.'),
      node('crane', 'Mag Crane', [3, 2.75], 550, { add: { pickupRadius: 3, creditGain: 0.25 } }, 'Hauls in gems and salvage.'),
      node('turbine', 'Turbine', [1.5, 3.75], 620, { add: { dodge: 0.04 }, mul: { moveSpeed: 1.1 } }, 'Boot motors that outrun the belts.'),
      node('servo', 'Servo Forge', [0, 4], 650, { mul: { power_hellion: 1.25 } }, 'Tighter servos make the Hellion hit much harder.'),
      node('buffer', 'Spark Buffer', [3, 4], 580, { add: { maxBarrier: 50 } }, 'Capacitor plates that soak up hits.'),
      node('rack', 'Rocket Rack', [0.5, 5.25], 1060, { add: { start_missile: 1 } }, 'A hunter missile launcher, ready at each drop.'),
      node('dynamo', 'Dynamo', [2.5, 5.25], 1080, { add: { maxBarrier: 60, barrierRegen: 4, maxShields: 1 } }, 'A deep shield that spins back up quickly.'),
      node('overseer', 'Overseer', [1.5, 5.5], 1700, { add: { start_hellion: 1, projectiles: 1 }, mul: { power_drones: 1.2 } }, 'The whole line runs: more drones and an extra shot everywhere.'),
      node('gantry', 'Gantry Guns', [0, 0.4], 430, { add: { towerGun: 18 } }, 'Bolts autocannons onto rebuilt towers.'),
    ],
    links: [
      ['dock', 'bay'], ['bay', 'rebreather'], ['bay', 'rivets'], ['bay', 'gears'],
      ['rebreather', 'welder'], ['rivets', 'crane'], ['gears', 'turbine'],
      ['welder', 'servo'], ['crane', 'buffer'], ['servo', 'rack'], ['buffer', 'dynamo'], ['turbine', 'overseer'],
      ['rebreather', 'gantry'],
    ],
  },
};

/** Every station has one: until it is open, the planet's ability cannot be used. */
function abilityRoom(planetId, abilityId) {
  const label = ABILITIES[abilityId].name;
  const threat = planetById(planetId).id === planetId ? planetById(planetId).threat : null;
  return (cost) => node(ABILITY_ID, label, [...ABILITY_AT], cost ?? Math.round((threat ?? 1) * 15) * 10,
    { add: { ability: 1 } }, `Fits your suit with ${label}. Upgrades make it recharge sooner.`);
}

function build(planetId, definition, abilityId, abilityCost) {
  const { name } = definition;
  const nodes = [...definition.nodes, abilityRoom(planetId, abilityId)(abilityCost)];
  const links = [...definition.links, [DOCK_ID, ABILITY_ID]];
  const byId = new Map(nodes.map((n) => [n.id, { ...n, add: n.add ?? {}, mul: n.mul ?? {}, links: [] }]));
  for (const [a, b] of links) {
    byId.get(a).links.push(b);
    byId.get(b).links.push(a);
  }
  for (const n of byId.values()) {
    for (const part of [n.links, n.at, n.add, n.mul, n]) Object.freeze(part);
  }
  return Object.freeze({
    planetId,
    name,
    focus: planetById(planetId).focus,
    nodes: Object.freeze([...byId.values()]),
    node: (id) => byId.get(id),
  });
}

const STATIONS = new Map(Object.entries(DEFINITIONS).map(([id, def]) => [id, build(id, def, planetById(id).ability)]));

/** A planet's own station: `{name, nodes, links}` without the dock, which is added here. */
export function registerStation(planetId, { name, nodes, links }, abilityId, threat) {
  if (STATIONS.has(planetId)) return;
  STATIONS.set(planetId, build(planetId, {
    name,
    nodes: [dock([1.5, 0]), ...nodes.map(({ id, name: label, at, cost, desc, add, mul }) =>
      node(id, label, [...at], cost, { ...(add && { add: { ...add } }), ...(mul && { mul: { ...mul } }) }, desc))],
    links,
  }, abilityId, Math.round(threat * 15) * 10));
}

export function getStation(planetId) {
  const station = STATIONS.get(planetId);
  if (!station) throw new Error(`No station for planet: ${planetId}`);
  return station;
}

/**
 * Ids that count as repaired (level 1 or more): the dock plus every saved repair connected to it.
 * Unknown or orphaned ids (a damaged save) are ignored.
 */
export function repairedNodes(planetId, planetState) {
  const station = getStation(planetId);
  const done = new Set([DOCK_ID]);
  for (const id of done) { // a Set iterates over entries added during the loop
    for (const next of station.node(id).links) {
      if (savedLevel(planetState, next) > 0) done.add(next);
    }
  }
  return done;
}

const savedLevel = (planetState, id) => {
  const level = planetState?.station?.repaired?.[id];
  return Number.isInteger(level) && level > 0 ? Math.min(MAX_NODE_LEVEL, level) : 0;
};

/** Current level of a node: 0 while broken or cut off. The dock is always 1. */
export function nodeLevel(planetId, planetState, nodeId, done = repairedNodes(planetId, planetState)) {
  if (nodeId === DOCK_ID) return 1;
  return done.has(nodeId) ? savedLevel(planetState, nodeId) : 0;
}

/** Credit price of the next level of a node at `level` (0 to open it), or null when there is none. */
export function nextCost(node, level) {
  if (node.id === DOCK_ID || level >= MAX_NODE_LEVEL) return null;
  return Math.round((node.cost * PRICE_SCALE * LEVEL_COST[level]) / 10) * 10;
}

/** 'repaired', 'available' (links to a repaired node) or 'locked'. */
export function nodeStatus(planetId, planetState, nodeId, done = repairedNodes(planetId, planetState)) {
  if (done.has(nodeId)) return 'repaired';
  const target = getStation(planetId).node(nodeId);
  return target?.links.some((id) => done.has(id)) ? 'available' : 'locked';
}

/** Repaired components, upgrade levels bought beyond the first, and totals, not counting the dock. */
export function stationProgress(planetId, planetState) {
  const station = getStation(planetId);
  const done = repairedNodes(planetId, planetState);
  let levels = 0;
  for (const id of done) if (id !== DOCK_ID) levels += savedLevel(planetState, id);
  const total = station.nodes.length - 1;
  return { repaired: done.size - 1, total, levels, maxLevels: total * MAX_NODE_LEVEL };
}

/** How many nodes can be open: one per rescued prisoner. */
export function crewTotal(planetState) {
  return Object.values(planetState?.prisoners ?? {}).filter((v) => v === true).length;
}

/** Crew members still waiting for a node. */
export function freeCrew(planetId, planetState, done = repairedNodes(planetId, planetState)) {
  return Math.max(0, crewTotal(planetState) - (done.size - 1));
}

/**
 * Opens a node with a free crew member, or buys the next upgrade of an open one.
 * `reason` is 'unknown', 'maxed', 'locked', 'crew' or 'credits' on failure.
 */
export function improveNode(save, planetId, nodeId) {
  const target = getStation(planetId).node(nodeId);
  if (!target) return { ok: false, reason: 'unknown' };
  const state = save.getPlanet(planetId);
  if (nodeStatus(planetId, state, nodeId) === 'locked') return { ok: false, reason: 'locked' };
  const level = nodeLevel(planetId, state, nodeId);
  const cost = nextCost(target, level);
  if (cost === null) return { ok: false, reason: 'maxed' };
  if (!level && !freeCrew(planetId, state)) return { ok: false, reason: 'crew' };
  // Mark first: spend() commits, so credits and level are stored together.
  state.station.repaired[nodeId] = level + 1;
  if (!save.spend(cost)) {
    if (level) state.station.repaired[nodeId] = level;
    else delete state.station.repaired[nodeId];
    return { ok: false, reason: 'credits' };
  }
  return { ok: true, level: level + 1 };
}

// Capstones: a fully upgraded node has a small bonus that a signal tower can send to every OTHER planet, one
// node for each tower rebuilt on the node's own planet.
// It is CAPSTONE_SHARE of the node's per-level effect, derived from the definition, so every station has them.
export const CAPSTONE_SHARE = 0.3;      // 30%: inside the 25-33% band at two significant figures
const OLD_CAPSTONE_COST = 1.75;         // capstones were once sold, for this many times the level-3 upgrade
export const CAPSTONE_COOLDOWN = 0.95;  // a starting weapon's capstone: 5% shorter cooldown for that weapon
export const ABILITY_CAPSTONE = 0.95;   // an ability room's capstone: 5% shorter ability recharge
export const OXYGEN_CAPSTONE = 5;       // an air room's capstone: 5 more seconds of air, not a share of the room
// Whole-number stats (rounded or floored where used): a 30% share would do nothing, or stack into a whole one.
const WHOLE_STATS = new Set(['projectiles', 'maxShields']);
const share = (v) => Number((v * CAPSTONE_SHARE).toPrecision(2));

/** The capstone's `{add, mul}`, or null for the dock. Never gives a starting weapon or a whole stat. */
export function capstoneOf(n) {
  if (!n || n.id === DOCK_ID) return null;
  const result = { add: {}, mul: {} };
  for (const [key, value] of Object.entries(n.add ?? {})) {
    const [kind, weapon] = key.split('_');
    if (key === 'ability') result.mul.abilityCooldown = ABILITY_CAPSTONE;
    else if (kind === 'start') result.mul[`cooldown_${weapon}`] = CAPSTONE_COOLDOWN;
    else if (key === 'oxygen') result.add.oxygen = OXYGEN_CAPSTONE;
    else if (!WHOLE_STATS.has(key)) result.add[key] = share(value);
  }
  for (const [key, value] of Object.entries(n.mul ?? {})) result.mul[key] = 1 + share(value - 1);
  // A node of whole stats only still gets something small.
  if (!Object.keys(result.add).length && !Object.keys(result.mul).length) result.mul.might = 1.03;
  return result;
}

/** How many nodes a planet can transmit: one for each signal tower rebuilt there. */
export const signalSlots = (planetState) => Object.values(planetState?.rebuilt ?? {}).filter((v) => v === true).length;

/** Nodes of a planet being transmitted: fully upgraded, and no more than its towers can carry. */
export function transmitting(planetId, planetState) {
  const station = STATIONS.get(planetId);
  const chosen = Object.keys(planetState?.station?.signals ?? {});
  if (!station || !chosen.length) return [];
  const done = repairedNodes(planetId, planetState);
  return chosen
    .filter((id) => id !== DOCK_ID && station.node(id) && planetState.station.signals[id] === true
      && nodeLevel(planetId, planetState, id, done) >= MAX_NODE_LEVEL)
    .slice(0, signalSlots(planetState))
    .map((id) => station.node(id));
}

export const isTransmitting = (planetId, planetState, nodeId) => transmitting(planetId, planetState).some((n) => n.id === nodeId);

/**
 * Starts or stops transmitting a node, for free. `{ok: true, on}`, or `reason`: 'unknown', 'level' (not fully
 * upgraded) or 'towers' (every signal tower is taken, or none is rebuilt).
 */
export function toggleSignal(save, planetId, nodeId) {
  if (!getStation(planetId).node(nodeId) || nodeId === DOCK_ID) return { ok: false, reason: 'unknown' };
  const state = save.getPlanet(planetId);
  const active = transmitting(planetId, state).map((n) => n.id);
  const on = !active.includes(nodeId);
  if (on && nodeLevel(planetId, state, nodeId) < MAX_NODE_LEVEL) return { ok: false, reason: 'level' };
  if (on && active.length >= signalSlots(state)) return { ok: false, reason: 'towers' };
  const next = on ? [...active, nodeId] : active.filter((id) => id !== nodeId);
  if (next.length) state.station.signals = Object.fromEntries(next.map((id) => [id, true]));
  else delete state.station.signals;
  save.commit();
  return { ok: true, on };
}

/** Everything received on `herePlanetId`, as `[{planetId, node}]`, from `[planetId, planetState]` pairs. */
export function receivedSignals(planetStates, herePlanetId) {
  return planetStates.filter(([planetId]) => planetId !== herePlanetId)
    .flatMap(([planetId, state]) => transmitting(planetId, state).map((n) => ({ planetId, node: n })));
}

/** `{add, mul}` of every signal other planets send to `herePlanetId`. */
export function getSignalMods(planetStates, herePlanetId) {
  const result = { add: {}, mul: {} };
  for (const { node: n } of receivedSignals(planetStates, herePlanetId)) {
    const { add, mul } = capstoneOf(n);
    for (const [key, value] of Object.entries(add)) result.add[key] = Math.round(((result.add[key] ?? 0) + value) * 1000) / 1000;
    for (const [key, value] of Object.entries(mul)) result.mul[key] = (result.mul[key] ?? 1) * value;
  }
  return result;
}

/** Pays back capstones bought before signal towers carried them. Returns the credits returned. */
export function refundCapstones(save) {
  let total = 0;
  for (const [planetId, state] of save.planetStates()) {
    for (const id of Object.keys(state.station.capstones ?? {})) {
      const n = STATIONS.get(planetId)?.node(id);
      if (n && id !== DOCK_ID) total += Math.round((nextCost(n, MAX_NODE_LEVEL - 1) * OLD_CAPSTONE_COST) / 10) * 10;
    }
    delete state.station.capstones;
  }
  save.addCredits(total);
  return total;
}

/** Credits for reaching the ship at player level `level`: 1 + 2 + ... + level. */
export const shipReturnGold = (level) => {
  const l = Math.max(0, Math.floor(Number(level) || 0));
  return (l * (l + 1)) / 2;
};

/** A node's effects at a level: bonuses stack per level, but an extra projectile is given only once. */
export function effectsAt({ add = {}, mul = {} }, level) {
  const result = { add: {}, mul: {} };
  if (level <= 0) return result;
  const tidy = (v) => Math.round(v * 1000) / 1000;
  // An extra projectile or a starting weapon is given once, not once per node level: otherwise a
  // node's three levels would hand you a level-4 weapon before the run even starts.
  const once = (key) => key === 'projectiles' || key.startsWith('start_');
  for (const [key, value] of Object.entries(add)) result.add[key] = once(key) ? value : tidy(value * level);
  for (const [key, value] of Object.entries(mul)) result.mul[key] = tidy(1 + (value - 1) * level);
  return result;
}

/** `{add, mul}` for one planet's station, in the shape computeStats expects. */
export function getStationMods(planetId, planetState) {
  const station = getStation(planetId);
  const result = { add: {}, mul: {} };
  const done = repairedNodes(planetId, planetState);
  for (const id of done) {
    const { add, mul } = effectsAt(station.node(id), nodeLevel(planetId, planetState, id, done));
    for (const [key, value] of Object.entries(add)) result.add[key] = (result.add[key] ?? 0) + value;
    for (const [key, value] of Object.entries(mul)) result.mul[key] = (result.mul[key] ?? 1) * value;
  }
  return result;
}

// Small capstone shares keep one decimal (4.5%); larger ones are whole percents.
const percent = (ratio) => {
  const p = ratio * 100;
  return `${Math.abs(p) < 10 ? Math.round(p * 10) / 10 : Math.round(p)}%`;
};

const ADD_TEXT = {
  ability: (v) => (v === 1 ? 'Unlocks the planet ability'
    : `Ability recharges ${percent(1 - abilityRecharge(v))} sooner`),
  maxHp: (v) => `+${v} max HP`,
  regen: (v) => `+${v} HP per second`,
  maxBarrier: (v) => `+${v} barrier`,
  barrierRegen: (v) => `+${v} barrier recharge per second`,
  armor: (v) => `+${v} armor (each hit does that much less)`,
  maxShields: (v) => `+${v} shield${v > 1 ? 's' : ''} (each blocks one hit, back in 10s)`,
  dodge: (v) => `+${percent(v)} chance to dodge`,
  pickupRadius: (v) => `+${v} pickup radius`,
  projectiles: (v) => `+${v} projectile for every weapon`,
  luck: (v) => `+${percent(v)} luck (rarer upgrades)`,
  creditGain: (v) => `+${percent(v)} credits earned`,
  towerGun: (v) => `Rebuilt towers shoot for ${v} damage`,
  towerChill: (v) => `Tower shots slow by ${percent(v)}`,
  towerHeal: (v) => `+${v} HP per second near rebuilt towers`,
  towerMight: (v) => `+${percent(v)} damage near rebuilt towers`,
  oxygen: (v) => `+${v} seconds of oxygen per run`,
  airDrop: (v) => `Gas carriers appear, each holding ${v}s of oxygen`,
  towerAir: (v) => `Rebuilt towers restore ${v}s of oxygen per second nearby`,
  stillAir: (v) => `Standing still restores ${v}s of oxygen per second`,
};

const MUL_TEXT = {
  might: (v) => `+${percent(v - 1)} damage, all weapons`,
  cooldown: (v) => `${percent(1 - v)} shorter weapon cooldowns`,
  moveSpeed: (v) => `+${percent(v - 1)} move speed`,
  abilityCooldown: (v) => `Planet abilities recharge ${percent(1 - v)} sooner`,
};

/** One readable line per effect of a node. */
export function describeEffects({ add = {}, mul = {} }) {
  const lines = [];
  for (const [key, value] of Object.entries(add)) {
    const [kind, weapon] = key.split('_');
    if (kind === 'start') lines.push(`Runs start with ${nameOf(weapon)}: +${value} level${value > 1 ? 's' : ''}`);
    else lines.push(ADD_TEXT[key]?.(value) ?? `+${value} ${key}`);
  }
  for (const [key, value] of Object.entries(mul)) {
    const [kind, weapon] = key.split('_');
    if (kind === 'power') lines.push(`+${percent(value - 1)} ${nameOf(weapon)} damage`);
    else if (kind === 'cooldown' && weapon) lines.push(`${percent(1 - value)} shorter ${nameOf(weapon)} cooldown`);
    else lines.push(MUL_TEXT[key]?.(value) ?? `x${value} ${key}`);
  }
  return lines;
}

export const weaponName = nameOf;
