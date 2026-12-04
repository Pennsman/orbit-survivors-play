// Three helpers shared by the Glass Hollow and Iron Works scenery (not the Pale Reach / Cinder Maw ones).
import * as THREE from 'three';
import { applyHorizonBend } from '../../horizonBend.js?v=9b25b7f';

const tint = new THREE.Color();
const from = new THREE.Color();
const to = new THREE.Color();

/**
 * Merges parts into one vertex-coloured, non-indexed geometry. A part is `[geometry, colour]` where colour is a
 * hex number or `(x, y, z) => hex` evaluated per vertex (geometry already placed). The result has flat normals.
 */
export function merge(parts) {
  const position = [];
  const normal = [];
  const color = [];
  for (const [source, paint] of parts) {
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.computeVertexNormals();
    const p = geometry.attributes.position;
    const n = geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      tint.setHex(typeof paint === 'function' ? paint(p.getX(i), p.getY(i), p.getZ(i)) : paint);
      color.push(tint.r, tint.g, tint.b);
    }
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return out;
}

/** Blend of two hex colours, as a hex number. */
export const mixHex = (a, b, t) => from.setHex(a).lerp(to.setHex(b), t).getHex();

/**
 * A prism with a pointed top: the building block of crystals (and, with many sides, of chimneys).
 * Base at y = 0, `height` tall, the point `tip` of the height. Open at the bottom.
 */
export function prism(radius, height, sides, tip = 0.3, taper = 0.88) {
  const shaft = height * (1 - tip);
  const body = new THREE.CylinderGeometry(radius * taper, radius, shaft, sides, 1, true).translate(0, shaft / 2, 0);
  const point = new THREE.ConeGeometry(radius * taper, height * tip, sides, 1, true).translate(0, shaft + (height * tip) / 2, 0);
  return [body, point];
}

/** Writes an instance matrix straight into the array: translation, yaw about Y, then non-uniform scale. */
export function writeYaw(array, i, x, y, z, yaw, sx, sy, sz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const o = i * 16;
  array[o] = c * sx; array[o + 1] = 0; array[o + 2] = -s * sx; array[o + 3] = 0;
  array[o + 4] = 0; array[o + 5] = sy; array[o + 6] = 0; array[o + 7] = 0;
  array[o + 8] = s * sz; array[o + 9] = 0; array[o + 10] = c * sz; array[o + 11] = 0;
  array[o + 12] = x; array[o + 13] = y; array[o + 14] = z; array[o + 15] = 1;
}

/** Like writeYaw, but first leans the instance about its local Z axis by `roll` (a rotating flywheel, a swinging arm). */
export function writeRoll(array, i, x, y, z, yaw, roll, sx, sy, sz) {
  const cy = Math.cos(yaw);
  const sy_ = Math.sin(yaw);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const o = i * 16;
  // R = Ry(yaw) * Rz(roll), then scale each local axis.
  array[o] = cy * cr * sx; array[o + 1] = sr * sx; array[o + 2] = -sy_ * cr * sx; array[o + 3] = 0;
  array[o + 4] = -cy * sr * sy; array[o + 5] = cr * sy; array[o + 6] = sy_ * sr * sy; array[o + 7] = 0;
  array[o + 8] = sy_ * sz; array[o + 9] = 0; array[o + 10] = cy * sz; array[o + 11] = 0;
  array[o + 12] = x; array[o + 13] = y; array[o + 14] = z; array[o + 15] = 1;
}

/** Writes the colour of an instance (the mesh must already have an instance colour attribute). */
export function writeColor(array, i, r, g, b) {
  array[i * 3] = r;
  array[i * 3 + 1] = g;
  array[i * 3 + 2] = b;
}

export function flagUpdate(mesh, count) {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}

/**
 * Patches a lit material so it is bent by the horizon like everything else, and gives it `vWorldProp` (the unbent
 * position) in the vertex and fragment shaders. `extra(shader)` adds the material's own code.
 */
export function bentWithWorld(material, key, extra) {
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldProp;')
      .replace('mvPosition = viewMatrix * bendHorizon(modelMatrix * mvPosition);', /* glsl */ `
        vec4 propWorld = modelMatrix * mvPosition;
        vWorldProp = propWorld.xyz;
        mvPosition = viewMatrix * bendHorizon(propWorld);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldProp;');
    extra(shader);
  };
  material.customProgramCacheKey = () => `horizon-bend-${key}`;
  material.userData.horizonBent = true; // addBent must not recompile it
  return material;
}

/**
 * A ring of sky around the camera (like the nebula it follows the camera and is not bent). `body` is GLSL for the
 * fragment: it sees `vec3 d` (unit view direction), `float el` (elevation in radians), `float az` (-pi..pi), `uTime`,
 * the helpers `hash1`, `noise1`, and must set `vec4 sky` (premultiplied: rgb is added, alpha hides what is behind).
 */
export function skyRing(game, uniforms, body, radius = 330) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDirection;
      float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      float noise1(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
      void main() {
        vec3 d = normalize(vDirection);
        float el = asin(clamp(d.y, -1.0, 1.0));
        float az = atan(d.z, d.x);
        vec4 sky = vec4(0.0);
        ${body}
        gl_FragColor = sky;
      }`,
  });
  // Open cylinder, tall enough to cover elevations of about -50 to +50 degrees.
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, radius * 2.4, 64, 1, true), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  game.scene.add(mesh);
  return mesh;
}

/** A flat disc in the XZ plane whose centre is `centre` opaque and whose edge is clear (vertex alpha), for fog and glows. */
export function softDisc(segments = 14, rings = 3, centre = 1) {
  const position = [0, 0, 0];
  const colour = [1, 1, 1, centre];
  const index = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const alpha = centre * (1 - t) * (1 - t);
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      position.push(Math.cos(angle) * t, 0, Math.sin(angle) * t);
      colour.push(1, 1, 1, alpha);
    }
  }
  for (let s = 0; s < segments; s++) index.push(0, 1 + ((s + 1) % segments), 1 + s);
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * segments;
    const a1 = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const n = (s + 1) % segments;
      index.push(a0 + s, a0 + n, a1 + s, a0 + n, a1 + n, a1 + s);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4));
  out.setIndex(index);
  return out;
}
