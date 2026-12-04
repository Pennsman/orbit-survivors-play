// A tiny synthesizer on Web Audio: pitched tones and filtered noise with short envelopes. Everything
// the game plays is made here, so there are no sound files to load.

export const midiHz = (note) => 440 * 2 ** ((note - 69) / 12);

export function createSynth(context, output) {
  // One second of white noise, shared by every hiss, crash and drum.
  const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  let live = 0;

  /** Rise to `volume` over `attack`, hold, then die away by the end. */
  function envelope(gain, at, duration, volume, attack, hold) {
    const g = gain.gain;
    g.setValueAtTime(0.0001, at);
    g.linearRampToValueAtTime(volume, at + attack);
    if (hold > 0) g.setValueAtTime(volume, at + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, at + duration);
  }

  function chain(source, { at, duration, volume, attack = 0.004, hold = 0, filter, pan = 0, tremolo, to = output }) {
    let node = source;
    const parts = [source];
    if (filter) {
      const f = context.createBiquadFilter();
      f.type = filter.type ?? 'lowpass';
      f.frequency.setValueAtTime(filter.freq, at);
      if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, at + duration);
      f.Q.value = filter.q ?? 0.8;
      node.connect(f);
      node = f;
      parts.push(f);
    }
    const gain = context.createGain();
    envelope(gain, at, duration, volume, Math.min(attack, duration * 0.9), hold);
    node.connect(gain);
    parts.push(gain);
    node = gain;
    // Tremolo: the loudness throbs `rate` times a second, by `depth` (0..1).
    if (tremolo) {
      const throb = context.createGain();
      throb.gain.value = 1 - tremolo.depth / 2;
      const lfo = context.createOscillator();
      const depth = context.createGain();
      lfo.frequency.value = tremolo.rate;
      depth.gain.value = tremolo.depth / 2;
      lfo.connect(depth).connect(throb.gain);
      lfo.start(at);
      lfo.stop(at + duration + 0.02);
      node.connect(throb);
      parts.push(throb, depth, lfo);
      node = throb;
    }
    if (pan && context.createStereoPanner) {
      const p = context.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p);
      node = p;
      parts.push(p);
    }
    node.connect(to);
    live++;
    source.onended = () => {
      live--;
      for (const part of parts) part.disconnect();
    };
  }

  return {
    context,
    /** Sounds still playing. */
    get live() { return live; },
    /** A pitched note sliding from `freq` to `slide`; `wobble` is `{rate, depth}` vibrato in Hz. */
    tone({ at, freq, slide, type = 'square', duration = 0.1, volume = 0.2, detune = 0, wobble, ...rest }) {
      const osc = context.createOscillator();
      osc.type = type;
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(Math.max(20, freq), at);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), at + duration);
      if (wobble) {
        const lfo = context.createOscillator();
        const depth = context.createGain();
        lfo.frequency.value = wobble.rate;
        depth.gain.value = wobble.depth;
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(at);
        lfo.stop(at + duration);
      }
      chain(osc, { at, duration, volume, ...rest });
      osc.start(at);
      osc.stop(at + duration + 0.02);
    },
    /** A burst of noise; shape it with `filter`. `rate` below 1 makes it rumble. */
    noise({ at, duration = 0.2, volume = 0.2, rate = 1, ...rest }) {
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      source.playbackRate.value = rate;
      chain(source, { at, duration, volume, ...rest });
      // A different stretch of the noise each time.
      source.start(at, (at * 7.3) % 0.9);
      source.stop(at + duration + 0.02);
    },
  };
}
