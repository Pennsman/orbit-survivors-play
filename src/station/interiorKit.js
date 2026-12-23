// Building blocks for the walkable station: shared materials, plus a "kit" that collects many small
// vertex-coloured shapes (with a push/pop transform stack) and merges them into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js?v=78152c0';
import { createField, addNoise, addPebbles, normalTexture, boxUvs } from '../fx/surface.js?v=78152c0';

const { PI } = Math;

export const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
export const scaleHex = (a, f) => new THREE.Color(a).multiplyScalar(f).getHex();

export const TILE = 3;       // world units per repeat of the floor plating texture
export const HAZARD_TILE = 1.6;
export const HULL_TILE = 2.2; // world units per repeat of the metal grain on everything solid

function paintedTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Deck plating: four panels per tile with seams, rivets, scuffs. Light grey so vertex colours tint it. */
function plateTexture() {
  return paintedTexture(128, (g, s) => {
    const r = createRng(9);
    g.fillStyle = '#d3d8ea';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 380; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(40,50,90,0.09)';
      g.fillRect(r() * s, r() * s, 1 + r() * 3, 1 + r() * 2);
    }
    const h = s / 2;
    for (const [ox, oy] of [[0, 0], [h, 0], [0, h], [h, h]]) {
      g.strokeStyle = '#6f7898';
      g.lineWidth = 3;
      g.strokeRect(ox + 1.5, oy + 1.5, h - 3, h - 3);
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 1;
      g.strokeRect(ox + 4, oy + 4, h - 8, h - 8);
      g.fillStyle = '#8a92b0';
      for (const [dx, dy] of [[9, 9], [h - 9, 9], [9, h - 9], [h - 9, h - 9]]) {
        g.beginPath();
        g.arc(ox + dx, oy + dy, 2.2, 0, PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(40,50,90,0.35)';
      g.fillRect(ox + h / 2 - 8, oy + h / 2 - 1, 16, 2);
      g.fillRect(ox + h / 2 - 8, oy + h / 2 + 4, 16, 2);
    }
  });
}

function hazardTexture() {
  return paintedTexture(64, (g, s) => {
    g.fillStyle = '#17171f';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#ffc52a';
    for (let k = -2; k <= 4; k++) {
      g.beginPath();
      g.moveTo(k * 32, 0);
      g.lineTo(k * 32 + 16, 0);
      g.lineTo(k * 32 + 16 - s, s);
      g.lineTo(k * 32 - s, s);
      g.fill();
    }
  });
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Bumps for the deck plating, lined up with plateTexture (twice its resolution, and mirrored in y as the
 * canvas texture is flipped): bevelled seams, a raised inner plate, domed rivets, vent slots and scuffs.
 */
function plateBumps() {
  const field = createField(256);
  const P = 128; // one panel
  field.map((h, x, y) => {
    const lx = x % P;
    const ly = y % P;
    const d = Math.min(lx, ly, P - 1 - lx, P - 1 - ly);
    let height = smoothstep(1, 8, d) + smoothstep(8, 11, d) * 0.14;
    for (const [rx, ry] of [[18, 18], [P - 18, 18], [18, P - 18], [P - 18, P - 18]]) {
      const r = Math.hypot(lx + 0.5 - rx, ly + 0.5 - ry);
      if (r < 5) height += Math.sqrt(1 - (r / 5) ** 2) * 0.55;
    }
    if (lx >= 48 && lx < 80 && ((ly >= 62 && ly < 66) || (ly >= 52 && ly < 56))) height -= 0.45;
    return height;
  });
  addNoise(field, 41, [[32, 0.025], [128, 0.02]]);
  addPebbles(field, 43, 260, 0.8, 2.2, -0.06);
  return normalTexture(field, 3.2);
}

/** Fine grain for painted metal: soft dents, tool marks and a seam at each repeat. */
function hullBumps() {
  const field = createField(256);
  addNoise(field, 51, [[8, 0.18], [32, 0.06], [128, 0.035]]);
  addPebbles(field, 53, 90, 2, 6, -0.12);
  field.map((h, x, y) => {
    const d = Math.min(x, y, 255 - x, 255 - y);
    return h - (1 - smoothstep(0, 3, d)) * 0.35;
  });
  return normalTexture(field, 2.2);
}

/** The few materials every station part shares. */
export function createMaterials() {
  return {
    floor: new THREE.MeshLambertMaterial({ map: plateTexture(), normalMap: plateBumps(), vertexColors: true }),
    hazard: new THREE.MeshLambertMaterial({ map: hazardTexture(), vertexColors: true }),
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, normalMap: hullBumps(), normalScale: new THREE.Vector2(0.8, 0.8) }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    holo: new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  };
}

export function disposeMaterials(materials) {
  for (const m of Object.values(materials)) {
    m.map?.dispose();
    (m.userData.normalMap ?? m.normalMap)?.dispose();
    m.dispose();
  }
}

/**
 * Collects shapes per layer ('floor', 'hazard', 'solid', 'glow', 'holo') and builds one mesh per layer.
 * `paint` is a hex colour, or `(x, y, z, color) => void` that sets `color` from the shape's own
 * (untransformed) vertex position, for gradients. Solid shapes are darkened near the floor.
 */
const VIEW = new THREE.Vector3(0, 0.8, 0.6); // roughly towards the camera, which never goes below or behind the scene
const MIN_AREA = 0.005;

/** Drops triangles the high camera cannot see (facing down or away) and slivers too small to matter. */
function cullHidden(g, colors) {
  const p = g.attributes.position;
  const triangles = p.count / 3;
  const keep = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < triangles; t++) {
    a.fromBufferAttribute(p, t * 3);
    b.fromBufferAttribute(p, t * 3 + 1).sub(a);
    c.fromBufferAttribute(p, t * 3 + 2).sub(a);
    b.cross(c);
    const area = b.length() / 2;
    if (area < MIN_AREA || b.dot(VIEW) / (area * 2) < -0.2) continue;
    keep.push(t);
  }
  if (keep.length === triangles) return colors;
  const out = new Float32Array(keep.length * 9);
  for (const name of Object.keys(g.attributes)) {
    const attr = g.attributes[name];
    const size = attr.itemSize;
    const next = new Float32Array(keep.length * 3 * size);
    keep.forEach((t, i) => next.set(attr.array.subarray(t * 3 * size, (t * 3 + 3) * size), i * 3 * size));
    g.setAttribute(name, new THREE.BufferAttribute(next, size));
  }
  keep.forEach((t, i) => out.set(colors.subarray(t * 9, t * 9 + 9), i * 9));
  return out;
}

export function createKit({ cull = true } = {}) {
  const layers = new Map();
  const stack = [new THREE.Matrix4()];
  const local = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const color = new THREE.Color();

  function add(layer, geometry, paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    const textured = layer === 'floor' || layer === 'hazard';
    if (!textured) g.deleteAttribute('uv'); // solid shapes get box-projected ones once in place
    const p = g.attributes.position;
    const count = p.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      if (typeof paint === 'function') paint(p.getX(i), p.getY(i), p.getZ(i), color);
      else color.set(paint);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    local.compose(pos.set(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz)), one).premultiply(stack[stack.length - 1]);
    g.applyMatrix4(local);
    for (let i = 0; i < count; i++) {
      if (layer === 'solid') {
        const f = 0.66 + 0.34 * Math.min(1, Math.max(0, p.getY(i) / 2.4));
        colors[i * 3] *= f;
        colors[i * 3 + 1] *= f;
        colors[i * 3 + 2] *= f;
      } else if (textured) {
        const tile = layer === 'floor' ? TILE : HAZARD_TILE;
        g.attributes.uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
      }
    }
    if (layer === 'solid') g.setAttribute('uv', new THREE.BufferAttribute(boxUvs(g.attributes.position.array, HULL_TILE), 2));
    let finalColors = colors;
    if (cull && layer !== 'holo') finalColors = cullHidden(g, colors);
    if (g.attributes.position.count) {
      g.setAttribute('color', new THREE.BufferAttribute(finalColors, 3));
      if (!layers.has(layer)) layers.set(layer, []);
      layers.get(layer).push(g);
    }
  }

  const kit = {
    add,
    /** Everything added until `pop` is placed at (x, y, z) and turned by `ry`, relative to the current frame. */
    push(x = 0, z = 0, ry = 0, y = 0, scale = 1) {
      const frame = new THREE.Matrix4().compose(pos.set(x, y, z), quat.setFromEuler(euler.set(0, ry, 0)), new THREE.Vector3(scale, scale, scale));
      stack.push(frame.premultiply(stack[stack.length - 1]));
    },
    pop() {
      stack.pop();
    },
    box(layer, paint, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
      add(layer, new THREE.BoxGeometry(w, h, d), paint, x, y, z, rx, ry, rz);
    },
    cyl(layer, paint, top, bottom, h, seg, x, y, z, rx = 0, ry = 0, rz = 0, open = false) {
      add(layer, new THREE.CylinderGeometry(top, bottom, h, seg, 1, open), paint, x, y, z, rx, ry, rz);
    },
    cone(layer, paint, r, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) {
      add(layer, new THREE.ConeGeometry(r, h, seg), paint, x, y, z, rx, ry, rz);
    },
    ball(layer, paint, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 8) {
      add(layer, new THREE.SphereGeometry(r, seg, Math.max(3, seg - 2)).scale(sx, sy, sz), paint, x, y, z);
    },
    octa(layer, paint, r, x, y, z, sy = 1, ry = 0) {
      add(layer, new THREE.OctahedronGeometry(r).scale(1, sy, 1), paint, x, y, z, 0, ry, 0);
    },
    rock(layer, paint, r, x, y, z, sx, sy, sz, rx, ry, rz) {
      add(layer, new THREE.DodecahedronGeometry(r, 0).scale(sx, sy, sz), paint, x, y, z, rx, ry, rz);
    },
    /** A flat rectangle facing up (or turned by rx/ry/rz). */
    quad(layer, paint, w, h, x, y, z, rx = -PI / 2, ry = 0, rz = 0) {
      add(layer, new THREE.PlaneGeometry(w, h), paint, x, y, z, rx, ry, rz);
    },
    /** A flat annulus lying on the floor. */
    ring(layer, paint, inner, outer, seg, x, y, z) {
      add(layer, new THREE.RingGeometry(inner, outer, seg), paint, x, y, z, -PI / 2);
    },
    disc(layer, paint, r, seg, x, y, z) {
      add(layer, new THREE.CircleGeometry(r, seg), paint, x, y, z, -PI / 2);
    },
    /** A soft pool of coloured light on the floor: bright in the middle, black (adds nothing) at the rim. */
    // Just under the 0.04 decals, so a pool never sits at exactly the height of something it lights.
    pool(color, strength, r, x, z, y = 0.035) {
      const base = new THREE.Color(color).multiplyScalar(strength);
      add('holo', new THREE.CircleGeometry(r, 16), (vx, vy, vz, c) => {
        const k = 1 - Math.min(1, Math.hypot(vx, vy) / r);
        c.copy(base).multiplyScalar(k * k);
      }, x, y, z, -PI / 2);
    },
    /** Adds one mesh per layer to `parent`; returns them. */
    build(parent, materials) {
      const meshes = [];
      for (const [layer, list] of layers) {
        const merged = mergeGeometries(list);
        list.forEach((g) => g.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, materials[layer]);
        mesh.matrixAutoUpdate = false;
        if (layer === 'holo') mesh.renderOrder = 2;
        parent.add(mesh);
        meshes.push(mesh);
      }
      layers.clear();
      return meshes;
    },
    /** One merged geometry from a layer, for parts that are moved on their own. */
    geometry(layer) {
      const list = layers.get(layer) ?? [];
      const merged = list.length ? mergeGeometries(list) : null;
      list.forEach((g) => g.dispose());
      layers.delete(layer);
      return merged;
    },
  };
  return kit;
}
