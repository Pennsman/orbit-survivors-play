// The playable characters. Every one is built on the same jointed rig, so all of them share the running,
// aiming and falling poses below. Models face +Z with their feet near y = 0 (before SCALE); the blaster
// is in the hand on the -X side.
import * as THREE from 'three';
import {
  createKit, ribbonGeometry, shell, round, limb, plate, fin, box, tube, cone, ball, gem, ring, rod,
} from './modelKit.js?v=f47e5cd';

export const CHARACTERS = Object.freeze({
  astronaut: { name: 'Astro', desc: 'Armoured space ranger: gold visor, winged jetpack, pulse rifle.' },
  rabbit: { name: 'Pip', desc: 'A rabbit scout with a flight jacket and a bolt crossbow.' },
  robot: { name: 'Bolt', desc: 'A heavy salvage mech with one bright eye and an arm cannon.' },
  alien: { name: 'Zib', desc: 'A green drifter in a ragged cloak, armed with a crystal caster.' },
  shadok: { name: 'Shadok', desc: 'A hulking black symbiote: glowing purple eyes, a grin full of fangs, writhing tendrils.' },
});
const KEY = 'orbit.character.v1';

export function loadCharacter() {
  try {
    const id = localStorage.getItem(KEY);
    return CHARACTERS[id] ? id : 'astronaut';
  } catch {
    return 'astronaut';
  }
}

export function saveCharacter(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch { /* storage unavailable: the choice lasts for this visit */ }
}

export const SCALE = 1.14;

const { PI } = Math;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const SIDES = [-1, 1];
const FLAT_X = [0, 0, PI / 2]; // turns a tube to lie left to right
const FLAT_Z = [PI / 2, 0, 0]; // turns a tube to point front to back, or lays a ring level

const additive = (options) => new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...options,
});

/** Both jet cones in one mesh; their brightness is baked into the vertex colours. */
function flameGeometry() {
  const cones = [[0.13, 0.75, 0xff8a2a, 0.75], [0.065, 0.42, 0xbfefff, 0.9]].map(([radius, length, hex, strength]) => {
    const g = new THREE.ConeGeometry(radius, length, 8, 1, true).rotateX(PI).translate(0, -length / 2, 0).toNonIndexed();
    const color = new THREE.Color(hex).multiplyScalar(strength);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) {
    const arrays = cones.map((g) => g.attributes[name].array);
    merged.setAttribute(name, new THREE.Float32BufferAttribute([...arrays[0], ...arrays[1]], 3));
  }
  for (const g of cones) g.dispose();
  return merged;
}

/** The muzzle flash: a long spike crossed with a short one. */
function flashGeometry() {
  const long = new THREE.OctahedronGeometry(0.24).scale(1, 1.8, 1);
  const wide = new THREE.OctahedronGeometry(0.2).scale(1, 1.8, 1).rotateZ(PI / 2);
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(
    [...long.attributes.position.array, ...wide.attributes.position.array], 3,
  ));
  long.dispose();
  wide.dispose();
  return merged;
}

// ---------------------------------------------------------------------------------------------------
// The four characters. `body` gives the proportions; `palette` the colours as [colour, self-light];
// `cape` what streams out behind; `build` adds the parts to the joints.
// ---------------------------------------------------------------------------------------------------

// A space ranger: white plate over a dark suit, a faceted gold visor and a winged jetpack.
const astronaut = {
  body: {
    hips: 1.34, thigh: 0.6, shin: 0.58, hipX: 0.21, shoulderX: 0.53, shoulderY: 0.74, neck: 1.17, upper: 0.46, fore: 0.44,
    armOut: 0.2, packY: 0.56, packZ: -0.34, jetX: 0.31, jetY: -0.54, jetZ: -0.1, muzzle: -1.2,
  },
  palette: {
    suit: [0xe9edfa, 0.27], shade: [0xaab3d0, 0.24], trim: [0xff7a1f, 0.42], dark: [0x2b3150, 0.24],
    mid: [0x59618a, 0.25], visor: [0xffb41f, 0.72], visorHi: [0xfff0b0, 0.9], scarf: [0xff2455, 0.48],
    scarfDeep: [0xa8123d, 0.42], glow: [0x5ee6ff, 0.95],
  },
  cape: {
    anchor: [0, 0.97, -0.4], link: 0.25, count: 6, rest: -0.72, droop: 0.34, lift: 0.04,
    strips: [
      { x: (t) => 0.09 + t * 0.16, half: (t) => 0.15 - t * 0.06, length: (u) => 1.5 - 0.14 * (1 - Math.abs(u)), color: 'scarf', under: 'scarfDeep', fold: 0.025 },
      { x: (t) => -0.08 - t * 0.17, half: (t) => 0.11 - t * 0.05, length: (u) => 1.08 - 0.12 * (1 - Math.abs(u)), color: 'scarf', under: 'scarfDeep', fold: 0.02 },
    ],
  },
  build({ add, rig }) {
    const { hips, legs, torso, pack, head, antenna, tip, arms, gun } = rig;

    add(hips, shell([[-0.2, 0.15, 0.13], [-0.05, 0.25, 0.18], [0.12, 0.23, 0.17]]), 'dark');
    add(hips, shell([[0.01, 0.28, 0.21], [0.13, 0.27, 0.2]]), 'trim');
    add(hips, shell([[-0.02, 0.09, 0.03], [0.15, 0.11, 0.03]]), 'mid', { at: [0, 0, 0.22] });
    add(hips, box(0.09, 0.07, 0.03), 'glow', { at: [0, 0.07, 0.26] });
    add(hips, plate([[-0.1, 0], [0.1, 0], [0.04, -0.27], [-0.04, -0.27]], 0.06), 'suit', { at: [0, 0, 0.19], turn: [-0.12, 0, 0] });
    for (const s of SIDES) {
      add(hips, shell([[-0.16, 0.06, 0.09], [0.06, 0.08, 0.11]]), 'shade', { at: [s * 0.31, 0, -0.03], turn: [0, 0, s * 0.18] });
    }

    for (const { hip, knee, foot, side } of legs) {
      add(hip, limb(0.14, 0.11, 0.56), 'dark');
      add(hip, shell([[-0.47, 0.12, 0.1], [-0.28, 0.17, 0.13], [-0.09, 0.14, 0.11]]), 'suit', { at: [side * 0.025, 0, 0.055] });
      add(hip, box(0.04, 0.28, 0.1), 'trim', { at: [side * 0.19, -0.28, 0.05] });
      add(knee, shell([[-0.1, 0.07, 0.04], [0, 0.12, 0.08], [0.11, 0.06, 0.03]]), 'trim', { at: [0, 0, 0.13] });
      add(knee, limb(0.11, 0.1, 0.5), 'dark');
      add(knee, shell([[-0.55, 0.18, 0.2, 0.02], [-0.42, 0.19, 0.22, 0], [-0.2, 0.14, 0.16, 0.01], [-0.07, 0.12, 0.12, 0.02]]), 'suit');
      add(knee, shell([[-0.55, 0.2, 0.22, 0.02], [-0.47, 0.205, 0.235, 0]]), 'trim');
      add(knee, box(0.07, 0.16, 0.04), 'glow', { at: [0, -0.36, -0.22], turn: [0.12, 0, 0] });
      add(foot, shell([[-0.1, 0.18, 0.29, 0.07], [0.01, 0.175, 0.28, 0.07], [0.09, 0.13, 0.17, 0]]), 'dark');
      add(foot, shell([[-0.14, 0.19, 0.31, 0.07], [-0.08, 0.19, 0.31, 0.07]]), 'trim');
      add(foot, shell([[-0.08, 0.12, 0.08], [0.03, 0.08, 0.05]]), 'suit', { at: [0, 0, 0.29] });
    }

    add(torso, round([[-0.06, 0.2, 0.15], [0.15, 0.18, 0.14], [0.36, 0.23, 0.17]], 10), 'dark');
    for (const y of [0.1, 0.21]) add(torso, ring(0.185, 0.03, 4, 12), 'mid', { at: [0, y, 0], turn: FLAT_Z, size: [1, 0.78, 1] });
    // A V-shaped breastplate: narrow at the ribs, broad across the shoulders.
    add(torso, shell([[0.28, 0.26, 0.2], [0.52, 0.42, 0.28, 0.02], [0.76, 0.46, 0.27], [0.89, 0.35, 0.2, -0.02], [0.95, 0.19, 0.15, -0.02]]), 'suit');
    add(torso, plate([[-0.31, 0.76], [-0.12, 0.8], [0, 0.72], [0.12, 0.8], [0.31, 0.76], [0.13, 0.41], [-0.13, 0.41]], 0.07), 'trim', { at: [0, 0, 0.285] });
    add(torso, tube(0.11, 0.11, 0.05, 6), 'dark', { at: [0, 0.6, 0.32], turn: FLAT_Z });
    add(torso, tube(0.072, 0.072, 0.05, 6), 'glow', { at: [0, 0.6, 0.34], turn: FLAT_Z });
    add(torso, shell([[0.87, 0.25, 0.22], [1.0, 0.22, 0.2]], 0.5), 'mid', { at: [0, 0, -0.02] });
    add(torso, ring(0.23, 0.08, 6, 16), 'scarf', { at: [0, 0.97, -0.01], turn: [PI / 2 - 0.15, 0, 0] });
    add(torso, box(0.2, 0.12, 0.2), 'scarf', { at: [0.04, 0.96, -0.27], turn: [0.3, 0, 0] });

    // The jetpack: a spine, two boosters and a pair of swept wings.
    add(pack, shell([[-0.34, 0.15, 0.1], [-0.05, 0.22, 0.15], [0.26, 0.2, 0.13], [0.33, 0.12, 0.08]]), 'dark');
    add(pack, box(0.06, 0.38, 0.03), 'glow', { at: [0, -0.07, -0.16] });
    for (const s of SIDES) {
      const x = s * 0.31;
      add(pack, shell([[-0.4, 0.11, 0.11], [-0.28, 0.14, 0.14], [0.14, 0.14, 0.14], [0.27, 0.09, 0.09]], 0.55), 'suit', { at: [x, 0, -0.1] });
      add(pack, cone(0.095, 0.17, 8), 'trim', { at: [x, 0.35, -0.1] });
      add(pack, tube(0.148, 0.148, 0.07, 8), 'trim', { at: [x, -0.18, -0.1] });
      add(pack, tube(0.09, 0.135, 0.15, 8), 'mid', { at: [x, -0.46, -0.1] });
      add(pack, tube(0.1, 0.1, 0.02, 8), 'visorHi', { at: [x, -0.535, -0.1] });
      add(pack, plate([[0, 0.14], [s * 0.46, 0.36], [s * 0.5, 0.2], [s * 0.2, -0.1], [0, -0.22]], 0.05), 'trim', { at: [s * 0.4, 0, -0.1] });
      add(pack, rod([s * 0.42, 0.15, -0.135], [s * 0.86, 0.355, -0.135], 0.02), 'glow');
    }

    add(head, round([[-0.29, 0.17, 0.18], [-0.21, 0.28, 0.29], [-0.02, 0.33, 0.34], [0.16, 0.31, 0.32], [0.28, 0.21, 0.23], [0.33, 0.07, 0.08]], 16), 'suit');
    add(head, new THREE.SphereGeometry(1, 7, 3, PI * 0.12, PI * 0.76, PI * 0.36, PI * 0.31), 'visor', { size: [0.362, 0.37, 0.375] });
    add(head, box(0.15, 0.035, 0.02), 'visorHi', { at: [-0.12, 0.07, 0.355], turn: [-0.15, -0.3, 0.38] });
    add(head, ring(0.335, 0.038, 4, 12, PI * 0.84), 'trim', { at: [0, 0.135, 0.02], turn: [PI / 2 - 0.06, 0, PI * 0.08], size: [1, 1.07, 1] });
    add(head, shell([[-0.31, 0.08, 0.07], [-0.2, 0.15, 0.09], [-0.15, 0.13, 0.06]]), 'mid', { at: [0, 0, 0.27] });
    for (const s of SIDES) {
      add(head, box(0.05, 0.025, 0.02), 'glow', { at: [s * 0.065, -0.225, 0.365] });
      add(head, tube(0.12, 0.14, 0.11, 8), 'trim', { at: [s * 0.34, -0.03, -0.02], turn: [0, 0, -s * PI / 2] });
      add(head, tube(0.06, 0.06, 0.03, 8), 'dark', { at: [s * 0.4, -0.03, -0.02], turn: FLAT_X });
    }
    add(head, fin([[0.27, 0.24], [0.08, 0.43], [-0.25, 0.47], [-0.45, 0.24], [-0.25, 0.25], [0, 0.29]], 0.085), 'trim');
    antenna.position.set(0.39, 0.02, -0.04);
    add(antenna, fin([[-0.06, 0], [0.05, 0], [-0.17, 0.42], [-0.22, 0.41]], 0.035), 'dark');
    tip.position.set(0, 0.45, -0.2);
    add(tip, gem(0.055), 'glow');

    for (const { shoulder, elbow, side } of arms) {
      add(shoulder, ball(0.14, 8, 6), 'dark');
      add(shoulder, shell([[-0.12, 0.18, 0.22], [0.04, 0.22, 0.25], [0.16, 0.13, 0.17]]), 'trim', { at: [side * 0.09, 0.03, 0], turn: [0, 0, -side * 0.3] });
      add(shoulder, shell([[0.16, 0.09, 0.19], [0.22, 0.06, 0.13]]), 'suit', { at: [side * 0.08, 0.025, 0], turn: [0, 0, -side * 0.3] });
      add(shoulder, box(0.03, 0.04, 0.26), 'glow', { at: [side * 0.29, -0.02, 0], turn: [0, 0, -side * 0.3] });
      add(shoulder, limb(0.105, 0.09, 0.42), 'dark');
      add(elbow, ball(0.105, 8, 6), 'mid');
      add(elbow, shell([[-0.41, 0.14, 0.14], [-0.27, 0.15, 0.155], [-0.05, 0.1, 0.1]]), 'suit');
      add(elbow, shell([[-0.43, 0.15, 0.15], [-0.36, 0.155, 0.155]]), 'trim');
      add(elbow, shell([[-0.58, 0.09, 0.1], [-0.52, 0.12, 0.13], [-0.43, 0.1, 0.11]]), 'dark');
    }

    // A pulse rifle, running down the arm's -Y so it points ahead when the arm is raised.
    add(gun, shell([[-0.42, 0.085, 0.12], [0.08, 0.095, 0.14], [0.24, 0.06, 0.08]]), 'dark', { at: [0, 0, 0.05] });
    add(gun, shell([[-0.58, 0.095, 0.06], [-0.04, 0.11, 0.065]]), 'trim', { at: [0, 0, 0.17] });
    add(gun, tube(0.045, 0.045, 0.3, 8), 'mid', { at: [0, -0.15, 0.28] });
    add(gun, tube(0.055, 0.055, 0.03, 8), 'glow', { at: [0, -0.31, 0.28] });
    for (const s of SIDES) add(gun, box(0.03, 0.34, 0.07), 'glow', { at: [s * 0.1, -0.19, 0.05] });
    add(gun, tube(0.055, 0.055, 0.5, 8), 'mid', { at: [0, -0.7, 0.07] });
    for (const y of [-0.6, -0.74]) add(gun, ring(0.09, 0.028, 4, 10), 'glow', { at: [0, y, 0.07], turn: FLAT_Z });
    add(gun, shell([[-1.02, 0.07, 0.07], [-0.9, 0.1, 0.1], [-0.86, 0.085, 0.085]]), 'trim', { at: [0, 0, 0.07] });
    add(gun, fin([[0.12, -0.58], [0.2, -0.72], [0.12, -0.86]], 0.04), 'suit');
  },
};

// Pip: a quick, sharp-eyed scout with long legs and ears, a flight jacket and a crossbow.
const rabbit = {
  body: {
    hips: 1.12, thigh: 0.46, shin: 0.5, hipX: 0.2, shoulderX: 0.41, shoulderY: 0.62, neck: 0.99, upper: 0.39, fore: 0.37,
    armOut: 0.17, packY: 0.45, packZ: -0.29, jetX: 0.24, jetY: -0.42, jetZ: -0.07, muzzle: -1.06,
    earSweep: 0.28, // kept high, so they still read from the camera behind
  },
  palette: {
    fur: [0xf6efe6, 0.3], furShade: [0xcfc2bd, 0.25], teal: [0x23a99b, 0.4], tealDeep: [0x11655f, 0.32],
    dark: [0x3a2d45, 0.24], leather: [0x8a5636, 0.28], pink: [0xff7fa6, 0.52], eye: [0x1c1226, 0.15],
    scarf: [0xffbe1f, 0.46], scarfDeep: [0xd87908, 0.4], glow: [0x6dffa8, 0.95], shine: [0xfffbe8, 0.95],
  },
  cape: {
    anchor: [0, 0.82, -0.34], link: 0.2, count: 5, rest: -0.75, droop: 0.34, lift: 0.1,
    strips: SIDES.map((s) => ({
      x: (t) => s * (0.07 + t * 0.2), half: (t) => 0.095 - t * 0.04,
      length: (u) => (s > 0 ? 1.0 : 0.82) - 0.14 * (1 - Math.abs(u)), color: 'scarf', under: 'scarfDeep', fold: 0.018,
    })),
  },
  build({ add, rig }) {
    const { hips, legs, torso, pack, head, ears, arms, gun } = rig;

    add(hips, round([[-0.18, 0.14, 0.13], [-0.03, 0.24, 0.19], [0.12, 0.18, 0.15]], 10), 'fur');
    add(hips, shell([[0.02, 0.23, 0.19], [0.13, 0.21, 0.175]]), 'dark');
    add(hips, box(0.1, 0.08, 0.03), 'scarf', { at: [0, 0.075, 0.2] });
    for (const s of SIDES) add(hips, shell([[-0.12, 0.06, 0.07], [0.06, 0.07, 0.085]]), 'leather', { at: [s * 0.26, 0, 0.04], turn: [0, 0, s * 0.2] });
    // The tail: a fluffy cluster, easy to spot from behind.
    for (const [x, y, z, r] of [[0, 0, -0.29, 0.18], [0.1, 0.07, -0.34, 0.11], [-0.1, -0.03, -0.35, 0.11], [0.02, -0.09, -0.35, 0.1]]) {
      add(hips, gem(r, 1), 'fur', { at: [x, y, z] });
    }

    for (const { hip, knee, foot, side } of legs) {
      add(hip, round([[-0.5, 0.075, 0.08], [-0.28, 0.14, 0.16, -0.02], [-0.07, 0.17, 0.18, -0.02], [0.08, 0.1, 0.1]], 9), 'fur');
      add(hip, ring(0.12, 0.035, 4, 10), 'dark', { at: [0, -0.31, 0], turn: FLAT_Z });
      add(hip, shell([[-0.38, 0.03, 0.06], [-0.2, 0.05, 0.08]]), 'leather', { at: [side * 0.15, 0, 0] });
      add(knee, limb(0.085, 0.065, 0.48), 'fur');
      add(knee, shell([[-0.45, 0.085, 0.09, 0.02], [-0.24, 0.12, 0.12, 0.03], [-0.04, 0.095, 0.08, 0.05], [0.06, 0.04, 0.03, 0.08]]), 'teal');
      add(knee, box(0.05, 0.14, 0.03), 'glow', { at: [0, -0.22, 0.155] });
      // Long, springy back feet.
      add(foot, round([[-0.12, 0.13, 0.26, 0.14], [-0.04, 0.14, 0.29, 0.15], [0.07, 0.09, 0.14, 0.02]], 10), 'fur');
      add(foot, shell([[-0.07, 0.15, 0.1, 0.02], [0.09, 0.105, 0.09, 0]]), 'tealDeep');
      add(foot, box(0.17, 0.035, 0.24), 'pink', { at: [0, -0.125, 0.18] });
    }

    add(torso, round([[-0.06, 0.16, 0.13], [0.16, 0.17, 0.14], [0.4, 0.22, 0.17]], 10), 'dark');
    add(torso, shell([[0.2, 0.19, 0.17], [0.42, 0.31, 0.23, 0.01], [0.64, 0.33, 0.21], [0.78, 0.2, 0.15]]), 'teal');
    add(torso, shell([[0.17, 0.205, 0.185], [0.24, 0.215, 0.19]]), 'tealDeep');
    add(torso, rod([-0.25, 0.7, 0.2], [0.18, 0.25, 0.22], 0.035), 'leather');
    add(torso, rod([-0.12, 0.57, 0.245], [0.04, 0.4, 0.255], 0.012), 'scarf');
    add(torso, gem(0.07), 'glow', { at: [0.15, 0.57, 0.24], size: [1, 1.2, 0.6] });
    add(torso, ring(0.18, 0.072, 6, 14), 'scarf', { at: [0, 0.81, -0.01], turn: [PI / 2 - 0.2, 0, 0] });
    add(torso, box(0.18, 0.11, 0.17), 'scarf', { at: [0, 0.8, -0.23], turn: [0.35, 0, 0] });

    // Slim boosters either side of a quiver of glowing bolts.
    add(pack, shell([[-0.26, 0.13, 0.08], [0.2, 0.17, 0.1], [0.25, 0.11, 0.07]]), 'dark');
    for (const s of SIDES) {
      add(pack, shell([[-0.31, 0.07, 0.07], [-0.2, 0.105, 0.105], [0.1, 0.095, 0.095], [0.24, 0.02, 0.02]], 0.55), 'teal', { at: [s * 0.24, 0, -0.07] });
      add(pack, tube(0.112, 0.112, 0.045, 8), 'scarf', { at: [s * 0.24, -0.15, -0.07] });
      add(pack, tube(0.065, 0.1, 0.12, 8), 'dark', { at: [s * 0.24, -0.36, -0.07] });
      add(pack, fin([[-0.12, 0.02], [-0.32, -0.2], [-0.3, -0.3], [-0.12, -0.2]], 0.035), 'tealDeep', { at: [s * 0.27, 0, 0] });
    }
    add(pack, tube(0.085, 0.07, 0.46, 7), 'leather', { at: [-0.01, 0.03, -0.17], turn: [0, 0, 0.5] });
    add(pack, ring(0.088, 0.022, 4, 8), 'scarf', { at: [-0.11, 0.21, -0.17], turn: [PI / 2, 0.5, 0] });
    for (const [x, z, reach] of [[-0.06, 0, 0.2], [0.01, -0.035, 0.26], [0.04, 0.035, 0.15]]) {
      const top = [-0.13 + x - reach * 0.48, 0.24 + reach * 0.88, -0.17 + z];
      add(pack, rod([-0.1 + x * 0.5, 0.18, -0.17 + z * 0.5], top, 0.013), 'furShade');
      add(pack, cone(0.04, 0.13, 4), 'glow', { at: top, turn: [0, 0, 0.5] });
    }

    add(head, round([[-0.23, 0.12, 0.13], [-0.13, 0.26, 0.24], [0.03, 0.31, 0.28], [0.18, 0.25, 0.24], [0.28, 0.11, 0.11]], 14), 'fur');
    add(head, ball(1, 10, 7), 'fur', { at: [0, -0.11, 0.22], size: [0.17, 0.11, 0.16] });
    add(head, gem(0.05), 'pink', { at: [0, -0.065, 0.385], size: [1.2, 0.8, 0.8] });
    add(head, box(0.075, 0.065, 0.02), 'shine', { at: [0, -0.205, 0.33] });
    for (const s of SIDES) {
      add(head, ball(1, 10, 7), 'eye', { at: [s * 0.135, 0.015, 0.255], turn: [0, s * 0.35, s * 0.3], size: [0.082, 0.073, 0.045] });
      add(head, gem(0.027), 'glow', { at: [s * 0.115, 0.03, 0.305] });
      add(head, gem(0.014), 'shine', { at: [s * 0.1, 0.055, 0.31] });
      // Angled brows give a determined look.
      add(head, plate([[-0.1, -0.012], [0.11, 0.01], [0.1, 0.055], [-0.1, 0.025]].map(([x, y]) => [x * s, y]), 0.04), 'dark', { at: [s * 0.14, 0.085, 0.272], turn: [-0.25, s * 0.35, 0] });
      // Cheek tufts and whiskers.
      add(head, cone(0.085, 0.24, 4), 'fur', { at: [s * 0.31, -0.11, 0.07], turn: [0, 0, -s * 2.05], size: [1, 1, 0.6] });
      add(head, cone(0.06, 0.18, 4), 'furShade', { at: [s * 0.27, -0.18, 0.07], turn: [0, 0, -s * 2.4], size: [1, 1, 0.6] });
      for (const up of SIDES) add(head, rod([s * 0.13, -0.12 + up * 0.012, 0.33], [s * 0.43, -0.12 + up * 0.06, 0.27], 0.006, 3), 'dark');
      // Flight goggles pushed up on the forehead.
      add(head, tube(0.092, 0.105, 0.07, 8), 'dark', { at: [s * 0.115, 0.205, 0.235], turn: [PI / 2 - 0.55, 0, 0] });
      add(head, tube(0.066, 0.066, 0.025, 8), 'glow', { at: [s * 0.115, 0.226, 0.27], turn: [PI / 2 - 0.55, 0, 0] });

      // Ears hinge at the skull, so they can flop and stream back.
      const ear = ears[s < 0 ? 0 : 1];
      ear.position.set(s * 0.14, 0.23, -0.04);
      ear.userData.lean = s * 0.24;
      add(ear, plate([[-0.065, 0], [-0.13, 0.27], [-0.105, 0.55], [0.01 * s, 0.8], [0.11, 0.57], [0.125, 0.28], [0.065, 0]], 0.075), 'fur');
      add(ear, plate([[-0.035, 0.07], [-0.075, 0.28], [-0.055, 0.5], [0.005 * s, 0.64], [0.062, 0.5], [0.072, 0.28], [0.035, 0.07]], 0.02), 'pink', { at: [0, 0, 0.045] });
      add(ear, plate([[-0.1, 0.52], [0.01 * s, 0.57], [0.104, 0.53], [0.01 * s, 0.82]], 0.095), 'dark');
      add(ear, shell([[0.02, 0.085, 0.055], [0.1, 0.1, 0.06]]), s > 0 ? 'scarf' : 'teal');
    }
    add(head, ring(0.292, 0.028, 4, 18), 'leather', { at: [0, 0.165, -0.01], turn: [PI / 2 - 0.2, 0, 0], size: [1, 0.96, 1] });

    for (const { shoulder, elbow, side } of arms) {
      // A heavier guard on the off-hand shoulder.
      const big = side > 0 ? 1.18 : 0.96;
      add(shoulder, shell([[-0.1, 0.13, 0.15], [0.03, 0.16, 0.18], [0.12, 0.08, 0.11]]), 'teal', { at: [side * 0.065, 0.02, 0], turn: [0, 0, -side * 0.35], size: [big, big, big] });
      add(shoulder, box(0.035, 0.035, 0.24), 'scarf', { at: [side * 0.22 * big, -0.025, 0], turn: [0, 0, -side * 0.35] });
      add(shoulder, limb(0.085, 0.065, 0.36), 'fur');
      add(elbow, ball(0.075, 8, 6), 'dark');
      add(elbow, shell([[-0.35, 0.11, 0.11], [-0.18, 0.115, 0.115], [-0.05, 0.075, 0.075]]), 'teal');
      add(elbow, shell([[-0.37, 0.12, 0.12], [-0.32, 0.12, 0.12]]), 'leather');
      add(elbow, shell([[-0.49, 0.06, 0.07], [-0.43, 0.095, 0.105], [-0.36, 0.08, 0.085]]), 'dark');
    }

    // A compact crossbow: swept limbs, a glowing string and a loaded bolt.
    add(gun, shell([[-0.66, 0.06, 0.07], [-0.2, 0.08, 0.11], [0.08, 0.075, 0.1], [0.18, 0.05, 0.06]]), 'tealDeep', { at: [0, 0, 0.05] });
    add(gun, shell([[-0.52, 0.045, 0.03], [0.02, 0.055, 0.035]]), 'leather', { at: [0, 0, 0.17] });
    for (const s of SIDES) {
      const bow = [[0.03, -0.72], [0.27, -0.66], [0.47, -0.47], [0.52, -0.3], [0.4, -0.44], [0.24, -0.55], [0.03, -0.57]];
      add(gun, plate(bow.map(([x, y]) => [x * s, y]), 0.07), 'teal', { at: [0, 0, 0.08] });
      add(gun, gem(0.05), 'scarf', { at: [s * 0.51, -0.31, 0.08] });
      add(gun, rod([s * 0.51, -0.31, 0.12], [0, -0.14, 0.19], 0.014), 'glow');
    }
    add(gun, rod([0, -0.18, 0.2], [0, -0.82, 0.18], 0.025), 'glow');
    add(gun, cone(0.07, 0.19, 4), 'glow', { at: [0, -0.88, 0.18], turn: [PI, 0, 0] });
    add(gun, box(0.17, 0.1, 0.17), 'dark', { at: [0, -0.62, 0.07] });
  },
};

// Bolt: a heavy salvage mech. Box-built, top heavy, hazard striped, with a cannon for a gun arm.
const robot = {
  body: {
    hips: 1.24, thigh: 0.54, shin: 0.54, hipX: 0.28, shoulderX: 0.7, shoulderY: 0.68, neck: 1.13,upper: 0.43, fore: 0.45,
    armOut: 0.24, packY: 0.52, packZ: -0.4,
jetX: 0.34, jetY: -0.5, jetZ: -0.1, muzzle: -1.22,
  },
  palette: {
    steel: [0x7e95b8, 0.27], steelDeep: [0x4d5c7c, 0.25], yellow: [0xffba1f, 0.42], dark: [0x232938, 0.24],
    piston: [0xb9c4d6, 0.25], eye: [0x5ee6ff, 0.97], shine: [0xf4ffff, 1], cable: [0xe0522e, 0.44],
    cableDeep: [0x8c2c1a, 0.36], glow: [0xff6a30, 0.95],
  },
  cape: {
    anchor: [0, 0.34, -0.56], link: 0.22, count: 4, rest: -1.1, droop: 0.22, lift: -0.18,
    strips: SIDES.flatMap((s) => {
      const length = s > 0 ? 0.84 : 0.66;
      const x = (t) => s * (0.13 + t * 0.14);
      return [
        { x, half: () => 0.042, length: () => length, color: 'cable', under: 'cableDeep', thick: 0.07 },
        // A lit plug on the loose end.
        { x, half: (t) => (t > 0.86 ? 0.068 : 0), length: () => length + 0.05, color: 'glow', thick: 0.001 },
      ];
    }),
  },
  build({ add, rig }) {
    const { hips, legs, torso, pack, head, antenna, tip, arms, gun } = rig;

    add(hips, shell([[-0.2, 0.17, 0.15], [-0.05, 0.31, 0.22], [0.1, 0.27, 0.2]], 0.25), 'dark');
    add(hips, plate([[-0.16, 0.08], [0.16, 0.08], [0.08, -0.2], [-0.08, -0.2]], 0.07), 'yellow', { at: [0, 0, 0.23] });
    for (const s of SIDES) add(hips, tube(0.13, 0.13, 0.1, 8), 'steelDeep', { at: [s * 0.34, -0.03, 0], turn: FLAT_X });

    for (const { hip, knee, foot, side } of legs) {
      add(hip, tube(0.085, 0.085, 0.52, 6), 'piston', { at: [0, -0.27, 0] });
      add(hip, shell([[-0.4, 0.12, 0.12], [-0.12, 0.17, 0.17], [-0.04, 0.12, 0.12]], 0.25), 'steelDeep', { at: [side * 0.02, 0, 0.01] });
      add(knee, tube(0.14, 0.14, 0.34, 8), 'dark', { turn: FLAT_X });
      add(knee, shell([[-0.12, 0.09, 0.04], [0.02, 0.14, 0.07], [0.13, 0.08, 0.03]], 0.3), 'yellow', { at: [0, 0, 0.17] });
      // Shins flare wide at the ankle.
      add(knee, shell([[-0.52, 0.23, 0.25, 0.02], [-0.36, 0.22, 0.23, 0], [-0.08, 0.13, 0.14]], 0.3), 'steel');
      add(knee, shell([[-0.54, 0.245, 0.265, 0.02], [-0.45, 0.24, 0.26, 0.015]], 0.3), 'yellow');
      for (let i = 0; i < 3; i++) add(knee, box(0.18, 0.025, 0.03), 'dark', { at: [0, -0.19 - i * 0.065, 0.19 + i * 0.012], turn: [-0.28, 0, 0] });
      add(knee, tube(0.035, 0.035, 0.34, 5), 'piston', { at: [0, -0.2, -0.2], turn: [0.25, 0, 0] });
      add(foot, shell([[-0.12, 0.22, 0.2, -0.03], [0.06, 0.18, 0.17, -0.04], [0.1, 0.11, 0.1, -0.02]], 0.25), 'steelDeep');
      for (const s of SIDES) add(foot, shell([[-0.14, 0.095, 0.18], [-0.04, 0.095, 0.17], [0.03, 0.06, 0.1, -0.04]], 0.35), 'yellow', { at: [s * 0.125, 0, 0.22] });
    }

    add(torso, tube(0.17, 0.2, 0.34, 8), 'dark', { at: [0, 0.14, 0] });
    for (const y of [0.07, 0.19]) add(torso, ring(0.19, 0.035, 4, 10), 'piston', { at: [0, y, 0], turn: FLAT_Z });
    // A barrel chest that widens up into the shoulders.
    add(torso, shell([[0.26, 0.29, 0.22], [0.4, 0.45, 0.31, 0.02], [0.74, 0.58, 0.33], [0.9, 0.46, 0.27, -0.02]], 0.25), 'steel');
    add(torso, shell([[0.86, 0.5, 0.29, -0.02], [0.93, 0.42, 0.24, -0.02]], 0.25), 'yellow');
    add(torso, plate([[-0.3, 0.74], [0.3, 0.74], [0.22, 0.47], [-0.22, 0.47]], 0.08), 'dark', { at: [0, 0, 0.34] });
    for (let i = 0; i < 3; i++) add(torso, box(0.09, 0.09, 0.03), i === 1 ? 'glow' : 'eye', { at: [-0.13 + i * 0.13, 0.62, 0.385] });
    add(torso, box(0.32, 0.03, 0.03), 'piston', { at: [0, 0.52, 0.38] });
    for (let i = 0; i < 5; i++) {
      add(torso, plate([[-0.07, -0.055], [0, -0.055], [0.07, 0.055], [0, 0.055]], 0.03), i % 2 ? 'dark' : 'yellow', { at: [-0.24 + i * 0.12, 0.37, 0.335] });
    }
    add(torso, tube(0.15, 0.18, 0.16, 8), 'dark', { at: [0, 0.95, 0] });

    // A salvage pack: block thrusters, exhaust stacks, a spare coil and a core window.
    add(pack, shell([[-0.34, 0.22, 0.11], [0.26, 0.29, 0.15], [0.34, 0.22, 0.1]], 0.25), 'dark');
    add(pack, ring(0.135, 0.04, 5, 12), 'piston', { at: [0, 0.03, -0.16] });
    add(pack, tube(0.08, 0.08, 0.04, 8), 'eye', { at: [0, 0.03, -0.15], turn: FLAT_Z });
    for (const s of SIDES) {
      const x = s * 0.34;
      add(pack, shell([[-0.38, 0.12, 0.12], [-0.26, 0.17, 0.17], [0.18, 0.17, 0.17], [0.27, 0.11, 0.11]], 0.25), 'yellow', { at: [x, 0, -0.1] });
      add(pack, box(0.36, 0.05, 0.36), 'dark', { at: [x, -0.08, -0.1] });
      add(pack, shell([[-0.47, 0.14, 0.14], [-0.36, 0.1, 0.1]], 0.25), 'steelDeep', { at: [x, 0, -0.1] });
      add(pack, box(0.18, 0.02, 0.18), 'glow', { at: [x, -0.475, -0.1] });
      add(pack, tube(0.06, 0.075, 0.28, 7), 'piston', { at: [s * 0.38, 0.4, -0.17], turn: [-0.35, 0, -s * 0.2] });
      add(pack, tube(0.072, 0.072, 0.05, 7), 'glow', { at: [s * 0.41, 0.54, -0.22], turn: [-0.35, 0, -s * 0.2] });
      add(pack, box(0.055, 0.18, 0.03), 'eye', { at: [x, 0.07, -0.275] });
    }

    // A squat boxy head with a hooded brow and one eye.
    add(head, shell([[-0.2, 0.2, 0.19], [-0.12, 0.28, 0.25], [0.14, 0.28, 0.25], [0.23, 0.2, 0.18]], 0.25), 'steel');
    add(head, shell([[0.1, 0.31, 0.16, 0.15], [0.18, 0.28, 0.14, 0.13], [0.24, 0.18, 0.08, 0.1]], 0.3), 'yellow');
    add(head, plate([[-0.22, 0.1], [0.22, 0.1], [0.18, -0.1], [0.07, -0.15], [-0.07, -0.15], [-0.18, -0.1]], 0.04), 'dark', { at: [0, 0, 0.255] });
    add(head, ring(0.1, 0.028, 5, 14), 'piston', { at: [0, -0.015, 0.285] });
    add(head, tube(0.085, 0.085, 0.04, 14), 'eye', { at: [0, -0.015, 0.28], turn: FLAT_Z });
    add(head, gem(0.025), 'shine', { at: [-0.03, 0.012, 0.305] });
    add(head, fin([[0.12, 0.22], [-0.05, 0.33], [-0.2, 0.33], [-0.24, 0.2]], 0.1), 'yellow');
    for (const s of SIDES) {
      add(head, tube(0.1, 0.1, 0.09, 8), 'yellow', { at: [s * 0.31, -0.02, 0], turn: FLAT_X });
      add(head, tube(0.04, 0.04, 0.03, 6), 'dark', { at: [s * 0.36, -0.02, 0], turn: FLAT_X });
    }
    antenna.position.set(0.24, 0.2, -0.1);
    add(antenna, rod([0, 0, 0], [0.04, 0.36, -0.03], 0.022), 'piston');
    tip.position.set(0.045, 0.4, -0.033);
    add(tip, box(0.1, 0.1, 0.1), 'glow');

    for (const { shoulder, elbow, side } of arms) {
      add(shoulder, ball(0.15, 8, 6), 'dark');
      add(shoulder, shell([[-0.1, 0.23, 0.27], [0.12, 0.25, 0.29], [0.24, 0.15, 0.19]], 0.25), 'yellow', { at: [side * 0.07, 0.02, 0], turn: [0, 0, -side * 0.18] });
      add(shoulder, shell([[-0.15, 0.2, 0.24], [-0.09, 0.235, 0.275]], 0.25), 'dark', { at: [side * 0.07, 0.02, 0], turn: [0, 0, -side * 0.18] });
      for (const z of [-0.13, 0.05]) {
        add(shoulder, plate([[-0.06, -0.08], [0.01, -0.08], [0.06, 0.08], [-0.01, 0.08]], 0.02), 'dark', { at: [side * 0.32, 0.04, z], turn: [0, PI / 2, side * 0.18] });
      }
      add(shoulder, tube(0.08, 0.08, 0.38, 6), 'piston', { at: [0, -0.23, 0] });
      add(elbow, tube(0.11, 0.11, 0.25, 8), 'dark', { turn: FLAT_X });
      // Oversized forearms.
      add(elbow, shell([[-0.44, 0.18, 0.18], [-0.3, 0.19, 0.2], [-0.06, 0.11, 0.11]], 0.25), 'steel');
      add(elbow, shell([[-0.47, 0.19, 0.19], [-0.39, 0.2, 0.2]], 0.25), 'yellow');
      add(elbow, shell([[-0.58, 0.12, 0.13], [-0.46, 0.14, 0.15]], 0.25), 'dark');
      for (const x of [-0.08, 0, 0.08]) add(elbow, box(0.065, 0.13, 0.08), 'steelDeep', { at: [x, -0.62, 0.05] });
    }

    // The arm cannon swallows the gun hand.
    add(gun, shell([[-0.4, 0.2, 0.2], [-0.2, 0.23, 0.24], [0.16, 0.2, 0.2], [0.24, 0.15, 0.15]], 0.5), 'steelDeep', { at: [0, 0, 0.06] });
    add(gun, shell([[-0.32, 0.09, 0.06], [0.12, 0.12, 0.07]], 0.3), 'yellow', { at: [0, 0, 0.31] });
    add(gun, box(0.06, 0.3, 0.03), 'glow', { at: [0, -0.1, 0.39] });
    for (const s of SIDES) add(gun, tube(0.055, 0.055, 0.46, 6), 'piston', { at: [s * 0.22, -0.18, 0.06] });
    add(gun, tube(0.1, 0.12, 0.6, 8), 'dark', { at: [0, -0.68, 0.06] });
    for (const y of [-0.52, -0.68, -0.84]) add(gun, ring(0.14, 0.032, 4, 10), 'glow', { at: [0, y, 0.06], turn: FLAT_Z });
    add(gun, shell([[-1.08, 0.17, 0.17], [-0.94, 0.19, 0.19], [-0.89, 0.13, 0.13]], 0.5), 'yellow', { at: [0, 0, 0.06] });
    add(gun, tube(0.09, 0.09, 0.02, 8), 'glow', { at: [0, -1.09, 0.06] });
  },
};

// Zib: a lanky drifter with a swept-back skull, a ragged cloak and a floating-crystal caster.
const alien = {
  body: {
    hips: 1.34, thigh: 0.6, shin: 0.58, hipX: 0.18, shoulderX: 0.42, shoulderY: 0.7, neck: 1.14, upper: 0.47, fore: 0.45,
    armOut: 0.2, packY: 0.5, packZ: -0.27, jetX: 0.29, jetY: -0.3, jetZ: -0.06, muzzle: -1.14, earSweep: 0.65,
  },
  palette: {
    skin: [0x74dd5c, 0.32], skinDeep: [0x3a9a4a, 0.27], armour: [0x8650ff, 0.4], armourDeep: [0x4b2c9c, 0.33],
    dark: [0x241e45, 0.24], pink: [0xff4fc0, 0.52], cloak: [0x56309c, 0.42], eye: [0x0d0a18, 0.08],
    glow: [0xd8ff4e, 0.95], shine: [0xf6fff0, 0.95],
  },
  cape: {
    anchor: [0, 0.85, -0.34], link: 0.24, count: 5, rest: -0.98, droop: 0.2, lift: -0.6,
    // A broad cloak torn into points, with a bright hem down each edge.
    strips: [
      { x: () => 0, half: (t) => 0.24 + t * 0.2, length: (u) => 1.22 + [0.14, -0.1, 0.02, -0.28, 0.02, -0.1, 0.14][Math.round((u + 1) * 3)], color: 'cloak', under: 'armourDeep', fold: 0.028, bow: (t, u) => -0.14 * t * u * u, columns: 6 },
      ...SIDES.map((s) => ({ x: (t) => s * (0.255 + t * 0.2), half: () => 0.022, length: () => 1.36, color: 'pink', thick: 0.05, bow: (t) => -0.14 * t })),
    ],
  },
  build({ add, rig }) {
    const { hips, legs, torso, pack, head, ears, arms, gun } = rig;

    add(hips, round([[-0.2, 0.09, 0.09], [-0.04, 0.2, 0.15], [0.12, 0.14, 0.12]], 10), 'dark');
    add(hips, shell([[0.01, 0.22, 0.17], [0.11, 0.19, 0.15]]), 'armour');
    add(hips, gem(0.065), 'glow', { at: [0, 0.05, 0.18], size: [1.2, 0.9, 0.6] });
    add(hips, plate([[-0.11, 0.02], [0.11, 0.02], [0.03, -0.36], [-0.03, -0.2]], 0.04), 'pink', { at: [0.02, 0, 0.17], turn: [-0.14, 0, 0] });
    for (const s of SIDES) add(hips, plate([[-0.08, 0.1], [0.08, 0.08], [s * 0.1, -0.22]], 0.05), 'armourDeep', { at: [s * 0.23, 0, 0.02], turn: [0, s * PI / 2, 0] });

    for (const { hip, knee, foot } of legs) {
      add(hip, limb(0.11, 0.07, 0.58), 'skin');
      add(hip, shell([[-0.34, 0.1, 0.1], [-0.12, 0.13, 0.13], [-0.02, 0.1, 0.1]]), 'dark');
      add(knee, ball(0.08, 8, 6), 'skin');
      add(knee, cone(0.075, 0.27, 4), 'pink', { at: [0, 0.06, 0.1], turn: [0.45, 0, 0], size: [1, 1, 0.6] });
      add(knee, limb(0.07, 0.06, 0.55), 'skin');
      add(knee, shell([[-0.54, 0.14, 0.15, 0.01], [-0.4, 0.13, 0.14], [-0.12, 0.08, 0.085, 0.01]]), 'armour');
      add(knee, box(0.035, 0.24, 0.025), 'glow', { at: [0, -0.34, 0.14], turn: [-0.12, 0, 0] });
      add(foot, shell([[-0.12, 0.13, 0.16, 0.02], [0.07, 0.09, 0.1]]), 'armourDeep');
      for (const s of SIDES) add(foot, round([[-0.13, 0.075, 0.19], [-0.07, 0.07, 0.16], [-0.02, 0.025, 0.07]], 7), 'skin', { at: [s * 0.11, 0, 0.23], turn: [0, s * 0.3, 0] });
    }

    add(torso, round([[-0.06, 0.13, 0.11], [0.16, 0.12, 0.1], [0.38, 0.19, 0.14]], 10), 'skin');
    add(torso, shell([[-0.04, 0.15, 0.13], [0.12, 0.135, 0.115]]), 'dark');
    add(torso, shell([[0.24, 0.18, 0.15], [0.5, 0.33, 0.22, 0.01], [0.7, 0.34, 0.2], [0.84, 0.17, 0.13]]), 'armour');
    add(torso, plate([[-0.19, 0.72], [0, 0.65], [0.19, 0.72], [0, 0.33]], 0.05), 'armourDeep', { at: [0, 0, 0.235] });
    add(torso, gem(0.095), 'glow', { at: [0, 0.57, 0.265], size: [0.85, 1.25, 0.65] });
    add(torso, limb(0.095, 0.085, 0.2), 'skin', { at: [0, 1.02, -0.01] });
    // A high, pointed collar.
    for (const s of SIDES) {
      add(torso, plate([[0, 0], [s * 0.25, 0.05], [s * 0.38, 0.38], [s * 0.15, 0.2], [0, 0.17]], 0.05), 'pink', { at: [s * 0.06, 0.77, -0.19], turn: [-0.25, -s * 0.35, 0] });
      add(torso, gem(0.05), 'glow', { at: [s * 0.2, 0.8, 0.17] });
    }

    // Two humming pods on swept struts.
    add(pack, shell([[-0.26, 0.08, 0.06], [0.22, 0.13, 0.09]]), 'dark');
    for (const s of SIDES) {
      add(pack, rod([0, 0.06, -0.03], [s * 0.29, -0.04, -0.06], 0.04, 5), 'armourDeep');
      add(pack, gem(0.16, 1), 'armour', { at: [s * 0.29, -0.06, -0.06], size: [1, 1.15, 1] });
      add(pack, ring(0.162, 0.026, 4, 12), 'glow', { at: [s * 0.29, -0.1, -0.06], turn: FLAT_Z });
      add(pack, cone(0.085, 0.16, 6), 'armourDeep', { at: [s * 0.29, -0.23, -0.06], turn: [PI, 0, 0] });
      add(pack, plate([[0, 0], [s * 0.3, 0.28], [s * 0.13, 0.02]], 0.04), 'pink', { at: [s * 0.37, 0.02, -0.08] });
    }

    // A long skull sweeping up and back.
    add(head, round([[-0.25, 0.055, 0.06, 0.13], [-0.18, 0.15, 0.15, 0.09], [-0.03, 0.29, 0.25, 0.02], [0.15, 0.33, 0.29, -0.05], [0.3, 0.26, 0.26, -0.13], [0.41, 0.1, 0.13, -0.21]], 14), 'skin');
    add(head, fin([[0.23, 0.22], [-0.02, 0.41], [-0.33, 0.52], [-0.54, 0.46], [-0.34, 0.37], [-0.3, 0.25]], 0.055), 'pink');
    for (const [x, y, z, r] of [[0.13, 0.31, -0.35, 0.065], [-0.17, 0.2, -0.36, 0.05], [-0.06, 0.07, -0.34, 0.038], [0.2, 0.12, -0.31, 0.04]]) {
      add(head, gem(r, 1), 'skinDeep', { at: [x, y, z], size: [1, 1, 0.5] });
    }
    for (const s of SIDES) {
      // Big slanted eyes under a hard brow.
      add(head, ball(1, 12, 8), 'eye', { at: [s * 0.145, -0.005, 0.225], turn: [-0.1, s * 0.42, s * 0.52], size: [0.14, 0.078, 0.075] });
      add(head, gem(0.027), 'shine', { at: [s * 0.1, 0.01, 0.31] });
      add(head, rod([s * 0.065, -0.04, 0.3], [s * 0.2, 0.012, 0.275], 0.008, 3), 'glow');
      add(head, rod([s * 0.03, 0.05, 0.3], [s * 0.28, 0.17, 0.2], 0.032, 5), 'skinDeep');
      add(head, cone(0.06, 0.26, 4), 'skin', { at: [s * 0.36, -0.01, -0.07], turn: [-0.5, 0, -s * 1.9], size: [1, 1, 0.45] });

      const feeler = ears[s < 0 ? 0 : 1];
      feeler.position.set(s * 0.17, 0.29, 0.02);
      feeler.userData.lean = s * 0.55;
      add(feeler, rod([0, 0, 0], [0, 0.26, 0.04], 0.034, 5), 'skin');
      add(feeler, rod([0, 0.25, 0.038], [0, 0.45, -0.04], 0.022, 5), 'skin');
      add(feeler, gem(0.08, 1), 'glow', { at: [0, 0.5, -0.06] });
      add(feeler, ring(0.052, 0.018, 4, 8), 'pink', { at: [0, 0.4, -0.02], turn: [PI / 2 - 0.35, 0, 0] });
    }
    add(head, rod([-0.06, -0.165, 0.245], [0.06, -0.165, 0.245], 0.012), 'dark');

    for (const { shoulder, elbow, side } of arms) {
      add(shoulder, shell([[-0.08, 0.11, 0.14], [0.05, 0.15, 0.17], [0.13, 0.07, 0.09]]), 'armour', { at: [side * 0.065, 0.02, 0], turn: [0, 0, -side * 0.35] });
      add(shoulder, cone(0.08, 0.34, 4), 'pink', { at: [side * 0.25, 0.14, -0.04], turn: [-0.3, 0, -side * 0.95], size: [1, 1, 0.65] });
      add(shoulder, limb(0.08, 0.062, 0.45), 'skin');
      add(elbow, ball(0.068, 8, 6), 'skin');
      add(elbow, limb(0.062, 0.055, 0.42), 'skin');
      add(elbow, shell([[-0.43, 0.11, 0.11], [-0.28, 0.115, 0.115], [-0.1, 0.065, 0.065]]), 'armour');
      add(elbow, cone(0.05, 0.2, 4), 'pink', { at: [side * 0.1, -0.2, -0.04], turn: [-0.35, 0, -side * 0.5] });
      add(elbow, ball(0.085, 8, 6), 'skin', { at: [0, -0.49, 0] });
      for (const x of [-0.06, 0, 0.06]) add(elbow, cone(0.032, 0.17, 5), 'skin', { at: [x, -0.58, 0.04], turn: [PI - 0.25, 0, x * 2] });
    }

    // The caster: three curved claws holding a crystal that never quite touches them.
    add(gun, shell([[-0.5, 0.1, 0.12], [-0.34, 0.13, 0.15], [0.04, 0.09, 0.11], [0.18, 0.04, 0.05]]), 'armourDeep', { at: [0, 0, 0.05] });
    add(gun, fin([[0.14, 0.08], [0.32, -0.04], [0.2, -0.38], [0.14, -0.34]], 0.05), 'pink');
    for (const y of [-0.2, -0.36]) add(gun, ring(0.135, 0.024, 4, 10), 'glow', { at: [0, y, 0.05], turn: FLAT_Z });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2;
      const out = (r, y) => [Math.sin(a) * r, y, 0.05 + Math.cos(a) * r];
      add(gun, rod(out(0.09, -0.46), out(0.23, -0.66), 0.038, 5), 'armour');
      add(gun, rod(out(0.23, -0.65), out(0.12, -0.9), 0.025, 5), 'armour');
      add(gun, gem(0.035), 'pink', { at: out(0.12, -0.9) });
    }
    add(gun, gem(0.14), 'glow', { at: [0, -0.74, 0.05], size: [1, 1.45, 1] });
  },
};

// Shadok: a hulking living ooze, glossy black with glowing purple jagged eyes, a grin of fangs and
// tendrils that writhe off its back. Sickly green veins pulse under the skin.
const shadok = {
  body: {
    hips: 1.3, thigh: 0.56, shin: 0.56, hipX: 0.24, shoulderX: 0.62, shoulderY: 0.66, neck: 1.06, upper: 0.5, fore: 0.5,
    armOut: 0.27, packY: 0.55, packZ: -0.34, jetX: 0.3, jetY: -0.4, jetZ: -0.06, muzzle: -1.2,
  },
  palette: {
    ink: [0x12121c, 0.16], sheen: [0x3b4062, 0.24], white: [0xf2f4ff, 0.95], fang: [0xe8e2cf, 0.55],
    maw: [0x07030a, 0.04], eye: [0xb45cff, 0.95], vein: [0x8cff3a, 0.9], bone: [0xc9c2ad, 0.4],
  },
  cape: {
    anchor: [0, 0.82, -0.3], link: 0.24, count: 6, rest: -0.55, droop: 0.32, lift: 0.12,
    // Tendrils of every length fanning off the back, each with a glowing tip.
    strips: [-2, -1, 0, 1, 2].flatMap((n) => {
      const length = 1.05 + [0.25, -0.15, 0.35, -0.05, 0.15][n + 2];
      const x = (t) => n * (0.08 + t * 0.12) + Math.sin(t * 7 + n) * 0.04;
      return [
        { x, half: (t) => 0.06 * (1 - t * 0.75), length: () => length, color: 'ink', under: 'sheen', thick: 0.06 },
        { x, half: (t) => (t > 0.9 ? 0.03 : 0), length: () => length + 0.04, color: 'vein', thick: 0.001 },
      ];
    }),
  },
  build({ add, rig }) {
    const { hips, legs, torso, pack, head, arms, gun } = rig;

    add(hips, round([[-0.22, 0.12, 0.12], [-0.05, 0.25, 0.18], [0.12, 0.22, 0.17]], 10), 'ink');
    add(hips, shell([[0.02, 0.26, 0.2], [0.1, 0.24, 0.18]]), 'sheen');

    for (const { hip, knee, foot } of legs) {
      add(hip, limb(0.16, 0.11, 0.58), 'ink');
      add(hip, shell([[-0.42, 0.1, 0.1], [-0.2, 0.15, 0.14], [-0.05, 0.13, 0.12]]), 'sheen', { at: [0, 0, 0.04] });
      add(hip, rod([0.06, -0.08, 0.13], [-0.02, -0.45, 0.1], 0.014, 3), 'vein');
      add(knee, ball(0.11, 8, 6), 'ink');
      add(knee, limb(0.12, 0.085, 0.56), 'ink');
      add(knee, shell([[-0.5, 0.11, 0.12], [-0.25, 0.13, 0.13], [-0.06, 0.1, 0.1]]), 'sheen', { at: [0, 0, 0.03] });
      add(foot, round([[-0.1, 0.14, 0.2, 0.06], [0.02, 0.13, 0.18, 0.05], [0.08, 0.08, 0.1]], 8), 'ink');
      for (const x of [-0.08, 0, 0.08]) add(foot, cone(0.035, 0.16, 4), 'fang', { at: [x, -0.08, 0.3], turn: [PI / 2 + 0.3, 0, 0] });
    }

    // A deep, hulking chest that swells out to the shoulders.
    add(torso, round([[-0.06, 0.2, 0.15], [0.2, 0.2, 0.16], [0.5, 0.38, 0.25], [0.76, 0.46, 0.27], [0.94, 0.3, 0.2], [1.02, 0.14, 0.12]], 12), 'ink');
    for (const s of SIDES) {
      add(torso, round([[0.45, 0.14, 0.06], [0.6, 0.17, 0.08], [0.74, 0.12, 0.05]], 8), 'sheen', { at: [s * 0.16, 0, 0.2] });
      add(torso, rod([s * 0.08, 0.12, 0.17], [s * 0.3, 0.45, 0.22], 0.016, 3), 'vein');
      add(torso, rod([s * 0.3, 0.45, 0.22], [s * 0.38, 0.7, 0.2], 0.012, 3), 'vein');
    }
    // A white mark across the chest: a body with legs reaching over the shoulders and round the ribs.
    add(torso, plate([[0, 0.8], [0.08, 0.66], [0.05, 0.52], [0, 0.42], [-0.05, 0.52], [-0.08, 0.66]], 0.04), 'white', { at: [0, 0, 0.27] });
    for (const s of SIDES) {
      add(torso, rod([s * 0.05, 0.7, 0.28], [s * 0.28, 0.86, 0.22], 0.028, 4), 'white');
      add(torso, rod([s * 0.28, 0.86, 0.22], [s * 0.42, 0.98, 0.02], 0.024, 4), 'white');
      add(torso, rod([s * 0.06, 0.55, 0.28], [s * 0.3, 0.38, 0.24], 0.026, 4), 'white');
      add(torso, rod([s * 0.3, 0.38, 0.24], [s * 0.4, 0.2, 0.12], 0.022, 4), 'white');
    }

    // Ridges of bone down the spine.
    add(pack, round([[-0.3, 0.1, 0.06], [0, 0.17, 0.1], [0.3, 0.12, 0.07]], 8), 'ink');
    for (let i = 0; i < 4; i++) add(pack, cone(0.06, 0.24 - i * 0.03, 4), 'bone', { at: [0, 0.3 - i * 0.18, -0.08], turn: [-PI / 2 - 0.5, 0, 0] });

    // A broad head thrust forward, nearly all eyes and grin.
    add(head, round([[-0.3, 0.13, 0.13, 0.06], [-0.18, 0.27, 0.26, 0.07], [0.02, 0.32, 0.31, 0.04], [0.2, 0.29, 0.28, 0], [0.32, 0.17, 0.18, -0.04], [0.37, 0.05, 0.06, -0.06]], 16), 'ink');
    for (const s of SIDES) {
      // Big jagged eyes sweeping up and out.
      add(head, plate([[0, 0], [s * 0.11, -0.07], [s * 0.23, 0.02], [s * 0.27, 0.19], [s * 0.14, 0.11], [s * 0.04, 0.09]], 0.05), 'eye',
        { at: [s * 0.03, 0.03, 0.35], turn: [-0.15, s * 0.35, 0] });
    }
    // The grin: a dark gash lined with fangs.
    add(head, ball(1, 14, 6), 'maw', { at: [0, -0.15, 0.27], size: [0.23, 0.075, 0.09] });
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.15;
      const x = Math.sin(a) * 0.21;
      const z = 0.29 + Math.cos(a) * 0.07;
      const long = Math.abs(i) === 3 ? 1.6 : 1;
      add(head, cone(0.022, 0.08 * long, 4), 'fang', { at: [x, -0.1 - 0.03 * long, z], turn: [PI, 0, 0] });
      add(head, cone(0.02, 0.06 * long, 4), 'fang', { at: [x * 0.95, -0.2 + 0.02 * long, z - 0.01] });
    }

    for (const { shoulder, elbow, side } of arms) {
      add(shoulder, ball(0.17, 8, 6), 'ink');
      add(shoulder, round([[-0.1, 0.17, 0.16], [0.06, 0.2, 0.19], [0.16, 0.12, 0.12]], 8), 'sheen', { at: [side * 0.05, 0.02, 0] });
      add(shoulder, limb(0.13, 0.1, 0.5), 'ink');
      add(shoulder, rod([side * 0.08, -0.05, 0.1], [side * 0.04, -0.42, 0.08], 0.014, 3), 'vein');
      add(elbow, ball(0.1, 8, 6), 'ink');
      add(elbow, limb(0.1, 0.09, 0.5), 'ink');
      add(elbow, shell([[-0.46, 0.12, 0.12], [-0.28, 0.13, 0.13], [-0.08, 0.09, 0.09]]), 'sheen');
      add(elbow, ball(0.11, 8, 6), 'ink', { at: [0, -0.55, 0] });
      // Long hooked claws.
      for (const x of [-0.07, 0, 0.07]) add(elbow, cone(0.03, 0.24, 4), 'fang', { at: [x, -0.7, 0.05], turn: [PI - 0.35, 0, x * 2] });
    }

    // The gun arm: the ooze grows over the forearm into a bone launcher bristling with spikes.
    add(gun, round([[-0.55, 0.1, 0.12], [-0.3, 0.16, 0.17], [0.05, 0.12, 0.14], [0.2, 0.05, 0.06]], 10), 'ink', { at: [0, 0, 0.06] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      add(gun, cone(0.04, 0.2, 4), 'bone', { at: [Math.sin(a) * 0.15, -0.25 - i * 0.07, 0.06 + Math.cos(a) * 0.15], turn: [Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3] });
    }
    add(gun, tube(0.05, 0.08, 0.5, 6), 'bone', { at: [0, -0.8, 0.06] });
    add(gun, ring(0.09, 0.025, 4, 10), 'vein', { at: [0, -0.62, 0.06], turn: FLAT_Z });
    add(gun, ring(0.07, 0.02, 4, 10), 'vein', { at: [0, -1.04, 0.06], turn: FLAT_Z });
    add(gun, cone(0.07, 0.18, 6), 'bone', { at: [0, -1.12, 0.06], turn: [PI, 0, 0] });
  },
};

const DESIGNS = { astronaut, rabbit, robot, alien, shadok };

function joint(parent, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

/** Builds one character: `{model, hips, legs, torso, arms, head, ..., tinted, veiled}`. */
export function buildCharacter(kind) {
  const id = CHARACTERS[kind] ? kind : 'astronaut';
  const design = DESIGNS[id];
  const { body } = design;
  const kit = createKit(design.palette);
  // One material for the whole body. The streaming cloth is skinned, so it needs its own.
  const solid = kit.material();
  const cloth = kit.material();

  const model = new THREE.Group();
  model.rotation.order = 'YXZ'; // heading first, then leaning or falling over
  model.scale.setScalar(SCALE);
  const hips = joint(model, 0, body.hips);

  // ---- Legs, with knees. ----
  const legs = SIDES.map((side) => {
    const hip = joint(hips, side * body.hipX, -0.04);
    const knee = joint(hip, 0, -body.thigh);
    const foot = joint(knee, 0, -body.shin);
    return { hip, knee, foot, side };
  });

  // ---- Torso, backpack and head. ----
  const torso = joint(hips, 0, 0.08);
  torso.rotation.order = 'YXZ';
  const pack = joint(torso, 0, body.packY, body.packZ);
  const head = joint(torso, 0, body.neck);
  head.rotation.order = 'YXZ';
  const antenna = joint(head);
  const tip = id === 'astronaut' || id === 'robot' ? joint(antenna) : null;
  const ears = id === 'rabbit' || id === 'alien' ? SIDES.map(() => joint(head)) : [];

  // ---- Arms, with elbows. The first hand holds the blaster. ----
  const arms = SIDES.map((side) => {
    const shoulder = joint(torso, side * body.shoulderX, body.shoulderY);
    shoulder.rotation.order = 'YXZ';
    const elbow = joint(shoulder, 0, -body.upper);
    const hand = joint(elbow, 0, -body.fore);
    return { shoulder, elbow, hand, side };
  });
  const gun = joint(arms[0].hand);

  design.build({ add: kit.add, rig: { hips, legs, torso, pack, head, antenna, tip, ears, arms, gun } });
  kit.finish(solid);

  // ---- Thrusters (every character can jet). ----
  const flameShape = flameGeometry();
  const flameMaterial = additive({ vertexColors: true });
  const flames = SIDES.map((side) => {
    const flame = new THREE.Mesh(flameShape, flameMaterial);
    flame.position.set(side * body.jetX, body.jetY, body.jetZ);
    pack.add(flame);
    return flame;
  });

  const flashMaterial = additive({ color: 0xaef4ff, opacity: 0.95 });
  const flash = new THREE.Mesh(flashGeometry(), flashMaterial);
  flash.position.set(0, body.muzzle, 0.07);
  flash.visible = false;
  gun.add(flash);

  // ---- A scarf, cloak or cables that stream out behind, bent by a chain of links. ----
  const { cape } = design;
  const anchor = joint(torso, ...cape.anchor);
  const links = [];
  for (let i = 0, from = anchor; i < cape.count; i++) {
    from = joint(from, 0, 0, i ? -cape.link : 0);
    links.push(from);
  }
  const ribbon = new THREE.SkinnedMesh(ribbonGeometry(cape.strips, cape.link, cape.count, kit.swatch), cloth);
  ribbon.frustumCulled = false; // its resting bounds say nothing about where the links take it
  anchor.add(ribbon);
  model.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(links);
  ribbon.bind(skeleton);

  const shared = [solid, cloth];
  return {
    id, body, cape, model, hips, legs, torso, pack, flames, links, head, antenna, tip, ears, arms, gun, flash,
    tinted: shared.map((material) => ({ material, base: material.emissive.clone() })),
    veiled: shared,
    /** Frees everything the model owns. */
    dispose() {
      model.traverse((o) => o.geometry?.dispose());
      skeleton.dispose();
      for (const t of kit.textures) t.dispose();
      for (const m of [...shared, flameMaterial, flashMaterial]) m.dispose();
    },
  };
}

/** How fast the run cycle turns, in radians per second. Stride length grows with speed, so faster legs never blur. */
export const strideRate = (speed) => 5.2 + speed * 0.72;

/**
 * The everyday poses. `s`: {time, stride, run 0..1, bank, aim 0..1, aimAngle (relative to the heading),
 * recoil 0..1, hurt 0..1, fallen 0..1, alive, armed}.
 */
export function poseCharacter(rig, s) {
  const { time, stride, run, bank, aim, aimAngle, recoil, hurt, fallen } = s;
  const { body, cape } = rig;
  const idle = 1 - run;
  const breath = Math.sin(time * 2.4);
  const swing = Math.sin(stride);
  // A bounding, low-gravity run: highest as the legs pass each other.
  const bob = Math.abs(Math.cos(stride)) * (rig.id === 'rabbit' ? 0.38 : 0.26) * run;
  const { hips, torso, head, antenna } = rig;
  hips.position.y = body.hips + bob + breath * 0.025 * idle - hurt * 0.12;
  hips.rotation.y = swing * 0.14 * run + Math.sin(time * 0.7) * 0.06 * idle;
  hips.rotation.z = Math.sin(time * 0.9) * 0.04 * idle;

  rig.legs.forEach(({ hip, knee, foot }, i) => {
    const phase = stride + i * Math.PI;
    const thigh = -Math.sin(phase) * 0.95;
    const bend = Math.max(0, Math.cos(phase)) * 1.6 + 0.12;
    hip.rotation.x = mix(-0.04, thigh - 0.1, run) - fallen * (i ? 0.25 : 0.05);
    hip.rotation.z = (i ? 1 : -1) * (0.09 * idle + fallen * 0.25);
    knee.rotation.x = mix(0.08, bend, run) + fallen * (i ? 0.5 : 0.1);
    foot.rotation.x = -(hip.rotation.x + knee.rotation.x) * 0.55 * (1 - fallen);
    hip.visible = true;
  });

  // The shoulders counter the hips, then turn toward the target.
  const twist = clamp(aimAngle, -1.4, 1.4) * aim;
  torso.rotation.y = twist - swing * 0.28 * run * (1 - aim * 0.6);
  torso.rotation.x = 0.3 * run * Math.cos(clamp(aimAngle, -1.4, 1.4) * aim) - hurt * 0.3 - recoil * 0.05;
  torso.rotation.z = 0;
  torso.scale.setScalar(1 + breath * 0.018 * idle);

  // Looks about while standing around.
  const glance = Math.sin(time * 0.53) * Math.sin(time * 0.21 + 1) * 1.1 * idle * (1 - aim);
  head.rotation.y = glance + (aimAngle - twist) * 0.5 * aim - swing * 0.1 * run;
  head.rotation.x = -0.18 * run + breath * 0.03 * idle - hurt * 0.25;
  head.position.y = body.neck - Math.abs(Math.sin(stride)) * 0.05 * run;
  antenna.rotation.x = -0.35 * run + Math.sin(stride * 2 - 1) * 0.18 * run + Math.sin(time * 3) * 0.04;
  antenna.rotation.z = -bank * 1.2;
  rig.tip?.scale.setScalar(time % 1.4 < 0.16 ? 1.5 : 1);

  // Ears and feelers stream back at speed, bounce with each stride, and twitch at rest.
  rig.ears.forEach((ear, i) => {
    const twitch = Math.max(0, Math.sin(time * 1.7 + i * 2.6) - 0.9) * 5 * idle;
    ear.rotation.x = -0.15 - body.earSweep * run - Math.sin(stride * 2 - 0.8 - i * 0.5) * 0.25 * run + twitch * 0.35 - fallen * 0.8;
    ear.rotation.z = -(ear.userData.lean ?? 0) * (1 + idle * 0.15 + fallen) - bank * 0.8 + Math.sin(time * 2 + i) * 0.03;
  });

  for (const { shoulder, elbow, side } of rig.arms) {
    const pump = -side * swing * 0.95; // opposite the leg on the same side
    let x = mix(breath * 0.05, pump, run);
    let y = 0;
    let z = side * (body.armOut + 0.08 * run + breath * 0.025 * idle);
    let bend = mix(-0.28, -1.15, run);
    if (side < 0 && s.armed) {
      // The blaster arm: a low carry until there is something to shoot at.
      x = mix(mix(-0.25, x * 0.5 - 0.35, run), -Math.PI / 2 + 0.06 - recoil * 0.38, aim);
      y = (aimAngle - torso.rotation.y) * aim;
      z = mix(z, 0, aim);
      bend = mix(mix(-0.5, -0.8, run), -recoil * 0.25, aim);
    }
    shoulder.rotation.set(mix(x, -2.7, fallen), y * (1 - fallen), mix(z, side * 0.9, fallen));
    elbow.rotation.x = mix(bend, -0.2, fallen);
  }
  rig.gun.visible = s.armed;
  rig.gun.position.y = recoil * 0.14;
  rig.flash.visible = s.armed && s.alive && recoil > 0.55 && aim > 0.4;
  rig.flash.rotation.y = time * 40;
  rig.flash.scale.setScalar(0.6 + recoil * 0.7);

  // Thrusters flare while running, with a pilot light at rest.
  rig.flames.forEach((flame, i) => {
    const flicker = 0.8 + Math.sin(time * 43 + i * 2) * 0.12 + Math.sin(time * 71 + i) * 0.08;
    const power = s.alive ? (0.18 + run * (0.65 + bob * 1.4)) * flicker : 0;
    flame.visible = power > 0.01;
    flame.scale.set(0.6 + power * 0.5, power, 0.6 + power * 0.5);
  });
  rig.pack.rotation.x = Math.sin(stride * 2) * 0.05 * run;

  // The wave's phase is built up frame by frame: multiplying the clock by a speed that changes with `run`
  // would sweep the phase wildly as the character settles, and the cape would thrash.
  const step = rig.capeClock === undefined ? 0 : Math.min(0.1, Math.max(0, time - rig.capeClock));
  rig.capeClock = time;
  rig.capePhase = (rig.capePhase ?? 0) + step * mix(3, 17, run);
  rig.links.forEach((link, i) => {
    const wave = Math.sin(rig.capePhase - i * 0.95);
    // Hangs down the back at rest and streams out when running.
    link.rotation.x = i ? wave * mix(0.05, 0.2, run) - (i < 3 ? cape.droop * idle : 0)
      : mix(cape.rest, cape.lift, run) + wave * 0.07;
    link.rotation.y = Math.sin(time * 2.1 - i * 0.7) * 0.08 + (i < 3 ? bank * 0.4 : 0);
  });
  return bob;
}
