// Plays score.js: keeps a gain for every layer, follows the fight, and queues notes a little ahead of the clock.
import { createScore, nextLevel, LEVELS, MIX, TRIM } from './score.js?v=65cfb4c';

const AHEAD = 0.25;   // seconds of music queued in advance
const OPEN = 14000;   // the filter when nothing muffles the music

export function createMusic(context, output, bank) {
  const score = createScore();
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = OPEN;
  filter.Q.value = 0.4;
  filter.connect(output);
  const layers = {};
  for (const name of Object.keys(MIX)) {
    layers[name] = context.createGain();
    layers[name].gain.value = 0;
    layers[name].connect(filter);
  }
  let level = LEVELS.rest;
  let heat = 0;
  let hold = 0;   // seconds the fight's music lingers before it starts to settle
  let last = 0;
  let next = 0;
  let cut = OPEN;
  let loops = null;
  let mixed = false;

  function mix(at) {
    for (const [name, gains] of Object.entries(MIX)) {
      const { gain } = layers[name];
      const to = gains[level] * TRIM[level];
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(to, at, to > gain.value ? 0.12 : level < LEVELS.hunted ? 1.6 : 0.8);
    }
  }

  function tune(slide = 0.8) {
    for (const loop of loops) loop.playbackRate.setTargetAtTime(2 ** (score.style.key / 12), context.currentTime, slide);
  }

  /** The drone and choir run without end underneath; the rest waits until they are drawn. */
  function startLoops() {
    if (loops) return true;
    const buffers = [['m_drone', 'drone'], ['m_choir', 'choir']].map(([name, layer]) => [bank.buffer(context, name), layer]);
    if (buffers.some(([buffer]) => !buffer)) return false;
    loops = buffers.map(([buffer, layer]) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(layers[layer]);
      source.start();
      return source;
    });
    tune(0.01);
    return true;
  }

  function play({ name, variant, semi, gain, layer, late }, at) {
    const buffer = bank.buffer(context, name, variant) ?? bank.buffer(context, name);
    if (!buffer) return;
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** (semi / 12);
    volume.gain.value = gain;
    source.connect(volume).connect(layers[layer]);
    source.start(at + late);
    source.onended = () => volume.disconnect();
  }

  return {
    get level() { return level; },
    get heat() { return heat; },
    get bar() { return score.bar; },
    get style() { return score.style; },
    /**
     * Call often. `place` is a planet or 'station'; `heat` 0..1 how hard the fight is; `muffled` 0..1 closes the
     * filter (a menu, or a hero close to death).
     */
    update({ place, heat: want, boss, resting, muffled }) {
      if (!startLoops()) return;
      const t = context.currentTime;
      const dt = Math.min(0.5, Math.max(0, t - last));
      last = t;
      const before = score.style;
      score.travel(place);
      if (score.style !== before) tune();
      const goal = resting ? 0 : want;
      if (goal >= heat) {
        heat += (goal - heat) * Math.min(1, dt * 4);
        hold = 2.5;
      } else if ((hold -= dt) <= 0) heat += (goal - heat) * Math.min(1, dt * 0.3);
      const fits = nextLevel(level, { heat, boss, resting });
      if (fits !== level || !mixed) {
        if (fits >= LEVELS.battle && fits > level) score.strike();
        level = fits;
        mixed = true;
        mix(t);
      }
      const to = OPEN * (520 / OPEN) ** muffled;
      if (Math.abs(to - cut) > 1) {
        cut = to;
        filter.frequency.setTargetAtTime(cut, t, 0.15);
      }
      if (next < t) next = t + 0.06; // after a pause the clock is caught up, not replayed
      while (next < t + AHEAD) {
        const { notes, seconds } = score.next(level);
        for (const note of notes) play(note, next);
        next += seconds;
      }
    },
  };
}
