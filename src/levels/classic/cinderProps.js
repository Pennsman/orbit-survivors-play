// Cinder Maw's scenery: the throat of a volcano. Obsidian teeth line every drop and lava bank like the jaws
// of the world; basalt columns, charred dead trees and smoking vents stand on ash; seams in the ground pulse
// like a slow heartbeat; embers rise and ash falls; the sky is a smothering ash cloud lit from below.
// Eight draw calls: sky, teeth, columns, trees, vents, seams, embers, ash and smoke.
import * as THREE from 'three';
import { hash2 } from '../../world/noise.js?v=f47e5cd';
import { mesher, solid, ramp, createField, createSkyRoot, skyMaterial } from './propKit.js?v=f47e5cd';
import { placeCinderMaw, FIELDS } from './placement.js?v=f47e5cd';
import { rigidBend, standingProp } from '../../horizonBend.js?v=f47e5cd';
import { solidify } from '../../world/solids.js?v=f47e5cd';

const F = FIELDS.cinder;

// ---- Geometry ----

/** Three fangs of black glass leaning out (+z) over the edge, hot at the root. */
function teeth() {
  const m = mesher();
  const glass = ramp(0, 0x7a2410, 1.5, 0x1a1520);
  const fang = (x, z, h, r, lx, lz, c = glass) => m.bar([x, 0, z], [x + lx * h, h, z + lz * h], r, 0.01, c, 5);
  fang(0, 0, 3.6, 0.55, 0.0, 0.34);
  fang(-0.75, -0.2, 2.2, 0.4, -0.12, 0.28);
  fang(0.7, 0.1, 2.7, 0.42, 0.15, 0.3);
  fang(0.2, -0.6, 1.5, 0.3, 0.0, 0.2);
  return m.build();
}

/** A knot of hexagonal basalt columns of different heights, with a toppled one. */
function columns() {
  const m = mesher();
  const rock = ramp(0, 0x24202a, 4.2, 0x5f566a);
  const lattice = [[0, 0, 3.8], [1.0, 0.15, 2.5], [0.45, 0.95, 3.2], [-0.6, 0.8, 1.8], [-0.95, -0.2, 2.9]];
  lattice.forEach(([x, z, h], i) => {
    m.add(new THREE.CylinderGeometry(0.5, 0.56, h, 6), { p: [x, h / 2 - 0.1, z], r: [0, i * 0.7, 0] }, rock);
  });
  m.add(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 6, 1, true), { p: [1.9, 0.38, -0.6], r: [0, 0.4, Math.PI / 2] }, 0x2c2731);
  return m.build();
}

/** A burnt, leafless tree: a split trunk and a few snapped branches. */
function tree() {
  const m = mesher();
  const char = ramp(0, 0x120f10, 3.8, 0x3d2c24);
  m.bar([0, 0, 0], [0.15, 2.3, 0.05], 0.3, 0.13, char, 5);
  m.bar([0.15, 2.3, 0.05], [0.4, 3.7, 0.1], 0.13, 0.03, char, 4);
  const arms = [[0.9, [1.0, 2.2, 0.3], 0.1], [1.6, [-0.9, 2.8, -0.3], 0.09], [2.1, [0.5, 3.3, 0.9], 0.08]];
  for (const [y, to, r] of arms) {
    m.bar([0.07 * y, y, 0.02 * y], to, r, 0.02, char, 4);
    m.bar(to, [to[0] * 1.25, to[1] + 0.5, to[2] * 1.2 + 0.2], r * 0.55, 0.01, char, 3);
  }
  m.bar([0, 0, 0], [-0.7, 0.15, 0.3], 0.18, 0.05, char, 4); // a root heaving up
  return m.build();
}

/** A low black cone with a molten throat. */
function vent() {
  const m = mesher();
  m.add(new THREE.CylinderGeometry(0.75, 1.7, 0.95, 9), { p: [0, 0.42, 0] }, ramp(0, 0x1f181c, 0.9, 0x463a40));
  m.add(new THREE.CylinderGeometry(0.62, 0.66, 0.08, 9), { p: [0, 0.9, 0] }, () => [2.6, 0.5, 0.06]);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.3;
    m.add(new THREE.OctahedronGeometry(0.3, 0), { p: [Math.cos(a) * 1.7, 0.18, Math.sin(a) * 1.7], s: [1, 0.7, 1] }, 0x2a2227);
  }
  return m.build();
}

/** A jagged seam in the ground: a hot hairline over a wider dim glow. Additive, so the colours are light. */
function seam() {
  const m = mesher();
  const pts = [];
  let z = 0;
  for (let i = 0; i <= 8; i++) {
    z += (hash2(i, 4, 77) - 0.5) * 1.4;
    pts.push([-2.8 + i * 0.7, z]);
  }
  const hot = () => [1.0, 0.3, 0.05];
  const dim = () => [0.2, 0.045, 0.0];
  for (let i = 0; i < pts.length - 1; i++) {
    const taper = Math.sin(((i + 0.5) / (pts.length - 1)) * Math.PI);
    m.strip(pts[i], pts[i + 1], 0.55 * taper + 0.1, 0.045, dim);
    m.strip(pts[i], pts[i + 1], 0.15 * taper + 0.03, 0.06, hot);
  }
  const fork = (from, dirX, dirZ) => {
    let [x, zz] = from;
    for (let i = 0; i < 3; i++) {
      const nx = x + dirX * 0.55;
      const nz = zz + dirZ * 0.55 + (hash2(i, 9, 78) - 0.5) * 0.4;
      const k = 1 - i / 3;
      m.strip([x, zz], [nx, nz], 0.3 * k + 0.05, 0.045, dim);
      m.strip([x, zz], [nx, nz], 0.09 * k + 0.02, 0.06, hot);
      x = nx; zz = nz;
    }
  };
  fork(pts[3], 0.4, 0.9);
  fork(pts[5], 0.5, -0.85);
  return m.build();
}

// ---- Sky: ash cloud and horizon glow. ----

const SKY_W = 1500;
const SKY_H = 600;
const SKY_Y = -20;

const SKY = /* glsl */ `
  uniform float uTime;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5; float v = 0.0;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(7.3, 3.1); a *= 0.5; }
    return v;
  }
  void main() {
    float X = vUv.x * ${SKY_W / 2}.0;
    float Y = ${SKY_Y}.0 + vUv.y * ${SKY_H / 2}.0;
    float t = uTime;
    float flick = 0.86 + 0.1 * sin(t * 6.3 + sin(t * 2.1) * 2.0) + 0.08 * (hash(vec2(floor(t * 9.0), 1.0)) - 0.5);
    float beat = 0.9 + 0.1 * sin(t * 0.9);

    // Ash cloud, thick everywhere, catching the glow from below.
    float cl = fbm(vec2(X * 0.0032 + t * 0.004, Y * 0.0065 - t * 0.002));
    float dens = smoothstep(0.30, 0.74, cl);
    float glow = exp(-max(Y + 85.0, 0.0) / 48.0);
    vec3 ash = vec3(0.075, 0.024, 0.02);
    vec3 hot = vec3(1.0, 0.3, 0.06);
    vec3 col = ash + hot * glow * flick * beat * (0.22 + 0.78 * dens) * 0.85;
    float alpha = clamp(0.58 + 0.3 * dens + glow * 0.25, 0.0, 0.96);

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }`;

// ---- Assembly ----

const C = new THREE.Color();
const WIND = 1.6;     // units per second the air carries ash and embers toward +x
const EMBER_CELL = 12;
const FLAKE_CELL = 14;

export function createCinderScenery(game, kit) {
  const sky = createSkyRoot(game);
  const skyMat = skyMaterial({ uniforms: { uTime: { value: 0 } }, fragment: SKY });
  sky.plane(skyMat, 0, SKY_Y, SKY_W, SKY_H, -1);

  // Standing props bend rigidly (by their base) so they never lean or warp; the glowing seams follow the ground. The
  // tall ones keep their full height near the player and dither away where they would hide the fight, like the walls.
  const teethF = createField(kit, teeth(), standingProp(solid({ emissive: 0x180604 })), F.teeth);
  const columnsF = createField(kit, columns(), standingProp(solid()), F.columns);
  const treesF = createField(kit, tree(), standingProp(solid()), F.trees);
  const ventsF = createField(kit, vent(), rigidBend(solid()), F.vents);
  const seamMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const seamsF = createField(kit, seam(), seamMat, F.cracks);
  for (const field of [teethF, columnsF, treesF, ventsF]) solidify(field.mesh);
  const embers = kit.instanced(new THREE.OctahedronGeometry(1, 0), kit.additive(0.95), 90);
  const ash = kit.instanced(new THREE.IcosahedronGeometry(1, 0), kit.glow({ transparent: true, opacity: 0.62, depthWrite: false }), 150);
  embers.frustumCulled = false;
  ash.frustumCulled = false;
  const fields = [teethF, columnsF, treesF, ventsF, seamsF];

  let map = null;
  let time = 0;

  function prepare() {
    map = game.map;
    const data = placeCinderMaw(map, game.planet);
    teethF.set(data.teeth);
    columnsF.set(data.columns);
    treesF.set(data.trees);
    ventsF.set(data.vents);
    seamsF.set(data.cracks);
  }

  function clearAll() {
    for (const f of fields) f.hide();
    for (const mesh of [embers, ash]) { mesh.count = 0; mesh.visible = false; }
    sky.root.visible = false;
  }
  game.events.on('planet:changed', (planet) => {
    sky.root.visible = planet.id === 'cinder-maw';
    if (!sky.root.visible) clearAll();
  });

  /** The seams glow and fade like a slow pulse under the ground, each on its own beat. */
  function pulseSeams() {
    const mesh = seamsF.mesh;
    const base = 0.8 + 0.2 * Math.sin(time * 0.9);
    for (let i = 0; i < seamsF.count; i++) {
      const it = seamsF.items[seamsF.sel[i]];
      const s = 0.5 + 0.5 * Math.sin(time * 1.25 + it.phase);
      mesh.setColorAt(i, C.setScalar((0.22 + 0.9 * s * s) * base));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function sparks(px, pz) {
    const { place, commit } = kit;
    let n = 0;
    const c0x = Math.floor(px / EMBER_CELL) - 5;
    const c0z = Math.floor(pz / EMBER_CELL) - 5;
    for (let cz = c0z; cz < c0z + 11; cz++) {
      for (let cx = c0x; cx < c0x + 11; cx++) {
        const h = hash2(cx, cz, 901);
        if (h > 0.55 || n >= 90) continue;
        const period = 4.5 + hash2(cx, cz, 902) * 4;
        const u = (time / period + hash2(cx, cz, 903)) % 1;
        const x = cx * EMBER_CELL + hash2(cx, cz, 904) * EMBER_CELL + WIND * u * period * 0.7 + Math.sin(time * 1.7 + h * 50) * 0.7 - px;
        const z = cz * EMBER_CELL + hash2(cx, cz, 905) * EMBER_CELL + Math.cos(time * 1.3 + h * 40) * 0.6 - pz;
        if (x * x + z * z > 3600) continue;
        const y = 0.3 + u * (9 + hash2(cx, cz, 906) * 10);
        const fade = Math.min(1, u * 8) * (1 - u) ** 0.6;
        place(embers, n, x, y, z, time * 3 + h * 9, (0.1 + hash2(cx, cz, 907) * 0.14) * fade);
        const flicker = 0.7 + 0.3 * Math.sin(time * 14 + h * 90);
        embers.setColorAt(n++, C.setRGB(1.0, 0.55 - u * 0.4, 0.12 - u * 0.1).multiplyScalar(flicker * (1.3 - u * 0.5)));
      }
    }
    commit(embers, n);
  }

  function ashfall(px, pz) {
    const { place, commit } = kit;
    let n = 0;
    const c0x = Math.floor(px / FLAKE_CELL) - 4;
    const c0z = Math.floor(pz / FLAKE_CELL) - 4;
    for (let cz = c0z; cz < c0z + 9; cz++) {
      for (let cx = c0x; cx < c0x + 9; cx++) {
        for (let k = 0; k < 2; k++) {
          const h = hash2(cx, cz, 910 + k);
          if (h > 0.6) continue;
          const period = 5 + hash2(cx, cz, 912 + k) * 5;
          const u = (time / period + hash2(cx, cz, 914 + k)) % 1;
          const x = cx * FLAKE_CELL + hash2(cx, cz, 916 + k) * FLAKE_CELL + WIND * u * period * 0.5 + Math.sin(time * 0.9 + h * 70) * 1.1 - px;
          const z = cz * FLAKE_CELL + hash2(cx, cz, 918 + k) * FLAKE_CELL + Math.cos(time * 0.8 + h * 60) * 1.0 - pz;
          if (x * x + z * z > 2800) continue;
          const y = 15 * (1 - u) + 0.1;
          const size = 0.1 + hash2(cx, cz, 920 + k) * 0.12;
          place(ash, n, x, y, z, time * 1.5 + h * 20, size, size * 0.3, size);
          ash.setColorAt(n++, C.setScalar(0.3 + hash2(cx, cz, 922 + k) * 0.4));
        }
      }
    }
    // Smoke rolling up from the vents.
    for (let i = 0; i < ventsF.count && n < 148; i++) {
      const it = ventsF.items[ventsF.sel[i]];
      for (let k = 0; k < 5 && n < 148; k++) {
        const u = (time / 6.5 + k / 5 + it.phase) % 1;
        const rise = 1.0 + u * 9;
        const x = it.x - px + WIND * u * 5 + Math.sin(u * 7 + it.phase) * 0.5;
        const z = it.z - pz + Math.cos(u * 6 + it.phase) * 0.4;
        const size = (0.45 + u * 1.2) * Math.min(1, (1 - u) * 4) * it.scale;
        place(ash, n, x, rise * it.scale, z, u * 3, size);
        ash.setColorAt(n++, C.setScalar(0.012 + u * 0.035));
      }
    }
    commit(ash, n);
  }

  return {
    draw(sim, dt) {
      time += dt;
      if (map !== game.map) prepare();
      const { x, z } = game.player;
      sky.root.visible = true;
      sky.follow();
      skyMat.uniforms.uTime.value = time;
      for (const f of fields) f.refresh(x, z);
      pulseSeams();
      sparks(x, z);
      ashfall(x, z);
    },
    clear: clearAll,
  };
}
