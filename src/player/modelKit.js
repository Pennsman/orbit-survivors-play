// Small tools for building a jointed character cheaply. Parts are collected per joint and merged into one
// mesh each, and every colour is a swatch in a one-pixel-high palette, so a whole body shares one material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- Shapes. Y is up and +Z is the front. ----

/** A chamfered rectangle seen from above, as unit points. */
const chamfered = (c) => [
  [1, c - 1], [1, 1 - c], [1 - c, 1], [c - 1, 1], [-1, 1 - c], [-1, c - 1], [c - 1, -1], [1 - c, -1],
];
const ellipse = (sides) => Array.from({ length: sides }, (_, i) => {
  const a = (i / sides) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
});

/** Skins a stack of cross-sections `[y, halfWidth, halfDepth, z = 0, x = 0]`, listed bottom to top. */
function loft(rings, outline, smooth) {
  const n = outline.length;
  const points = [];
  for (const [y, w, d, z = 0, x = 0] of rings) for (const [u, v] of outline) points.push(x + u * w, y, z + v * d);
  const sides = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let k = 0; k < n; k++) {
      const a = r * n + k;
      const b = r * n + ((k + 1) % n);
      sides.push(a, a + n, b + n, a, b + n, b);
    }
  }
  // The caps get their own corners, so their edges stay crisp.
  const caps = [];
  const top = (rings.length - 1) * n;
  const lid = points.length / 3;
  for (let k = 0; k < n; k++) points.push(...points.slice(k * 3, k * 3 + 3));
  for (let k = 0; k < n; k++) points.push(...points.slice((top + k) * 3, (top + k) * 3 + 3));
  for (let k = 1; k < n - 1; k++) caps.push(lid, lid + k, lid + k + 1, lid + n, lid + n + k + 1, lid + n + k);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  indexed.setIndex([...sides, ...caps]);
  if (smooth) indexed.computeVertexNormals();
  const flat = indexed.toNonIndexed();
  indexed.dispose();
  if (!smooth) flat.computeVertexNormals();
  return flat;
}

/** A hard-edged armour shell with bevelled corners. */
export const shell = (rings, bevel = 0.35) => loft(rings, chamfered(bevel), false);
/** A smooth organic shell. */
export const round = (rings, sides = 14) => loft(rings, ellipse(sides), true);
/** A tapered limb hanging from its joint, with rounded ends. */
export const limb = (top, bottom, length, sides = 8) => round([
  [-length - bottom * 0.5, bottom * 0.5, bottom * 0.5],
  [-length, bottom, bottom],
  [0, top, top],
  [top * 0.5, top * 0.5, top * 0.5],
], sides);

const prism = (points, depth) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
};
/** A flat cut-out facing front: points are `[x, y]`. */
export const plate = (points, depth) => prism(points, depth);
/** A flat cut-out standing front to back: points are `[z, y]`. */
export const fin = (points, width) => prism(points, width).rotateY(-Math.PI / 2);

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const tube = (top, bottom, height, sides = 10) => new THREE.CylinderGeometry(top, bottom, height, sides);
export const cone = (radius, height, sides = 6) => new THREE.ConeGeometry(radius, height, sides);
export const ball = (radius, w = 12, h = 8) => new THREE.SphereGeometry(radius, w, h);
export const gem = (radius, detail = 0) => new THREE.IcosahedronGeometry(radius, detail);
export const ring = (radius, thickness, sides = 5, steps = 14, arc = Math.PI * 2) =>
  new THREE.TorusGeometry(radius, thickness, sides, steps, arc);

/** A thin straight rod from one point to another. */
export function rod(from, to, radius, sides = 4) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const along = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(radius, radius, along.length(), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  return geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

// ---- Palette and merging. ----

function swatches(colors) {
  const texture = new THREE.DataTexture(new Uint8Array(colors.flatMap((c) => {
    const hex = c.getHex(); // back in sRGB
    return [hex >> 16, (hex >> 8) & 255, hex & 255, 255];
  })), colors.length, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * `palette`: `{name: [color, selfLight]}`. Self-light keeps characters bright on dark planets; near 1 it
 * reads as a glowing accent.
 */
export function createKit(palette) {
  const names = Object.keys(palette);
  const map = swatches(names.map((name) => new THREE.Color(palette[name][0])));
  const emissiveMap = swatches(names.map((name) => new THREE.Color(palette[name][0]).multiplyScalar(palette[name][1])));
  /** `shaded` uses the soft top-to-bottom shading that add() paints into each part. */
  const material = (shaded = false) => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap, vertexColors: shaded });
  const pending = new Map();
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();

  const swatch = (name) => {
    const index = names.indexOf(name);
    if (index < 0) throw new Error(`No colour called ${name}`);
    return (index + 0.5) / names.length;
  };

  /** Adds a shape to a joint. `place`: `{at, turn, size}`; the geometry is consumed. */
  function add(joint, geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] } = {}) {
    const loose = geometry.index ? geometry.toNonIndexed() : geometry;
    if (loose !== geometry) geometry.dispose();
    loose.clearGroups();
    loose.applyMatrix4(matrix.compose(
      position.set(...at), quaternion.setFromEuler(euler.set(...turn)), scale.set(...size),
    ));
    const u = swatch(color);
    const uv = new Float32Array(loose.attributes.position.count * 2);
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = u;
      uv[i + 1] = 0.5;
    }
    loose.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // Each part is a little darker underneath, as if painted that way: it gives round forms more depth.
    loose.computeBoundingBox();
    const { min, max } = loose.boundingBox;
    const tall = max.y - min.y || 1;
    const depth = 0.5 * Math.min(1, tall / 0.3);
    const shades = new Float32Array(loose.attributes.position.count * 3);
    for (let i = 0; i < shades.length; i += 3) {
      shades.fill(1 + ((loose.attributes.position.getY(i / 3) - min.y) / tall - 0.6) * depth, i, i + 3);
    }
    loose.setAttribute('color', new THREE.BufferAttribute(shades, 3));
    if (!pending.has(joint)) pending.set(joint, []);
    pending.get(joint).push(loose);
  }

  /** Merges everything added so far into one mesh per joint. */
  function finish(shared) {
    for (const [joint, parts] of pending) {
      joint.add(new THREE.Mesh(mergeGeometries(parts), shared));
      for (const part of parts) part.dispose();
    }
    pending.clear();
  }

  return { add, finish, material, swatch, textures: [map, emissiveMap] };
}

// ---- Cloth and cables. ----

/**
 * Strips trailing back from a chain of links, bent smoothly by them as one skinned mesh. Each strip is
 * `{x(t), half(t), length(u), color, under, thick, fold, bow(t, u), columns}`: t runs 0..1 from the root, u -1..1
 * across, and `length` varying across the strip gives forked or ragged ends. `bow` lifts
 * it out of flat.
 */
export function ribbonGeometry(strips, linkLength, links, swatch) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const weights = [];
  const rows = links * 2 + 1;
  for (const { x, half, length, color, under = color, thick = 0.03, fold = 0, bow = () => 0, columns = 2 } of strips) {
    const point = (i, j, side) => {
      const t = i / (rows - 1);
      const u = (j / columns) * 2 - 1;
      const d = t * length(u);
      // Alternate columns rise and fall, which reads as folds in the cloth.
      const y = side * thick / 2 + (j % 2 ? fold : -fold) * Math.min(1, t * 2) + bow(t, u);
      return { x: x(t) + u * half(t), y, z: -d, d };
    };
    const quad = (a, b, c, d, name) => {
      for (const p of [a, b, c, a, c, d]) {
        positions.push(p.x, p.y, p.z);
        uvs.push(swatch(name), 0.5);
        const f = p.d / linkLength - 0.5;
        const first = Math.min(links - 1, Math.max(0, Math.floor(f)));
        const next = Math.min(links - 1, first + 1);
        const blend = next === first ? 0 : Math.min(1, Math.max(0, f - first));
        indices.push(first, next, 0, 0);
        weights.push(1 - blend, blend, 0, 0);
      }
    };
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < columns; j++) {
        quad(point(i, j, 1), point(i, j + 1, 1), point(i + 1, j + 1, 1), point(i + 1, j, 1), color);
        quad(point(i, j, -1), point(i + 1, j, -1), point(i + 1, j + 1, -1), point(i, j + 1, -1), under);
      }
      quad(point(i, 0, 1), point(i + 1, 0, 1), point(i + 1, 0, -1), point(i, 0, -1), under);
      quad(point(i, columns, 1), point(i, columns, -1), point(i + 1, columns, -1), point(i + 1, columns, 1), under);
    }
    for (let j = 0; j < columns; j++) {
      quad(point(rows - 1, j, 1), point(rows - 1, j + 1, 1), point(rows - 1, j + 1, -1), point(rows - 1, j, -1), under);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  return geometry;
}
