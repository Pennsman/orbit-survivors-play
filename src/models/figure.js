// Turns a baked figure (src/models/data, made by tools/models/bake.mjs) into skinned meshes, and paints it in one of the
// game's two looks: `comic` (hard light, hatched shade, inked outline) or `neon` (near-black, drawn in its own light).
// Every colour of a figure sits in one material, so a whole body is one draw (two with its outline).
import * as THREE from 'three';
import { BONES } from './skeleton.js?v=65cfb4c';

export const LOOKS = Object.freeze({ comic: 'Comic', neon: 'Neon' });
let look = 'comic';
export const currentLook = () => look;
export const setLook = (name) => { look = LOOKS[name] ? name : 'comic'; };

const SLOTS = 16;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Outlines are pushed out along normals shared by every corner at a spot, so they never split at a hard edge. */
export function addHull(geometry) {
  const { position, normal } = geometry.attributes;
  const sums = new Map();
  const keys = [];
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 2000)},${Math.round(position.getY(i) * 2000)},${Math.round(position.getZ(i) * 2000)}`;
    keys.push(key);
    const sum = sums.get(key) ?? sums.set(key, new THREE.Vector3()).get(key);
    sum.x += normal.getX(i);
    sum.y += normal.getY(i);
    sum.z += normal.getZ(i);
  }
  for (const sum of sums.values()) sum.normalize();
  const hull = new Int8Array(position.count * 3);
  keys.forEach((key, i) => { const n = sums.get(key); hull.set([n.x * 127, n.y * 127, n.z * 127], i * 3); });
  geometry.setAttribute('hull', new THREE.BufferAttribute(hull, 3, true));
  return geometry;
}

const decoded = new Map();
/** The geometries of a figure, `[body, gun?]`. Decoded once and shared by every copy, so never dispose of them. */
export function geometries(data) {
  if (decoded.has(data)) return decoded.get(data);
  const text = atob(data.data);
  const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  const made = data.pieces.map(([vertices, corners]) => {
    const g = new THREE.BufferGeometry();
    const position = new Float32Array(vertices * 3);
    for (let i = 0; i < position.length; i++, at += 2) {
      position[i] = data.low[i % 3] + (view.getUint16(at, true) / 65535) * (data.high[i % 3] - data.low[i % 3]);
    }
    const take = (Type, length) => { const part = new Type(bytes.buffer.slice(at, at + length)); at += length; return part; };
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, vertices * 3), 3, true));
    g.setAttribute('bake', new THREE.BufferAttribute(take(Uint8Array, vertices * 2), 2, true));
    g.setAttribute('swatch', new THREE.BufferAttribute(take(Uint8Array, vertices), 1));
    const bones = take(Uint8Array, vertices * 3);
    const skinIndex = new Uint8Array(vertices * 4);
    const skinWeight = new Uint8Array(vertices * 4);
    for (let i = 0; i < vertices; i++) {
      skinIndex.set([bones[i * 3], bones[i * 3 + 1]], i * 4);
      skinWeight.set([bones[i * 3 + 2], 255 - bones[i * 3 + 2]], i * 4);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true));
    const index = new Uint16Array(corners);
    for (let i = 0; i < corners; i++, at += 2) index[i] = view.getUint16(at, true);
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return addHull(g);
  });
  decoded.set(data, made);
  return made;
}

const VERTEX_PARS = /* glsl */ `
attribute vec2 bake;
attribute float swatch;
uniform vec3 uBase[${SLOTS}];
uniform vec3 uEdge[${SLOTS}];
uniform vec4 uTrait[${SLOTS}];
varying vec2 vBake;
varying vec3 vRest, vBase, vEdge;
varying vec4 vTrait;
varying float vNear;`;
const VERTEX = /* glsl */ `
int slot = int(swatch + 0.5);
vBake = bake;
vRest = position;
vBase = uBase[slot];
vEdge = uEdge[slot];
vTrait = uTrait[slot];
vNear = 1.0 - smoothstep(14.0, 30.0, length((modelViewMatrix * vec4(position, 1.0)).xyz));`;
const FRAGMENT_PARS = /* glsl */ `
varying vec2 vBake;
varying vec3 vRest, vBase, vEdge;
varying vec4 vTrait; // glow (over 0.5 is a lamp; 1 is white hot), gloss, line, vein
varying float vNear; // 1 close by .. 0 at play distance, where fine marks would only shimmer
uniform vec3 uRim, uShade;
float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float band(float edge, float v) { float w = clamp(fwidth(v), 0.004, 0.2); return smoothstep(edge - w, edge + w, v); }`;

const PAINT = {
  comic: /* glsl */ `
    vec3 L = normalize(vec3(-0.5, 0.72, 0.52));
    float grain = noise3(vRest * 9.0) - 0.5;
    float light = (dot(N, L) * 0.5 + 0.5) * mix(0.4, 1.0, vBake.x) + grain * 0.1;
    float lit = band(0.6, light), half_ = band(0.4, light);
    vec3 paint = mix(vBase * uShade * 0.36, vBase * mix(uShade, vec3(1.0), 0.35) * 0.64, half_);
    paint = mix(paint, vBase * 1.14, lit);
    vec2 s = gl_FragCoord.xy;
    float hatch = smoothstep(0.0, 0.25, abs(fract((s.x + s.y * 0.72) / 7.0) - 0.5) - mix(0.42, 0.06, smoothstep(0.3, 0.6, light)));
    vec3 ink = vec3(0.014, 0.01, 0.026);
    paint = mix(paint, ink, hatch * (1.0 - lit) * 0.6 * vNear);
    paint = mix(paint, ink, smoothstep(0.42, 0.2, vBake.x) * 0.9); // ink pools in the creases
    paint += vTrait.y * band(0.972, dot(N, normalize(L + V)) + grain * 0.02) * vec3(0.9, 0.95, 1.0);
    paint = mix(paint, vBase * 1.4 + 0.1, band(0.66, vBake.y) * lit * 0.4);
    paint = mix(paint, uRim, band(0.6, 1.0 - max(dot(N, V), 0.0)) * smoothstep(0.1, 0.2, dot(N, normalize(vec3(0.85, 0.3, -0.4)))));
    vec3 lamp = mix(vBase, vec3(1.0), smoothstep(0.6, 0.95, dot(N, V)) * 0.75 * smoothstep(0.5, 1.0, vTrait.x));`,
  neon: /* glsl */ `
    float facing = max(dot(N, V), 0.0);
    vec3 L = normalize(vec3(-0.4, 0.8, 0.45));
    vec3 paint = vBase * (0.2 + max(dot(N, L), 0.0) * 0.85) * vBake.x;
    paint += mix(vBase, vEdge, 0.5) * pow(max(dot(N, normalize(L + V)), 0.0), 40.0) * 0.8 * vBake.x;
    vec3 glowing = mix(vEdge, uRim, clamp(vRest.y * 0.3 - 0.15 + (noise3(vRest * 1.6) - 0.5) * 0.5, 0.0, 0.75));
    paint += glowing * pow(1.0 - facing, 2.6) * 1.5 * mix(0.4, 1.0, vBake.x);
    paint += vEdge * vTrait.z * pow(smoothstep(0.55, 1.0, vBake.y), 2.0) * 0.2;
    vec3 p = vRest * vec3(5.2, 3.6, 5.2);
    float fold = 1.0 - abs(2.0 * noise3(p + noise3(p * 2.0) * 0.7) - 1.0);
    float pulse = 0.75 + 0.25 * sin(uTime * 2.6 - vRest.y * 5.0);
    paint += uShade * vTrait.w * (smoothstep(0.92, 0.995, fold) * 1.5 * vNear + smoothstep(0.7, 1.0, fold) * mix(0.3, 0.14, vNear)) * pulse;
    vec3 lamp = mix(vEdge, vec3(1.0), smoothstep(0.3, 0.95, facing) * 0.8 * smoothstep(0.5, 1.0, vTrait.x)) * mix(1.0, 1.6, smoothstep(0.5, 1.0, vTrait.x));`,
};

export const lookClock = { value: 0 };

/** Paints `material` in `style`. Call after the horizon bend has patched it: this builds on that patch. */
function paint(material, style, uniforms) {
  const patch = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    patch.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms, { uTime: lookClock });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX}`);
    // The look carries its own light, the same on every planet, so the scene's lamps are left out.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${FRAGMENT_PARS}`)
      .replace('#include <lights_fragment_begin>', '').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '')
      .replace('#include <opaque_fragment>', `{
        vec3 N = normalize(normal), V = normalize(vViewPosition);
        ${PAINT[style]}
        outgoingLight = mix(paint, lamp, step(0.5, vTrait.x)) * diffuse + emissive * 0.55;
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${style} ${key}`;
  material.needsUpdate = true;
}

/** The outline: the body's inside, swollen a little, drawn black. */
function inkIn(material, uniforms) {
  const patch = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    patch.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 hull;\nattribute float swatch;\nuniform vec4 uTrait[${SLOTS}];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float away = length((modelViewMatrix * vec4(position, 1.0)).xyz);
        transformed += hull * (uTrait[int(swatch + 0.5)].x > 0.5 ? 0.0 : clamp(away * 0.00085, 0.011, 0.034));`);
    // A cloaked hero is see-through, and would show the outline's far side.
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'if (opacity < 0.97) discard;\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => `ink ${key}`;
  material.needsUpdate = true;
}

/**
 * The materials of one figure. `palette`: `{comic: {rim, shade, <part>: [colour, glow, gloss]},
 * neon: {rim, vein, <part>: [body, edge, line, glow, vein]}}`; `mats` gives the parts in the order the mesh numbers them.
 */
export function createPaint(mats, palette, style = look) {
  const colours = palette[style];
  const slots = (make, empty) => Array.from({ length: SLOTS }, (_, i) => (mats[i] ? make(mats[i]) : empty()));
  const entry = (name) => { const found = colours[name]; if (!found) throw new Error(`No ${style} colour for ${name}`); return found; };
  const comic = style === 'comic';
  const uniforms = {
    uBase: { value: slots((m) => new THREE.Color(entry(m)[0]), () => new THREE.Color()) },
    uEdge: { value: slots((m) => new THREE.Color(entry(m)[comic ? 0 : 1]), () => new THREE.Color()) },
    uTrait: { value: slots((m) => {
      const [, a = 0, b = 0, c = 0, d = 0] = entry(m);
      return comic ? new THREE.Vector4(a, b, 0, 0) : new THREE.Vector4(clamp01(c), 0, b, d);
    }, () => new THREE.Vector4()) },
    uRim: { value: new THREE.Color(colours.rim) },
    uShade: { value: new THREE.Color(comic ? colours.shade : colours.vein) },
  };
  const solid = new THREE.MeshLambertMaterial({ emissive: 0x000000 });
  const ink = comic ? new THREE.MeshBasicMaterial({ color: 0x07040d, side: THREE.BackSide }) : null;
  return {
    solid, ink, style,
    materials: ink ? [solid, ink] : [solid],
    /** Call once everything else that patches materials has run (the horizon bend does). */
    apply() {
      paint(solid, style, uniforms);
      if (ink) inkIn(ink, uniforms);
    },
    dispose() { solid.dispose(); ink?.dispose(); },
  };
}

/**
 * Hangs a skinned geometry on `parent`, with its outline. `space` is the object whose coordinates it was made in. Bind
 * while the bones hold the sculpted pose.
 */
export function attach(parent, geometry, paints, skeleton, space = parent) {
  return paints.materials.map((material) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.frustumCulled = false; // its resting bounds say nothing about where the bones take it
    parent.add(mesh);
    space.updateWorldMatrix(true, false);
    mesh.bind(skeleton, space.matrixWorld);
    return mesh;
  });
}

const SIDES = [-1, 1];
function joint(parent, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

/**
 * The joints of a person, for `body` proportions: `{model, hips, legs, torso, pack, head, eyes, jaw, ears, arms, gun, tail}`.
 * `arms[0]` is on the -X side and holds the gun. `skeleton()` binds them in the sculpted pose.
 */
export function createJoints(body, bind) {
  const model = new THREE.Group();
  model.rotation.order = 'YXZ'; // heading first, then leaning or falling over
  const hips = joint(model, 0, body.hips);
  const legs = SIDES.map((side) => {
    const hip = joint(hips, side * body.hipX, -0.04);
    const knee = joint(hip, 0, -body.thigh);
    const foot = joint(knee, 0, -body.shin);
    return { hip, knee, foot, side };
  });
  const torso = joint(hips, 0, 0.08);
  torso.rotation.order = 'YXZ';
  const pack = joint(torso, 0, body.packY ?? 0, body.packZ ?? 0);
  const head = joint(torso, 0, body.neck);
  head.rotation.order = 'YXZ';
  const eyes = joint(head, ...body.eyes);
  const jaw = joint(head, ...body.jaw);
  const [ex, ey, ez] = body.ears ?? [0, 0, 0];
  const ears = SIDES.map((side) => joint(head, side * ex, ey, ez));
  const tail = joint(hips, 0, body.tail?.[0] ?? 0.05, body.tail?.[1] ?? -0.2);
  const arms = SIDES.map((side) => {
    const shoulder = joint(torso, side * body.shoulderX, body.shoulderY);
    shoulder.rotation.order = 'YXZ';
    const elbow = joint(shoulder, 0, -body.upper);
    const hand = joint(elbow, 0, -body.fore);
    return { shoulder, elbow, hand, side };
  });
  const gun = joint(arms[0].hand);
  const named = { hips, torso, pack, head, eyes, jaw, gun, tail };
  SIDES.forEach((side, i) => {
    const sign = side < 0 ? '-' : '+';
    Object.assign(named, {
      [`ear${sign}`]: ears[i], [`hip${sign}`]: legs[i].hip, [`knee${sign}`]: legs[i].knee, [`foot${sign}`]: legs[i].foot,
      [`shoulder${sign}`]: arms[i].shoulder, [`elbow${sign}`]: arms[i].elbow, [`hand${sign}`]: arms[i].hand,
    });
  });
  return {
    model, hips, legs, torso, pack, head, eyes, jaw, ears, arms, gun, tail,
    skeleton() {
      const { arm, leg } = { ...bind, ...body.bind };
      for (const { shoulder, side } of arms) shoulder.rotation.z = side * arm;
      for (const { hip, side } of legs) hip.rotation.z = side * leg;
      model.updateMatrixWorld(true);
      return new THREE.Skeleton(BONES.map((name) => named[name]));
    },
  };
}
