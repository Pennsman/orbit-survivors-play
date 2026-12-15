// Big soft patches of colour across the ground, painted into the terrain's vertex colours (so they cost
// nothing to draw). Pure.
import { valueNoise } from './noise.js?v=f47e5cd';

/** Two colours each kind of ground drifts into. */
const PATCHES = {
  craters: [0xa98a68, 0x4f8a8c],          // warm dust, teal mineral stains
  volcanic: [0x55474e, 0xb8862c],         // ash, sulphur
  ice: [0x2f5c8c, 0x4f8a5c],              // blue ice, frozen moss
  industrial: [0x7a5238, 0x46605c],       // rust, oxidised copper
  'verdant-deep': [0x8a6a24, 0x1c5a7c],
  'tidal-shelf': [0xa08250, 0x2a7a6a],
  'dune-sea': [0xb85a34, 0xc8b070],
  'storm-spire': [0x5a4a78, 0x3a6a62],
  'brood-hollow': [0x8a5a30, 0x4a2a5a],
  'neon-circuit': [0x3a2458, 0x123a4a],
  'wreck-yard': [0x7a4a2a, 0x48584a],
  'corona-forge': [0x8a3a1c, 0x5a4a5a],
};

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const linear = (hex) => [toLinear((hex >> 16) / 255), toLinear(((hex >> 8) & 255) / 255), toLinear((hex & 255) / 255)];
const smooth = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** `(x, z, out)`: multiplies the colour `out` into the patch at (x, z). Null when the planet has none. */
export function patchShader(planet) {
  const pair = PATCHES[planet.terrain] ?? PATCHES.craters;
  const ground = linear(planet.colors.ground);
  const [a, b] = pair.map((hex) => linear(hex).map((v, k) => Math.min(2.6, Math.max(0.35, v / Math.max(0.01, ground[k])))));
  const seed = (planet.seed ^ 0xc010) >>> 0;
  const amount = (x, z, size, s) => smooth((valueNoise(x / size, z / size, s) + valueNoise(x / (size / 3), z / (size / 3), s + 1) * 0.35 - 0.05) / 0.4);
  return (x, z, out) => {
    const first = amount(x, z, 34, seed) * 0.95;
    const second = amount(x, z, 27, seed + 7) * 0.9;
    for (let k = 0; k < 3; k++) {
      out[k] *= 1 + (a[k] - 1) * first;
      out[k] *= 1 + (b[k] - 1) * second;
    }
    return out;
  };
}
