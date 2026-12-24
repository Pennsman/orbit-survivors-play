// Which sound plays at which moment of the game, and how. The sounds themselves are drawn in recipes.js. Pure.
//
// `gap`: least seconds between two of the same sound. `duck`: how far a loud one pushes the music down for a moment.
// `pitch`: 'free' varies a little each time, 'fixed' never, 'key' follows the music's key, 'climb' steps up the
// music's scale while the sound keeps coming.
const S = (gap, more) => Object.freeze({ gap, duck: 1, pitch: 'free', ...more });
const key = { pitch: 'key' };

export const SOUNDS = Object.freeze({
  // Weapons.
  blaster: S(0.05), laser: S(0.08), meteorFall: S(0.25, { pitch: 'fixed' }), cryo: S(0.1), missile: S(0.12), dice: S(0.09), flame: S(0.2),
  chakram: S(0.15), slice: S(0.06), rivet: S(0.055), leech: S(0.15), repulse: S(0.2, { duck: 0.8 }), mineDrop: S(0.15), arc: S(0.09),
  venom: S(0.15), rail: S(0.2, { duck: 0.72 }), saw: S(0.15), sunbeam: S(0.5), field: S(0.5), nova: S(0.15), sunmark: S(0.3, key), corona: S(0.45),
  nullray: S(0.38), implosion: S(0.15), eclipse: S(0.35), tether: S(0.2), burrow: S(0.2), lash: S(0.18), symbiote: S(0.7), nanite: S(0.5),
  haunt: S(0.7), shards: S(0.11), rotor: S(0.33), fence: S(0.3), knell: S(0.5, { pitch: 'fixed' }), summon: S(0.4, { pitch: 'fixed' }),
  darkMatter: S(0.12), mortar: S(0.12), hurl: S(0.12), weld: S(0.16), orbitPass: S(0.12), orbHit: S(0.07), cryoHit: S(0.06),
  // Hits and blasts.
  hit: S(0.055), kill: S(0.045), bigKill: S(0.11, { duck: 0.85 }), boom: S(0.07), bigBoom: S(0.12, { duck: 0.72 }), collapse: S(0.4, { duck: 0.4 }),
  crit: S(0.1, { duck: 0.85 }), splash: S(0.09), clang: S(0.08), ping: S(0.06), turret: S(0.09), thump: S(0.3), unlock: S(0.6, { ...key, duck: 0.6 }),
  roar: S(0.8, { duck: 0.55 }),
  // The hero.
  hurt: S(0.14, { duck: 0.75 }), barrier: S(0.1), ward: S(0.1), wardReady: S(0.3, key), dodge: S(0.1), die: S(1, { pitch: 'fixed', duck: 0.25 }),
  lowAir: S(0.5, { pitch: 'fixed' }), heartbeat: S(0.9, { pitch: 'fixed' }),
  // Pickups, progress and menus.
  gem: S(0.045, { pitch: 'climb' }), coin: S(0.05), jackpot: S(0.3, key), air: S(0.2), heal: S(0.25, key), levelUp: S(0.4, { ...key, duck: 0.5 }),
  pick: S(0.1, key), freed: S(0.3, key), rescued: S(0.3, { ...key, duck: 0.6 }), powerUp: S(0.3, { ...key, duck: 0.6 }), click: S(0.05, { pitch: 'fixed' }),
  shipOut: S(0.8, { pitch: 'fixed' }), warp: S(1, { ...key, duck: 0.45 }), laugh: S(0.6),
  // Abilities.
  dash: S(0.2), vanish: S(0.3), sonic: S(0.3, { duck: 0.45 }), deploy: S(0.25), ability: S(0.2),
  // The planets and what lives there.
  hazard: S(0.14), steam: S(0.2), thunder: S(0.25, { duck: 0.7 }), crumble: S(0.12), surge: S(0.2), enemyShot: S(0.08), foeZap: S(0.1), foeSpit: S(0.1),
  creature: S(0.14), foeChime: S(0.15),
});

/** The sound of each weapon as it fires; null is a weapon heard only through its hits. */
export const WEAPON_SOUNDS = Object.freeze({
  blaster: 'blaster', laser: 'laser', orbital: null, bombard: 'meteorFall', forcefield: 'field',
  cryo: 'cryo', missile: 'missile', dice: 'dice', flamer: 'flame', chakram: 'chakram', rivet: 'rivet',
  leech: 'leech', repulsor: 'repulse', mine: 'mineDrop', arc: 'arc', venom: 'venom', rail: 'rail', saw: 'saw',
  sunbeam: 'sunbeam',
  nova: 'nova', sunmarks: 'sunmark', corona: 'corona', nullray: 'nullray', implosion: 'implosion', eclipse: 'eclipse', tetherknot: 'tether',
  burrower: 'burrow', thornring: 'lash', symbiote: 'symbiote', shardbelt: 'shards', rotorhalo: 'rotor', laserfence: 'fence', nanite: 'nanite',
  soultether: 'haunt', deathknell: 'knell', spirits: null, summoning: 'summon', hauntpack: 'haunt',
  // Drones report their own shots (combat/expansion.js); the rest only deploy, touch and burst.
  hellion: 'darkMatter', lineholder: 'mortar', poltergeist: 'hurl', welder: 'weld',
  webspinner: null, grubgrub: null, flarelayer: null, wormholer: null, hivemind: null, miner: null, parasite: null, supportotron: null,
});

/** Effects from the simulation. Null: silent, usually because the weapon firing already sounded. */
export const FX_SOUNDS = Object.freeze({
  shot: null, beam: null, launch: null, flame: null, repulse: null, spawn: null, trail: null, damage: null,
  hit: 'hit', kill: 'kill', blast: 'boom', missile: 'bigBoom', mortar: 'boom', structureHit: 'clang',
  erupt: 'roar', destroy: 'collapse', jet: 'dash', cloak: 'vanish', sonic: 'sonic', deploy: 'deploy',
  rebuild: 'powerUp', hurt: 'hurt', barrier: 'barrier', ward: 'ward', 'ward-ready': 'wardReady',
  dodge: 'dodge', credit: 'coin', air: 'air', gem: 'gem', burst: 'jackpot', crit: 'crit', splash: 'splash',
  leech: 'heal', orbHit: 'orbHit', cryoHit: 'cryoHit', slice: 'slice',
  reflect: 'ping', prisonShot: 'turret', prisonMortar: 'thump', prisonBreak: 'unlock',
});

// A planet's own effects ('storm-spire-zap', 'hazard-vent') sound like what their last word says.
const WORDS = Object.freeze({
  foeZap: ['zap', 'spark', 'discharge', 'charge', 'arc', 'volley', 'grid', 'cells', 'core'],
  thunder: ['bolt', 'tempest', 'lightning'],
  foeSpit: ['spit', 'sting', 'acid', 'cloud', 'bloom', 'gulp'],
  creature: ['pounce', 'crouch', 'hatch', 'clutch', 'decoy', 'snare', 'poise', 'tug'],
  crumble: ['root', 'thorns', 'surface', 'dive', 'breach', 'erupt', 'trail', 'crash', 'break', 'collapse', 'crack', 'reassemble'],
  surge: ['wave', 'whirl', 'purge', 'geyser', 'soak'],
  steam: ['vent', 'frost', 'flare'],
  boom: ['burst', 'nova', 'meteor'],
  foeChime: ['well', 'ward', 'stop', 'resume', 'rings', 'reforge', 'arrive'],
});
const BY_WORD = new Map(Object.entries(WORDS).flatMap(([sound, words]) => words.map((word) => [word, sound])));

/** The sound for any effect the simulation names, or null. */
export function soundForFx(kind) {
  if (kind in FX_SOUNDS) return FX_SOUNDS[kind];
  return BY_WORD.get(kind.slice(kind.lastIndexOf('-') + 1)) ?? 'hazard';
}
