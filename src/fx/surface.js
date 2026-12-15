// Surface detail made in code: tiling height fields turned into normal maps (fake bumps that catch the
// light) and used to shade colour textures, so painted detail and bumps line up. Nothing is downloaded.
// Height fields wrap at their edges, so every map repeats without seams.
import * as THREE from 'three';
import { createRng } from '../core/rng.js?v=f47e5cd';

const { PI, floor, sqrt, max, min, abs } = Math;

/** A square height field of `size` (a power of two) that wraps at its edges. */
export function createField(size) {
  const data = new Float32Array(size * size);
  const index = (x, y) => (((y % size) + size) % size) * size + (((x % size) + size) % size);
  return {
    size,
    data,
    get: (x, y) => data[index(floor(x), floor(y))],
    /** Calls `fn(dx, dy, distance)` for every cell within `r` of (cx, cy) and adds what it returns. */
    stamp(cx, cy, r, fn) {
      const x0 = floor(cx - r);
      const y0 = floor(cy - r);
      for (let y = y0; y <= cy + r; y++) {
        for (let x = x0; x <= cx + r; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const d = sqrt(dx * dx + dy * dy);
          if (d > r) continue;
          data[index(x, y)] += fn(dx, dy, d);
        }
      }
    },
    /** Replaces every height by `fn(height, x, y)`. */
    map(fn) {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[y * size + x] = fn(data[y * size + x], x, y);
    },
  };
}

/** Smooth value noise that repeats every `period` lattice cells across the field. */
function periodicNoise(rng, period) {
  const lattice = Float32Array.from({ length: period * period }, () => rng());
  const at = (x, y) => lattice[(y % period) * period + (x % period)];
  return (u, v) => {
    // u, v in lattice cells
    const x = floor(u);
    const y = floor(v);
    let fx = u - x;
    let fy = v - y;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = at(x, y);
    const b = at(x + 1, y);
    const c = at(x, y + 1);
    const d = at(x + 1, y + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

/**
 * Adds layered noise to a field: `octaves` is [[period, weight], ...]; `ridged` folds each layer
 * into sharp creases (good for rock).
 */
export function addNoise(field, seed, octaves, ridged = false) {
  const rng = createRng(seed);
  const { size } = field;
  for (const [period, weight] of octaves) {
    const noise = periodicNoise(rng, period);
    const scale = period / size;
    field.map((h, x, y) => {
      const n = noise(x * scale, y * scale);
      return h + (ridged ? 1 - abs(n * 2 - 1) * 2 : n * 2 - 1) * weight;
    });
  }
  return field;
}

/** Bumps: pebbles, grains or chips scattered across the field. */
export function addPebbles(field, seed, count, minR, maxR, height) {
  const rng = createRng(seed);
  for (let i = 0; i < count; i++) {
    const r = minR + rng() * (maxR - minR);
    const h = height * (0.5 + rng() * 0.5) * (rng() < 0.2 ? -0.6 : 1);
    field.stamp(rng() * field.size, rng() * field.size, r, (dx, dy, d) => h * sqrt(max(0, 1 - (d / r) ** 2)));
  }
  return field;
}

/** Cracks: short random walks pressed into the field. */
export function addCracks(field, seed, count, length, width, depth) {
  const rng = createRng(seed);
  for (let i = 0; i < count; i++) {
    let x = rng() * field.size;
    let y = rng() * field.size;
    let heading = rng() * PI * 2;
    const steps = floor(length * (0.5 + rng() * 0.5));
    for (let s = 0; s < steps; s++) {
      heading += (rng() - 0.5) * 0.7;
      x += Math.cos(heading) * 1.5;
      y += Math.sin(heading) * 1.5;
      const w = width * (1 - s / steps) + 0.6;
      field.stamp(x, y, w, (dx, dy, d) => -depth * (1 - d / w) * 0.35);
    }
  }
  return field;
}

/** Heights scaled into 0..1. */
export function normalise(field) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const h of field.data) {
    lo = min(lo, h);
    hi = max(hi, h);
  }
  const span = hi - lo || 1;
  field.map((h) => (h - lo) / span);
  return field;
}

/**
 * The field's slopes as an RGBA normal map (tangent space, +Y up the texture rows). `strength` is how
 * steep a height step of 1 per pixel is.
 */
export function normalPixels(field, strength) {
  const { size, data } = field;
  const out = new Uint8Array(size * size * 4);
  const h = (x, y) => data[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = -(h(x + 1, y) - h(x - 1, y)) * strength;
      const ny = -(h(x, y + 1) - h(x, y - 1)) * strength;
      const length = sqrt(nx * nx + ny * ny + 1);
      const i = (y * size + x) * 4;
      out[i] = ((nx / length) * 0.5 + 0.5) * 255;
      out[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      out[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** A repeating normal map texture from a field. */
export function normalTexture(field, strength, anisotropy = 4) {
  const texture = new THREE.DataTexture(normalPixels(field, strength), field.size, field.size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A field packed for shading relief in a shader: red and green are its slopes across and down (scaled by
 * the typical slope, so only the sharpest reach the ends of the range), blue its height. Filtered and mipmapped like any texture.
 */
export function reliefTexture(field, anisotropy = 4) {
  const { size, data } = field;
  const h = (x, y) => data[((y + size) % size) * size + ((x + size) % size)];
  const slopes = new Float32Array(size * size * 2);
  let squares = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 2;
      slopes[i] = h(x + 1, y) - h(x - 1, y);
      slopes[i + 1] = h(x, y + 1) - h(x, y - 1);
      squares += slopes[i] ** 2 + slopes[i + 1] ** 2;
    }
  }
  const full = 2.5 * sqrt(squares / slopes.length) || 1;
  const encode = (v) => min(1, max(-1, v / full)) * 127 + 128;
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i++) {
    out[i * 4] = encode(slopes[i * 2]);
    out[i * 4 + 1] = encode(slopes[i * 2 + 1]);
    out[i * 4 + 2] = min(255, max(0, data[i] * 255));
    out[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A grey texture from a field, to multiply over vertex colours: hollows dark, rises light. Linear values,
 * SHADE_MID at mid height: give the material a colour of 1 / SHADE_MID to keep its brightness.
 */
export const SHADE_MID = 200 / 255;
export function shadeTexture(field, depth, anisotropy = 4) {
  const { size, data } = field;
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i++) {
    const v = min(255, max(0, (1 + (data[i] - 0.5) * depth) * 200));
    out.set([v, v, v, 255], i * 4);
  }
  const texture = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Darkens hollows and lightens rises in a canvas already painted, using a field the same size as the
 * canvas (or a whole number of times smaller). `depth` is how much.
 */
export function shadeCanvas(canvas, field, depth) {
  const g = canvas.getContext('2d');
  const image = g.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  const ratio = field.size / canvas.width;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const f = 1 + (field.get(x * ratio, y * ratio) - 0.5) * depth;
      const i = (y * canvas.width + x) * 4;
      px[i] = min(255, px[i] * f);
      px[i + 1] = min(255, px[i + 1] * f);
      px[i + 2] = min(255, px[i + 2] * f);
    }
  }
  g.putImageData(image, 0, 0);
}

/**
 * Normal maps can be switched off (battery saver) and back on without rebuilding materials:
 * each material keeps its map in userData.
 */
export function setSurfaceDetail(materials, on) {
  for (const m of materials) {
    if (!m) continue;
    if (m.userData.normalMap === undefined) m.userData.normalMap = m.normalMap;
    const want = on ? m.userData.normalMap : null;
    if (m.normalMap !== want) {
      m.normalMap = want;
      m.needsUpdate = true;
    }
  }
}

/** Box-projected UVs for a non-indexed triangle list, `tile` world units per repeat. */
export function boxUvs(positions, tile) {
  const uv = new Float32Array((positions.length / 3) * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < positions.length / 9; t++) {
    a.fromArray(positions, t * 9);
    b.fromArray(positions, t * 9 + 3).sub(a);
    c.fromArray(positions, t * 9 + 6).sub(a);
    b.cross(c);
    const ax = abs(b.x);
    const ay = abs(b.y);
    const az = abs(b.z);
    for (let k = 0; k < 3; k++) {
      const x = positions[t * 9 + k * 3];
      const y = positions[t * 9 + k * 3 + 1];
      const z = positions[t * 9 + k * 3 + 2];
      const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
      uv[(t * 3 + k) * 2] = u / tile;
      uv[(t * 3 + k) * 2 + 1] = v / tile;
    }
  }
  return uv;
}
