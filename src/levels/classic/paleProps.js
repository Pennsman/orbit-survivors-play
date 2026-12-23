// Pale Reach's scenery: a lonely lunar frontier. Crash sites with landers, rovers and flags; survey beacons
// that blink beside every prisoner cage; boulder fields; fresh craters with ejecta rays and glittering ice
// on their rims; low-gravity dust; a ringed giant hanging over the horizon and shooting stars.
// Eight draw calls: sky giant, shooting stars, craters, boulders, crash sites, beacons, ice, glints and dust.
import * as THREE from 'three';
import { hash2 } from '../../world/noise.js?v=78152c0';
import { mesher, solid, ramp, createField, createSkyRoot, skyMaterial } from './propKit.js?v=78152c0';
import { placePaleReach, FIELDS } from './placement.js?v=78152c0';
import { rigidBend, standingProp } from '../../horizonBend.js?v=78152c0';
import { solidify } from '../../world/solids.js?v=78152c0';

const F = FIELDS.pale;

const TAU = Math.PI * 2;

// ---- Geometry ----

function boulder() {
  const m = mesher();
  const stone = ramp(0, 0x4d5062, 1.3, 0xa3a8bb);
  m.add(new THREE.DodecahedronGeometry(1, 0), { p: [0, 0.35, 0], s: [1.0, 0.72, 0.85], r: [0.2, 0.5, 0.1] }, stone);
  m.add(new THREE.OctahedronGeometry(1, 0), { p: [1.15, 0.12, 0.5], s: [0.6, 0.42, 0.55], r: [0.4, 1.2, 0] }, stone);
  m.add(new THREE.OctahedronGeometry(1, 0), { p: [-0.7, 0.1, -0.85], s: [0.45, 0.32, 0.42], r: [0, 2.2, 0.3] }, stone);
  return m.build();
}

/** Four slender ice crystals leaning out, pale at the tips. */
function shards() {
  const m = mesher();
  const ice = ramp(0, 0x6fb8d8, 1.1, 0xf4fdff);
  const lean = [[0, 1.1, 0, 0.1], [0.28, 0.75, 0.15, 0.55], [-0.25, 0.6, -0.2, -0.5], [0.05, 0.45, 0.3, 0.9]];
  lean.forEach(([x, h, z, tilt], i) => {
    m.add(new THREE.ConeGeometry(0.14 + (i === 0 ? 0.06 : 0), h, 5, 1), { p: [x, h * 0.45, z], r: [tilt * 0.6, i, tilt] }, ice);
  });
  return m.build();
}

/** A survey beacon: a banded pole, a dish, a solar panel and a lamp mount. */
function mast() {
  const m = mesher();
  const H = 4.6;
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    m.bar([0, (i / bands) * H + 0.3, 0], [0, ((i + 1) / bands) * H + 0.3, 0], 0.15, 0.15, i % 2 ? 0xe9edf5 : 0xd8493a, 5);
  }
  m.add(new THREE.BoxGeometry(0.7, 0.34, 0.7), { p: [0, 0.17, 0] }, 0xe0a63a);
  m.add(new THREE.BoxGeometry(1.3, 0.06, 0.8), { p: [0.75, 2.1, 0], r: [0, 0, 0.5] }, 0x2b4a88);
  m.add(new THREE.BoxGeometry(1.3, 0.06, 0.8), { p: [-0.75, 2.1, 0], r: [0, 0, -0.5] }, 0x2b4a88);
  m.add(new THREE.ConeGeometry(0.42, 0.22, 8, 1, true), { p: [0.3, 3.55, 0.1], r: [0.5, 0, -0.9] }, 0xc9ced9);
  m.add(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 6), { p: [0, H + 0.42, 0] }, 0x2a2f3c);
  return m.build();
}

/** Flag on a horizontal rod, stiff in the vacuum. */
function flag(m, x, z, turn) {
  const f = mesher();
  f.bar([0, 0, 0], [0, 2.7, 0], 0.045, 0.04, 0xe6e9f0, 4);
  f.bar([0, 2.62, 0], [1.25, 2.62, 0], 0.03, 0.03, 0xe6e9f0, 4);
  const cloth = [0xe9edf6, 0x4a78c8, 0xe9edf6];
  cloth.forEach((c, i) => {
    for (const side of [0, Math.PI]) {
      f.add(new THREE.PlaneGeometry(1.1, 0.2), { p: [0.62, 2.5 - i * 0.2, side ? -0.01 : 0.01], r: [0, side, 0] }, c);
    }
  });
  f.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 6), { p: [0, 0.02, 0] }, 0x555a6a);
  m.append(f, { p: [x, 0, z], r: [0, turn, 0] });
}

function lander(m, x, z, turn) {
  const l = mesher();
  const gold = ramp(0.6, 0x8a6a28, 1.6, 0xe0b650);
  l.add(new THREE.CylinderGeometry(0.95, 1.1, 0.72, 8), { p: [0, 1.15, 0] }, gold);
  l.add(new THREE.CylinderGeometry(0.72, 0.84, 0.82, 6), { p: [0.05, 1.9, 0], r: [0, 0.4, 0.07] }, ramp(1.5, 0x9ea3b2, 2.3, 0xe2e5ee));
  l.add(new THREE.BoxGeometry(0.46, 0.24, 0.12), { p: [0.02, 1.98, 0.72], r: [0, 0, 0.07] }, 0x151c2a);
  l.add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 4), { p: [-0.35, 2.6, -0.1] }, 0xaeb3c0);
  l.add(new THREE.ConeGeometry(0.4, 0.2, 7, 1, true), { p: [-0.35, 3.0, -0.1], r: [0.35, 0, 0.35] }, 0xd9dde8);
  const legs = [0.4, 1.95, 3.5, 5.05];
  legs.forEach((a, i) => {
    const out = i === 2 ? 1.3 : 1.85;
    const foot = i === 2 ? 0.5 : 0.06;
    l.bar([Math.cos(a) * 0.8, 1.05, Math.sin(a) * 0.8], [Math.cos(a) * out, foot, Math.sin(a) * out], 0.07, 0.05, 0xb9bdca, 4);
    l.add(new THREE.CylinderGeometry(0.28, 0.32, 0.07, 7), { p: [Math.cos(a) * out, foot, Math.sin(a) * out] }, 0xa9adba);
  });
  // The body has slumped onto its broken leg.
  l.transform({ r: [0.1, 0, -0.13] });
  // Torn foil lying about.
  l.add(new THREE.PlaneGeometry(0.9, 0.55), { p: [1.9, 0.04, -1.6], r: [-Math.PI / 2, 0.6, 0] }, 0xd9b04e);
  l.add(new THREE.PlaneGeometry(0.6, 0.7), { p: [-2.0, 0.04, 1.2], r: [-Math.PI / 2, 2.2, 0] }, 0xcfa545);
  m.append(l, { p: [x, 0, z], r: [0, turn, 0] });
}

function rover(m, x, z, turn) {
  const r = mesher();
  r.add(new THREE.BoxGeometry(1.5, 0.42, 0.9), { p: [0, 0.62, 0] }, 0xd2d5dc);
  r.add(new THREE.BoxGeometry(1.3, 0.05, 0.9), { p: [-0.1, 0.98, -0.05], r: [0, 0, 0.18] }, 0x233f7a);
  r.add(new THREE.BoxGeometry(0.34, 0.26, 0.4), { p: [0.52, 0.92, 0.05] }, 0x8c919f);
  r.bar([-0.4, 0.8, 0.3], [-0.4, 1.6, 0.3], 0.04, 0.03, 0x9aa0ae, 4);
  r.add(new THREE.BoxGeometry(0.28, 0.16, 0.2), { p: [-0.4, 1.66, 0.3] }, 0x2a2f3c);
  for (const side of [-1, 1]) {
    for (const px of [-0.6, 0, 0.6]) {
      r.add(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 7), { p: [px, 0.27, side * 0.55], r: [Math.PI / 2, 0, 0] }, 0x2d313b);
    }
  }
  r.transform({ r: [0, 0, 0.05] });
  m.append(r, { p: [x, 0, z], r: [0, turn, 0] });
  // Its tracks wander off, a dash for every tread.
  const track = (side) => {
    let hx = x;
    let hz = z;
    let a = turn + Math.PI;
    for (let i = 0; i < 18; i++) {
      const nx = hx + Math.cos(a) * 0.75;
      const nz = hz - Math.sin(a) * 0.75;
      if (i % 3 !== 2 && i > 1) {
        const ox = -Math.sin(a) * side * 0.55;
        const oz = -Math.cos(a) * side * 0.55;
        m.strip([hx + ox, hz + oz], [nx + ox, nz + oz], 0.2, 0.035, 0x555b72);
      }
      hx = nx;
      hz = nz;
      a += 0.045;
    }
  };
  track(1);
  track(-1);
}

/** Boot prints from the lander to the flag. */
function prints(m, from, to) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.floor(len / 0.8);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    const side = i % 2 ? 0.22 : -0.22;
    const yaw = Math.atan2(to[0] - from[0], to[1] - from[1]);
    m.add(new THREE.PlaneGeometry(0.16, 0.34), {
      p: [x + Math.cos(yaw) * side, 0.04, z - Math.sin(yaw) * side], r: [-Math.PI / 2, 0, -yaw],
    }, 0x555b72);
  }
}

function camp() {
  const m = mesher();
  lander(m, 0, 0, 0);
  flag(m, 3.1, 2.3, 0.7);
  prints(m, [1.8, 1.2], [3.0, 2.2]);
  rover(m, -4.2, 3.4, 2.4);
  return m.build();
}

/** A fresh impact: dark bowl, bright rim, ejecta rays. Unit radius, lying on the ground. */
function crater() {
  // radius, colour, alpha
  const stops = [
    [0.0, 0x2e3245, 0.62], [0.6, 0x373c4f, 0.55], [0.86, 0x4c5268, 0.3],
    [0.97, 0xc7cde4, 0.85], [1.14, 0xa3a9c2, 0.4], [1.45, 0x8a90aa, 0.0],
  ];
  const N = 26;
  const col = new THREE.Color();
  const wobble = (a) => 1 + 0.07 * Math.sin(a * 3 + 0.7) + 0.04 * Math.sin(a * 5 + 2);
  const p = (i, j) => {
    const a = (j / N) * TAU;
    const r = stops[i][0] * wobble(a);
    return [Math.cos(a) * r, Math.sin(a) * r, stops[i][1], stops[i][2]];
  };
  const verts = [];
  const vert = (v) => verts.push(v);
  for (let i = 0; i < stops.length - 1; i++) {
    for (let j = 0; j < N; j++) {
      const a = p(i, j); const b = p(i, j + 1); const c = p(i + 1, j); const d = p(i + 1, j + 1);
      vert(a); vert(b); vert(c);
      vert(b); vert(d); vert(c);
    }
  }
  // Rays: long thin slivers, bright at the rim.
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * TAU + hash2(k, 3, 9) * 0.4;
    const len = 0.6 + hash2(k, 5, 9) * 1.1;
    const w = 0.035 + hash2(k, 7, 9) * 0.05;
    const r0 = 1.12;
    const tip = [Math.cos(a) * (r0 + len), Math.sin(a) * (r0 + len), 0xaab0ca, 0];
    const l = [Math.cos(a - w) * r0, Math.sin(a - w) * r0, 0xd5daee, 0.32];
    const r = [Math.cos(a + w) * r0, Math.sin(a + w) * r0, 0xd5daee, 0.32];
    vert(l); vert(r); vert(tip);
  }
  const pos = [];
  const colors = [];
  for (const v of verts) {
    pos.push(v[0], 0.03, v[1]);
    col.set(v[2]);
    colors.push(col.r, col.g, col.b, v[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.computeVertexNormals();
  return g;
}

// ---- Sky ----

const GIANT = /* glsl */ `
  uniform vec3 uPale; uniform vec3 uLilac; uniform vec3 uIndigo; uniform vec3 uPeach; uniform vec3 uRing;
  uniform float uTime;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 p = vUv;
    float R = 0.40;
    float tilt = -0.30;
    mat2 rot = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt));
    vec2 q = rot * p;
    float rr = length(vec2(q.x, q.y / 0.24));
    vec3 sun = normalize(vec3(-0.62, 0.38, 0.7));

    // Rings: fine bands with a dark gap, brighter on the sunward side.
    float ring = smoothstep(0.52, 0.535, rr) * (1.0 - smoothstep(0.93, 0.95, rr));
    float bands = 0.55 + 0.45 * sin(rr * 120.0 + noise(vec2(rr * 40.0, 1.0)) * 4.0);
    ring *= bands * (1.0 - 0.9 * smoothstep(0.72, 0.725, rr) * (1.0 - smoothstep(0.745, 0.75, rr)));
    ring *= 0.85;
    vec3 ringCol = uRing * (0.55 + 0.45 * smoothstep(-0.6, 0.5, dot(p, sun.xy)));

    float d = length(p);
    float planetA = 1.0 - smoothstep(R - 0.008, R, d);
    vec3 n = vec3(p / R, sqrt(max(0.0, 1.0 - dot(p / R, p / R))));
    float lat = (rot * p).y / R;
    float turb = noise(vec2((rot * p).x * 5.0 + uTime * 0.01, lat * 7.0)) - 0.5;
    float b = sin(lat * 15.0 + turb * 3.5) * 0.5 + 0.5;
    float b2 = sin(lat * 38.0 + turb * 6.0) * 0.5 + 0.5;
    vec3 col = mix(uLilac, uPale, smoothstep(0.25, 0.8, b));
    col = mix(col, uIndigo, smoothstep(0.62, 0.95, b2) * 0.5);
    col = mix(col, uPeach, smoothstep(0.86, 1.0, sin(lat * 6.0 + 1.0) * 0.5 + 0.5) * 0.6);
    float lit = smoothstep(-0.15, 0.55, dot(n, sun));
    col *= 0.1 + 0.95 * lit;
    col += vec3(0.55, 0.62, 0.95) * pow(1.0 - n.z, 3.0) * 0.35 * (0.2 + lit);

    float a = planetA;
    vec3 outc = col;
    float glow = (1.0 - smoothstep(R, R * 1.35, d)) * (1.0 - planetA);
    outc = mix(vec3(0.45, 0.5, 0.85), outc, planetA);
    a = max(a, glow * 0.14);
    float front = step(q.y, 0.0);                 // the near half of the ring crosses the disc
    float rA = ring * (front + (1.0 - front) * (1.0 - planetA));
    outc = mix(outc, ringCol, rA);
    a = max(a, rA);
    if (a < 0.003) discard;
    gl_FragColor = vec4(outc, a);
    #include <colorspace_fragment>
  }`;

function giantMaterial() {
  const c = (hex) => ({ value: new THREE.Color(hex) });
  return skyMaterial({
    uniforms: {
      uPale: c(0xf0e6f4), uLilac: c(0xa98fcc), uIndigo: c(0x5f5aa0), uPeach: c(0xf2c9a4), uRing: c(0xe3dbef), uTime: { value: 0 },
    },
    fragment: GIANT,
  });
}

// ---- Assembly ----

const GLINT = new THREE.Color();
const STAR_SLOTS = 4;

export function createPaleScenery(game, kit) {
  const sky = createSkyRoot(game);
  const giantMat = giantMaterial();
  const giant = sky.plane(giantMat, 130, -24, 260, 260, -1);

  // Shooting stars: long additive wedges, bright at the head.
  const wedge = new THREE.BufferGeometry();
  wedge.setAttribute('position', new THREE.Float32BufferAttribute([0.5, 0, 0, -0.5, 0.5, 0, -0.5, -0.5, 0], 3));
  wedge.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
  const stars = new THREE.InstancedMesh(wedge, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }), STAR_SLOTS);
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  stars.position.z = -300;
  stars.count = 0;
  sky.root.add(stars);
  const dummy = new THREE.Object3D();

  const craters = createField(kit, crater(), solidDecal(), F.craters);
  // Standing props bend rigidly (by their base) so they never lean or warp; crater decals follow the ground. Camps and
  // masts keep their full height near the player and dither away where they would hide the fight, like the walls.
  const boulders = createField(kit, boulder(), rigidBend(solid()), F.boulders); // fields and crater rims
  const camps = createField(kit, camp(), standingProp(solid()), F.camps);
  const masts = createField(kit, mast(), standingProp(solid()), F.masts);
  const ice = createField(kit, shards(), rigidBend(solid({ emissive: 0x16303c })), F.shards);
  const glints = kit.instanced(new THREE.IcosahedronGeometry(1, 0), kit.additive(0.9), 150);
  glints.frustumCulled = false;
  const fields = [craters, boulders, camps, masts, ice];
  for (const field of [boulders, camps, masts, ice]) solidify(field.mesh);

  let map = null;
  let time = 0;
  let data = null;

  function prepare() {
    map = game.map;
    data = placePaleReach(map, game.planet);
    craters.set(data.craters);
    boulders.set(data.boulders.concat(data.rimRocks));
    camps.set(data.camps);
    masts.set(data.masts);
    ice.set(data.shards);
  }

  const off = game.events.on('planet:changed', (planet) => {
    sky.root.visible = planet.id === 'pale-reach';
    if (!sky.root.visible) clearAll();
  });
  void off;

  function clearAll() {
    for (const f of fields) f.hide();
    glints.count = 0;
    glints.visible = false;
    sky.root.visible = false;
  }

  function shootingStars() {
    let n = 0;
    for (let k = 0; k < STAR_SLOTS; k++) {
      const period = 6.5 + k * 2.1;
      const t = time + k * 3.7;
      const cycle = Math.floor(t / period);
      const u = (t - cycle * period) / 1.1; // each streak lasts about a second
      if (u >= 1) continue;
      const hx = hash2(cycle, k, 11);
      const hy = hash2(cycle, k, 12);
      const angle = -0.35 - hash2(cycle, k, 13) * 0.5;
      const x0 = -260 + hx * 520;
      const y0 = -10 + hy * 90;
      const run = 170 * u;
      dummy.position.set(x0 + Math.cos(angle) * run, y0 + Math.sin(angle) * run, 0);
      dummy.rotation.set(0, 0, angle);
      const fade = Math.sin(u * Math.PI);
      dummy.scale.set(70 * (0.4 + u), 1.7 * fade, 1);
      dummy.updateMatrix();
      stars.setMatrixAt(n++, dummy.matrix);
    }
    stars.count = n;
    stars.instanceMatrix.needsUpdate = true;
  }

  function glintsAndDust(px, pz) {
    const { place, commit } = kit;
    let n = 0;
    // Beacon lamps: the ones beside cages beat together in cyan, lone ones blink red.
    for (let i = 0; i < masts.count && n < 60; i++) {
      const it = masts.items[masts.sel[i]];
      const tall = it.tall === 1;
      const beat = tall ? (time / 1.5) % 1 : (time / 3.1 + it.phase) % 1;
      const on = beat < (tall ? 0.28 : 0.12);
      const level = on ? 1 : 0.1;
      const x = it.x - px;
      const z = it.z - pz;
      const k = masts.keep[i];
      const y = 5.5 * it.scale * k;
      const s = 0.42 * it.scale * (0.5 + 0.5 * k);
      place(glints, n, x, y, z, 0, s * (on ? 1.15 : 0.8));
      glints.setColorAt(n++, GLINT.setHex(tall ? 0x5ee6ff : 0xff4a38).multiplyScalar(level));
      place(glints, n, x, y, z, 0, s * 3.6 * (on ? 1 : 0.5));
      glints.setColorAt(n++, GLINT.setHex(tall ? 0x2a8aa8 : 0x9a2418).multiplyScalar(on ? 0.35 : 0.04));
    }
    // Ice on the rims glitters as it turns toward the sun.
    for (let i = 0; i < ice.count && n < 100; i++) {
      const it = ice.items[ice.sel[i]];
      const spark = Math.sin(time * 2.2 + it.phase * 3.0) * Math.sin(time * 0.9 + it.phase);
      if (spark < 0.55) continue;
      const k = (spark - 0.55) / 0.45;
      place(glints, n, it.x - px, 0.9 * it.scale, it.z - pz, time, 0.16 + k * 0.18);
      glints.setColorAt(n++, GLINT.setHex(0xcff6ff).multiplyScalar(0.4 + k * 0.7));
    }
    // Dust hopping in the low gravity, and a slow haze of it drifting.
    const CELL = 9;
    const c0x = Math.floor(px / CELL) - 4;
    const c0z = Math.floor(pz / CELL) - 4;
    for (let cz = c0z; cz < c0z + 9 && n < 148; cz++) {
      for (let cx = c0x; cx < c0x + 9 && n < 148; cx++) {
        const h = hash2(cx, cz, 701);
        if (h > 0.62) continue;
        const period = 3.2 + hash2(cx, cz, 702) * 3.6;
        const u = ((time / period) + hash2(cx, cz, 703)) % 1;
        const hop = h < 0.3;
        const swing = Math.sin(time * 0.35 + h * 40) * 2.4;
        const x = cx * CELL + hash2(cx, cz, 704) * CELL + swing - px;
        const z = cz * CELL + hash2(cx, cz, 705) * CELL + Math.cos(time * 0.3 + h * 30) * 2.1 - pz;
        if (x * x + z * z > 1600) continue;
        const y = hop ? 4 * (0.6 + hash2(cx, cz, 706) * 2.2) * u * (1 - u) + 0.1 : 1.2 + hash2(cx, cz, 706) * 5 + Math.sin(time * 0.5 + h * 20) * 0.5;
        const size = hop ? 0.1 + 0.1 * (1 - Math.abs(u - 0.5) * 2) : 0.07 + h * 0.08;
        place(glints, n, x, y, z, 0, size);
        glints.setColorAt(n++, GLINT.setHex(hop ? 0xb8c4ec : 0x9aa8d8).multiplyScalar(hop ? 0.55 : 0.4));
      }
    }
    commit(glints, n);
  }

  return {
    draw(sim, dt) {
      time += dt;
      if (map !== game.map) prepare();
      const { x, z } = game.player;
      sky.root.visible = true;
      sky.follow();
      // Keep the giant in view, and in proportion, on any screen shape.
      const half = sky.halfWidth();
      giant.position.x = half * 0.33;
      giant.scale.setScalar(Math.min(1, Math.max(0.5, half / 330)));
      giantMat.uniforms.uTime.value = time;
      shootingStars();
      for (const f of fields) f.refresh(x, z);
      glintsAndDust(x, z);
    },
    clear: clearAll,
  };
}

function solidDecal() {
  return solid({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}
