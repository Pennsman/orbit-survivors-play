// Painted creatures: merged geometry that carries its own colours and glowing parts, unlike the one-hue
// bodies in creatures.js. Same conventions: faces +Z, stands on the ground, `aLimb` is (how far along a
// limb, that limb's timing offset, sideways sway) and `aPhase` per instance drives the cycle.
//
// Per instance, `aTint` is a premultiplied colour and coverage: status effects (hit flash, chill, burn)
// paint over the creature's own colours without losing them when they pass. `aRank` (0 or 1) marks an
// elite: blackened armour, red eyes and seams, and a red rim.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyHorizonBend } from '../horizonBend.js?v=6c0fac6';

const UP = new THREE.Vector3(0, 1, 0);
const vec = (p) => new THREE.Vector3(...p);
const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export const still = () => [0, 0, 0];
/** A limb weight that does not step, only sways sideways by `amount`. */
export const sway = (amount) => () => [0, 0, amount];

export function createPainter() {
  const parts = [];

  /**
   * Adds a part. `color` is a hex or `(point) => hex | Color`. Options: `limb(point)`, `glow` (0..1),
   * `flat` for hard facets.
   */
  function add(geometry, color, { limb = still, glow = 0, flat = false } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    if (flat || !g.getAttribute('normal')) g.computeVertexNormals();
    const position = g.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const limbs = new Float32Array(position.count * 3);
    const glows = new Float32Array(position.count).fill(glow);
    const point = new THREE.Vector3();
    const paint = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      paint.set(typeof color === 'function' ? color(point) : color);
      paint.toArray(colors, i * 3);
      limbs.set(limb(point), i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aLimb', new THREE.BufferAttribute(limbs, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(glows, 1));
    parts.push(g);
  }

  /** An ellipsoid at `at` with radii `radii`. */
  function ball(at, radii, color, options, detail = 1) {
    const [rx, ry, rz] = Array.isArray(radii) ? radii : [radii, radii, radii];
    add(new THREE.IcosahedronGeometry(1, detail).scale(rx, ry, rz).translate(...at), color, options);
  }

  /** A curved, tapering tube through `points`: horns, claws, legs, feelers. Ends come to radius `r1`. */
  function tube(points, r0, r1, color, options, sides = 4, steps = (points.length - 1) * 2 + 1) {
    const curve = new THREE.CatmullRomCurve3(points.map(vec));
    const geometry = new THREE.TubeGeometry(curve, steps, 1, sides, false);
    const position = geometry.getAttribute('position');
    const centre = new THREE.Vector3();
    const point = new THREE.Vector3();
    for (let ring = 0; ring <= steps; ring++) {
      curve.getPointAt(ring / steps, centre);
      const radius = r0 + (r1 - r0) * (ring / steps);
      for (let s = 0; s <= sides; s++) {
        const i = ring * (sides + 1) + s;
        point.fromBufferAttribute(position, i).sub(centre).multiplyScalar(radius).add(centre);
        position.setXYZ(i, point.x, point.y, point.z);
      }
    }
    add(geometry, color, options);
  }

  /**
   * A domed shell plate: the top `open` (radians from the pole) of an ellipsoid. `color(u, point)` gets u,
   * 0 at the crown and 1 at the rim, so plates can carry a bright edge.
   */
  function dome(at, [rx, ry, rz], color, options, open = Math.PI * 0.55) {
    const bottom = Math.cos(open);
    add(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, open).scale(rx, ry, rz).translate(...at),
      (p) => color((1 - (p.y - at[1]) / ry) / (1 - bottom), p), options);
  }

  /** A glowing band over the top of a body, side to side, at depth `z`. */
  function seam(at, rx, ry, thickness, color, options) {
    add(new THREE.TorusGeometry(1, thickness, 3, 12, Math.PI).scale(rx, ry, 1).translate(...at), color, { glow: 1, ...options });
  }

  /** A glowing eye with a dark slit and a heavy brow that slopes down to the middle: it looks angry. */
  function eye(at, r, color, brow) {
    const [x, y, z] = at;
    ball(at, r, color, { glow: 1 }, 1);
    ball([x * 0.96, y, z + r * 0.82], [r * 0.2, r * 0.62, r * 0.28], 0x14060c, undefined, 0);
    const side = Math.sign(x) || 1;
    tube([[x - side * r * 1.1, y + r * 0.6, z + r * 0.55], [x + side * r * 1.1, y + r * 1.35, z + r * 0.15]], r * 0.34, r * 0.22, brow, undefined, 4, 1);
  }

  /** A tooth, claw or spike from `a` to a point at `b`. */
  function spike(a, b, r, color, options, sides = 4) {
    const from = vec(a);
    const along = vec(b).sub(from);
    const geometry = new THREE.ConeGeometry(r, along.length(), sides, 1)
      .translate(0, along.length() / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()))
      .translate(from.x, from.y, from.z);
    add(geometry, color, options);
  }

  /** A hard-edged box, optionally turned `{rx, ry, rz}` about its own centre. */
  function box(at, [w, h, d], color, options, { rx = 0, ry = 0, rz = 0 } = {}) {
    add(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(...at), color, { flat: true, ...options });
  }

  /** A straight tapered rod from `a` to `b`. */
  function rod(a, b, r0, r1, color, options, sides = 6) {
    const from = vec(a);
    const along = vec(b).sub(from);
    const geometry = new THREE.CylinderGeometry(r1, r0, along.length(), sides, 1)
      .translate(0, along.length() / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()))
      .translate(from.x, from.y, from.z);
    add(geometry, color, { flat: sides < 6, ...options });
  }

  /** A ring lying in the XY plane (facing +Z), then turned `{rx, ry, rz}`. */
  function ring(at, radius, thickness, color, options, { rx = 0, ry = 0, rz = 0 } = {}, segments = 14, arc = Math.PI * 2) {
    add(new THREE.TorusGeometry(radius, thickness, 4, segments, arc).rotateZ(rz).rotateX(rx).rotateY(ry).translate(...at), color, options);
  }

  /** A faceted crystal (8 faces). */
  function gem(at, [rx, ry, rz], color, options, turn = {}) {
    add(new THREE.OctahedronGeometry(1, 0).scale(rx, ry, rz).rotateX(turn.rx ?? 0).rotateZ(turn.rz ?? 0).rotateY(turn.ry ?? 0).translate(...at),
      color, { flat: true, ...options });
  }

  /** A rough lump: rock, scrap, knuckle. */
  function chunk(at, [rx, ry, rz], color, options, turn = 0) {
    add(new THREE.DodecahedronGeometry(1, 0).rotateY(turn).scale(rx, ry, rz).translate(...at), color, { flat: true, ...options });
  }

  /** A jointed stepping leg: thick thigh, knobbed knee, and a foot that lifts furthest. */
  function leg(hip, knee, foot, thickness, phase, color, joint = color, tip = color) {
    const origin = vec(hip);
    const reach = origin.distanceTo(vec(knee)) + vec(knee).distanceTo(vec(foot));
    const limb = (p) => [Math.min(1, p.distanceTo(origin) / reach), phase, 0];
    const options = { limb };
    tube([hip, knee], thickness, thickness * 0.72, color, options, 4, 1);
    tube([knee, foot], thickness * 0.72, thickness * 0.16, (p) => (p.y < foot[1] + reach * 0.12 ? tip : color), options, 4, 3);
    ball(knee, thickness * 0.95, joint, options, 0);
  }

  /** Merges the parts, shading the undersides so bodies sit solidly on the ground (`height`: full light). */
  function build(height = 1) {
    const geometry = mergeGeometries(parts);
    const position = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const glows = geometry.getAttribute('aGlow');
    for (let i = 0; i < position.count; i++) {
      if (glows.getX(i) > 0) continue;
      const light = 0.45 + 0.55 * smooth(0, height, position.getY(i));
      colors.setXYZ(i, colors.getX(i) * light, colors.getY(i) * light, colors.getZ(i) * light);
    }
    geometry.userData.painted = true;
    return geometry;
  }

  return { add, ball, tube, dome, seam, eye, spike, leg, box, rod, ring, gem, chunk, build };
}

/** `top` above `y`, `bottom` below it: a two-tone paint. */
export const split = (y, top, bottom) => (p) => (p.y > y ? top : bottom);

/** Lambert with the horizon bend, limb animation, per-instance tint, glowing parts and a rim light. */
export function paintedMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aLimb;
        attribute float aPhase;
        attribute float aGlow;
        attribute float aSpin;
        attribute vec4 aTint;
        attribute float aRank;
        varying float vRank;
        varying float vGlow;
        varying vec4 vTint;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        // A part with limb z of 9 is a spinner: it turns about the model's vertical axis by aSpin.
        float spinner = step(5.0, aLimb.z);
        float sa = aSpin * spinner;
        transformed.xz = mat2(cos(sa), sin(sa), -sin(sa), cos(sa)) * transformed.xz;
        float stride = aPhase * 1.6 + aLimb.y;
        transformed.y += max(sin(stride), 0.0) * aLimb.x * 0.42;
        transformed.z += cos(stride) * aLimb.x * 0.38;
        transformed.x += sin(aPhase * 0.9 + position.z * 2.4) * aLimb.z * (1.0 - spinner) * 0.28;
        float breath = sin(aPhase * 0.8 + position.y * 2.0) * 0.045 * (1.0 - aLimb.x);
        transformed.xz *= 1.0 + breath;
        transformed.y *= 1.0 - breath * 0.6;
        vGlow = aGlow;
        vRank = aRank;
        vTint = aTint;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nvarying float vRank;\nvarying vec4 vTint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 elite = mix(diffuseColor.rgb * 0.2 + vec3(0.016, 0.0, 0.006), vec3(1.0, 0.015, 0.01), vGlow);
        // Its ivory stays pale, so horns and claws still read against the black.
        elite = mix(elite, diffuseColor.rgb, smoothstep(0.3, 0.5, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) * (1.0 - vGlow));
        diffuseColor.rgb = mix(diffuseColor.rgb, elite, vRank);
        diffuseColor.rgb = diffuseColor.rgb * (1.0 - vTint.a) + vTint.rgb;`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance = diffuseColor.rgb * (0.2 + vGlow * 1.5)
          + mix(diffuseColor.rgb * 0.7 + vec3(0.07, 0.11, 0.2), vec3(0.85, 0.02, 0.03), vRank) * rim * (1.0 - vGlow);`);
  };
  material.customProgramCacheKey = () => 'horizon-bend-painted';
  material.userData.horizonBent = true;
  return material;
}
