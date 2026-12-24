// The score: one endless pattern in many layers, where the fight decides which layers are heard. Shared with Skydelver.
//   rest (title, station) -> explore (drone, a plucked tune, a lonely voice) -> hunted (bass, frame drum)
//   -> battle (war drums, strings, anvil) -> boss (horns, choir, double drums)
// The layers always run in step, so they can come in the moment a fight starts and thin out slowly after it.
// Each planet plays it in its own key, scale, tempo and instruments. Pure.

export const LEVELS = Object.freeze({ rest: 0, explore: 1, hunted: 2, battle: 3, boss: 4 });
const BPM = [80, 88, 98, 106, 114];

/** How loud each layer is at each level. */
export const MIX = Object.freeze({
  drone: [0.95, 0.9, 0.75, 0.6, 0.6],
  choir: [0.4, 0.22, 0.28, 0.3, 0.85],
  tune: [0.8, 0.8, 0.55, 0, 0],
  voice: [0.7, 0.6, 0, 0, 0],
  frame: [0, 0.45, 0.8, 0.6, 0.3],
  shake: [0, 0, 0.7, 1, 1],
  bass: [0, 0, 0.75, 0.95, 1],
  strings: [0, 0, 0, 0.8, 1],
  drums: [0, 0, 0.3, 1, 1.1],
  anvil: [0, 0, 0, 0.5, 0.95],
  horn: [0, 0, 0, 0.5, 1],
});
/** Battle music sits under the guns, not on top of them. */
export const TRIM = Object.freeze([1.3, 1.25, 0.85, 0.56, 0.52]);

export const SCALES = Object.freeze({
  desert: [0, 1, 4, 5, 7, 8, 10], // phrygian dominant, the scale of Skydelver's dunes
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  byzantine: [0, 1, 4, 5, 7, 8, 11],
});

// `key`: semitones from A. `pace` scales the tempo. `roots`: the bass's scale degree in each of eight bars.
// `tune`, `voice` and `strings` name the instruments; `metal` is how much the anvil is heard.
const style = (key, scale, pace, tune, voice, strings, metal, roots) => Object.freeze({ key, scale, pace, tune, voice, strings, metal, roots });
export const STYLES = Object.freeze({
  station: style(-2, 'lydian', 0.9, 'glass', 'theremin', 'str', 0, [0, 0, 1, 1, 0, 0, 4, 4]),
  'pale-reach': style(0, 'dorian', 1, 'glass', 'theremin', 'str', 0.6, [0, 0, 3, 0, 0, 0, -1, 0]),
  'cinder-maw': style(-4, 'phrygian', 1.04, 'oud', 'reed', 'str', 1, [0, 0, 1, 0, 0, 0, -1, 1]),
  'glass-hollow': style(3, 'lydian', 0.94, 'glass', 'theremin', 'synth', 0.3, [0, 0, 1, 0, 4, 4, 1, 0]),
  'iron-works': style(-5, 'minor', 1.06, 'wire', 'reed', 'synth', 1.4, [0, 0, 0, 0, -2, -2, -1, -1]),
  'verdant-deep': style(2, 'dorian', 0.98, 'mallet', 'reed', 'str', 0.2, [0, 0, 3, 3, 0, 0, -1, 0]),
  'tidal-shelf': style(-1, 'mixolydian', 0.93, 'mallet', 'theremin', 'str', 0.3, [0, 0, -1, -1, 3, 3, 0, 0]),
  'dune-sea': style(0, 'desert', 1, 'oud', 'reed', 'str', 0.8, [0, 0, 1, 0, 0, 0, -1, 0]),
  'storm-spire': style(1, 'harmonic', 1.08, 'wire', 'theremin', 'str', 0.9, [0, 0, -2, -2, 3, 3, 4, 4]),
  'brood-hollow': style(-3, 'phrygian', 0.95, 'mallet', 'theremin', 'str', 0.4, [0, 0, 0, 1, 0, 0, 1, -1]),
  'neon-circuit': style(4, 'minor', 1.12, 'wire', 'theremin', 'synth', 0.5, [0, 0, -2, -2, 2, 2, -1, -1]),
  'wreck-yard': style(-5, 'harmonic', 0.92, 'wire', 'reed', 'str', 1.4, [0, 0, 3, 0, -2, -2, 4, 4]),
  'corona-forge': style(2, 'byzantine', 1.08, 'oud', 'reed', 'str', 1.3, [0, 0, 1, 1, 0, 0, 4, 1]),
});
export const styleFor = (id) => STYLES[id] ?? STYLES['pale-reach'];

/** Semitones above the key for a step of the style's scale. */
export function degree(style, d) {
  const scale = SCALES[style.scale];
  return scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
}

const hits = (text) => [...text].map((c) => ({ X: 1, x: 0.68, o: 0.4 })[c] ?? 0);
const PATTERNS = {
  low: ['X..x..X...x.X...', 'X..x..X...x.X.xx', 'X.....X.x...X...'].map(hits),
  lowBoss: ['X.x...X.x.X...x.', 'X.xx..X.x.X.x.xx'].map(hits),
  mid: ['....X..o....X.oo', '..o.X..o..o.X...', '....X.oo....XoXx'].map(hits),
  fill: hits('x.xxX.xxX.XXXXXX'),
  frame: ['X..o..x...o.x...', 'X..o..x.o.o.x.oo'].map(hits),
  rim: ['....x.......x..o', '..o.x...o...x.o.'].map(hits),
  shake: hits('x.oxx.oxx.oxx.ox'),
  anvil: ['............X...', '....x.......X...'].map(hits),
  bass: ['X.x.x.x.X.x.x.xx', 'X..x..x.X..x..x.'].map(hits),
  strings: hits('XoxoXoxoXoxoXoxo'),
};
const RIFFS = [
  [0, 0, 1, 0, 4, 0, 1, 0, 0, 0, 1, 0, 5, 4, 1, 0], [0, 0, 4, 0, 5, 0, 4, 1, 0, 0, 4, 0, 7, 5, 4, 1],
  [7, 0, 5, 0, 4, 0, 5, 0, 7, 0, 8, 7, 5, 4, 1, 0], [0, 2, 4, 2, 0, 2, 4, 2, 0, 2, 5, 2, 0, 2, 4, 1],
];
// Phrases as [sixteenth, scale step].
const TUNES = [
  [[0, 0], [3, 1], [4, 2], [8, 1], [10, 0]], [[0, 4], [2, 5], [4, 4], [7, 2], [8, 1], [12, 0]],
  [[0, 0], [6, 4], [8, 5], [11, 4], [12, 2]], [[4, 7], [6, 5], [7, 4], [10, 2], [12, 1], [14, 0]],
];
const CALLS = [[[0, 4], [8, 5]], [[0, 4], [6, 2], [10, 1]], [[0, 0]], [[4, 7], [10, 5]]];

/** Which level fits: quick to rise, slow to settle, never flickering between two. `heat` is 0..1. */
export function nextLevel(level, { heat, boss, resting }) {
  if (resting) return LEVELS.rest;
  if (boss) return LEVELS.boss;
  const fits = heat > 0.42 ? LEVELS.battle : heat > 0.12 ? LEVELS.hunted : LEVELS.explore;
  if (fits < level && level < LEVELS.boss && heat > [0, 0, 0.06, 0.26][level]) return level;
  return fits;
}

/** Writes the score a sixteenth at a time. */
export function createScore(seed = 5) {
  let random = seed;
  const rnd = () => { random = (random * 16807) % 2147483647; return random / 2147483647; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  let id = 'station';
  let style = styleFor(id);
  let step = 0;
  let bar = 0;
  let section = 0;
  let accent = false;
  let bpm = BPM[0];
  let now = null;

  function newBar(level) {
    const b = bar % 8;
    if (b === 0 || !now) {
      now = { ...now, riff: RIFFS[section++ % RIFFS.length], bass: pick(PATTERNS.bass), frame: pick(PATTERNS.frame), anvil: pick(PATTERNS.anvil) };
    }
    if (b % 2 === 0 || !now.low) {
      now.low = pick(level === LEVELS.boss ? PATTERNS.lowBoss : PATTERNS.low);
      now.rim = pick(PATTERNS.rim);
    }
    now.mid = b === 7 ? PATTERNS.fill : pick(PATTERNS.mid);
    now.tune = b % 2 === 0 || rnd() < 0.3 ? pick(TUNES) : null;
    now.call = b === 2 || b === 6 ? pick(CALLS) : null;
    // A long battle breathes: every fourth section opens with the drums and bass alone.
    now.bare = level === LEVELS.battle && section % 4 === 0 && b < 4;
  }

  return {
    get style() { return style; },
    get bar() { return bar; },
    get step() { return step; },
    /** Moves to another place: a fresh start in its own key. */
    travel(place) {
      if (place === id) return;
      id = place;
      style = styleFor(place);
      step = 0;
      bar = 0;
      now = null;
    },
    /** A fight just broke out: the next beat lands with everything. */
    strike() { accent = true; },
    /**
     * The next sixteenth at `level`: `{seconds, notes: [{name, variant, semi, gain, layer, late}]}`.
     */
    next(level) {
      if (step === 0 || !now) newBar(level);
      const notes = [];
      const i = step;
      const { key } = style;
      const chord = style.roots[bar % 8];
      const above = (d) => key + degree(style, chord + d); // counted along the scale, so nothing leaves the key
      const root = above(0);
      const alive = 0.93 + rnd() * 0.14;
      const two = Math.floor(rnd() * 2);
      const heard = (layer) => MIX[layer][level] > 0;
      const add = (name, layer, semi, gain, variant = 0, late = 0) => { if (gain > 0) notes.push({ name, layer, semi, gain, variant, late }); };
      if (accent && i % 2 === 0) {
        accent = false;
        add('m_low', 'drums', 0, 1.1);
        add('m_anvil', 'anvil', 0, 0.8);
        add('m_horn', 'horn', root - 12, 0.8);
      }
      if (heard('drums')) {
        add('m_low', 'drums', 0, now.low[i] * alive, two);
        add('m_mid', 'drums', i > 7 ? -2 : 0, now.mid[i] * alive * 0.9, two);
      }
      if (heard('frame')) {
        add('m_frame', 'frame', 0, now.frame[i] * alive, two);
        add('m_rim', 'frame', 0, now.rim[i] * alive * 0.8, two);
      }
      if (heard('shake')) add('m_shake', 'shake', 0, PATTERNS.shake[i] * alive, two);
      if (heard('anvil')) add('m_anvil', 'anvil', 0, now.anvil[i] * alive * 0.8 * style.metal);
      if (heard('bass')) add('m_bass', 'bass', root + (i === 14 ? 12 : 0), now.bass[i] * alive);
      if (heard('strings') && !now.bare) {
        const semi = above(now.riff[i]);
        const boss = level === LEVELS.boss;
        add(`m_${style.strings}`, 'strings', semi - (boss ? 12 : 0), PATTERNS.strings[i] * alive, two);
        if (boss && i % 4 === 0) add(`m_${style.strings}`, 'strings', semi, 0.6 * alive, 1 - two);
      }
      if (heard('horn')) {
        if (level === LEVELS.boss && ((i === 0 && bar % 2 === 0) || (i === 10 && bar % 4 === 3))) {
          add('m_horn', 'horn', root, 0.85);
          if (i === 0) add('m_horn', 'horn', root - 12, 0.8);
        } else if (level === LEVELS.battle && i === 0 && bar % 8 === 2) add('m_horn', 'horn', root, 0.85);
      }
      if (heard('tune') && now.tune) {
        const low = section % 2 ? 12 : 0;
        const variants = style.tune === 'glass' ? 1 : 2;
        for (const [at, d] of now.tune) {
          // The glass is tuned an octave up already.
          if (at === i) add(`m_${style.tune}`, 'tune', above(d) - low, 0.75 + rnd() * 0.25, two % variants, rnd() * 0.012);
        }
      }
      if (heard('voice') && now.call) {
        for (const [at, d] of now.call) if (at === i) add(`m_${style.voice}`, 'voice', key + degree(style, d) - (style.voice === 'theremin' && d > 5 ? 12 : 0), 0.9);
      }
      bpm += (BPM[level] * style.pace - bpm) * 0.12;
      if (++step > 15) {
        step = 0;
        bar++;
      }
      return { seconds: 15 / bpm, notes };
    },
  };
}
