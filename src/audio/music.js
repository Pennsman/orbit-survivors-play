// Plays tracks.js through the synthesizer, a bar at a time, a little ahead of the clock.
import { barNotes, tempoFor, trackFor, MOODS } from './tracks.js?v=e6a436d';
import { midiHz } from './synth.js?v=e6a436d';

const AHEAD = 0.35; // seconds of music scheduled in advance

export function createMusic(synth, output) {
  let next = 0;   // when the next bar starts
  let bar = 0;
  let playing = null;

  function note(n, at, step) {
    const duration = n.length * step;
    if (n.voice === 'pad') {
      for (const detune of [-8, 8]) {
        synth.tone({ at, freq: midiHz(n.midi), type: 'sawtooth', detune, duration: duration * 1.1, volume: 0.022, attack: duration * 0.35, hold: duration * 0.35, filter: { type: 'lowpass', freq: 900 }, to: output });
      }
    } else if (n.voice === 'bass') {
      synth.tone({ at, freq: midiHz(n.midi), type: n.wave, duration, volume: n.wave === 'sine' || n.wave === 'triangle' ? 0.16 : 0.08, attack: 0.01, hold: duration * 0.4, filter: { type: 'lowpass', freq: 520 }, to: output });
    } else if (n.voice === 'lead') {
      synth.tone({ at, freq: midiHz(n.midi), type: n.wave, duration: duration * 1.4, volume: n.wave === 'sine' || n.wave === 'triangle' ? 0.07 : 0.032, attack: 0.012, filter: { type: 'lowpass', freq: 2600, to: 700 }, to: output });
    } else if (n.voice === 'kick') {
      synth.tone({ at, freq: 140, slide: 42, type: 'sine', duration: 0.16, volume: 0.28, to: output });
    } else if (n.voice === 'snare') {
      synth.noise({ at, duration: 0.14, volume: 0.1, filter: { type: 'bandpass', freq: 1800, q: 0.9 }, to: output });
    } else {
      synth.noise({ at, duration: 0.04, volume: 0.04, filter: { type: 'highpass', freq: 7000 }, to: output });
    }
  }

  return {
    get bar() { return bar; },
    /** Schedules whatever is due. `id` is a planet or 'station'; `mood` as in tracks.js. */
    update(id, mood) {
      const now = synth.context.currentTime;
      // A new place starts at once from the top; after a pause the clock is caught up, not replayed.
      if (id !== playing) {
        playing = id;
        bar = 0;
        next = Math.max(next, now + 0.05);
      }
      if (next < now) next = now + 0.05;
      while (next < now + AHEAD) {
        const step = 60 / tempoFor(trackFor(id), mood) / 4;
        for (const n of barNotes(id, bar, mood)) note(n, next + n.at * step, step);
        next += step * 16;
        bar++;
      }
    },
    stop() {
      playing = null;
    },
  };
}

export { MOODS };
