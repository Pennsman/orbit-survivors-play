// The music: one track for each planet and one for the station, written out bar by bar from a few
// numbers each. Pure.
import { createRng } from '../core/rng.js?v=e6a436d';

export const SCALES = Object.freeze({
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentatonic: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
});

// `root` is a midi note for the bass; `chords` are scale degrees, one per bar. `busy` (0..1) is how
// many notes the tune plays; `beat` picks a drum pattern.
const track = (bpm, root, scale, chords, lead, bass, busy, beat) => Object.freeze({ bpm, root, scale, chords, lead, bass, busy, beat });

export const TRACKS = Object.freeze({
  station: track(72, 38, 'lydian', [0, 1, 4, 3], 'sine', 'sine', 0.25, 'none'),
  'pale-reach': track(96, 36, 'dorian', [0, 3, 0, 6], 'triangle', 'triangle', 0.4, 'steady'),
  'cinder-maw': track(108, 33, 'phrygian', [0, 1, 0, 5], 'sawtooth', 'sawtooth', 0.45, 'tribal'),
  'glass-hollow': track(88, 40, 'lydian', [0, 1, 5, 4], 'sine', 'triangle', 0.55, 'sparse'),
  'iron-works': track(118, 31, 'minor', [0, 0, 5, 6], 'square', 'square', 0.5, 'machine'),
  'verdant-deep': track(94, 38, 'pentatonic', [0, 2, 1, 3], 'triangle', 'sine', 0.6, 'tribal'),
  'tidal-shelf': track(84, 34, 'mixolydian', [0, 6, 3, 4], 'sine', 'triangle', 0.4, 'sparse'),
  'dune-sea': track(100, 35, 'harmonic', [0, 4, 3, 4], 'sawtooth', 'triangle', 0.5, 'tribal'),
  'storm-spire': track(124, 37, 'minor', [0, 5, 2, 6], 'triangle', 'sawtooth', 0.55, 'steady'),
  'brood-hollow': track(90, 30, 'phrygian', [0, 1, 6, 1], 'square', 'sine', 0.35, 'sparse'),
  'neon-circuit': track(128, 33, 'dorian', [0, 5, 3, 4], 'square', 'sawtooth', 0.75, 'machine'),
  'wreck-yard': track(80, 29, 'harmonic', [0, 5, 0, 4], 'triangle', 'square', 0.3, 'machine'),
  'corona-forge': track(132, 36, 'harmonic', [0, 3, 5, 4], 'sawtooth', 'sawtooth', 0.65, 'steady'),
});

export const trackFor = (id) => TRACKS[id] ?? TRACKS['pale-reach'];

/** How the fighting changes things. */
export const MOODS = Object.freeze({ station: 0, calm: 1, combat: 2, boss: 3 });

export const tempoFor = (track, mood) => track.bpm + (mood === MOODS.boss ? 18 : mood === MOODS.combat ? 4 : 0);

// Drum hits per sixteenth: k kick, s snare, h hat.
const BEATS = {
  none: ['', '', ''],
  sparse: ['k...............', '........s.......', '..h...h...h...h.'],
  steady: ['k.......k.......', '....s.......s...', 'h.h.h.h.h.h.h.h.'],
  tribal: ['k..k..k...k.....', '....s.......s.s.', '..h..h..h..h..h.'],
  machine: ['k...k...k...k...', '....s.......s...', 'hhh.hhh.hhh.hhhh'],
  boss: ['k.k...k.k.k...kk', '....s.......s.ss', 'hhhhhhhhhhhhhhhh'],
};

/** The midi note of a scale degree above the track's root, `octave` octaves up. */
export function degreeNote(track, degree, octave = 0) {
  const scale = SCALES[track.scale];
  const step = ((degree % scale.length) + scale.length) % scale.length;
  return track.root + scale[step] + 12 * (octave + Math.floor(degree / scale.length));
}

/**
 * The notes of bar `bar`: `[{at, length (both in sixteenths), voice, midi?, wave?}]`, voice one of pad,
 * bass, lead, kick, snare, hat. The same inputs always give the same bar; the tune repeats every eight.
 */
export function barNotes(id, bar, mood) {
  const t = trackFor(id);
  const notes = [];
  const chord = t.chords[bar % t.chords.length];
  const fighting = mood >= MOODS.combat;
  const boss = mood === MOODS.boss;
  // A held chord underneath.
  for (const [i, step] of [0, 2, 4].entries()) notes.push({ at: 0, length: 16, voice: 'pad', midi: degreeNote(t, chord + step, 2) + (boss && i === 1 ? 12 : 0) });

  // Bass: long notes when quiet, driving eighths in a fight.
  const pattern = boss ? [0, 2, 4, 6, 8, 10, 12, 14] : fighting ? [0, 3, 6, 8, 11, 14] : mood === MOODS.calm ? [0, 8] : [0];
  pattern.forEach((at, i) => notes.push({
    at, length: boss ? 2 : fighting ? 2 : mood === MOODS.calm ? 7 : 14, voice: 'bass', wave: t.bass,
    midi: degreeNote(t, chord + (i % 4 === 3 ? 4 : 0), 0),
  }));

  // The tune: chord tones on the strong beats, neighbours between.
  const rng = createRng((t.root * 977 + (bar % 8) * 131 + t.bpm) >>> 0);
  const busy = Math.min(0.9, t.busy * (boss ? 1.4 : fighting ? 1.1 : 0.7));
  for (let at = 0; at < 16; at += 2) {
    if (rng() > busy) continue;
    const strong = at % 8 === 0;
    const offset = strong ? [0, 2, 4][Math.floor(rng() * 3)] : Math.floor(rng() * 7);
    notes.push({ at, length: rng() < 0.3 ? 4 : 2, voice: 'lead', wave: t.lead, midi: degreeNote(t, chord + offset, 3) });
  }

  // Drums join with the fighting; a calm surface keeps only the lightest of them.
  if (mood !== MOODS.station && t.beat !== 'none') {
    const [kick, snare, hat] = BEATS[boss ? 'boss' : t.beat];
    for (let at = 0; at < 16; at++) {
      if (fighting && kick[at] === 'k') notes.push({ at, length: 1, voice: 'kick' });
      if (fighting && snare[at] === 's') notes.push({ at, length: 1, voice: 'snare' });
      if (hat[at] === 'h' && (fighting || at % 4 === 2)) notes.push({ at, length: 1, voice: 'hat' });
    }
  }
  return notes;
}
