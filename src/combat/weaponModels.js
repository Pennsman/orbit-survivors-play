// Small multi-part models for drones, thrown objects and weapon props, drawn by expansionView.js.
// Each model has up to three layers, each merged into one geometry with its colours baked in:
//   body  - lit, solid parts
//   lights - unlit, bright parts that catch the glow (eyes, tips, lamps)
//   haze  - additive, soft parts (rotor blur, engine wash, ghosts)
// +Z is the front, +Y is up. Ground models sit on y = 0; flying ones are centred on their origin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const euler = new THREE.Euler();
const turn = new THREE.Matrix4();

/** Rotates (radians, XYZ order) then moves a geometry. */
function at(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx || ry || rz) geometry.applyMatrix4(turn.makeRotationFromEuler(euler.set(rx, ry, rz)));
  return geometry.translate(x, y, z);
}
const box = (w, h, d, ...p) => at(new THREE.BoxGeometry(w, h, d), ...p);
const ball = (r, detail, sx, sy, sz, ...p) => at(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz), ...p);
const cyl = (top, bottom, h, sides, ...p) => at(new THREE.CylinderGeometry(top, bottom, h, sides), ...p);
const cone = (r, h, sides, ...p) => at(new THREE.ConeGeometry(r, h, sides), ...p);
const ring = (r, tube, sides, ...p) => at(new THREE.TorusGeometry(r, tube, 4, sides), ...p);
const disc = (r, sides, ...p) => at(new THREE.CircleGeometry(r, sides).rotateX(-Math.PI / 2), ...p);
const HALF = Math.PI / 2;

/** Paints a geometry one colour and strips what the merge does not need. */
function paint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** [[geometry, hex], ...] -> one geometry, or null when empty. */
function merge(parts) {
  if (!parts?.length) return null;
  return mergeGeometries(parts.map(([g, hex]) => paint(g, hex)));
}

const model = (fn, cap = 48) => () => {
  const { body, lights, haze } = fn();
  return { body: merge(body), lights: merge(lights), haze: merge(haze), cap };
};

// Shades shared by many models.
const GUNMETAL = 0x3a3e48;
const DARK = 0x1c1e24;
const STEEL = 0x9aa2b0;

/** Four rotor arms with blurred discs, at `reach` from the centre. */
function rotors(body, haze, reach, y, armHex, blurHex, size = 0.3) {
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const a = Math.atan2(sx, sz);
    body.push([box(0.08, 0.06, reach * 1.35, (sx * reach) / 2, y, (sz * reach) / 2, 0, a), armHex]);
    body.push([cyl(0.08, 0.1, 0.14, 8, sx * reach, y, sz * reach), DARK]);
    haze.push([disc(size, 16, sx * reach, y + 0.09, sz * reach), blurHex]);
  }
}

export const MODELS = {
  // ------------------------------------------------------------------ drones
  // Webspinner: a little quad-rotor spider with a gold shell.
  spinner: model(() => {
    const body = [
      [ball(0.32, 1, 1, 0.6, 1.1), GUNMETAL],
      [ball(0.26, 1, 1, 0.7, 1.05, 0, 0.1, -0.04), 0xe8c850],
      [box(0.36, 0.06, 0.2, 0, -0.16, 0.2), DARK],
    ];
    const lights = [[ball(0.07, 0, 1, 1, 1, -0.09, 0.02, 0.32), 0xfff6b0], [ball(0.07, 0, 1, 1, 1, 0.09, 0.02, 0.32), 0xfff6b0]];
    const haze = [];
    rotors(body, haze, 0.5, 0.06, 0x6a6e78, 0x8a8060, 0.26);
    return { body, lights, haze };
  }),
  // Hellion Guard: a hunched violet sentinel with two shoulder cannons.
  guard: model(() => ({
    body: [
      [ball(0.45, 0, 1, 0.85, 1.25), 0x2a2238],
      [box(0.34, 0.22, 0.42, 0.42, 0.18, -0.02, 0, 0, -0.35), 0x5a3a90],
      [box(0.34, 0.22, 0.42, -0.42, 0.18, -0.02, 0, 0, 0.35), 0x5a3a90],
      [cyl(0.07, 0.09, 0.6, 8, 0.46, 0.12, 0.3, HALF), DARK],
      [cyl(0.07, 0.09, 0.6, 8, -0.46, 0.12, 0.3, HALF), DARK],
      [cone(0.12, 0.5, 4, 0, 0.42, -0.25, -0.5), 0x5a3a90],
      [cone(0.1, 0.4, 4, 0.2, 0.34, -0.35, -0.7, 0, -0.4), 0x3a2a60],
      [cone(0.1, 0.4, 4, -0.2, 0.34, -0.35, -0.7, 0, 0.4), 0x3a2a60],
    ],
    lights: [
      [ball(0.13, 1, 1, 1, 1, 0, 0.05, 0.5), 0xd0b0ff],
      [ball(0.06, 0, 1, 1, 1, 0.46, 0.12, 0.62), 0xb080ff],
      [ball(0.06, 0, 1, 1, 1, -0.46, 0.12, 0.62), 0xb080ff],
    ],
    haze: [[ball(0.3, 1, 1, 1, 1, 0, 0.05, 0.45), 0x6a3ac0]],
  })),
  // Grub-grub: a segmented robot grub with a glowing visor and antennae.
  grub: model(() => {
    const body = [];
    const segments = [[0.22, 0.3, 0x9ac850], [0.25, 0.02, 0x6a9a38], [0.22, -0.26, 0x9ac850], [0.17, -0.48, 0x6a9a38]];
    for (const [r, z, hex] of segments) {
      body.push([ball(r, 1, 1, 0.85, 1, 0, 0, z), hex]);
      body.push([ring(r * 0.95, 0.03, 12, 0, 0, z), GUNMETAL]);
      for (const side of [-1, 1]) body.push([box(0.06, 0.18, 0.06, side * r * 0.9, -r * 0.7, z, 0, 0, side * 0.4), DARK]);
    }
    for (const side of [-1, 1]) body.push([cyl(0.015, 0.015, 0.3, 4, side * 0.1, 0.28, 0.42, -0.5), DARK]);
    return {
      body,
      lights: [
        [box(0.3, 0.07, 0.06, 0, 0.04, 0.5), 0xe8ff90],
        [ball(0.04, 0, 1, 1, 1, 0.1, 0.42, 0.52), 0xe8ff90],
        [ball(0.04, 0, 1, 1, 1, -0.1, 0.42, 0.52), 0xe8ff90],
      ],
    };
  }),
  // Flare Layer: a stubby bomber with swept wings and a hot engine.
  layer: model(() => ({
    body: [
      [cyl(0.2, 0.24, 0.9, 10, 0, 0, 0, HALF), 0x5a4a40],
      [ball(0.2, 1, 1, 1, 1.3, 0, 0, 0.45), 0xd08a30],
      [box(1.5, 0.05, 0.34, 0, 0.02, -0.05, 0, 0, 0), 0xd08a30],
      [box(0.5, 0.05, 0.2, 0, 0.05, -0.42), 0xd08a30],
      [box(0.05, 0.3, 0.22, 0, 0.18, -0.4), 0x5a4a40],
      [cyl(0.12, 0.16, 0.18, 10, 0, 0, -0.5, HALF), DARK],
      [box(0.22, 0.14, 0.3, 0, -0.2, 0.05), 0x3a3028],
    ],
    lights: [
      [ball(0.07, 0, 1, 1, 1, 0, -0.27, 0.05), 0xffd080],
      [ball(0.04, 0, 1, 1, 1, 0.75, 0.02, -0.05), 0xff3a3a],
      [ball(0.04, 0, 1, 1, 1, -0.75, 0.02, -0.05), 0x3aff6a],
    ],
    haze: [[ball(0.22, 1, 1, 1, 1.6, 0, 0, -0.68), 0xff9030]],
  })),
  // Wormholer: an armoured worm with a drill for a head and violet bands.
  worm: model(() => {
    const body = [[cone(0.22, 0.5, 8, 0, 0, 0.62, HALF), STEEL]];
    const lights = [];
    for (let k = 0; k < 3; k++) {
      const z = 0.22 - k * 0.32;
      const r = 0.22 - k * 0.03;
      body.push([cyl(r, r, 0.26, 10, 0, 0, z, HALF), k % 2 ? 0x2a1a4a : 0x3a2a6a]);
      lights.push([ring(r + 0.01, 0.025, 14, 0, 0, z + 0.15), 0xa07aff]);
    }
    body.push([cone(0.12, 0.3, 8, 0, 0, -0.72, -HALF), 0x2a1a4a]);
    return { body, lights };
  }),
  // Hivemind: a stacked hexagonal hive with a glowing door.
  hive: model(() => ({
    body: [
      [cyl(0.55, 0.62, 0.42, 6, 0, 0.21, 0), 0xa87a2a],
      [cyl(0.66, 0.55, 0.42, 6, 0, 0.63, 0), 0xc89a3a],
      [cyl(0.5, 0.66, 0.42, 6, 0, 1.05, 0), 0xa87a2a],
      [cone(0.52, 0.45, 6, 0, 1.48, 0), 0xc89a3a],
      [cyl(0.04, 0.04, 0.4, 4, 0, 1.8, 0), GUNMETAL],
    ],
    lights: [[box(0.26, 0.2, 0.06, 0, 0.62, 0.6), 0xffc84a], [ball(0.06, 0, 1, 1, 1, 0, 2.02, 0), 0xffe080]],
    haze: [[ball(0.3, 1, 1, 0.8, 0.4, 0, 0.62, 0.62), 0xa06a10]],
  })),
  // A hive's wasp: striped body and blurred wings.
  wasp: model(() => ({
    body: [
      [ball(0.12, 1, 1, 1, 1.6, 0, 0, -0.05), 0xffc84a],
      [ring(0.1, 0.03, 10, 0, 0, -0.06), DARK],
      [ball(0.08, 0, 1, 1, 1, 0, 0.02, 0.17), DARK],
      [cone(0.03, 0.12, 4, 0, 0, -0.28, -HALF), DARK],
    ],
    haze: [[disc(0.14, 8, 0.14, 0.1, 0), 0xd8e8ff], [disc(0.14, 8, -0.14, 0.1, 0), 0xd8e8ff]],
  }), 96),
  // Miner mk 4: tracks, a cab and a big drill.
  miner: model(() => {
    const body = [
      [box(0.62, 0.36, 0.8, 0, 0.42, -0.05), 0xc89060],
      [box(0.42, 0.28, 0.36, 0, 0.72, -0.18), 0x8a6040],
      [cone(0.24, 0.6, 8, 0, 0.42, 0.62, HALF), STEEL],
      [ring(0.24, 0.04, 10, 0, 0.42, 0.34), GUNMETAL],
    ];
    for (const side of [-1, 1]) {
      body.push([box(0.24, 0.3, 1.1, side * 0.42, 0.15, 0), DARK]);
      for (let k = -1; k <= 1; k++) body.push([cyl(0.1, 0.1, 0.26, 8, side * 0.42, 0.15, k * 0.38, 0, 0, HALF), GUNMETAL]);
    }
    return {
      body,
      lights: [[ball(0.06, 0, 1, 1, 1, 0.16, 0.74, 0.0), 0xfff0b0], [ball(0.06, 0, 1, 1, 1, -0.16, 0.74, 0.0), 0xfff0b0]],
    };
  }),
  // Line Holder 7000: a squat fortified base...
  holderBase: model(() => ({
    body: [
      [cyl(0.85, 0.95, 0.4, 8, 0, 0.2, 0), 0x6a5a48],
      [cyl(0.55, 0.7, 0.7, 8, 0, 0.75, 0), 0x8a7a60],
      [ring(0.62, 0.05, 16, 0, 0.45, 0, HALF), GUNMETAL],
    ],
    lights: [[ring(0.56, 0.03, 16, 0, 1.08, 0, HALF), 0xffa040]],
  })),
  // ...and its turning gun head.
  holderHead: model(() => ({
    body: [
      [box(0.85, 0.45, 0.85), 0xd0a070],
      [box(0.6, 0.25, 0.5, 0, 0.3, -0.1), 0xa07a50],
      [cyl(0.1, 0.12, 1.1, 8, 0.18, 0, 0.8, HALF), GUNMETAL],
      [cyl(0.1, 0.12, 1.1, 8, -0.18, 0, 0.8, HALF), GUNMETAL],
    ],
    lights: [
      [box(0.3, 0.08, 0.04, 0, 0.18, 0.44), 0xff6a3a],
      [ring(0.09, 0.025, 8, 0.18, 0, 1.36), 0xffc080],
      [ring(0.09, 0.025, 8, -0.18, 0, 1.36), 0xffc080],
    ],
  })),
  // My Little Parasite: a violet jelly riding its host, tendrils dangling.
  parasite: model(() => {
    const body = [[at(new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, 0, HALF * 1.1)), 0x8a2ab0]];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      body.push([cone(0.05, 0.5, 5, Math.cos(a) * 0.2, -0.22, Math.sin(a) * 0.2, Math.PI + Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3), 0x6a1a90]);
    }
    return {
      body,
      lights: [[ball(0.06, 0, 1, 1, 1, 0.12, 0.16, 0.26), 0xff9aff], [ball(0.06, 0, 1, 1, 1, -0.12, 0.16, 0.26), 0xff9aff]],
      haze: [[ball(0.44, 1, 1, 0.8, 1), 0x6a1aa0]],
    };
  }),
  // Support-o-tron: a round white medic with a green cross and a hover glow.
  bot: model(() => ({
    body: [
      [ball(0.42, 1, 1, 0.82, 1), 0xe8eef8],
      [ring(0.42, 0.05, 18, 0, -0.04, 0, HALF), 0x9fb8d0],
      [box(0.36, 0.14, 0.08, 0, 0.06, 0.38), DARK],
    ],
    lights: [
      [box(0.26, 0.07, 0.08, 0, 0.36, 0), 0x60ff90],
      [box(0.08, 0.07, 0.26, 0, 0.36, 0), 0x60ff90],
      [box(0.26, 0.05, 0.02, 0, 0.07, 0.43), 0x9fe8ff],
    ],
    haze: [[disc(0.5, 18, 0, -0.42, 0), 0x6ac8ff]],
  })),
  // Poltergeist (and other spirits): a sheet ghost of pure light with hollow eyes.
  ghost: model(() => ({
    body: [[ball(0.07, 0, 1, 1.4, 1, 0.13, 0.12, 0.36), 0x101018], [ball(0.07, 0, 1, 1.4, 1, -0.13, 0.12, 0.36), 0x101018]],
    haze: [
      [ball(0.4, 1, 1, 1, 1), 0xb8a8ff],
      [cone(0.4, 0.9, 10, 0, -0.42, -0.05, Math.PI + 0.2), 0x8070d0],
      [ball(0.6, 1, 1, 1.2, 1), 0x302860],
    ],
  })),
  // Welder: a hovering rig with twin rotors and a torch arm.
  welder: model(() => {
    const body = [
      [ball(0.3, 1, 1, 0.8, 1.3), 0x4a5a70],
      [box(0.08, 0.08, 0.5, 0, -0.18, 0.32, 0.6), STEEL],
      [cone(0.07, 0.2, 6, 0, -0.38, 0.52, 2.2), DARK],
    ];
    const haze = [];
    for (const side of [-1, 1]) {
      body.push([box(0.4, 0.06, 0.08, side * 0.3, 0.05, 0), GUNMETAL]);
      body.push([cyl(0.12, 0.14, 0.12, 10, side * 0.52, 0.05, 0), DARK]);
      haze.push([disc(0.3, 16, side * 0.52, 0.14, 0), 0x5a7aa0]);
    }
    return {
      body,
      lights: [[box(0.24, 0.06, 0.04, 0, 0.06, 0.38), 0x6ab8ff], [ball(0.06, 0, 1, 1, 1, 0, -0.46, 0.6), 0xd0f0ff]],
      haze,
    };
  }),

  // ------------------------------------------------------------------ thrown things and props
  // Poltergeist junk, by size: a tin can, a crate, a red barrel and a gold safe.
  can: model(() => ({
    body: [[cyl(0.22, 0.22, 0.5, 10), 0xc0c8d8], [ring(0.22, 0.03, 10, 0, 0.18, 0, HALF), 0x8a90a0], [ring(0.22, 0.03, 10, 0, -0.18, 0, HALF), 0x8a90a0]],
  }), 64),
  crate: model(() => ({
    body: [
      [box(0.7, 0.7, 0.7), 0xb08860],
      [box(0.74, 0.12, 0.74, 0, 0.24, 0), 0x6a4a2a],
      [box(0.74, 0.12, 0.74, 0, -0.24, 0), 0x6a4a2a],
    ],
  }), 64),
  barrel: model(() => ({
    body: [
      [cyl(0.4, 0.4, 1, 12), 0xe04040],
      [ring(0.41, 0.04, 14, 0, 0.3, 0, HALF), 0x3a3a40],
      [ring(0.41, 0.04, 14, 0, -0.3, 0, HALF), 0x3a3a40],
      [cyl(0.3, 0.3, 0.02, 12, 0, 0.51, 0), 0xffe040],
    ],
  }), 64),
  safe: model(() => ({
    body: [
      [box(1, 1, 1), 0xb8902a],
      [box(0.8, 0.8, 0.06, 0, 0, 0.5), 0x8a6a1a],
      [cyl(0.14, 0.14, 0.08, 10, 0, 0, 0.55, HALF), GUNMETAL],
    ],
    lights: [[box(0.06, 0.3, 0.04, 0.32, 0, 0.56), 0xffe890]],
  }), 24),
  // Miner's thrown ore.
  rock: model(() => ({
    body: [[ball(0.45, 0, 1, 0.8, 1.1), 0x8a7050], [ball(0.2, 0, 1, 1, 1, 0.22, 0.12, 0.1), 0x6a5a40]],
    lights: [[ball(0.08, 0, 1, 1, 1, -0.2, 0.25, 0.25), 0xffd060], [ball(0.06, 0, 1, 1, 1, 0.1, -0.2, 0.36), 0xffd060]],
  }), 32),
  // Hellion dark matter: a black core in a violet shell.
  darkmatter: model(() => ({
    body: [[ball(0.32, 1, 1, 1, 1), 0x120a20]],
    lights: [[ring(0.36, 0.04, 14, 0, 0, 0, HALF), 0xc0a0ff], [ring(0.36, 0.03, 14, 0, 0, 0, 0.6, 0.9), 0x8a5cff]],
    haze: [[ball(0.6, 1, 1, 1, 1.5), 0x5a2ac0]],
  }), 96),
  // A burrower's egg: speckled and leathery.
  egg: model(() => {
    const points = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      points.push(new THREE.Vector2(Math.sin(t * Math.PI) * (0.36 - t * 0.08), t * 0.9));
    }
    return {
      body: [
        [new THREE.LatheGeometry(points, 10), 0xd8c8a0],
        [ball(0.07, 0, 1, 1, 0.4, 0.28, 0.4, 0.1, 0, 0, 1.2), 0x8a6a3a],
        [ball(0.06, 0, 1, 1, 0.4, -0.2, 0.55, 0.2, 0, 0, -1), 0x8a6a3a],
        [ball(0.05, 0, 1, 1, 0.4, 0.05, 0.25, -0.33, 1.3), 0x8a6a3a],
      ],
    };
  }, 64),
  // Laser Fence: a pylon with an emitter on top.
  pylon: model(() => ({
    body: [[cyl(0.28, 0.36, 0.2, 6, 0, 0.1, 0), DARK], [cyl(0.12, 0.16, 1.4, 6, 0, 0.8, 0), 0x5a5a6a], [ring(0.18, 0.04, 8, 0, 1.4, 0, HALF), GUNMETAL]],
    lights: [[ball(0.12, 1, 1, 1, 1, 0, 1.58, 0), 0xff5a4a], [box(0.06, 0.6, 0.06, 0, 0.8, 0.12), 0xff3a3a]],
    haze: [[ball(0.3, 1, 1, 1, 1, 0, 1.58, 0), 0xa01a1a]],
  }), 64),
  // Loot crate the miner brings back.
  chest: model(() => ({
    body: [
      [box(0.9, 0.5, 0.6, 0, 0.25, 0), 0x8a5a2a],
      [at(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10).rotateZ(HALF).scale(1, 0.6, 1), 0, 0.5, 0), 0x9a6a32],
      [box(0.08, 0.76, 0.64, 0.3, 0.38, 0), 0xffc040],
      [box(0.08, 0.76, 0.64, -0.3, 0.38, 0), 0xffc040],
    ],
    lights: [[box(0.14, 0.14, 0.04, 0, 0.42, 0.31), 0xffe890]],
  }), 24),
  // Death Knell: a ghostly bronze bell.
  bell: model(() => {
    const points = [[0.05, 0], [0.55, 0.02], [0.5, 0.12], [0.36, 0.4], [0.3, 0.8], [0.22, 0.96], [0.02, 1]].map(([x, y]) => new THREE.Vector2(x, y));
    return {
      body: [[new THREE.LatheGeometry(points, 14).translate(0, -0.5, 0), 0x8a7ac0], [ring(0.1, 0.04, 8, 0, 0.56, 0), GUNMETAL]],
      lights: [[ball(0.12, 1, 1, 1, 1, 0, -0.5, 0), 0xe0d0ff], [ring(0.53, 0.025, 20, 0, -0.46, 0, HALF), 0xc0b0ff]],
      haze: [[ball(0.7, 1, 1, 1, 1), 0x3a2a7a]],
    };
  }, 16),
  // Flare Layer's planted flare: a stake with a burning head.
  flare: model(() => ({
    body: [[cyl(0.04, 0.05, 0.7, 5, 0, 0.35, 0), DARK], [cyl(0.1, 0.08, 0.22, 6, 0, 0.72, 0), 0x8a3a20]],
    lights: [[ball(0.1, 1, 1, 1.3, 1, 0, 0.9, 0), 0xffd080]],
    haze: [[ball(0.32, 1, 1, 1.3, 1, 0, 0.95, 0), 0xc05010]],
  }), 96),
  // A circular saw with teeth, flat on the ground plane.
  saw: model(() => {
    const body = [[cyl(0.6, 0.6, 0.06, 18), STEEL], [cyl(0.16, 0.16, 0.12, 8), GUNMETAL]];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      body.push([cone(0.1, 0.22, 3, Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66, 0, -a, -HALF), 0xd8dde8]);
    }
    return { body, haze: [[disc(0.8, 20, 0, 0, 0), 0x5a6a80]] };
  }, 48),
  // Shard Belt crystals.
  shard: model(() => ({
    lights: [[at(new THREE.OctahedronGeometry(0.3).scale(0.6, 1.6, 0.6)), 0xbfeaff], [at(new THREE.OctahedronGeometry(0.18).scale(0.6, 1.4, 0.6), 0.16, -0.1, 0, 0, 0, 0.5), 0x7ac8ff]],
    haze: [[ball(0.45, 1, 1, 1.3, 1), 0x2a6aa0]],
  }), 48),
  // Thorn Ring: a cluster of thorns on a vine knot.
  thorn: model(() => {
    const body = [[ball(0.22, 0, 1, 1, 1), 0x3a7a2a]];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      body.push([cone(0.08, 0.36, 4, Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2, 0, -a, -HALF - 0.3), 0xc02a2a]);
    }
    body.push([cone(0.09, 0.4, 4, 0, 0.28, 0), 0xc02a2a]);
    return { body };
  }, 96),
  // A rotor halo blade: a swept, pointed fin (length along +Z, centred).
  rotor: model(() => {
    const shape = new THREE.Shape([[-0.5, -0.5], [0.5, -0.5], [0.42, 0.25], [0, 0.5], [-0.3, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
    const fin = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }).translate(0, 0, -0.25).rotateX(HALF);
    // Kept just under the glow threshold: eight of these round the player must not white out the screen.
    return { lights: [[fin, 0xa8b8cc]], haze: [[fin.clone().scale(1.4, 0.4, 1.05), 0x1a3048]] };
  }, 48),
  // Hunter missile: white body, red nose, dark fins, along +Z.
  missile: model(() => {
    const body = [
      [cyl(0.17, 0.17, 1.1, 10, 0, 0, -0.05, HALF), 0xe8e8ec],
      [cone(0.17, 0.45, 10, 0, 0, 0.72, HALF), 0xd83a2a],
      [ring(0.17, 0.03, 10, 0, 0, 0.3), 0xd83a2a],
      [cyl(0.12, 0.16, 0.16, 10, 0, 0, -0.66, HALF), DARK],
    ];
    for (let k = 0; k < 4; k++) body.push([box(0.04, 0.5, 0.3, 0, 0, -0.45, 0, 0, (k * Math.PI) / 4 + Math.PI / 4), 0x3a3e48]);
    return { body, lights: [[ball(0.1, 0, 1, 1, 1, 0, 0, -0.76), 0xffd080]] };
  }),
  // A butterfly's wing (one side); drawn twice, mirrored.
  wing: model(() => ({
    haze: [[at(new THREE.CircleGeometry(0.3, 8).scale(1, 1.3, 1).rotateX(-HALF), 0.28, 0, 0.08), 0xff8aff], [at(new THREE.CircleGeometry(0.2, 8).rotateX(-HALF), 0.22, 0, -0.22), 0xb05aff]],
  }), 64),
};
