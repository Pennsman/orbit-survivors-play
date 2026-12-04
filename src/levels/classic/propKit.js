// Shared plumbing for the Pale Reach and Cinder Maw scenery: a tiny vertex-coloured geometry mesher, a
// "field" that keeps an instanced mesh filled with whatever static props are near the player, and a sky
// layer. Props live in MAP coordinates; the mesh is moved opposite the player, so nothing is rewritten
// while walking except every few units when the nearby set is reselected. No per-frame allocation.
import * as THREE from 'three';

// ---- Mesher: primitives merged into one flat-shaded, vertex-coloured geometry. ----

const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const vec = new THREE.Vector3();
const scl = new THREE.Vector3();
const tint = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const mid = new THREE.Vector3();

/** `ramp(y0, hexA, y1, hexB)`: colour by height, for glowing bases and pale tips. Returns [r, g, b] (linear). */
export function ramp(y0, a, y1, b) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  return (x, y) => {
    const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return [ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t];
  };
}

export function mesher() {
  const pos = [];
  const col = [];
  const api = {
    /**
     * Adds `geometry` placed by `{p: [x, y, z], r: [rx, ry, rz], s: number | [x, y, z]}` and coloured by a hex
     * number, or by `fn(x, y, z)` returning [r, g, b] in the part's final space.
     */
    add(geometry, { p = [0, 0, 0], r = [0, 0, 0], s = 1, q = null } = {}, color = 0xffffff, alpha = null) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      const sc = typeof s === 'number' ? [s, s, s] : s;
      matrix.compose(vec.set(...p), q ?? quat.setFromEuler(euler.set(r[0], r[1], r[2])), scl.set(...sc));
      g.applyMatrix4(matrix);
      const a = g.attributes.position;
      const fixed = typeof color === 'number' ? tint.set(color) : null;
      for (let i = 0; i < a.count; i++) {
        pos.push(a.getX(i), a.getY(i), a.getZ(i));
        if (fixed) col.push(fixed.r, fixed.g, fixed.b);
        else col.push(...color(a.getX(i), a.getY(i), a.getZ(i)));
        if (alpha) col.push(alpha(a.getX(i), a.getY(i), a.getZ(i)));
      }
      g.dispose();
      return api;
    },
    /** A tapered rod from a to b (r0 at a, r1 at b), open at the ends to save triangles. */
    bar(a, b, r0, r1, color, sides = 5) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = dir.length();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
      mid.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      return api.add(new THREE.CylinderGeometry(r1, r0, len, sides, 1, true), { p: [mid.x, mid.y, mid.z], q }, color);
    },
    /** Copies another RGB mesher's triangles in, placed by `spec`. */
    append(sub, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
      const sc = typeof s === 'number' ? [s, s, s] : s;
      matrix.compose(vec.set(...p), quat.setFromEuler(euler.set(r[0], r[1], r[2])), scl.set(...sc));
      for (let i = 0; i < sub.pos.length; i += 3) {
        vec.set(sub.pos[i], sub.pos[i + 1], sub.pos[i + 2]).applyMatrix4(matrix);
        pos.push(vec.x, vec.y, vec.z);
        col.push(sub.col[i], sub.col[i + 1], sub.col[i + 2]);
      }
      return api;
    },
    /** Moves everything built so far (a tilt, a lean). */
    transform({ p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
      const sc = typeof s === 'number' ? [s, s, s] : s;
      matrix.compose(vec.set(...p), quat.setFromEuler(euler.set(r[0], r[1], r[2])), scl.set(...sc));
      for (let i = 0; i < pos.length; i += 3) {
        vec.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(matrix);
        pos[i] = vec.x; pos[i + 1] = vec.y; pos[i + 2] = vec.z;
      }
      return api;
    },
    /** A flat strip from a to b (x, z), `width` wide, lying at height y. */
    strip(a, b, width, y, color, alpha = null) {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * width * 0.5;
      const nz = (dx / len) * width * 0.5;
      const q = [[a[0] - nx, a[1] - nz], [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(q[i][0], y, q[i][1]);
        const c = typeof color === 'number' ? tint.set(color) : null;
        if (c) col.push(c.r, c.g, c.b);
        else col.push(...color(q[i][0], y, q[i][1], i));
        if (alpha) col.push(alpha(q[i][0], y, q[i][1], i));
      }
      return api;
    },
    build(hasAlpha = false) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, hasAlpha ? 4 : 3));
      g.computeVertexNormals();
      return g;
    },
    pos, col,
    get triangles() { return pos.length / 9; },
  };
  return api;
}

export const solid = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra });

// ---- Field: static props near the player in one instanced draw call. ----

const CELL = 24;

/**
 * `items` are `{x, z, yaw, scale, sy, tone, phase}` in map coordinates. `refresh(px, pz)` reselects the ones
 * within `range` (cheap, called every frame, works only after the player has moved a few units).
 */
const smooth = (t) => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};

/**
 * How much of its height a tall prop keeps (0.04..1): things beside the player, and things on the line from the
 * camera to the player, sink so they never hide the fight. (x, z) are render coordinates (the player is the
 * origin), (camX, camZ) the camera's.
 */
export function keepHeight(x, z, camX, camZ, near, far) {
  let keep = smooth((Math.hypot(x, z) - near) / (far - near));
  const len = Math.hypot(camX, camZ);
  if (len > 0.001) {
    const ux = -camX / len;
    const uz = -camZ / len;
    const along = (x - camX) * ux + (z - camZ) * uz;
    const side = Math.abs((x - camX) * -uz + (z - camZ) * ux);
    if (along > 0 && along < len + 10 && side < 7) keep = Math.min(keep, 0.15 + 0.85 * smooth((side - 2) / 5));
  }
  return Math.max(0.04, keep);
}

/** `tall: {near, far, camera}` makes props sink when they are close to the player or in front of the camera. */
export function createField(kit, geometry, material, { cap, range, tall = null }) {
  const mesh = kit.instanced(geometry, material, cap);
  mesh.frustumCulled = false;
  const sel = new Int32Array(cap);
  const keep = new Float32Array(cap).fill(1);
  let items = [];
  let buckets = new Map();
  let lastX = 1e9;
  let lastZ = 1e9;
  const key = (bx, bz) => bx * 4096 + bz;
  const r2 = range * range;

  const field = {
    mesh, sel, keep, range,
    count: 0,
    get items() { return items; },
    set(list) {
      items = list;
      buckets = new Map();
      list.forEach((it, i) => {
        const k = key(Math.floor(it.x / CELL), Math.floor(it.z / CELL));
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(i);
      });
      lastX = lastZ = 1e9;
    },
    /** Moves the mesh opposite the player and, if they have walked, reselects what is near. */
    refresh(px, pz) {
      mesh.position.set(-px, 0, -pz);
      if ((px - lastX) ** 2 + (pz - lastZ) ** 2 < 6) {
        if (tall) field.sink(px, pz);
        return false;
      }
      lastX = px;
      lastZ = pz;
      let n = 0;
      const b0x = Math.floor((px - range) / CELL);
      const b1x = Math.floor((px + range) / CELL);
      const b0z = Math.floor((pz - range) / CELL);
      const b1z = Math.floor((pz + range) / CELL);
      for (let bz = b0z; bz <= b1z && n < cap; bz++) {
        for (let bx = b0x; bx <= b1x && n < cap; bx++) {
          const list = buckets.get(key(bx, bz));
          if (!list) continue;
          for (let j = 0; j < list.length && n < cap; j++) {
            const it = items[list[j]];
            if ((it.x - px) ** 2 + (it.z - pz) ** 2 > r2) continue;
            kit.place(mesh, n, it.x, it.y ?? 0, it.z, it.yaw, it.scale, it.sy ?? it.scale, it.scale);
            mesh.setColorAt(n, tint.setScalar(it.tone));
            sel[n++] = list[j];
          }
        }
      }
      field.count = n;
      kit.commit(mesh, n);
      if (tall) field.sink(px, pz);
      return true;
    },
    /** Re-places the selected props, sunk by how close they are to the player and the camera. */
    sink(px, pz) {
      const { x: camX, z: camZ } = tall.camera.position;
      for (let i = 0; i < field.count; i++) {
        const it = items[sel[i]];
        const k = keepHeight(it.x - px, it.z - pz, camX, camZ, tall.near, tall.far);
        keep[i] = k;
        const wide = it.scale * (0.5 + 0.5 * k);
        kit.place(mesh, i, it.x, 0, it.z, it.yaw, wide, (it.sy ?? it.scale) * k, wide);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    hide() {
      field.count = 0;
      lastX = lastZ = 1e9;
      kit.commit(mesh, 0);
    },
  };
  return field;
}

// ---- Sky: flat layers on a plane far in front of the camera, drawn after the opaque world (so the
// ground and everything near covers them) and before nothing else of ours. Not bent. ----

export const SKY_DISTANCE = 320;

export function skyMaterial({ uniforms = {}, fragment, additive = false }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, fog: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      ${fragment}`,
  });
}

/** A group that follows the camera, turned to face the way it looks. Children sit at z = -SKY_DISTANCE. */
export function createSkyRoot(game) {
  const root = new THREE.Group();
  root.visible = false;
  game.scene.add(root);
  return {
    root,
    follow() {
      const cam = game.camera.position;
      root.position.copy(cam);
      root.rotation.y = Math.atan2(cam.x, cam.z);
    },
    /** Half the width of what the camera sees at the sky's distance, in plane units. */
    halfWidth() {
      const { fov, aspect } = game.camera;
      return Math.tan((fov * Math.PI) / 360) * SKY_DISTANCE * aspect;
    },
    plane(material, x, y, width, height, order = -1) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      mesh.position.set(x, y, -SKY_DISTANCE);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      root.add(mesh);
      return mesh;
    },
  };
}
