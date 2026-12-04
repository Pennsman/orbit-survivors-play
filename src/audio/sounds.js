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
/** The weight under an impact: a sine dropping fast through the low end. */
const thump = (s, o, freq, to, duration, volume, after = 0) => tone(s, o, { type: 'sine', freq, slide: to, duration, volume, after });
/** Gritty low noise, slowed down so it rumbles. */
const crunch = (s, o, duration, volume, from = 1600, to = 160, after = 0) => noise(s, o, { duration, volume, rate: 0.55, after, filter: low(from, to, 1.2) });

export const SOUNDS = {
  // ---- Weapons. ----
  // A snappy energy bolt: a bright zap over a short punch of low end and a crack of noise.
  blaster: recipe(0.07, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 820, slide: 150, duration: 0.12, volume: 0.09, filter: low(4200, 600, 2) });
    thump(s, o, 150, 42, 0.13, 0.22);
    noise(s, o, { duration: 0.04, volume: 0.1, filter: band(2600, 1200, 1.2) });
  }),
  // A searing beam: a crack, a falling zap with a sizzle, and a body under it.
  laser: recipe(0.09, (s, o) => {
    noise(s, o, { duration: 0.05, volume: 0.12, filter: high(2200) });
    tone(s, o, { type: 'sawtooth', freq: 1600, slide: 180, duration: 0.26, volume: 0.12, filter: low(5200, 700, 2) });
    tone(s, o, { type: 'sawtooth', freq: 440, slide: 90, duration: 0.24, volume: 0.06, detune: 14, wobble: { rate: 50, depth: 25 }, filter: low(2000, 400) });
    thump(s, o, 120, 38, 0.24, 0.22);
    noise(s, o, { duration: 0.26, volume: 0.05, attack: 0.02, filter: band(4500, 2200, 3) });
  }),
  // Meteor Magnet: a meteor howling in, its whistle falling and swelling until it lands (the delay is 0.9s).
  meteorFall: recipe(0.25, (s, o) => {
    tone(s, o, { type: 'sine', freq: 1900, slide: 420, duration: 0.85, volume: 0.06, attack: 0.75 });
    noise(s, o, { duration: 0.85, volume: 0.08, rate: 0.6, attack: 0.78, filter: band(500, 1600, 1.2) });
  }),
  // Auras: a light thrum, like a muted bass string plucked deep.
  field: recipe(0.5, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 55, slide: 53, duration: 0.42, volume: 0.13, filter: low(520, 90, 3) });
    tone(s, o, { type: 'sine', freq: 110, slide: 106, duration: 0.3, volume: 0.06 });
  }),
  aura: recipe(0.9, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 49, slide: 47, duration: 0.45, volume: 0.09, filter: low(440, 80, 3) });
    tone(s, o, { type: 'sine', freq: 98, slide: 95, duration: 0.32, volume: 0.04 });
  }),
  // Orbitals: each orb hums past in front of you, and lands with a heavy, buzzing thump.
  orbitPass: recipe(0.1, (s, o) => {
    tone(s, o, { type: 'triangle', freq: 75, slide: 62, duration: 0.3, volume: 0.07, attack: 0.12, tremolo: { rate: 24, depth: 0.7 }, filter: low(600) });
    noise(s, o, { duration: 0.26, volume: 0.035, attack: 0.12, filter: band(500, 260, 3) });
  }),
  orbHit: recipe(0.06, (s, o) => {
    tone(s, o, { type: 'sine', freq: 240, slide: 70, duration: 0.12, volume: 0.13 });
    tone(s, o, { type: 'sawtooth', freq: 160, slide: 90, duration: 0.1, volume: 0.05, wobble: { rate: 70, depth: 40 }, filter: low(1400) });
    noise(s, o, { duration: 0.06, volume: 0.07, filter: band(1200, 500, 2) });
  }),
  // Cryo: a hiss of ice shards leaving, and a glassy crack where one lands.
  cryo: recipe(0.12, (s, o) => {
    noise(s, o, { duration: 0.2, volume: 0.1, filter: high(3500, 7000, 3) });
    notes(s, o, [2637, 3520], 0.025, { type: 'sine', duration: 0.12, volume: 0.03 });
  }),
  cryoHit: recipe(0.05, (s, o) => {
    noise(s, o, { duration: 0.05, volume: 0.1, filter: high(4500) });
    tone(s, o, { type: 'triangle', freq: 3100 + o.n % 3 * 400, slide: 2600, duration: 0.14, volume: 0.05 });
    tone(s, o, { type: 'sine', freq: 4700, duration: 0.09, volume: 0.025, after: 0.02 });
  }),
  launch: recipe(0.15, (s, o) => noise(s, o, { duration: 0.4, volume: 0.24, filter: band(500, 2200, 1.5) })),
  dice: recipe(0.1, (s, o) => {
    // Heavy dice clacking: a woody knock and a rattle.
    noise(s, o, { duration: 0.05, volume: 0.12, filter: band(1300, 700, 3) });
    noise(s, o, { duration: 0.04, volume: 0.07, after: 0.04, filter: band(1700, 900, 3) });
    thump(s, o, 180, 70, 0.08, 0.14);
  }),
  // A steady roar while it sprays: overlapping chunks of low, crackling noise.
  flame: recipe(0.22, (s, o) => {
    noise(s, o, { duration: 0.4, volume: 0.13, rate: 0.45, attack: 0.08, filter: low(1100, 600, 1.5) });
    noise(s, o, { duration: 0.32, volume: 0.04, attack: 0.05, filter: band(2600, 1800, 2) });
  }),
  // A glass blade thrown: a ringing whoosh that sweeps up. Each cut is a sharp, bright slice.
  chakram: recipe(0.2, (s, o) => {
    noise(s, o, { duration: 0.32, volume: 0.1, attack: 0.08, filter: band(1800, 6500, 4) });
    tone(s, o, { type: 'triangle', freq: 1760, slide: 2350, duration: 0.4, volume: 0.04, wobble: { rate: 22, depth: 60 } });
  }),
  slice: recipe(0.06, (s, o) => {
    noise(s, o, { duration: 0.09, volume: 0.13, filter: band(5200, 2400, 3) });
    tone(s, o, { type: 'sawtooth', freq: 2900, slide: 1300, duration: 0.08, volume: 0.035, filter: high(1500) });
    tone(s, o, { type: 'triangle', freq: 3950, duration: 0.16, volume: 0.025, after: 0.015 });
  }),
  // Satellites and the null ray, which tick constantly: soft, so they sit under everything else.
  rotor: recipe(0.35, (s, o) => noise(s, o, { duration: 0.32, volume: 0.06, attack: 0.08, tremolo: { rate: 38, depth: 0.8 }, filter: band(900, 1300, 2) })),
  lash: recipe(0.3, (s, o) => {
    noise(s, o, { duration: 0.14, volume: 0.08, attack: 0.03, filter: band(1400, 3800, 3) });
    tone(s, o, { type: 'triangle', freq: 300, slide: 140, duration: 0.08, volume: 0.04, after: 0.1 });
  }),
  crush: recipe(0.4, (s, o) => {
    tone(s, o, { type: 'sine', freq: 85, slide: 38, duration: 0.3, volume: 0.15 });
    noise(s, o, { duration: 0.25, volume: 0.08, rate: 0.5, filter: low(700, 120) });
  }),
  nullHum: recipe(0.4, (s, o) => tone(s, o, { type: 'sawtooth', freq: 70, slide: 76, duration: 0.45, volume: 0.05, attack: 0.1, tremolo: { rate: 14, depth: 0.6 }, filter: low(700, 400, 4) })),
  // Death Knell: a deep bell struck once.
  bell: recipe(0.4, (s, o) => {
    notes(s, o, [196, 392, 523], 0, { type: 'sine', duration: 1.1, volume: 0.07 });
    tone(s, o, { type: 'triangle', freq: 98, duration: 0.9, volume: 0.07 });
    noise(s, o, { duration: 0.04, volume: 0.06, filter: band(2200, 1500, 2) });
  }),
  // Summoning Circle: an eerie rising call before the hand comes down.
  summon: recipe(0.4, (s, o) => {
    tone(s, o, { type: 'sine', freq: 220, slide: 660, duration: 0.5, volume: 0.06, attack: 0.3, wobble: { rate: 7, depth: 18 } });
    tone(s, o, { type: 'sine', freq: 233, slide: 698, duration: 0.5, volume: 0.04, attack: 0.3 });
  }),
  rivet: recipe(0.06, (s, o) => {
    noise(s, o, { duration: 0.035, volume: 0.1, filter: band(2000, 900, 2) });
    thump(s, o, 160, 60, 0.06, 0.12);
  }),
  leech: recipe(0.2, (s, o) => tone(s, o, { type: 'sawtooth', freq: 220, slide: 520, duration: 0.22, volume: 0.22, filter: band(600, 1500, 6) })),
  repulse: recipe(0.25, (s, o) => {
    tone(s, o, { type: 'sine', freq: 210, slide: 45, duration: 0.35, volume: 0.22 });
    noise(s, o, { duration: 0.3, volume: 0.08, filter: low(2500, 200) });
  }),
  mineDrop: recipe(0.2, (s, o) => {
    noise(s, o, { duration: 0.08, volume: 0.1, filter: low(900, 300) });
    thump(s, o, 110, 50, 0.12, 0.16);
  }),
  zap: recipe(0.1, (s, o) => {
    noise(s, o, { duration: 0.14, volume: 0.13, filter: band(3800, 900, 7) });
    tone(s, o, { type: 'sawtooth', freq: 140, slide: 60, duration: 0.14, volume: 0.08, wobble: { rate: 55, depth: 70 } });
  }),
  lob: recipe(0.2, (s, o) => {
    thump(s, o, 90, 45, 0.14, 0.2);
    noise(s, o, { duration: 0.22, volume: 0.07, attack: 0.03, filter: band(600, 1800, 1.5) });
  }),
  rail: recipe(0.2, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 90, slide: 1600, duration: 0.09, volume: 0.1 });
    tone(s, o, { type: 'sawtooth', freq: 900, slide: 60, duration: 0.45, volume: 0.13, after: 0.08, filter: low(4000, 200) });
    noise(s, o, { duration: 0.3, volume: 0.1, after: 0.08, filter: high(1500) });
  }),
  saw: recipe(0.2, (s, o) => tone(s, o, { type: 'sawtooth', freq: 240, slide: 320, duration: 0.3, volume: 0.06, wobble: { rate: 70, depth: 50 } })),
  sunbeam: recipe(0.5, (s, o) => tone(s, o, { type: 'sawtooth', freq: 180, slide: 480, duration: 1.2, volume: 0.07, attack: 0.15, filter: low(900, 3500, 5) })),

  // ---- Hits and blasts. ----
  hit: recipe(0.07, (s, o) => {
    // A meaty smack, not a tick.
    noise(s, o, { duration: 0.05, volume: 0.08, filter: band(1100, 380, 1.2) });
    thump(s, o, 150, 60, 0.06, 0.08);
  }),
  kill: recipe(0.05, (s, o) => {
    crunch(s, o, 0.16, 0.14, 1800, 180);
    thump(s, o, 120, 36, 0.16, 0.2);
    tone(s, o, { type: 'sawtooth', freq: 180, slide: 50, duration: 0.14, volume: 0.06, filter: low(900, 200) });
  }),
  bigKill: recipe(0.12, (s, o) => {
    noise(s, o, { duration: 0.05, volume: 0.12, filter: high(1500) });
    crunch(s, o, 0.5, 0.2, 1500, 90);
    thump(s, o, 95, 26, 0.45, 0.3);
    tone(s, o, { type: 'sawtooth', freq: 120, slide: 30, duration: 0.4, volume: 0.1, filter: low(700, 120) });
  }),
  boom: recipe(0.09, (s, o) => {
    noise(s, o, { duration: 0.06, volume: 0.14, filter: high(1200) });
    crunch(s, o, 0.6, 0.24, 2400, 80);
    thump(s, o, 110, 28, 0.45, 0.3);
  }),
  bigBoom: recipe(0.15, (s, o) => {
    noise(s, o, { duration: 0.08, volume: 0.18, filter: high(1000) });
    crunch(s, o, 1.1, 0.32, 2600, 60);
    thump(s, o, 85, 22, 0.9, 0.34);
    noise(s, o, { duration: 1.4, volume: 0.12, rate: 0.3, attack: 0.15, after: 0.1, filter: low(300, 60) });
  }),
  crit: recipe(0.1, (s, o) => {
    noise(s, o, { duration: 0.06, volume: 0.16, filter: band(3200, 1500, 1.5) });
    thump(s, o, 170, 40, 0.2, 0.26);
    tone(s, o, { type: 'triangle', freq: 1320, slide: 1250, duration: 0.25, volume: 0.04, after: 0.01 });
  }),
  splash: recipe(0.1, (s, o) => noise(s, o, { duration: 0.25, volume: 0.28, filter: band(900, 250, 5) })),
  // Prisons: a shot turned back off the guardian's shield, the turret guns, the mortar, and breaking out.
  ping: recipe(0.06, (s, o) => {
    notes(s, o, [1760, 2637], 0.012, { type: 'triangle', duration: 0.22, volume: 0.09 });
    noise(s, o, { duration: 0.05, volume: 0.08, filter: band(5200, 3000, 3) });
  }),
  turret: recipe(0.12, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 380, slide: 120, duration: 0.14, volume: 0.07, filter: low(1800, 500, 2) });
    thump(s, o, 130, 50, 0.12, 0.14);
    noise(s, o, { duration: 0.05, volume: 0.07, filter: band(1400, 800, 2) });
  }),
  thump: recipe(0.4, (s, o) => {
    tone(s, o, { type: 'sine', freq: 120, slide: 55, duration: 0.25, volume: 0.22 });
    noise(s, o, { duration: 0.2, volume: 0.1, filter: low(500, 150) });
  }),
  unlock: recipe(0.6, (s, o) => {
    // Bars tearing loose, then a warm swell of freedom.
    crunch(s, o, 0.5, 0.2, 2000, 200);
    noise(s, o, { duration: 0.3, volume: 0.08, filter: band(2400, 900, 4) });
    thump(s, o, 90, 40, 0.4, 0.26);
    notes(s, o, [131, 196, 262], 0.08, { type: 'sawtooth', duration: 0.7, volume: 0.05, attack: 0.05, after: 0.25, filter: low(1400, 500) });
  }),
  clang: recipe(0.12, (s, o) => {
    // Heavy metal struck: inharmonic partials over a thud.
    noise(s, o, { duration: 0.04, volume: 0.1, filter: band(2600, 1400, 2) });
    notes(s, o, [185, 497, 731], 0, { type: 'sine', duration: 0.35, volume: 0.035 });
    thump(s, o, 120, 55, 0.12, 0.14);
  }),
  roar: recipe(0.8, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 110, slide: 52, duration: 1.1, volume: 0.22, attack: 0.08, wobble: { rate: 19, depth: 24 }, filter: low(900, 250, 4) });
    noise(s, o, { duration: 0.9, volume: 0.14, rate: 0.35, attack: 0.1, filter: low(700, 150) });
  }),
  collapse: recipe(0.4, (s, o) => {
    for (let i = 0; i < 4; i++) noise(s, o, { duration: 0.6, volume: 0.22, rate: 0.45, after: i * 0.13, filter: low(1800 - i * 300, 70) });
    thump(s, o, 80, 24, 0.9, 0.34);
    // Metal groaning as it gives way.
    tone(s, o, { type: 'sawtooth', freq: 70, slide: 46, duration: 1.1, volume: 0.08, attack: 0.2, after: 0.2, wobble: { rate: 6, depth: 4 }, filter: low(500, 200, 3) });
  }),
  // ---- The player. ----
  hurt: recipe(0.15, (s, o) => {
    thump(s, o, 130, 40, 0.22, 0.28);
    tone(s, o, { type: 'sawtooth', freq: 150, slide: 60, duration: 0.22, volume: 0.14, filter: low(1200, 300) });
    crunch(s, o, 0.16, 0.14, 1400, 200);
  }),
  barrier: recipe(0.12, (s, o) => tone(s, o, { type: 'sine', freq: 520, slide: 320, duration: 0.18, volume: 0.14, wobble: { rate: 40, depth: 60 } })),
  ward: recipe(0.1, (s, o) => {
    notes(s, o, [494, 740, 988], 0.015, { type: 'triangle', duration: 0.35, volume: 0.06 });
    thump(s, o, 160, 70, 0.18, 0.18);
    noise(s, o, { duration: 0.12, volume: 0.07, filter: band(3500, 1800, 2) });
  }),
  wardReady: recipe(0.3, (s, o) => notes(s, o, [660, 990], 0.08, { type: 'sine', duration: 0.14, volume: 0.06 })),
  dodge: recipe(0.1, (s, o) => noise(s, o, { duration: 0.16, volume: 0.12, attack: 0.05, filter: band(1200, 4200, 2) })),
  die: recipe(1, (s, o) => {
    notes(s, o, [196, 155, 123, 78], 0.2, { type: 'sawtooth', duration: 0.6, volume: 0.12, filter: low(1200, 200) });
    thump(s, o, 70, 24, 1.4, 0.3, 0.6);
  }),
  lowAir: recipe(0.5, (s, o) => notes(s, o, [440, 330], 0.11, { type: 'sawtooth', duration: 0.12, volume: 0.07, filter: low(1500, 600) })),
  // ---- Pickups and progress. ----
  // Gems climb in pitch while they keep coming.
  gem: recipe(0.045, (s, o) => tone(s, { ...o, p: 2 ** (Math.min(o.n, 14) / 12) }, { type: 'sine', freq: 740, slide: 880, duration: 0.07, volume: 0.07 })),
  coin: recipe(0.05, (s, o) => {
    notes(s, o, [988, 1319], 0.045, { type: 'triangle', duration: 0.12, volume: 0.045 });
    thump(s, o, 300, 200, 0.05, 0.05);
  }),
  jackpot: recipe(0.3, (s, o) => {
    notes(s, o, [392, 494, 587, 784, 988], 0.05, { type: 'triangle', duration: 0.22, volume: 0.06 });
    noise(s, o, { duration: 0.5, volume: 0.06, attack: 0.05, filter: band(5000, 3000, 2) });
    thump(s, o, 120, 60, 0.2, 0.18);
  }),
  air: recipe(0.2, (s, o) => noise(s, o, { duration: 0.45, volume: 0.26, attack: 0.12, filter: band(700, 3000, 3) })),
  heal: recipe(0.25, (s, o) => tone(s, o, { type: 'sine', freq: 300, slide: 620, duration: 0.22, volume: 0.08 })),
  levelUp: recipe(0.4, (s, o) => {
    // A rising power chord with a sub swell, instead of a jingle.
    tone(s, o, { type: 'sawtooth', freq: 65, slide: 131, duration: 0.9, volume: 0.1, attack: 0.15, filter: low(400, 2500, 3) });
    notes(s, o, [262, 392, 523], 0.07, { type: 'sawtooth', duration: 0.6, volume: 0.05, after: 0.15, filter: low(2400, 900) });
    thump(s, o, 110, 45, 0.35, 0.2, 0.15);
  }),
  pick: recipe(0.1, (s, o) => {
    notes(s, o, [330, 659], 0.06, { type: 'sawtooth', duration: 0.2, volume: 0.05, filter: low(2200, 800) });
    thump(s, o, 140, 70, 0.1, 0.12);
  }),
  warp: recipe(1, (s, o) => {
    tone(s, o, { type: 'sawtooth', freq: 90, slide: 1800, duration: 1.3, volume: 0.12, attack: 0.4, filter: low(400, 6000, 3) });
    noise(s, o, { duration: 1.2, volume: 0.16, attack: 0.5, filter: high(800, 6000, 1) });
    notes(s, o, [1047, 1568, 2093], 0.05, { type: 'triangle', duration: 0.5, volume: 0.1, after: 0.85 });
  }),
  laugh: recipe(0.6, (s, o) => {
    for (let i = 0; i < 4; i++) tone(s, o, { type: 'sawtooth', freq: 520 - i * 40, slide: 300 - i * 30, duration: 0.11, volume: 0.09, after: i * 0.16, wobble: { rate: 30, depth: 40 }, filter: band(1300, 700, 3) });
  }),
  freed: recipe(0.3, (s, o) => {
    notes(s, o, [220, 277, 330], 0.1, { type: 'sawtooth', duration: 0.45, volume: 0.05, filter: low(1800, 700) });
    thump(s, o, 100, 50, 0.25, 0.14);
  }),
  rescued: recipe(0.3, (s, o) => {
    notes(s, o, [262, 330, 392, 523], 0.09, { type: 'sawtooth', duration: 0.6, volume: 0.05, filter: low(2400, 900) });
    tone(s, o, { type: 'sine', freq: 65, slide: 65, duration: 0.9, volume: 0.14, attack: 0.1 });
  }),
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
  deploy: recipe(0.3, (s, o) => {
    noise(s, o, { duration: 0.12, volume: 0.1, filter: band(900, 400, 2) });
    thump(s, o, 140, 55, 0.18, 0.18);
    tone(s, o, { type: 'sawtooth', freq: 110, slide: 220, duration: 0.25, volume: 0.05, after: 0.08, filter: low(900) });
  }),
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
  warn: recipe(0.2, (s, o) => notes(s, o, [110, 117], 0.1, { type: 'sawtooth', duration: 0.18, volume: 0.08, filter: low(900, 400) })),
  // Four voices for the planets' own effects, picked by name.
  alienPop: recipe(0.12, (s, o) => {
    tone(s, o, { type: 'sine', freq: 120, slide: 360, duration: 0.16, volume: 0.1 });
    noise(s, o, { duration: 0.08, volume: 0.05, filter: band(700, 1500, 3) });
  }),
  alienZap: recipe(0.12, (s, o) => tone(s, o, { type: 'sawtooth', freq: 1100, slide: 140, duration: 0.2, volume: 0.07, wobble: { rate: 35, depth: 120 } })),
  alienRumble: recipe(0.2, (s, o) => noise(s, o, { duration: 0.45, volume: 0.15, rate: 0.4, filter: low(900, 120, 3) })),
  alienChime: recipe(0.15, (s, o) => notes(s, o, [233, 349, 466], 0.05, { type: 'sawtooth', duration: 0.3, volume: 0.04, filter: low(1600, 500) })),
};

/** The sound of each weapon as it fires; null is a weapon that makes none of its own. */
export const WEAPON_SOUNDS = Object.freeze({
  blaster: 'blaster', laser: 'laser', orbital: null, bombard: 'meteorFall', forcefield: 'field',
  cryo: 'cryo', missile: 'launch', dice: 'dice', flamer: 'flame', chakram: 'chakram', rivet: 'rivet',
  leech: 'leech', repulsor: 'repulse', mine: 'mineDrop', arc: 'zap', venom: 'lob', rail: 'rail', saw: 'saw',
  sunbeam: 'sunbeam',
  // The expansion: weapons that tick constantly, orbit or fly as drones stay silent; their hits are heard.
  nova: 'lob', sunmarks: 'field', corona: 'aura', nullray: 'nullHum', implosion: 'lob', eclipse: 'crush', tetherknot: 'mineDrop',
  burrower: 'mineDrop', thornring: 'lash', symbiote: 'aura', shardbelt: 'rotor', rotorhalo: 'rotor', laserfence: 'zap', nanite: 'aura',
  soultether: null, deathknell: 'bell', spirits: null, summoning: 'summon', hauntpack: 'aura',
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
  leech: 'heal', orbHit: 'orbHit', cryoHit: 'cryoHit', slice: 'slice',
  reflect: 'ping', prisonShot: 'turret', prisonMortar: 'thump', prisonBreak: 'unlock',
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
