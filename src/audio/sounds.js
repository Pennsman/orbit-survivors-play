// Every sound effect, and which game moment plays which. Recipes only call the synthesizer, so this
// file loads in tests.
//
// A recipe is `{gap, play(s, o)}`: `gap` is the least time between two of the same sound; `o` is
// `{at, v (loudness), pan, p (random pitch factor), n (streak count)}`.

const tone = (s, o, spec) => s.tone({ at: o.at + (spec.after ?? 0), pan: o.pan, ...spec, freq: spec.freq * o.p, slide: spec.slide && spec.slide * o.p, volume: spec.volume * o.v });
const noise = (s, o, spec) => s.noise({ at: o.at + (spec.after ?? 0), pan: o.pan, ...spec, volume: spec.volume * o.v });
const notes = (s, o, list, spacing, spec) => list.forEach((freq, i) => tone(s, o, { ...spec, freq, after: (spec.after ?? 0) + i * spacing }));
const low = (freq, to, q) => ({ type: 'lowpass', freq, to, q });
const high = (freq, to, q) => ({ type: 'highpass', freq, to, q });
const band = (freq, to, q = 4) => ({ type: 'bandpass', freq, to, q });
const recipe = (gap, play) => ({ gap, play });

export const SOUNDS = {
  // ---- Weapons. ----
  blaster: recipe(0.07, (s, o) => tone(s, o, { type: 'square', freq: 880, slide: 220, duration: 0.08, volume: 0.07 })),
  laser: recipe(0.09, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 1700, slide: 300, duration: 0.2, volume: 0.09, filter: low(5000, 900) });
    tone(s, o, { type: 'sine', freq: 620, slide: 180, duration: 0.2, volume: 0.07 });
  }),
  bombMark: recipe(0.2, (s, o) => tone(s, o, { type: 'sine', freq: 300, slide: 900, duration: 0.3, volume: 0.07 })),
  field: recipe(0.25, (s, o) => tone(s, o, { type: 'sine', freq: 130, slide: 70, duration: 0.25, volume: 0.1 })),
  cryo: recipe(0.12, (s, o) => noise(s, o, { duration: 0.18, volume: 0.09, filter: high(3500, 7000, 3) })),
  launch: recipe(0.15, (s, o) => noise(s, o, { duration: 0.4, volume: 0.24, filter: band(500, 2200, 1.5) })),
  dice: recipe(0.1, (s, o) => notes(s, o, [520, 790], 0.035, { type: 'triangle', duration: 0.07, volume: 0.12 })),
  flame: recipe(0.2, (s, o) => noise(s, o, { duration: 0.28, volume: 0.1, rate: 0.5, attack: 0.05, filter: low(1400, 500) })),
  chakram: recipe(0.2, (s, o) => tone(s, o, { type: 'triangle', freq: 700, slide: 1100, duration: 0.35, volume: 0.06, wobble: { rate: 24, depth: 90 } })),
  rivet: recipe(0.06, (s, o) => {
    noise(s, o, { duration: 0.035, volume: 0.09, filter: band(2400, 1200, 2) });
    tone(s, o, { type: 'square', freq: 190, slide: 90, duration: 0.04, volume: 0.05 });
  }),
  leech: recipe(0.2, (s, o) => tone(s, o, { type: 'sawtooth', freq: 220, slide: 520, duration: 0.22, volume: 0.22, filter: band(600, 1500, 6) })),
  repulse: recipe(0.25, (s, o) => {
    tone(s, o, { type: 'sine', freq: 210, slide: 45, duration: 0.35, volume: 0.22 });
    noise(s, o, { duration: 0.3, volume: 0.08, filter: low(2500, 200) });
  }),
  mineDrop: recipe(0.2, (s, o) => notes(s, o, [330, 220], 0.07, { type: 'square', duration: 0.06, volume: 0.06 })),
  zap: recipe(0.1, (s, o) => {
    noise(s, o, { duration: 0.14, volume: 0.13, filter: band(3800, 900, 7) });
    tone(s, o, { type: 'sawtooth', freq: 140, slide: 60, duration: 0.14, volume: 0.08, wobble: { rate: 55, depth: 70 } });
  }),
  lob: recipe(0.2, (s, o) => tone(s, o, { type: 'sine', freq: 160, slide: 420, duration: 0.18, volume: 0.14 })),
  rail: recipe(0.2, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 90, slide: 1600, duration: 0.09, volume: 0.1 });
    tone(s, o, { type: 'sawtooth', freq: 900, slide: 60, duration: 0.45, volume: 0.13, after: 0.08, filter: low(4000, 200) });
    noise(s, o, { duration: 0.3, volume: 0.1, after: 0.08, filter: high(1500) });
  }),
  saw: recipe(0.2, (s, o) => tone(s, o, { type: 'sawtooth', freq: 240, slide: 320, duration: 0.3, volume: 0.06, wobble: { rate: 70, depth: 50 } })),
  sunbeam: recipe(0.5, (s, o) => tone(s, o, { type: 'sawtooth', freq: 180, slide: 480, duration: 1.2, volume: 0.07, attack: 0.15, filter: low(900, 3500, 5) })),

  // ---- Hits and blasts. ----
  hit: recipe(0.07, (s, o) => noise(s, o, { duration: 0.04, volume: 0.05, filter: band(1800, 900, 1.5) })),
  kill: recipe(0.05, (s, o) => {
    tone(s, o, { type: 'square', freq: 260, slide: 60, duration: 0.11, volume: 0.07 });
    noise(s, o, { duration: 0.09, volume: 0.07, filter: low(1600, 300) });
  }),
  bigKill: recipe(0.12, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 150, slide: 35, duration: 0.35, volume: 0.14 });
    noise(s, o, { duration: 0.35, volume: 0.16, rate: 0.6, filter: low(1200, 120) });
  }),
  boom: recipe(0.09, (s, o) => {
    noise(s, o, { duration: 0.4, volume: 0.2, rate: 0.7, filter: low(2200, 100) });
    tone(s, o, { type: 'sine', freq: 120, slide: 34, duration: 0.3, volume: 0.2 });
  }),
  bigBoom: recipe(0.15, (s, o) => {
    noise(s, o, { duration: 0.75, volume: 0.28, rate: 0.5, filter: low(2800, 80) });
    tone(s, o, { type: 'sine', freq: 90, slide: 26, duration: 0.6, volume: 0.3 });
  }),
  crit: recipe(0.1, (s, o) => notes(s, o, [1320, 1760], 0.04, { type: 'square', duration: 0.1, volume: 0.07 })),
  splash: recipe(0.1, (s, o) => noise(s, o, { duration: 0.25, volume: 0.28, filter: band(900, 250, 5) })),
  clang: recipe(0.12, (s, o) => notes(s, o, [410, 617], 0, { type: 'triangle', duration: 0.12, volume: 0.06 })),
  roar: recipe(0.8, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 110, slide: 52, duration: 1.1, volume: 0.22, attack: 0.08, wobble: { rate: 19, depth: 24 }, filter: low(900, 250, 4) });
    noise(s, o, { duration: 0.9, volume: 0.14, rate: 0.35, attack: 0.1, filter: low(700, 150) });
  }),
  collapse: recipe(0.4, (s, o) => {
    for (let i = 0; i < 4; i++) noise(s, o, { duration: 0.6, volume: 0.2, rate: 0.45, after: i * 0.13, filter: low(1800 - i * 300, 90) });
    notes(s, o, [262, 330, 392, 523], 0.09, { type: 'triangle', duration: 0.25, volume: 0.1, after: 0.35 });
  }),

  // ---- The player. ----
  hurt: recipe(0.15, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 190, slide: 70, duration: 0.2, volume: 0.2 });
    noise(s, o, { duration: 0.12, volume: 0.13, filter: low(900) });
  }),
  barrier: recipe(0.12, (s, o) => tone(s, o, { type: 'sine', freq: 520, slide: 320, duration: 0.18, volume: 0.14, wobble: { rate: 40, depth: 60 } })),
  ward: recipe(0.1, (s, o) => notes(s, o, [988, 1480, 1976], 0.015, { type: 'triangle', duration: 0.28, volume: 0.09 })),
  wardReady: recipe(0.3, (s, o) => notes(s, o, [660, 990], 0.08, { type: 'sine', duration: 0.14, volume: 0.06 })),
  dodge: recipe(0.1, (s, o) => noise(s, o, { duration: 0.16, volume: 0.12, attack: 0.05, filter: band(1200, 4200, 2) })),
  die: recipe(1, (s, o) => notes(s, o, [392, 311, 247, 156], 0.18, { type: 'sawtooth', duration: 0.45, volume: 0.14, filter: low(1800, 300) })),
  lowAir: recipe(0.5, (s, o) => notes(s, o, [880, 660], 0.09, { type: 'square', duration: 0.07, volume: 0.07 })),

  // ---- Pickups and progress. ----
  // Gems climb in pitch while they keep coming.
  gem: recipe(0.045, (s, o) => tone(s, { ...o, p: 2 ** (Math.min(o.n, 14) / 12) }, { type: 'sine', freq: 740, slide: 880, duration: 0.07, volume: 0.07 })),
  coin: recipe(0.05, (s, o) => notes(s, o, [988, 1319], 0.045, { type: 'square', duration: 0.09, volume: 0.05 })),
  jackpot: recipe(0.3, (s, o) => notes(s, o, [784, 988, 1175, 1568, 1976], 0.05, { type: 'square', duration: 0.14, volume: 0.07 })),
  air: recipe(0.2, (s, o) => noise(s, o, { duration: 0.45, volume: 0.26, attack: 0.12, filter: band(700, 3000, 3) })),
  heal: recipe(0.25, (s, o) => tone(s, o, { type: 'sine', freq: 300, slide: 620, duration: 0.22, volume: 0.08 })),
  levelUp: recipe(0.4, (s, o) => notes(s, o, [523, 659, 784, 1047], 0.08, { type: 'triangle', duration: 0.3, volume: 0.16 })),
  pick: recipe(0.1, (s, o) => notes(s, o, [660, 1320], 0.06, { type: 'triangle', duration: 0.16, volume: 0.13 })),
  warp: recipe(1, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 90, slide: 1800, duration: 1.3, volume: 0.12, attack: 0.4, filter: low(400, 6000, 3) });
    noise(s, o, { duration: 1.2, volume: 0.16, attack: 0.5, filter: high(800, 6000, 1) });
    notes(s, o, [1047, 1568, 2093], 0.05, { type: 'triangle', duration: 0.5, volume: 0.1, after: 0.85 });
  }),
  laugh: recipe(0.6, (s, o) => {
    for (let i = 0; i < 4; i++) tone(s, o, { type: 'sawtooth', freq: 520 - i * 40, slide: 300 - i * 30, duration: 0.11, volume: 0.09, after: i * 0.16, wobble: { rate: 30, depth: 40 }, filter: band(1300, 700, 3) });
  }),
  freed: recipe(0.3, (s, o) => notes(s, o, [440, 554, 659], 0.1, { type: 'triangle', duration: 0.3, volume: 0.14 })),
  rescued: recipe(0.3, (s, o) => notes(s, o, [523, 659, 784, 1047, 1319], 0.09, { type: 'square', duration: 0.3, volume: 0.08 })),
  powerUp: recipe(0.3, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 110, slide: 440, duration: 0.5, volume: 0.1, filter: low(500, 4000, 4) });
    notes(s, o, [659, 880], 0.1, { type: 'triangle', duration: 0.25, volume: 0.1, after: 0.35 });
  }),
  click: recipe(0.05, (s, o) => tone(s, o, { type: 'triangle', freq: 600, slide: 400, duration: 0.05, volume: 0.1 })),
  shipOut: recipe(0.8, (s, o) => noise(s, o, { duration: 1.1, volume: 0.18, rate: 0.6, attack: 0.3, filter: low(200, 3000) })),

  // ---- Abilities, dangers and creature tricks. ----
  dash: recipe(0.2, (s, o) => noise(s, o, { duration: 0.35, volume: 0.2, filter: band(400, 2600, 1.5) })),
  vanish: recipe(0.3, (s, o) => tone(s, o, { type: 'sine', freq: 900, slide: 180, duration: 0.6, volume: 0.14, wobble: { rate: 13, depth: 80 } })),
  sonic: recipe(0.3, (s, o) => {
    tone(s, o, { type: 'sine', freq: 600, slide: 40, duration: 0.55, volume: 0.28 });
    noise(s, o, { duration: 0.45, volume: 0.14, filter: low(5000, 200) });
  }),
  deploy: recipe(0.3, (s, o) => notes(s, o, [150, 200, 300], 0.07, { type: 'square', duration: 0.1, volume: 0.12 })),
  ability: recipe(0.2, (s, o) => {
    tone(s, o, { type: 'triangle', freq: 330, slide: 990, duration: 0.3, volume: 0.16 });
    noise(s, o, { duration: 0.35, volume: 0.1, filter: band(900, 3200, 2) });
  }),
  hazard: recipe(0.16, (s, o) => noise(s, o, { duration: 0.25, volume: 0.13, rate: 0.8, filter: band(700, 180, 2) })),
  // A crack, then a long low rumble rolling away (storm lightning).
  thunder: recipe(0.3, (s, o) => {
    noise(s, o, { duration: 0.12, volume: 0.22, filter: high(1800, 5000, 1) });
    noise(s, o, { duration: 1.4, volume: 0.3, rate: 0.35, attack: 0.05, after: 0.05, filter: low(420, 70, 2) });
    tone(s, o, { type: 'sine', freq: 62, slide: 34, duration: 1.1, volume: 0.2, attack: 0.08, after: 0.08 });
  }),
  enemyShot: recipe(0.12, (s, o) => tone(s, o, { type: 'sawtooth', freq: 340, slide: 150, duration: 0.13, volume: 0.06 })),
  warn: recipe(0.2, (s, o) => notes(s, o, [220, 233], 0.08, { type: 'square', duration: 0.14, volume: 0.06 })),
  // Four voices for the planets' own effects, picked by name.
  alienPop: recipe(0.12, (s, o) => tone(s, o, { type: 'sine', freq: 200, slide: 620, duration: 0.14, volume: 0.1 })),
  alienZap: recipe(0.12, (s, o) => tone(s, o, { type: 'sawtooth', freq: 1100, slide: 140, duration: 0.2, volume: 0.07, wobble: { rate: 35, depth: 120 } })),
  alienRumble: recipe(0.2, (s, o) => noise(s, o, { duration: 0.45, volume: 0.15, rate: 0.4, filter: low(900, 120, 3) })),
  alienChime: recipe(0.15, (s, o) => notes(s, o, [466, 699, 932], 0.05, { type: 'triangle', duration: 0.2, volume: 0.07 })),
};

/** The sound of each weapon as it fires; null is a weapon that makes none of its own. */
export const WEAPON_SOUNDS = Object.freeze({
  blaster: 'blaster', laser: 'laser', orbital: null, bombard: 'bombMark', forcefield: 'field',
  cryo: 'cryo', missile: 'launch', dice: 'dice', flamer: 'flame', chakram: 'chakram', rivet: 'rivet',
  leech: 'leech', repulsor: 'repulse', mine: 'mineDrop', arc: 'zap', venom: 'lob', rail: 'rail', saw: 'saw',
  sunbeam: 'sunbeam',
  // The expansion: weapons that tick constantly, orbit or fly as drones stay silent; their hits are heard.
  nova: 'lob', sunmarks: 'field', corona: null, nullray: null, implosion: 'lob', eclipse: null, tetherknot: 'mineDrop',
  burrower: 'mineDrop', thornring: null, symbiote: null, shardbelt: null, rotorhalo: null, laserfence: 'zap', nanite: null,
  soultether: null, deathknell: 'bombMark', spirits: null, summoning: 'bombMark', hauntpack: null,
  webspinner: null, hellion: null, grubgrub: null, flarelayer: null, wormholer: null, hivemind: null, miner: null,
  lineholder: null, parasite: null, supportotron: null, poltergeist: null, welder: null,
});

/** Effects from the simulation. Null: silent, usually because the weapon firing already sounded. */
export const FX_SOUNDS = Object.freeze({
  shot: null, beam: null, launch: null, flame: null, repulse: null, spawn: null, trail: null,
  hit: 'hit', kill: 'kill', blast: 'boom', missile: 'bigBoom', mortar: 'boom', structureHit: 'clang',
  erupt: 'roar', destroy: 'collapse', jet: 'dash', cloak: 'vanish', sonic: 'sonic', deploy: 'deploy',
  rebuild: 'powerUp', hurt: 'hurt', barrier: 'barrier', ward: 'ward', 'ward-ready': 'wardReady',
  dodge: 'dodge', credit: 'coin', air: 'air', gem: 'gem', burst: 'jackpot', crit: 'crit', splash: 'splash',
  leech: 'heal',
  'hazard-storm-spire-lightning': 'thunder',
});

const VOICES = ['alienPop', 'alienZap', 'alienRumble', 'alienChime'];
const hash = (text) => [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** The sound for any effect the simulation names, or null. */
export function soundForFx(kind) {
  if (kind in FX_SOUNDS) return FX_SOUNDS[kind];
  if (kind.startsWith('hazard-')) return 'hazard';
  // A planet's own effect: always the same voice for the same name.
  return VOICES[hash(kind) % VOICES.length];
}
