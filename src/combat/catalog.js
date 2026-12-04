// The weapon catalogue beyond the first twenty: numbers for the new weapons and drones, the element and
// type of every weapon, and the two evolutions each one offers at EVO_LEVEL. Pure: no imports from the game.
// Design source: the pitch board (docs/pitches.html). See expansion.js for how they behave.

export const EVO_LEVEL = 4;

// How many of the level thresholds have been reached.
const steps = (level, ...at) => at.reduce((n, l) => n + (level >= l ? 1 : 0), 0);

export const ELEMENTS = Object.freeze(['Astra', 'Void', 'Bio', 'Primal', 'Tech', 'Paranormal']);
export const TYPES = Object.freeze(['Projectile', 'Beam', 'Explosive', 'Satellite', 'Trap', 'Aura']);

/** New weapons: `unlock` is the planet that has to be reachable before it is offered. */
export const NEW_WEAPONS = Object.freeze({
  nova: {
    name: 'Nova Charge', color: '#fff3b0', unlock: 'pale-reach', unit: 'star',
    desc: 'Lobs a tiny star at the densest crowd; it swells, then goes nova',
    at: (l, extra) => ({ damage: 30 + 8 * (l - 1), interval: 2.8 - 0.1 * (l - 1), count: 1 + steps(l, 4, 7) + extra, radius: 3.4 + 0.25 * (l - 1), range: 22 }),
  },
  sunmarks: {
    name: 'Sunmarks', color: '#ffd84a', unlock: 'cinder-maw', unit: 'glyph',
    desc: 'Glyphs of light that blaze upward for 5s, hurting enemies and healing you',
    at: (l, extra) => ({ damage: 14 + 4.5 * (l - 1), interval: 3.2 - 0.12 * (l - 1), count: 1 + steps(l, 3, 6) + extra, radius: 2.2 + 0.12 * (l - 1), life: 5, heal: 2 + 0.3 * (l - 1), range: 16 }),
  },
  corona: {
    name: 'Corona', color: '#ff9a3a', unlock: 'cinder-maw', unit: 'halo',
    desc: 'A halo of heat burns everything close; hits may flare at double size',
    at: (l, extra) => ({ damage: 4 + 1.3 * (l - 1), interval: 0.3 - 0.004 * (l - 1), count: 1, radius: 3.4 + 0.2 * (l - 1) + 0.5 * extra, flare: 0.01 }),
  },
  nullray: {
    name: 'Null Ray', color: '#9a5cff', unlock: 'tidal-shelf', unit: 'ray',
    desc: 'A black beam locks onto one enemy; damage ramps up the longer it holds',
    at: (l, extra) => ({ damage: 10 + 4 * (l - 1), interval: 0.1, count: 1 + steps(l, 5) + extra, range: 15, ramp: 3 }),
  },
  implosion: {
    name: 'Implosion Shell', color: '#b070ff', unlock: 'brood-hollow', unit: 'shell',
    desc: 'A shell that drags nearby enemies to its centre, then pops',
    at: (l, extra) => ({ damage: 36 + 9 * (l - 1), interval: 3.4 - 0.12 * (l - 1), count: 1 + steps(l, 4, 7) + extra, radius: 4 + 0.25 * (l - 1), pull: 0.9, range: 22 }),
  },
  eclipse: {
    name: 'Eclipse', color: '#7a5cff', unlock: 'storm-spire', unit: 'moon',
    desc: 'A dark moon orbits you slowly at long range, crushing what it rolls over',
    at: (l, extra) => ({ damage: 26 + 7 * (l - 1), interval: 0.6 - 0.01 * (l - 1), count: 1 + steps(l, 5) + extra, radius: 8 + 0.3 * (l - 1), size: 1.5 + 0.08 * (l - 1), spin: 0.9 }),
  },
  tetherknot: {
    name: 'Tetherknot', color: '#c86aff', unlock: 'dune-sea', unit: 'knot',
    desc: 'Drops knots behind you; an enemy that trips one is dragged back to it',
    at: (l, extra) => ({ damage: 14 + 5 * (l - 1), interval: 3.5 - 0.12 * (l - 1), count: 3 + steps(l, 4, 7) + extra, radius: 1.8, life: 10, hold: 3 }),
  },
  burrower: {
    name: 'Burrower', color: '#d8b060', unlock: 'dune-sea', unit: 'egg',
    desc: 'Buries an egg; a sand worm lunges up at whatever steps on it and dives back down nearby',
    at: (l, extra) => ({ damage: 55 + 14 * (l - 1), interval: 3 - 0.1 * (l - 1), count: 1 + steps(l, 3, 6) + extra, radius: 2 + 0.1 * (l - 1), range: 20, life: 14 }),
  },
  thornring: {
    name: 'Thorn Ring', color: '#5ad04a', unlock: 'verdant-deep', unit: 'vine',
    desc: 'Thorned vines whip around you at medium range',
    at: (l, extra) => ({ damage: 12 + 3.6 * (l - 1), interval: 0.5 - 0.01 * (l - 1), count: 3 + steps(l, 3, 5, 7) + extra, radius: 5.5 + 0.15 * (l - 1), length: 0.5 + 0.05 * (l - 1), spin: 1.6 }),
  },
  symbiote: {
    name: 'Symbiotic Cloud', color: '#b8e05a', unlock: 'verdant-deep', unit: 'cloud',
    desc: 'Infects enemies in the cloud: they hit 25% softer and hurt once they leave it',
    at: (l, extra) => ({ damage: 9 + 3 * (l - 1), interval: 0.4 - 0.005 * (l - 1), count: 1, radius: 4.6 + 0.25 * (l - 1) + 0.6 * extra, infect: 10, dampen: 0.25 }),
  },
  shardbelt: {
    name: 'Shard Belt', color: '#9ad8ff', unlock: 'glass-hollow', unit: 'shard',
    desc: 'A tight belt of rock and crystal shards orbits you fast',
    at: (l, extra) => ({ damage: 5 + 1.6 * (l - 1), interval: 0.3 - 0.006 * (l - 1), count: 6 + 2 * steps(l, 3, 5, 7) + 2 * extra, radius: 2.6 + 0.1 * (l - 1), spin: 4 }),
  },
  rotorhalo: {
    name: 'Rotor Halo', color: '#d8dde8', unlock: 'pale-reach', unit: 'blade',
    desc: 'Rotor blades spin around you at high speed, slicing anything close',
    at: (l, extra) => ({ damage: 8 + 2.6 * (l - 1), interval: 0.25 - 0.005 * (l - 1), count: 2 + steps(l, 3, 5, 7) + extra, radius: 2.8 + 0.15 * (l - 1), blade: 3.4, spin: 7 }),
  },
  laserfence: {
    name: 'Laser Fence', color: '#ff3a3a', unlock: 'iron-works', unit: 'fence',
    desc: 'Pylons with a laser between them across the swarm’s path. Hurts you and drones too',
    at: (l, extra) => ({ damage: 20 + 6 * (l - 1), interval: 3.2 - 0.12 * (l - 1), count: 1 + steps(l, 3, 6) + extra, length: 6 + 0.3 * (l - 1), life: 8, range: 14 }),
  },
  nanite: {
    name: 'Nanite Cloud', color: '#c8d0e0', unlock: 'iron-works', unit: 'swarm',
    desc: 'Nanites grind whatever is close; the more enemies inside, the harder they grind',
    at: (l, extra) => ({ damage: 3 + 1 * (l - 1), interval: 0.35 - 0.005 * (l - 1), count: 1, radius: 4 + 0.22 * (l - 1) + 0.6 * extra, scale: 0.08 }),
  },
  soultether: {
    name: 'Soul Tether', color: '#6affd8', unlock: 'tidal-shelf', unit: 'chain',
    desc: 'Ghostly chains latch onto several enemies and drain them while they stay in range',
    at: (l, extra) => ({ damage: 10 + 3.3 * (l - 1), interval: 0.25 - 0.002 * (l - 1), count: 2 + steps(l, 3, 5, 7) + extra, range: 11 + 0.3 * (l - 1) }),
  },
  deathknell: {
    name: 'Death Knell', color: '#c0b0ff', unlock: 'wreck-yard', unit: 'bell',
    desc: 'A spectral bell over the densest crowd tolls three times, each toll wider',
    at: (l, extra) => ({ damage: 22 + 6 * (l - 1), interval: 4 - 0.15 * (l - 1), count: 1 + steps(l, 5) + extra, radius: 3 + 0.2 * (l - 1), range: 22 }),
  },
  spirits: {
    name: 'Restless Spirits', color: '#e0e8ff', unlock: 'storm-spire', unit: 'spirit',
    desc: 'Ghosts circle you on wandering paths, passing through walls',
    at: (l, extra) => ({ damage: 14 + 4 * (l - 1), interval: 0.5 - 0.01 * (l - 1), count: 2 + steps(l, 3, 5, 7) + extra, radius: 5 + 0.2 * (l - 1) }),
  },
  summoning: {
    name: 'Summoning Circle', color: '#ff7ad8', unlock: 'glass-hollow', unit: 'sigil',
    desc: 'Draws a sigil in the swarm’s path; a giant spectral hand slams down on it',
    at: (l, extra) => ({ damage: 48 + 12 * (l - 1), interval: 3.2 - 0.12 * (l - 1), count: 1 + steps(l, 4, 7) + extra, radius: 3 + 0.2 * (l - 1), delay: 1.1, range: 20 }),
  },
  hauntpack: {
    name: 'Hauntpack', color: '#a890ff', unlock: 'neon-circuit', unit: 'strike',
    desc: 'A cold presence strikes random enemies near you and leaves them vulnerable',
    at: (l, extra) => ({ damage: 16 + 5 * (l - 1), interval: 0.3 - 0.008 * (l - 1), count: 1 + steps(l, 4, 7) + extra, radius: 6 + 0.25 * (l - 1), vuln: 0.2 }),
  },
});

/** Drones: carriers with their own behaviour and health; destroyed ones come back after DRONE_RESPAWN. */
export const DRONE_RESPAWN = 10;
export const NEW_DRONES = Object.freeze({
  webspinner: {
    name: 'Webspinner', color: '#ffe680', unlock: 'pale-reach', unit: 'spinner',
    desc: 'Drones drift around you with light beams strung between them',
    at: (l, extra) => ({ damage: 6 + 2 * (l - 1), interval: 0.3 - 0.005 * (l - 1), count: 2 + steps(l, 4, 7) + extra, radius: 5, hp: 30 + 6 * (l - 1) }),
  },
  hellion: {
    name: 'Hellion Guard', color: '#8a5cff', unlock: 'tidal-shelf', unit: 'guard',
    desc: 'Charges up behind you; when you or it get hit, it unloads dark matter at the attacker',
    at: (l, extra) => ({ damage: 9 + 2.5 * (l - 1), interval: 0.5 - 0.01 * (l - 1), count: 1 + steps(l, 6) + extra, charge: 0.12 + 0.01 * (l - 1), hp: 60 + 10 * (l - 1), range: 20 }),
  },
  grubgrub: {
    name: 'Grub-grub', color: '#a8e060', unlock: 'brood-hollow', unit: 'grub',
    desc: 'Grub robots crawl around you leaving slime that poisons and slows',
    at: (l, extra) => ({ damage: 8 + 2.6 * (l - 1), interval: 0.35 - 0.005 * (l - 1), count: 2 + steps(l, 4, 7) + extra, radius: 1.2 + 0.05 * (l - 1), hp: 25 + 5 * (l - 1) }),
  },
  flarelayer: {
    name: 'Flare Layer', color: '#ffb84a', unlock: 'cinder-maw', unit: 'layer',
    desc: 'Flies between you and the nearest point of interest, seeding flares that burst when stepped on',
    at: (l, extra) => ({ damage: 24 + 7 * (l - 1), interval: 0.9 - 0.03 * (l - 1), count: 1 + steps(l, 5) + extra, radius: 2.6 + 0.12 * (l - 1), hp: 30 + 6 * (l - 1), life: 10 }),
  },
  wormholer: {
    name: 'Wormholer', color: '#6a3aff', unlock: 'neon-circuit', unit: 'worm',
    desc: 'Crawls into the swarm and detonates: a hole pulls enemies in for 6s, then blasts',
    at: (l, extra) => ({ damage: 70 + 20 * (l - 1), interval: 0.5, count: 1 + steps(l, 5) + extra, radius: 5 + 0.3 * (l - 1), hp: 30 + 6 * (l - 1), hold: 6 }),
  },
  hivemind: {
    name: 'Hivemind', color: '#ffc84a', unlock: 'verdant-deep', unit: 'hive',
    desc: 'Getting hurt summons a hive; the more hurt, the more wasps circle it',
    at: (l, extra) => ({ damage: 9 + 2.7 * (l - 1), interval: 0.5 - 0.01 * (l - 1), count: 1 + steps(l, 4, 7) + extra, radius: 3 + 0.15 * (l - 1), hp: 80 + 15 * (l - 1), wasps: 4 + l }),
  },
  miner: {
    name: 'Miner mk 4', color: '#c89060', unlock: 'dune-sea', unit: 'miner',
    desc: 'A drill on tracks that digs into walls and brings back XP and gold',
    at: (l, extra) => ({ damage: 20 + 5 * (l - 1), interval: 4 - 0.15 * (l - 1), count: 1 + steps(l, 6) + extra, hp: 50 + 10 * (l - 1), xp: 3 + l, credits: 2 + l }),
  },
  lineholder: {
    name: 'Line Holder 7000', color: '#d0a070', unlock: 'storm-spire', unit: 'holder',
    desc: 'Stands guard at every lair you destroyed and shells enemies around it',
    at: (l, extra) => ({ damage: 40 + 10 * (l - 1), interval: 3.5 - 0.12 * (l - 1), count: 2 + steps(l, 3, 5, 7) + extra, radius: 3.5 + 0.2 * (l - 1), range: 22, hp: 200 + 40 * (l - 1) }),
  },
  parasite: {
    name: 'My Little Parasite', color: '#c050ff', unlock: 'brood-hollow', unit: 'parasite',
    desc: 'Takes over an enemy to fight for you at half strength, jumping to the healthiest every 5s',
    at: (l, extra) => ({ damage: 10 + 3 * (l - 1), interval: 5 - 0.1 * (l - 1), count: 1 + steps(l, 6) + extra, range: 10, efficiency: 0.5 }),
  },
  supportotron: {
    name: 'Support-o-tron', color: '#f0f8ff', unlock: 'iron-works', unit: 'bot',
    desc: 'Eats XP to heal you; below half health it raises a healing bubble',
    at: (l, extra) => ({ damage: 20 + 4 * (l - 1), interval: 1 - 0.02 * (l - 1), count: 1, radius: 4.5 + 0.2 * (l - 1) + 0.5 * extra, hp: 50 + 10 * (l - 1), meter: 15 }),
  },
  poltergeist: {
    name: 'Poltergeist', color: '#d0c0ff', unlock: 'glass-hollow', unit: 'haunting',
    desc: 'A cloaked presence hurls random objects at enemies; bigger ones hit harder',
    at: (l, extra) => ({ damage: 18 + 5 * (l - 1), interval: 1 - 0.04 * (l - 1), count: 1 + steps(l, 4, 7) + extra, range: 18, speed: 18, hp: 25 + 5 * (l - 1) }),
  },
  welder: {
    name: 'Welder', color: '#6ab8ff', unlock: 'wreck-yard', unit: 'welder',
    desc: 'Flies to the toughest enemy nearby and burns through it with a torch',
    at: (l, extra) => ({ damage: 18 + 6 * (l - 1), interval: 0.15 - 0.002 * (l - 1), count: 1 + steps(l, 5) + extra, range: 16, reach: 2.6, hp: 45 + 8 * (l - 1) }),
  },
});

export const NEW_IDS = Object.freeze([...Object.keys(NEW_WEAPONS), ...Object.keys(NEW_DRONES)]);
export const DRONE_IDS = Object.freeze(Object.keys(NEW_DRONES));

/** Element and type of every weapon (the old Drones weapon carries Tech projectiles). */
export const TAGS = Object.freeze({
  blaster: ['Astra', 'Projectile'], laser: ['Astra', 'Beam'], orbital: ['Astra', 'Satellite'], bombard: ['Primal', 'Explosive'],
  forcefield: ['Void', 'Aura'], cryo: ['Void', 'Projectile'], missile: ['Tech', 'Explosive'],
  dice: ['Paranormal', 'Projectile'], flamer: ['Astra', 'Beam'], chakram: ['Primal', 'Projectile'], rivet: ['Tech', 'Projectile'],
  leech: ['Bio', 'Beam'], repulsor: ['Primal', 'Aura'], mine: ['Primal', 'Trap'], arc: ['Primal', 'Beam'], venom: ['Bio', 'Explosive'],
  rail: ['Tech', 'Beam'], saw: ['Bio', 'Projectile'], sunbeam: ['Astra', 'Satellite'],
  nova: ['Astra', 'Explosive'], sunmarks: ['Astra', 'Trap'], corona: ['Astra', 'Aura'], nullray: ['Void', 'Beam'],
  implosion: ['Void', 'Explosive'], eclipse: ['Void', 'Satellite'], tetherknot: ['Void', 'Trap'], burrower: ['Bio', 'Trap'],
  thornring: ['Bio', 'Satellite'], symbiote: ['Bio', 'Aura'], shardbelt: ['Primal', 'Satellite'], rotorhalo: ['Tech', 'Satellite'],
  laserfence: ['Tech', 'Trap'], nanite: ['Tech', 'Aura'], soultether: ['Paranormal', 'Beam'], deathknell: ['Paranormal', 'Explosive'],
  spirits: ['Paranormal', 'Satellite'], summoning: ['Paranormal', 'Trap'], hauntpack: ['Paranormal', 'Aura'],
  webspinner: ['Astra', 'Beam'], hellion: ['Void', 'Projectile'], grubgrub: ['Bio', 'Trap'], flarelayer: ['Astra', 'Trap'],
  wormholer: ['Void', 'Explosive'], hivemind: ['Bio', 'Satellite'], miner: ['Primal', 'Satellite'], lineholder: ['Primal', 'Explosive'],
  parasite: ['Paranormal', 'Aura'], supportotron: ['Tech', 'Aura'], poltergeist: ['Paranormal', 'Projectile'], welder: ['Tech', 'Beam'],
});

/** The two evolutions of each weapon and drone: [name, what it does]. Chosen once, at EVO_LEVEL. */
export const EVOS = Object.freeze({
  blaster: [['Twin Star', 'Fires two bolts in a V, and both pierce one enemy'], ['Overcharge', 'Every fifth bolt is a charged shot: triple damage, bursting on hit']],
  laser: [['Ricochet', 'The beam bounces off the first wall it hits and keeps going'], ['Scorch Line', 'The beam leaves a burning line on the ground for 2s']],
  orbital: [['Solar Flare', 'Every few seconds the orbs fling out to twice the radius and come back'], ['Binary', 'Two orbs hitting the same enemy close together burst in a small blast']],
  bombard: [['Meteor Shower', 'Three smaller meteors land in a spread instead of one'], ['Crater', 'The impact leaves a crater for 3s that slows and hurts enemies inside']],
  forcefield: [['Deep Chill', 'Enemies that hit you are frozen for 2s'], ['Hush', 'Enemies that die inside the field lose their on-death effects']],
  cryo: [['Deep Freeze', 'Enemies already slowed are frozen for 0.7s when hit again'], ['Shatter', 'Slowed enemies that die burst into shards that hit enemies nearby']],
  missile: [['Swarm', 'Near the target, each missile splits into four small missiles'], ['Bunker Buster', 'Double damage to bosses, lairs and structures']],
  dice: [['Loaded Dice', 'Rolls never come up below half'], ['Jackpot', 'A top roll explodes for triple damage in an area']],
  flamer: [['Wildfire', 'Burning enemies set alight any enemy they touch'], ['Blue Flame', 'A longer, narrower cone with double burn damage']],
  chakram: [['Shatter', 'On the way back, the ring splits into three shards that fly outward'], ['Crossing Paths', 'Throws two extra rings that cross over each other']],
  rivet: [['Full Auto', 'The gun stays at full spin all the time'], ['Shrapnel', 'Rivets that kill burst into three fragments']],
  leech: [['Overgrowth', 'Healing past full health becomes barrier'], ['Bramble', 'Each lash hits two more enemies']],
  repulsor: [['Tidal Wave', 'The wave carries enemies further and hurts them when they hit a wall'], ['Undertow', 'After pushing, the wave pulls enemies back into a tight group']],
  mine: [['Quicksand', 'Each blast leaves sand that slows enemies heavily for 3s'], ['Chain Reaction', 'Mines set off nearby mines, and a chained blast is 50% bigger']],
  arc: [['Superconductor', 'Jumps no longer get weaker'], ['Static', 'Each jump leaves a charged spot that zaps enemies for 2s']],
  venom: [['Acid', 'Enemies in a pool are vulnerable (+25% damage taken)'], ['Splatter', 'Each shot makes three smaller pools']],
  rail: [['Overpenetration', 'The slug gains +15% damage for each enemy it passes through'], ['Capacitor', 'Every third shot is a sure critical hit']],
  saw: [['Frenzy', 'Each bounce adds +10% damage to the blade'], ['Twin Blades', 'Fires two blades, each with half the bounces']],
  sunbeam: [['Twin Suns', 'A second beam sweeps on the opposite side'], ['Scorched Earth', 'The beam leaves a burning arc on the ground for 2s']],

  nova: [['Supernova', 'The blast leaves a small star that pulses twice more'], ['Cluster', 'The star splits into three smaller stars that land in a spread']],
  sunmarks: [['Sun-stepper', 'Each sunmark you step on adds 1% to all damage for the run'], ['Afterglow', 'When a sunmark ends it blinds enemies in a large area for 1s']],
  corona: [['Kindling', 'Enemies it kills leave a half-size halo burning for 3s'], ['Stoked', 'Every flare adds 1% to Corona damage for the run']],
  nullray: [['Event Horizon', 'When the target dies, the beam jumps to the next enemy and keeps its ramp'], ['Collapse', 'A target killed at full ramp implodes, pulling in and hurting enemies nearby']],
  implosion: [['Singularity', 'The pull lasts 2s longer and reaches twice as far'], ['Aftershock', 'After the pop, a smaller shell lands on the biggest group nearby']],
  eclipse: [['Totality', 'Once per orbit the moon stops and casts a shadow that slows enemies 50%'], ['Gravity Well', 'The moon drags enemies toward it as it passes']],
  tetherknot: [['Knot Bomb', 'Knots explode, tying up every enemy nearby'], ['Bound', 'Tethered enemies are vulnerable (+25% damage taken)']],
  burrower: [['Brood', 'The worm leaves two new eggs where it lands'], ['Swallow', 'The worm swallows a normal enemy below a third of its health whole']],
  thornring: [['Bloom', 'Every 10 hits, a thorn bush sprouts and hurts enemies nearby for 4s'], ['Snare', 'Vines root enemies in place for 0.5s on hit']],
  symbiote: [['Contagion', 'Infected enemies infect others they touch for 3s'], ['Symbiosis', 'You heal 1% of the damage this weapon deals']],
  shardbelt: [['Asteroid Field', 'Every few seconds the belt flings its shards outward, then regrows them'], ['Crystal Armor', 'Each shard blocks one hit aimed at you, then regrows']],
  rotorhalo: [['Deflector', 'The blades knock enemy shots away'], ['Buzzsaw', 'Every few seconds a blade flies out like a saw and comes back']],
  laserfence: [['Stretch', 'Walking through a fence drags its pylon along with you for 5s'], ['Stun', '50% chance to stun enemies that pass through for 3s']],
  nanite: [['Replicate', 'Enemies that die inside leave a small cloud behind for 3s'], ['Repair', 'Each kill inside the cloud heals you a little']],
  soultether: [['Soul Harvest', 'Enemies that die tethered release a spirit that attacks the next enemy'], ['Shackled', 'Tethered enemies are slowed 30% and cannot move out of range']],
  deathknell: [['Fourth Toll', 'The bell tolls four times; the last is the widest'], ['Dread Toll', 'Each toll makes survivors flee for 1s']],
  spirits: [['Hunt', 'Spirits break orbit to chase the nearest enemy, then drift back'], ['Chill', 'Enemies a spirit passes through are slowed 25% for 1s']],
  summoning: [['Second Hand', 'Another hand slams down 0.5s after the first'], ['Grasp', 'The hand grabs the toughest enemy inside and holds it for 3s']],
  hauntpack: [['Fixation', 'Also strikes the enemy with the most health every time'], ['Lingering', 'Enemies that die inside rise as a shade that strikes others for 3s']],

  webspinner: [['Snare Web', 'Enemies on a beam are vulnerable (+25% damage taken) while it touches them'], ['Last Grip', 'A destroyed spinner latches onto a nearby enemy until it dies']],
  hellion: [['Vendetta', 'If the attacker survives, the Hellion charges it and fights until one of them dies'], ['Overcharged', 'At full energy it also fires bolts at the nearest enemy']],
  grubgrub: [['Pop', 'Grubs explode when destroyed, poisoning and slowing a large area'], ['Metamorphosis', 'A destroyed grub hatches a butterfly that beams the closest enemy for 5s']],
  flarelayer: [['Blinding Flare', 'Flares blind enemies for 3-5s, so they lose track of you'], ['Demolition', 'It plants charges on structures it passes; they blow the next time you hit them']],
  wormholer: [['Second Hole', 'After imploding, a bigger hole opens for another 6s'], ['Unravel', 'Enemies caught are vulnerable (+25%) and staggered, lasting 6s after']],
  hivemind: [['Swarm', 'Wasps leave the hive to chase whatever hurt you'], ['Royal Jelly', 'The hive heals you while you stand near it']],
  miner: [['Lockbox', 'Destroyed while carrying loot, it leaves a lockbox you can open'], ['Rockslide', 'While mining, it throws boulders at nearby enemies']],
  lineholder: [['Fortify', 'Builds a wall around its lair that blocks enemies but lets you through'], ['Barrage', 'Every 10s it fires a volley of six shells']],
  parasite: [['Brood', 'You get a second parasite with its own host'], ['Burnout', 'Hosts fight at full strength, but die when the parasite jumps away']],
  supportotron: [['Medic', 'It also repairs your drones and halves their respawn time'], ['Bubble Buddy', 'The bubble moves with you and the bot keeps following you']],
  poltergeist: [['Big Junk', 'Sometimes throws something huge, like a bus, that crushes everything in a line'], ['Boomerang', 'Objects fly back to it, hitting enemies twice']],
  welder: [['Burning', 'Torch hits set the target burning'], ['Armor Melt', 'Each hit softens the target: it takes more damage from everything']],
});
