// The playable characters: sculpted bodies (tools/models/heroes.js) skinned to one jointed rig, so all of them share the
// running, aiming and falling poses below. Models face +Z with their feet near y = 0 (before SCALE); the blaster is in the
// hand on the -X side. Each has a palette for both looks (see models/figure.js).
import * as THREE from 'three';
import { ribbonGeometry } from './modelKit.js?v=65cfb4c';
import { createJoints, createPaint, geometries, attach, addHull, lookClock } from '../models/figure.js?v=65cfb4c';
import { BIND } from '../models/skeleton.js?v=65cfb4c';
import { BODIES } from '../models/bodies.js?v=65cfb4c';
import astronautData from '../models/data/astronaut.js?v=65cfb4c';
import rabbitData from '../models/data/rabbit.js?v=65cfb4c';
import robotData from '../models/data/robot.js?v=65cfb4c';
import alienData from '../models/data/alien.js?v=65cfb4c';
import shadokData from '../models/data/shadok.js?v=65cfb4c';

export const CHARACTERS = Object.freeze({
  astronaut: { name: 'Nova', desc: 'A lone star warden in sealed power armour: winged helm, energy visor and a rail lance.' },
  rabbit: { name: 'Pip', desc: 'A battle-scarred rabbit ranger in combat goggles and a rebreather, with a bolt crossbow.' },
  robot: { name: 'Bolt', desc: 'A heavy war mech with a burning optic and an arm cannon.' },
  alien: { name: 'Zib', desc: 'A horned void mystic with burning eyes and a ragged cloak, armed with a crystal caster.' },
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
// The characters. `cape` is what streams out behind. Palettes: comic parts are [colour, glow, gloss]; neon parts are
// [body, edge light, lit edges, glow, veins].
// ---------------------------------------------------------------------------------------------------
const DESIGNS = {
  // Nova: dark fitted plate, a slanted energy visor, a lit core and crimson banners.
  astronaut: {
    data: astronautData,
    comic: {
      rim: 0x59e8ff, shade: 0x7078d8, suit: [0x23263c, 0, 0.3], plate: [0x2f4a9c, 0, 0.7], dark: [0x141728], trim: [0xd3def2, 0, 0.6],
      accent: [0xd3203f, 0, 0.4], visor: [0x35e6ff, 1], glow: [0x7ff2ff, 1], banner: [0xc81e3a], lining: [0x70102c],
    },
    neon: {
      rim: 0x4fe8ff, vein: 0x2fd0ff, suit: [0x0a1024, 0x2f5cff, 0, 0, 0.5], plate: [0x101d4a, 0x3f86ff, 1], dark: [0x05070f, 0x2f5cff], trim: [0x2a3c70, 0xa8e4ff, 0.8],
      accent: [0x4a0a20, 0xff3a62, 0.9], visor: [0, 0x35e6ff, 0, 1], glow: [0, 0x4feaff, 0, 1], banner: [0x3a0a1c, 0xff2f58, 0.8], lining: [0x1c0510, 0xff2f58],
    },
    cape: {
      anchor: [0, 0.8, -0.26], link: 0.23, count: 5, rest: -1.05, droop: 0.16, lift: -0.3,
      // Two long banners with a lit outer edge.
      strips: SIDES.flatMap((s) => {
        const middle = (t) => s * (0.13 + t * 0.12);
        const length = (u) => 1.2 - 0.2 * (1 + u * s) / 2;
        return [
          { x: middle, half: (t) => 0.1 + t * 0.035, length, color: 'banner', under: 'lining', fold: 0.014 },
          { x: (t) => middle(t) + s * (0.108 + t * 0.035), half: () => 0.011, length: () => 1.0, color: 'glow', thick: 0.03 },
        ];
      }),
    },
  },
  // Pip: pale fur, burning goggles, a sealed rebreather and a yellow scarf.
  rabbit: {
    data: rabbitData,
    comic: {
      rim: 0xffb04a, shade: 0x8a7ec8, fur: [0xb4b0bc, 0, 0], pants: [0x33304a], plate: [0x1c7f7a, 0, 0.5], steel: [0x59636f, 0, 0.6], dark: [0x231f30, 0, 0.3], leather: [0x7a4a30],
      accent: [0xffb51c], visor: [0x5dffa0, 1], glow: [0x5dffa0, 1], scarf: [0xffb51c], lining: [0xc46a08],
    },
    neon: {
      rim: 0x6dffb8, vein: 0x39ffa0, fur: [0x24304a, 0xa8d8ff, 0, 0, 0.45], pants: [0x0a0c1c, 0x4a6ad8, 0, 0, 0.4], plate: [0x07302e, 0x22e0c4, 0.9], steel: [0x141c2a, 0x6aa8d8, 0.7], dark: [0x080a14, 0x3a6ad0], leather: [0x24120a, 0xff8a3a, 0.4],
      accent: [0x4a2a04, 0xffb51c, 0.8], visor: [0, 0x5dffa0, 0, 1], glow: [0, 0x5dffa0, 0, 1], scarf: [0x4a2a04, 0xffb51c, 0.8], lining: [0x201002, 0xff8a1c],
    },
    cape: {
      anchor: [0, 0.8, -0.3], link: 0.2, count: 5, rest: -0.75, droop: 0.34, lift: 0.1,
      strips: SIDES.map((s) => ({
        x: (t) => s * (0.07 + t * 0.2), half: (t) => 0.095 - t * 0.04,
        length: (u) => (s > 0 ? 1.0 : 0.82) - 0.14 * (1 - Math.abs(u)), color: 'scarf', under: 'lining', fold: 0.018,
      })),
    },
  },
  // Bolt: worn yellow hull over dark pistons, one slit of fire.
  robot: {
    data: robotData,
    comic: {
      rim: 0xff7a3a, shade: 0x7a78c0, plate: [0xd98d12, 0, 0.5], steel: [0x4c5a78, 0, 0.6], dark: [0x1d2230, 0, 0.3], visor: [0xff4a26, 1], glow: [0xff7a30, 1], cable: [0xb23a20],
    },
    neon: {
      rim: 0xffa03a, vein: 0xff6a20, plate: [0x2c1902, 0xffa51a, 0.45], steel: [0x0e1526, 0x5a8cff, 0.4], dark: [0x06070d, 0x4a6ad8, 0, 0, 0.5], visor: [0, 0xff3a1c, 0, 1], glow: [0, 0xff7a24, 0, 1], cable: [0x30100a, 0xff5a30, 0.6],
    },
    cape: {
      anchor: [0, 0.34, -0.5], link: 0.22, count: 4, rest: -1.1, droop: 0.22, lift: -0.18,
      strips: SIDES.flatMap((s) => {
        const length = s > 0 ? 0.84 : 0.66;
        const x = (t) => s * (0.13 + t * 0.14);
        return [
          { x, half: () => 0.042, length: () => length, color: 'cable', under: 'dark', thick: 0.07 },
          // A lit plug on the loose end.
          { x, half: (t) => (t > 0.86 ? 0.068 : 0), length: () => length + 0.05, color: 'glow', thick: 0.001 },
        ];
      }),
    },
  },
  // Zib: green hide, violet plate, black horns and a torn cloak.
  alien: {
    data: alienData,
    comic: {
      rim: 0xff4fa8, shade: 0x7a6cc8, skin: [0x7fae4a, 0, 0.2], plate: [0x5b4a9e, 0, 0.55], dark: [0x2c2745], leather: [0x5a3a35], bone: [0xd9cba6], horn: [0x4a3c4e, 0, 0.4],
      cloth: [0x4c2468], eye: [0xe6ff3c, 1], glow: [0xc8ff3a, 1], lining: [0x2a1240],
    },
    neon: {
      rim: 0x3dffb0, vein: 0x8dff5a, skin: [0x12382c, 0x2fe08a, 0, 0, 1], plate: [0x241648, 0x8a5cff, 1.1], dark: [0x0c0a18, 0x5a3cff], leather: [0x120c1c, 0x7a4cff, 0.5], bone: [0x2c2a50, 0xb49cff, 0.4], horn: [0x140c26, 0x9a6cff, 0.7, 0, 0.35],
      cloth: [0x160c34, 0x6a3cff, 0.5], eye: [0, 0xc8ff5a, 0, 1], glow: [0, 0x9dff4a, 0, 1], lining: [0x0a0618, 0x6a3cff],
    },
    cape: {
      anchor: [0, 0.8, -0.22], link: 0.24, count: 5, rest: -1.12, droop: 0.13, lift: -0.6,
      // A broad cloak torn into points.
      strips: [{
        x: () => 0, half: (t) => 0.27 + t * 0.2, color: 'cloth', under: 'lining', fold: 0.034, columns: 10,
        length: (u) => 1.3 + [0.1, -0.14, 0.05, -0.3, 0.0, 0.1, -0.2, 0.06, -0.32, 0.04, 0.1][Math.round((u + 1) * 5)], bow: (t, u) => -0.14 * t * u * u,
      }],
    },
  },
  // Shadok: wet black tar over muscle, bone breaking through, violet fire inside.
  shadok: {
    data: shadokData,
    comic: {
      rim: 0x9a4dff, shade: 0x6a78d8, skin: [0x1f2742, 0, 0.6], bone: [0xd8c9a4], fang: [0xf4ead0], maw: [0x9a1238], eye: [0xe04dff, 1], glow: [0xe04dff, 1],
    },
    neon: {
      rim: 0xff3cc8, vein: 0xb43cff, skin: [0x0c0a18, 0x6a4cff, 0, 0, 1.15], bone: [0x2a1c48, 0xc86cff, 0.6], fang: [0x8a6cc0, 0xe8c8ff, 0.8], maw: [0, 0xff2c9a, 0, 1], eye: [0, 0xf06cff, 0, 1], glow: [0, 0xe85cff, 0, 1],
    },
    cape: {
      anchor: [0, 0.82, -0.24], link: 0.24, count: 6, rest: -0.4, droop: 0.32, lift: 0.12,
      // Tendrils of every length fanning off the back.
      strips: [-3, -2, -1, 0, 1, 2, 3].map((n) => ({
        x: (t) => n * (0.05 + t * 0.13) + Math.sin(t * 7 + n * 2) * 0.05, half: (t) => 0.055 * (1 - t) ** 0.7 + 0.004,
        length: () => 1.15 + [0.1, 0.25, -0.2, 0.35, -0.1, 0.2, -0.05][n + 3], color: 'skin', thick: 0.055, bow: (t) => Math.sin(t * 5 + n) * 0.07 * t,
      })),
    },
  },
};

/** Cloth and cables take their colours from the same numbered palette as the body. */
function capeGeometry(cape, mats) {
  const geometry = ribbonGeometry(cape.strips, cape.link, cape.count, (name) => mats.indexOf(name));
  const { uv, position } = geometry.attributes;
  const swatch = new Float32Array(position.count);
  const bake = new Uint8Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    swatch[i] = uv.getX(i);
    bake.set([235, 90], i * 2);
  }
  geometry.setAttribute('swatch', new THREE.BufferAttribute(swatch, 1));
  geometry.setAttribute('bake', new THREE.BufferAttribute(bake, 2, true));
  geometry.deleteAttribute('uv');
  return addHull(geometry);
}

/** Builds one character: `{model, hips, legs, torso, arms, head, ..., tinted, veiled}`. */
export function buildCharacter(kind, look) {
  const id = CHARACTERS[kind] ? kind : 'astronaut';
  const { data, cape, ...palette } = DESIGNS[id];
  const body = BODIES[id];
  // The body's own parts keep their numbers; the cloth's come after.
  const mats = [...data.mats, ...cape.strips.flatMap((s) => [s.color, s.under ?? s.color])].filter((m, i, all) => all.indexOf(m) === i);
  const paints = createPaint(mats, palette, look);
  const joints = createJoints(body, BIND);
  const { model, torso, pack, gun, ears } = joints;
  model.scale.setScalar(SCALE);
  const skeleton = joints.skeleton();
  const [figure, weapon] = geometries(data);
  attach(model, figure, paints, skeleton);
  attach(gun, weapon, paints, skeleton, model);
  ears.forEach((ear, i) => { ear.userData.lean = SIDES[i] * 0.06; });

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
  const anchor = new THREE.Group();
  anchor.position.set(...cape.anchor);
  torso.add(anchor);
  const links = [];
  for (let i = 0, from = anchor; i < cape.count; i++) {
    const link = new THREE.Group();
    link.position.z = i ? -cape.link : 0;
    from.add(link);
    links.push(link);
    from = link;
  }
  model.updateMatrixWorld(true);
  const chain = new THREE.Skeleton(links);
  const ribbon = capeGeometry(cape, mats);
  attach(anchor, ribbon, paints, chain);

  return {
    ...joints, id, body, cape, flames, links, flash, ears: body.ears ? ears : [], style: paints.style,
    tinted: [{ material: paints.solid, base: paints.solid.emissive.clone() }],
    veiled: paints.materials,
    /** Puts the look on. Call after anything else that patches the materials (the horizon bend does). */
    paint: paints.apply,
    /** Frees everything the model owns. The baked bodies are shared, and stay. */
    dispose() {
      for (const g of [ribbon, flameShape, flash.geometry]) g.dispose();
      skeleton.dispose();
      chain.dispose();
      paints.dispose();
      for (const m of [flameMaterial, flashMaterial]) m.dispose();
    },
  };
}

/** How fast the run cycle turns, in radians per second. Stride length grows with speed, so faster legs never blur. */
export const strideRate = (speed) => 5.2 + speed * 0.72;

const smooth = (t) => t * t * (3 - 2 * t);
/** Eases 0 -> 1 -> 0 as `t` runs from `from` to `to`, taking `ramp` at each end. */
const between = (t, from, to, ramp = 0.35) => smooth(clamp(Math.min(t - from, to - t) / ramp, 0, 1));

/**
 * What each character gets up to while standing about, on a loop. `w` (0..1) is how free they are to do it.
 * Called after the arms and legs are posed; only the off hand is used, so the gun hand stays ready.
 */
const FIDGETS = {
  astronaut(rig, time, w) {
    const t = time % 13;
    const { shoulder, elbow, side } = rig.arms[1];
    const reach = (x, y, z, bend, k) => {
      shoulder.rotation.set(mix(shoulder.rotation.x, x, k), mix(shoulder.rotation.y, y, k), mix(shoulder.rotation.z, side * z, k));
      elbow.rotation.x = mix(elbow.rotation.x, bend, k);
    };
    // Stands square and surveys the ground, a hand to the helm as she listens in.
    const listen = between(t, 1.5, 5, 0.5) * w;
    reach(-1.15, -0.35, 0.75, -2.15, listen);
    rig.head.rotation.y = mix(rig.head.rotation.y, Math.sin(time * 0.9) * 0.55, listen);
    rig.head.rotation.x += 0.06 * listen;
    // Then closes a fist before her and looks down at it.
    const fist = between(t, 7, 10, 0.5) * w;
    reach(-0.75, -0.5, 0.1, -1.55 - Math.sin(time * 26) * 0.012, fist);
    rig.head.rotation.x += 0.3 * fist;
    rig.head.rotation.y = mix(rig.head.rotation.y, 0.3, fist);
  },
  rabbit(rig, time, w) {
    const t = time % 9;
    // Drops low and listens, ears turning one at a time.
    const listen = between(t, 1, 5.6, 0.6) * w;
    rig.hips.position.y -= 0.1 * listen;
    for (const { hip, knee, foot } of rig.legs) {
      hip.rotation.x -= 0.42 * listen;
      knee.rotation.x += 0.8 * listen;
      foot.rotation.x -= 0.38 * listen;
    }
    rig.torso.rotation.x += 0.28 * listen;
    rig.head.rotation.x -= 0.24 * listen;
    rig.head.rotation.y = mix(rig.head.rotation.y, Math.sin(time * 1.1) * 0.6, listen);
    rig.ears.forEach((ear, i) => { ear.rotation.y = Math.sin(time * 1.9 + i * 2.2) * 0.5 * listen; });
  },
  robot(rig, time, w) {
    // Scans in steps, like a machine picking targets.
    const t = time % 8.4;
    const steps = Math.floor(t / 1.4);
    const at = (n) => [0, 0.7, 0.35, -0.4, -0.8, 0][n % 6];
    const scan = mix(at(steps), at(steps + 1), smooth(clamp((t % 1.4) / 0.25, 0, 1)));
    rig.head.rotation.y = mix(rig.head.rotation.y, scan, w);
    // Settles on its pistons with a judder.
    rig.hips.position.y -= Math.max(0, Math.sin(time * 1.1)) ** 6 * 0.07 * w;
  },
  alien(rig, time, w) {
    // Drifts up off the ground, legs trailing.
    const t = time % 10;
    const float = between(t, 3, 8.6, 1) * w;
    rig.hips.position.y += float * (0.3 + Math.sin(time * 2.2) * 0.06);
    rig.legs.forEach(({ hip, knee, foot }, i) => {
      hip.rotation.x -= float * (i ? 0.75 : 0.15);
      knee.rotation.x += float * (i ? 1.35 : 0.45);
      foot.rotation.x += float * 0.45;
    });
    const { shoulder, elbow, side } = rig.arms[1];
    shoulder.rotation.z += side * float * (0.65 + Math.sin(time * 2.2) * 0.1);
    elbow.rotation.x -= float * 0.45;
    rig.head.rotation.x += 0.12 * float; // looks down on everyone
  },
  shadok(rig, time, w) {
    // Heaves for breath, cracks its neck, and every so often roars.
    const t = time % 10;
    const heave = Math.sin(time * 2.4);
    rig.torso.rotation.x += (0.16 + heave * 0.05) * w;
    rig.head.rotation.x -= 0.12 * w;
    for (const { shoulder, side } of rig.arms) shoulder.rotation.z += side * (0.1 + heave * 0.05) * w;
    rig.head.rotation.z += (between(t, 1.4, 2.3, 0.2) - between(t, 2.5, 3.4, 0.2)) * 0.4 * w;
    const roar = between(t, 6, 8.2, 0.3) * w;
    rig.torso.rotation.x -= 0.4 * roar;
    rig.head.rotation.x -= 0.35 * roar;
    rig.head.rotation.z += Math.sin(time * 34) * 0.03 * roar;
    const { shoulder, elbow, side } = rig.arms[1];
    shoulder.rotation.z += side * 0.75 * roar;
    elbow.rotation.x -= 0.75 * roar;
    rig.jaw.rotation.x += 0.5 * roar;
  },
};

/**
 * The everyday poses. `s`: {time, stride, run 0..1, bank, aim 0..1, aimAngle (relative to the heading),
 * recoil 0..1, hurt 0..1, fallen 0..1, cheer 1..0 (a surge of power, running down), alive, armed}.
 */
export function poseCharacter(rig, s) {
  const { time, stride, run, bank, aim, aimAngle, recoil, hurt, fallen } = s;
  const { body, cape } = rig;
  const { gait } = body;
  const idle = 1 - run;
  const cheer = s.cheer > 0 && s.alive ? Math.sin(clamp(s.cheer, 0, 1) * PI) : 0;
  const breath = Math.sin(time * 2.4);
  const swing = Math.sin(stride);
  // The clock may jump (a new run, a new character): then the loose parts simply carry on from where they are.
  const step = rig.capeClock === undefined ? 0 : Math.min(0.1, Math.max(0, time - rig.capeClock));
  rig.capeClock = time;
  // A bounding, low-gravity run: highest as the legs pass each other, squashed a little on landing.
  const bob = Math.abs(Math.cos(stride)) * gait.bob * run;
  const squash = (1 - Math.abs(Math.cos(stride))) ** 2 * gait.squash * run;
  const { hips, torso, head } = rig;
  lookClock.value = time;
  hips.position.y = body.hips + bob + breath * 0.025 * idle - hurt * 0.12 - Math.max(0, squash) * 0.06 + cheer * 0.5;
  hips.rotation.y = swing * 0.14 * run + Math.sin(time * 0.7) * 0.06 * idle;
  hips.rotation.z = Math.sin(time * 0.9) * 0.04 * idle + swing * gait.roll * run;

  rig.legs.forEach(({ hip, knee, foot }, i) => {
    const phase = stride + i * Math.PI;
    const thigh = -Math.sin(phase) * 0.95;
    const bend = Math.max(0, Math.cos(phase)) * 1.6 + 0.12;
    hip.rotation.x = mix(-0.04, thigh - 0.1, run) - fallen * (i ? 0.25 : 0.05) - cheer * (i ? 0.55 : -0.1);
    // Taking the sway of the hips back out keeps the feet under the body.
    hip.rotation.z = (i ? 1 : -1) * (0.09 * idle + fallen * 0.25) - swing * gait.roll * 0.7 * run;
    knee.rotation.x = mix(0.08, bend, run) + fallen * (i ? 0.5 : 0.1) + cheer * (i ? 1.1 : 0.35);
    foot.rotation.x = -(hip.rotation.x + knee.rotation.x) * 0.55 * (1 - fallen);
    hip.scale.setScalar(1);
  });

  // The shoulders counter the hips, then turn toward the target.
  const twist = clamp(aimAngle, -1.4, 1.4) * aim;
  torso.rotation.y = twist - swing * 0.28 * run * (1 - aim * 0.6);
  torso.rotation.x = gait.lean * run * Math.cos(clamp(aimAngle, -1.4, 1.4) * aim) - hurt * 0.3 - recoil * 0.05 - cheer * 0.26;
  torso.rotation.z = -swing * gait.roll * 0.9 * run;
  const puff = 1 + breath * 0.018 * idle;
  torso.scale.set(puff * (1 + squash * 0.05), puff * (1 - squash * 0.075), puff * (1 + squash * 0.05));

  // Looks about while standing around.
  const glance = Math.sin(time * 0.53) * Math.sin(time * 0.21 + 1) * 1.1 * idle * (1 - aim);
  head.rotation.y = glance + (aimAngle - twist) * 0.5 * aim - swing * 0.1 * run;
  head.rotation.x = -gait.lean * 0.6 * run + breath * 0.03 * idle - hurt * 0.25 - cheer * 0.25;
  head.rotation.z = swing * gait.roll * 0.35 * run;
  head.position.y = body.neck - Math.abs(Math.sin(stride)) * 0.05 * run;
  // A tail bobs behind the hips.
  rig.tail.rotation.x = Math.sin(stride * 2 - 1) * 0.3 * run + Math.sin(time * 5) * 0.06 * idle;

  // Ears and feelers stream back at speed, bounce with each stride, and twitch at rest.
  rig.ears.forEach((ear, i) => {
    const twitch = Math.max(0, Math.sin(time * 1.7 + i * 2.6) - 0.9) * 5 * idle;
    ear.rotation.x = -0.15 - body.earSweep * run - Math.sin(stride * 2 - 0.8 - i * 0.5) * 0.25 * run + twitch * 0.35 - fallen * 0.8 + cheer * 0.3;
    ear.rotation.z = -(ear.userData.lean ?? 0) * (1 + idle * 0.15 + fallen) - bank * 0.8 + Math.sin(time * 2 + i) * 0.03;
  });

  for (const { shoulder, elbow, hand, side } of rig.arms) {
    const pump = -side * swing * 0.95 * gait.arms + (gait.trail ?? 0); // opposite the leg on the same side
    let x = mix(breath * 0.05, pump, run);
    let y = 0;
    let z = side * (body.armOut + 0.08 * run + breath * 0.025 * idle);
    let bend = mix(-0.28, gait.trail ? -0.35 : -1.15, run);
    if (side < 0 && s.armed) {
      // The blaster arm: a low carry until there is something to shoot at.
      x = mix(mix(-0.25, x * 0.5 - 0.35, run), -Math.PI / 2 + 0.06 - recoil * 0.38, aim);
      y = (aimAngle - torso.rotation.y) * aim;
      z = mix(z, 0, aim);
      bend = mix(mix(-0.5, -0.8, run), -recoil * 0.25, aim);
    } else if (cheer) {
      // Lifted on the jets, arms flung wide.
      x = mix(x, 0.3, cheer);
      z = mix(z, side * 1.05, cheer);
      bend = mix(bend, -0.45, cheer);
    }
    shoulder.rotation.set(mix(x, -2.7, fallen), y * (1 - fallen), mix(z, side * 0.9, fallen));
    elbow.rotation.x = mix(bend, -0.2, fallen);
    // The free hand lags behind the swing; the gun hand holds firm.
    hand.rotation.x = side > 0 ? (Math.sin(stride - 0.9) * 0.3 * run - 0.12 * idle) * (1 - fallen) : 0;
  }

  const free = s.alive ? idle * idle * (1 - aim) * (1 - hurt) * (1 - cheer) * (1 - fallen) : 0;
  // The eyes: lit optics never blink, but falter when hit and go dark when down. Living eyes narrow in anger.
  const beat = time % 5.3;
  const shut = body.optics ? hurt * (0.5 + 0.4 * Math.sin(time * 60)) : between(beat, 0, 0.16, 0.07) * 0.92 + hurt * 0.6;
  rig.eyes.scale.y = Math.max(0.08, 1 - shut - fallen);
  if (rig.id === 'shadok') rig.jaw.rotation.x = 0.06 + breath * 0.03 + run * 0.12 + Math.max(cheer, hurt, aim * 0.45) * 0.5;
  if (free > 0.01) FIDGETS[rig.id](rig, time, free);
  else for (const ear of rig.ears) ear.rotation.y = 0;

  rig.gun.visible = s.armed;
  rig.gun.position.y = recoil * 0.14;
  rig.flash.visible = s.armed && s.alive && recoil > 0.55 && aim > 0.4;
  rig.flash.rotation.y = time * 40;
  rig.flash.scale.setScalar(0.6 + recoil * 0.7);

  // Thrusters flare while running, with a pilot light at rest.
  rig.flames.forEach((flame, i) => {
    const flicker = 0.8 + Math.sin(time * 43 + i * 2) * 0.12 + Math.sin(time * 71 + i) * 0.08;
    const power = s.alive ? (0.18 + run * (0.65 + bob * 1.4) + cheer * 1.3) * flicker : 0;
    flame.visible = power > 0.01;
    flame.scale.set(0.6 + power * 0.5, power, 0.6 + power * 0.5);
  });
  rig.pack.rotation.x = Math.sin(stride * 2) * 0.05 * run;

  // The wave's phase is built up frame by frame: multiplying the clock by a speed that changes with `run`
  // would sweep the phase wildly as the character settles, and the cape would thrash.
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
