// Dune Sea weather: one dust storm that is a pure function of the run clock and the planet seed, so the
// picture (haze, streaks) and the rules (how many twisters, which way the wind blows) always agree.
// No three, no DOM: node tests import it.

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export const STORM = Object.freeze({
  seed: 6173,
  slow: [190, 113, 61],     // seconds per swing of the slow build-ups and lulls
  gusts: [9.3, 5.1, 2.9],   // seconds per swing of the faster gusts on top
  onset: 60,                // the first minute eases in from a light haze
  heavySight: 16,           // ground distance still seen at full storm: never below 14
});

/** A repeatable value in [0, 1) from whole numbers. */
function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let cachedSeed = null;
const phase = new Float64Array(9);
function phases(seed) {
  if (seed !== cachedSeed) {
    cachedSeed = seed;
    for (let i = 0; i < phase.length; i++) phase[i] = hash(seed, i + 11) * TAU;
  }
  return phase;
}

// A debugging handle: the viewer pins the storm here and the rules follow it.
let forced = null;
/** Pins the storm at `value` (0..1), or lets it run free again with null. */
export const forceStorm = (value) => {
  forced = value === null || value === undefined ? null : clamp01(value);
};
export const forcedStorm = () => forced;

/**
 * The weather at `time` seconds into the run: `intensity` 0 (a light haze) to 1 (blinding), `gust` 0..1
 * (the fast part), `angle` and `windX/windZ` (unit direction the dust is blowing towards), `speed` (units/s).
 */
export function stormAt(time, seed = STORM.seed, out = {}) {
  const t = time > 0 ? time : 0;
  const p = phases(seed);
  const [s1, s2, s3] = STORM.slow;
  const [g1, g2, g3] = STORM.gusts;
  const slow = 0.5 * Math.sin((t * TAU) / s1 + p[0]) + 0.3 * Math.sin((t * TAU) / s2 + p[1]) + 0.2 * Math.sin((t * TAU) / s3 + p[2]);
  // Stretch the swing so that it spends real time at both ends.
  const onset = mix(0.15, 1, smooth(0, STORM.onset, t));
  const base = smooth(-0.6, 0.55, slow) * onset;
  const wave = 0.5 * Math.sin((t * TAU) / g1 + p[3]) + 0.3 * Math.sin((t * TAU) / g2 + p[4]) + 0.2 * Math.sin((t * TAU) / g3 + p[5]);
  out.gust = 0.5 + 0.5 * wave;
  out.intensity = forced ?? clamp01(base + 0.12 * wave * (0.3 + 0.7 * base));
  out.angle = p[6] + 0.8 * Math.sin((t * TAU) / 140 + p[7]) + 0.35 * Math.sin((t * TAU) / 37 + p[8]) + 0.12 * wave;
  out.windX = Math.cos(out.angle);
  out.windZ = Math.sin(out.angle);
  out.speed = 5 + 14 * out.intensity + 5 * out.gust;
  return out;
}

/**
 * How the dust hides the world at `intensity`, as ground distances from the player: clear inside `near`,
 * `alpha` of the way to blind beyond `far`, and a `veil` of tint over everything (the dimmed sun).
 */
export function hazeRange(intensity, out = {}) {
  const e = Math.pow(clamp01(intensity), 0.85);
  out.near = mix(30, 8, e);
  out.far = mix(125, 24, e);
  out.alpha = mix(0.35, 0.96, clamp01(intensity));
  out.veil = 0.03 + 0.2 * intensity * intensity;
  return out;
}

/** Ground distance at which the dust has half hidden the world: what the player can still make out. */
export function sightRadius(intensity) {
  const { near, far } = hazeRange(intensity);
  return (near + far) / 2;
}

/**
 * Whether a cell's twister (with a repeatable `roll` in [0, 1)) exists during a storm of `intensity`: about one
 * square in three in a light haze, nearly all of them in a heavy storm.
 */
export function twisterExists(roll, intensity) {
  return roll < 0.35 + 0.6 * intensity;
}
