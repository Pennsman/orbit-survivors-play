// The sound workshop: draws a sound as sample data, once, so playing it costs a single buffer however rich it is.
// Shared with Skydelver. A weapon is built like a real one: a hard crack (the first milliseconds), a body that
// drops in pitch, a layer of character, then grit and a short room. Pure: no browser in here.
export const SR = 32000;
export const TAU = Math.PI * 2;
const { sin, exp, tanh, abs, min, max, pow, round } = Math;

let seed = 1;
let lean = 1;
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const nz = () => rnd() * 2 - 1;
export const rr = (a, b) => a + rnd() * (b - a);

class Snd {
  constructor(dur) { this.n = round(dur * SR); this.b = new Float32Array(this.n); }
  // o: { t: start, a: attack, d: decay time constant, len }
  each(o, fn) { const i0 = round((o.t || 0) * SR), a = max(1, (o.a === undefined ? 0.0008 : o.a) * SR), d = o.d * SR, N = min(this.n - i0, round((o.len || o.d * 7) * SR)), rel = min(N, 200); for (let i = 0; i < N; i++) { let e = i < a ? i / a : exp(-(i - a) / d); if (N - i < rel) e *= (N - i) / rel; this.b[i0 + i] += fn(i / SR, i) * e; } return this; }
  // pitched body: slides from f0 to f1 with time constant p; drive adds the harmonics small speakers need to hear a low thump
  thump(v, f0, f1, p, o, drive = 1.6) { let ph = 0; const k = lean / tanh(drive); return this.each({ ...o, d: o.d * lean }, (t) => { ph += TAU * (f1 + (f0 - f1) * exp(-t / p)) / SR; return v * tanh(sin(ph) * drive) * k; }); }
  // swept, filtered noise. type: lp | bp | hp
  noise(v, type, f0, f1, q, o, p) { let lo = 0, bd = 0; const k = 1 / q, T = p || o.d * 1.5; return this.each(o, (t) => { const h = f1 + (f0 - f1) * exp(-t / T), f = 2 * sin(Math.PI * min(0.24, h / SR)), x = nz() * (type === 'hp' ? 1.2 : min(5, Math.sqrt(SR * 0.5 / (type === 'lp' ? h : h / q))));   // narrow bands get the gain they lose
    for (let j = 0; j < 2; j++) { lo += f * 0.5 * bd; const hi = x - lo - k * bd; bd += f * 0.5 * hi; if (j) return v * (type === 'lp' ? lo : type === 'bp' ? bd * k * 1.4 : hi); } }); }
  fm(v, f0, f1, p, ratio, ind, indD, o) { let c = 0, m = 0; return this.each(o, (t) => { const f = f1 + (f0 - f1) * exp(-t / p); c += TAU * f / SR; m += TAU * f * ratio / SR; return v * sin(c + sin(m) * ind * exp(-t / indD)); }); }
  // detuned saws through a falling lowpass
  saw(v, f0, f1, p, c0, c1, o, det = 0.007, q = 0.8) { const ph = [rnd(), rnd(), rnd()]; let lo = 0, bd = 0; return this.each(o, (t) => { const f = f1 + (f0 - f1) * exp(-t / p); let x = 0; for (let j = 0; j < 3; j++) { const dt = f * (1 + (j - 1) * det) / SR; let q = ph[j] += dt; if (q >= 1) q = ph[j] -= 1; let s = 2 * q - 1; if (q < dt) { const u = q / dt; s -= u + u - u * u - 1; } else if (q > 1 - dt) { const u = (q - 1) / dt; s -= u * u + u + u + 1; } x += s; } const g = 2 * sin(Math.PI * min(0.24, (c1 + (c0 - c1) * exp(-t / (o.d * 1.2))) / SR / 2)); for (let j = 0; j < 2; j++) { lo += g * bd; bd += g * (x / 3 - lo - bd / q); } return v * lo; }); } // two small filter steps a sample: one goes unstable up high
  // struck metal or glass: inharmonic partials, high ones die first
  metal(v, f, o, set = [1, 1.51, 2.27, 2.93, 4.1, 5.43]) { set.forEach((r, i) => { const fr = f * r * rr(0.99, 1.01), w = TAU * fr / SR, a = v / (1 + i * 0.55); if (fr < SR * 0.45) this.each({ ...o, d: o.d / (1 + i * 0.5) }, (t, n) => a * sin(w * n + i)); }); return this; }
  click(v, t = 0) { return this.noise(v, 'hp', 5200, 2600, 0.7, { t, a: 0.0002, d: 0.0022 }); }
  // plucked string (Karplus-Strong)
  pluck(v, f, damp, bright, o = {}) { const N = round(SR / f), l = new Float32Array(N); let y = 0; for (let i = 0; i < N; i++) { y += bright * (nz() - y); l[i] = y; } let i0 = round((o.t || 0) * SR), k = 0, p = 0; for (let i = i0; i < this.n; i++) { const x = l[k], z = l[(k + 1) % N]; this.b[i] += v * x; p = (x + z) * 0.5 * damp; l[k] = p; k = (k + 1) % N; } return this; }
  drive(g) { const b = this.b, k = 1 / tanh(g); for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * g) * k; return this; }
  hp(f) { const b = this.b, a = exp(-TAU * f / SR); let x0 = 0, y = 0; for (let i = 0; i < b.length; i++) { const x = b[i]; y = a * (y + x - x0); x0 = x; b[i] = y; } return this; }
  lp(f) { const b = this.b, a = 1 - exp(-TAU * f / SR); let y = 0, z = 0; for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); z += a * (y - z); b[i] = z; } return this; }
  // hall: a few damped feedback delays; size scales their length
  room(mix, fb = 0.6, size = 1, damp = 0.35) { const b = this.b, dry = b.slice(); for (const [d, s] of [[0.0297, 1], [0.0371, -1], [0.0411, 1], [0.0533, -1]]) { const N = round(d * size * SR), l = new Float32Array(N); let k = 0, y = 0; for (let i = 0; i < b.length; i++) { const o = l[k]; y += (1 - damp) * (o - y); l[k] = dry[i] + y * fb; k = (k + 1) % N; b[i] += o * mix * s * 0.5; } } return this; }
  // transient: lift the first milliseconds over everything after them
  snap(a, d) { const b = this.b, D = d * SR; for (let i = 0; i < b.length; i++) b[i] *= 1 + a * exp(-i / D); return this; }
  fade(t = 0.03) { const N = min(this.n, round(t * SR)); for (let i = 0; i < N; i++) this.b[this.n - 1 - i] *= i / N; return this; }
  // make a seamless loop by folding the last x seconds over the start
  loop(x) { const N = round(x * SR), out = this.b.slice(0, this.n - N); for (let i = 0; i < N; i++) { const u = i / N; out[i] = out[i] * Math.sqrt(u) + this.b[this.n - N + i] * Math.sqrt(1 - u); } this.b = out; this.n = out.length; return this; }
}
export const S = (seconds) => new Snd(seconds);

// loudness: the loudest 60 ms, measured above the deep bass that phone speakers cannot play
export function loud(b) { const N = round(0.06 * SR), a = exp(-TAU * 170 / SR); let x0 = 0, y = 0, sum = 0, best = 0; const q = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { y = a * (y + b[i] - x0); x0 = b[i]; q[i] = y * y; sum += q[i]; if (i >= N) sum -= q[i - N]; if (sum > best) best = sum; } return Math.sqrt(best / min(N, b.length)); }

/**
 * Draws one variant of `recipe` ({variants, db, make, snap?, loop?, instrument?}): the same name and variant always
 * give the same samples. Levelled by loudness, so `db` compares fairly between a click and an explosion.
 */
export function render(name, recipe, variant) {
  seed = 7919 * (variant + 1);
  for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0;
  lean = recipe.instrument ? 1 : 0.72; // effects are kept tight, instruments ring
  const s = recipe.make(variant).hp(recipe.instrument ? 28 : 38);
  if (recipe.snap) s.snap(...recipe.snap);
  if (!recipe.loop) s.fade(min(0.12, (s.n / SR) * 0.3));
  const { b } = s;
  const gain = (0.34 * pow(10, recipe.db / 20)) / (loud(b) || 1);
  let peak = 0;
  for (let i = 0; i < b.length; i++) peak = max(peak, abs((b[i] *= gain)));
  // Round the peaks off: density instead of clipping.
  if (peak > 0.98) {
    for (let i = 0; i < b.length; i++) {
      const u = abs(b[i]);
      if (u > 0.7) b[i] = (b[i] < 0 ? -1 : 1) * (0.7 + 0.28 * tanh((u - 0.7) / 0.28));
    }
  }
  return b;
}
