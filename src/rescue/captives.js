// The prisoners: a different people on every planet. They look and dress the same locked up in the field and at work in
// the station: bodies are sculpted in tools/models/folk.js, colours and movement are here. Models face +Z, feet at y = 0.
import * as THREE from 'three';
import { createJoints, createPaint, geometries, attach } from '../models/figure.js?v=96c8b47';
import { BIND } from '../models/skeleton.js?v=96c8b47';
import { FOLK } from '../models/bodies.js?v=96c8b47';
import paleReach from '../models/data/pale-reach.js?v=96c8b47';
import cinderMaw from '../models/data/cinder-maw.js?v=96c8b47';
import glassHollow from '../models/data/glass-hollow.js?v=96c8b47';
import ironWorks from '../models/data/iron-works.js?v=96c8b47';
import verdantDeep from '../models/data/verdant-deep.js?v=96c8b47';
import tidalShelf from '../models/data/tidal-shelf.js?v=96c8b47';
import duneSea from '../models/data/dune-sea.js?v=96c8b47';
import stormSpire from '../models/data/storm-spire.js?v=96c8b47';
import broodHollow from '../models/data/brood-hollow.js?v=96c8b47';
import neonCircuit from '../models/data/neon-circuit.js?v=96c8b47';
import wreckYard from '../models/data/wreck-yard.js?v=96c8b47';
import coronaForge from '../models/data/corona-forge.js?v=96c8b47';

const { PI, sin, cos, abs, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const window_ = (t, from, to, ramp = 0.4) => smooth(max(0, min(1, min(t - from, to - t) / ramp)));

/**
 * `parts`: [colour, glow, gloss] for each part of the body, in the comic look; the neon colours are worked out from them.
 * `kin`: what differs from one of them to the next.
 */
export const CAPTIVES = {
  'pale-reach': {
    name: 'Prospector', data: paleReach, rim: 0x9fd8ff, shade: 0x7a86c8,
    parts: { suit: [0xc9ccd8], gear: [0x4a5168, 0, 0.5], visor: [0xffb52e, 1], glow: [0xfff0b0, 1], accent: [0xe0641c], wood: [0x7a5236], steel: [0x8a93a8, 0, 0.7] },
    kin: [{}, { accent: [0x2f8fd8], suit: [0xd8cdb4] }, { accent: [0x3fae5a], suit: [0xaeb8c4] }],
  },
  'cinder-maw': {
    name: 'Cinderkin', data: cinderMaw, rim: 0xff6a1a, shade: 0x8a6cb0,
    parts: { lava: [0xff4a0a, 0.6], rock: [0x4a3634, 0, 0.1], eye: [0xffd84a, 1], flame: [0xff9a24, 0.75] },
    kin: [{}, { rock: [0x63433a], flame: [0xffc83a, 0.75] }, { rock: [0x3a3c4c], lava: [0xff2a1a, 0.6], flame: [0xff5a3a, 0.75] }],
  },
  'glass-hollow': {
    name: 'Prismling', data: glassHollow, rim: 0xffb4f0, shade: 0x8a8cf0,
    parts: { ice: [0x8fd0ee, 0, 0.9], glass: [0xc89cf4, 0, 1], eye: [0xffffff, 1], glow: [0xff9cf0, 1] },
    kin: [{}, { ice: [0xb8a4f0, 0, 0.9], glass: [0x7ce8e0, 0, 1], glow: [0x8affea, 1] }, { ice: [0x9ce8cc, 0, 0.9], glass: [0xf4a8c4, 0, 1], glow: [0xffc07a, 1] }],
  },
  'iron-works': {
    name: 'Rivet', data: ironWorks, rim: 0xffc27a, shade: 0x7c7cb4,
    parts: { hull: [0xb4552a, 0, 0.4], steel: [0x5c6474, 0, 0.6], glow: [0xffa02a, 1], eye: [0x7dffe0, 1] },
    kin: [{}, { hull: [0x4f7a5c, 0, 0.4], eye: [0xffd44a, 1] }, { hull: [0x51698f, 0, 0.4], eye: [0xff8a5a, 1] }],
  },
  'verdant-deep': {
    name: 'Sporeling', data: verdantDeep, rim: 0x8affc8, shade: 0x7a8ac0,
    parts: { stalk: [0xd8ccaa], cap: [0xc03a5e, 0, 0.3], eye: [0xf4ffb0, 1], glow: [0x9dffb4, 1], moss: [0x4c8a3a] },
    kin: [{}, { cap: [0x3f6ab4, 0, 0.3], glow: [0x8fe4ff, 1] }, { cap: [0xd0842c, 0, 0.3], glow: [0xffeb8a, 1] }],
  },
  'tidal-shelf': {
    name: 'Finling', data: tidalShelf, rim: 0x7affe8, shade: 0x6c84d8,
    parts: { skin: [0x2c8f9e, 0, 0.6], belly: [0xcfe4c4, 0, 0.3], eye: [0xffe45a, 1], fin: [0xff7a4a, 0, 0.3], web: [0xffb27a], accent: [0x5a4a8a], glow: [0x8afff0, 1] },
    kin: [{}, { skin: [0x4b63b8, 0, 0.6], fin: [0xf0508c, 0, 0.3], web: [0xf79ac0] }, { skin: [0x5a9a58, 0, 0.6], fin: [0xf0c03a, 0, 0.3], web: [0xf4e08a], accent: [0x9a4a3a] }],
  },
  'dune-sea': {
    name: 'Nomad', data: duneSea, rim: 0xffd08a, shade: 0x8c78b8,
    parts: { robe: [0xc98f4c], wrap: [0x8a6a4c], dark: [0x2c2230], steel: [0xa08a5c, 0, 0.6], eye: [0x5fe8ff, 1], accent: [0xa82c38] },
    kin: [{}, { robe: [0x9c4a3a], accent: [0xe0b050] }, { robe: [0xd8c8a4], accent: [0x2c7a8a] }],
  },
  'storm-spire': {
    name: 'Skyling', data: stormSpire, rim: 0xc8b8ff, shade: 0x7c88dc,
    parts: { down: [0xc4d0ec], wing: [0x3c5cc0], accent: [0xffcf3a], beak: [0xf0962c, 0, 0.4], mask: [0x232a4c], eye: [0xfff27a, 1], glow: [0x9ce4ff, 1] },
    kin: [{}, { down: [0xe4c8b4], wing: [0xb8402e], accent: [0xf4e4c0] }, { down: [0xa8b4c4], wing: [0x4a3c8c], accent: [0x5fe0d0] }],
  },
  'brood-hollow': {
    name: 'Broodling', data: broodHollow, rim: 0xff9adf, shade: 0x7c70c4,
    parts: { shell: [0x7a2f8c, 0, 0.8], flesh: [0x9a8a4a], plates: [0xd0b468, 0, 0.3], eye: [0x9cff5a, 1], glow: [0xd4ff6a, 1] },
    kin: [{}, { shell: [0x1f7a6a, 0, 0.8], eye: [0xffa83a, 1], glow: [0xffc86a, 1] }, { shell: [0xa8542a, 0, 0.8], flesh: [0x6c7a5a], eye: [0x5ae8ff, 1] }],
  },
  'neon-circuit': {
    name: 'Synth', data: neonCircuit, rim: 0xff5ad8, shade: 0x6c70e0,
    parts: { body: [0xaab4d0, 0, 0.7], coat: [0x2a2450, 0, 0.5], hair: [0xff3f9e, 0, 0.6], visor: [0x3cf4ff, 1], glow: [0x3cf4ff, 1] },
    kin: [{}, { hair: [0x7cf03c, 0, 0.6], coat: [0x4c1c3c, 0, 0.5], visor: [0xffe14a, 1], glow: [0xffe14a, 1] }, { hair: [0x5a6cff, 0, 0.6], coat: [0x1c3c48, 0, 0.5], visor: [0xff5ac8, 1], glow: [0xff5ac8, 1] }],
  },
  'wreck-yard': {
    name: 'Scrapper', data: wreckYard, rim: 0xffd27a, shade: 0x7c80bc,
    parts: { skin: [0x7c9a5c], cloth: [0x5c5a7a], leather: [0x7a4c30], steel: [0x8c8478, 0, 0.6], eye: [0xffa62e, 1], glow: [0xffe07a, 1] },
    kin: [{}, { skin: [0xb4805c], cloth: [0x3f6a6c], eye: [0x7dffb4, 1] }, { skin: [0x7c84ac], cloth: [0x8a4a34], eye: [0xff6a5a, 1] }],
  },
  'corona-forge': {
    name: 'Sunsmith', data: coronaForge, rim: 0xffe07a, shade: 0x9470bc,
    parts: { skin: [0xa85a34, 0, 0.2], gold: [0xe8b02c, 0, 0.9], leather: [0x4c3038], eye: [0xfff4b0, 1], flame: [0xff8a1e, 0.75], ember: [0xffd04a, 0.75] },
    kin: [{}, { skin: [0x6c4038, 0, 0.2], leather: [0x2c3c54], flame: [0xff5a2a, 0.75] }, { skin: [0xc88a54, 0, 0.2], gold: [0xd8d4c8, 0, 0.9], flame: [0xffb02a, 0.75], ember: [0xfff0a0, 0.75] }],
  },
};
export const KINDS = 3;

/** Which of a people a prisoner is: the same in the field and aboard. */
export const kindOf = (id) => [...String(id)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7) % KINDS;

const hsl = {};
/** The neon version of a comic colour: nearly black, with its own hue for the lit edges. */
function neon([colour, glow = 0]) {
  const c = new THREE.Color(colour);
  c.getHSL(hsl);
  const edge = new THREE.Color().setHSL(hsl.h, min(1, hsl.s * 1.35 + 0.12), max(hsl.l < 0.3 && !glow ? 0.4 : 0.56, hsl.l)).getHex();
  if (glow) return [0, glow < 1 ? colour : edge, 0, glow];
  return [new THREE.Color().setHSL(hsl.h, min(1, hsl.s * 1.3 + 0.15), 0.03 + hsl.l * 0.1).getHex(), edge, 0.8, 0, 0];
}

/** Builds one prisoner of `planet`'s people. `rig.paint()` puts the look on, after the horizon bend. */
export function buildCaptive(planet, kind = 0, look) {
  const id = CAPTIVES[planet] ? planet : 'pale-reach';
  const { data, parts, kin, rim, shade } = CAPTIVES[id];
  const comic = { ...parts, ...kin[kind % kin.length] };
  const night = Object.fromEntries(Object.entries(comic).map(([name, value]) => [name, neon(value)]));
  // The biggest soft part carries the veins of light.
  night[data.mats[0]][4] = night[data.mats[0]][3] ? 0 : 0.6;
  const paints = createPaint(data.mats, { comic: { rim, shade, ...comic }, neon: { rim, vein: rim, ...night } }, look);
  const joints = createJoints(FOLK[id], BIND);
  joints.model.scale.setScalar(1.1);
  const skeleton = joints.skeleton();
  const [body] = geometries(data);
  attach(joints.model, body, paints, skeleton);
  return {
    ...joints, id, body: FOLK[id], style: paints.style, paint: paints.apply,
    dispose() { skeleton.dispose(); paints.dispose(); },
  };
}

// ---- Movement. Every pose sets every joint, so they can follow one another in any order. ----

/** Moves a joint's rotation `k` of the way to (x, y, z). */
const toward = (joint, k, x, y = 0, z = 0) => {
  const r = joint.rotation;
  r.set(mix(r.x, x, k), mix(r.y, y, k), mix(r.z, z, k));
};

/** Bends the knees by `b` radians and drops the hips to match. `lift` leaves the ground. */
function squat(rig, b, lift = 0, spread = 0.07) {
  const { hips, thigh, shin } = rig.body;
  rig.hips.position.y = hips - (thigh + shin) * (1 - cos(b)) + lift;
  for (const { hip, knee, foot, side } of rig.legs) {
    hip.rotation.set(-b, 0, side * spread);
    knee.rotation.x = b * 2;
    foot.rotation.x = -b + min(0.6, lift * 1.6);
  }
}

/** What each people does with a moment to itself. `k` is how far into it they are, 0..1. */
const HABITS = {
  // A slow salute.
  'pale-reach'(rig, t, k) {
    toward(rig.arms[1].shoulder, k, -1.5, 0.5, 1.0); toward(rig.arms[1].elbow, k, -2.0);
    toward(rig.head, k, -0.12, 0, 0);
  },
  // Beats its chest, embers flying.
  'cinder-maw'(rig, t, k) {
    for (const { shoulder, elbow, side } of rig.arms) {
      const beat = max(0, sin(t * 9 + (side > 0 ? 0 : PI)));
      toward(shoulder, k, -0.75, side * -0.35, side * (0.75 + beat * 0.4)); toward(elbow, k, -1.9 + beat * 0.5);
    }
    toward(rig.torso, k, -0.15); toward(rig.head, k, -0.3);
  },
  // Opens its arms to catch the light.
  'glass-hollow'(rig, t, k) {
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, -0.3, 0, side * (1.9 + sin(t * 1.4) * 0.15)); toward(elbow, k, -0.35); }
    toward(rig.head, k, -0.45, sin(t * 0.8) * 0.3);
  },
  // Its head goes all the way round.
  'iron-works'(rig, t, k) {
    rig.head.rotation.y += smooth(k) * PI * 2;
    for (const { elbow } of rig.arms) toward(elbow, k, -1.5 + Math.round(sin(t * 6)) * 0.25);
  },
  // Sways, shaking spores from its cap.
  'verdant-deep'(rig, t, k) {
    toward(rig.torso, k, 0, 0, sin(t * 3.4) * 0.24); toward(rig.head, k, 0.05, 0, sin(t * 3.4 - 0.8) * 0.3);
    for (const { shoulder, side } of rig.arms) toward(shoulder, k, 0, 0, side * (0.9 + sin(t * 3.4 + side) * 0.3));
  },
  // Swims where it stands.
  'tidal-shelf'(rig, t, k) {
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, -1.2 + sin(t * 3) * 0.5, side * 0.5 * cos(t * 3), side * (0.6 + cos(t * 3) * 0.45)); toward(elbow, k, -0.5 - sin(t * 3) * 0.3); }
    toward(rig.torso, k, 0.1, sin(t * 3) * 0.2);
  },
  // Bows, palms together.
  'dune-sea'(rig, t, k) {
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, -0.85, side * -0.45, side * 0.12); toward(elbow, k, -1.45); }
    toward(rig.torso, k, 0.4 + sin(t * 1.6) * 0.14); toward(rig.head, k, 0.3);
  },
  // Stretches its wings and beats them.
  'storm-spire'(rig, t, k) {
    const beat = sin(t * 13);
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, 0, side * 0.2, side * (1.45 + beat * 0.7)); toward(elbow, k, -0.2 + beat * 0.2); }
    rig.hips.position.y += k * max(0, -beat) * 0.12;
    toward(rig.head, k, -0.15);
  },
  // Cleans its antennae.
  'brood-hollow'(rig, t, k) {
    const rub = sin(t * 11) * 0.12;
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, -1.7 + rub * side, side * -0.35, side * 0.25); toward(elbow, k, -1.7 - rub); }
    toward(rig.head, k, 0.3, 0, rub * 0.6); toward(rig.torso, k, 0.15);
  },
  // Dances to something only it can hear.
  'neon-circuit'(rig, t, k) {
    const beat = t * 6.5, sway = sin(beat / 2);
    toward(rig.hips, k, 0, sway * 0.25, sway * 0.12); toward(rig.torso, k, 0, -sway * 0.35, -sway * 0.16); toward(rig.head, k, abs(sin(beat)) * 0.2, sway * 0.3);
    for (const { shoulder, elbow, side } of rig.arms) { toward(shoulder, k, -0.7 - sin(beat / 2 + side) * 0.6, 0, side * 0.45); toward(elbow, k, -1.5 - sin(beat + side) * 0.3); }
  },
  // Scratches behind an ear, fast.
  'wreck-yard'(rig, t, k) {
    toward(rig.arms[1].shoulder, k, -1.0, 0.2, 1.9); toward(rig.arms[1].elbow, k, -2.0 + sin(t * 24) * 0.2);
    toward(rig.head, k, 0.1, 0, -0.35); toward(rig.torso, k, 0.1, 0, -0.12);
  },
  // Strokes its beard, then raises a fist to the sun.
  'corona-forge'(rig, t, k) {
    toward(rig.arms[1].shoulder, k, -1.0 + sin(t * 2.2) * 0.12, -0.45, 0.2); toward(rig.arms[1].elbow, k, -1.9 + sin(t * 2.2) * 0.2);
    toward(rig.arms[0].shoulder, k, 0, 0, -2.75); toward(rig.arms[0].elbow, k, -0.35 - abs(sin(t * 4)) * 0.2);
    toward(rig.head, k, -0.2);
  },
};

const BASES = {
  /** Locked up: shakes the bars, then reaches an arm out and waves for help. */
  caged(rig, t, m) {
    const cycle = t % 8, wave = window_(cycle, 4.2, 7.8);
    const rattle = sin(t * 26) * window_(cycle % 2, 0.3, 1.5, 0.3) * (1 - wave);
    squat(rig, 0.12 + abs(rattle) * 0.06, max(0, sin(t * 8)) * 0.14 * wave * m.bounce);
    rig.torso.rotation.set(0.16 * (1 - wave) + rattle * 0.07, sin(t * 0.9) * 0.15, 0);
    rig.head.rotation.set(-0.12, sin(t * 0.8) * 0.5 * (1 - wave), rattle * 0.06);
    for (const { shoulder, elbow, side } of rig.arms) {
      shoulder.rotation.set(-1.25 + rattle * 0.16, 0, side * 0.16);
      elbow.rotation.set(-0.55 - rattle * 0.25, 0, 0);
    }
    const { shoulder, elbow } = rig.arms[1];
    toward(shoulder, wave, -0.2, 0, 2.5 + sin(t * 11) * 0.35 * m.wide); toward(elbow, wave, -0.35);
  },
  /** Free, waiting to be picked up: leaps with both arms going. */
  free(rig, t, m) {
    const hop = sin(t * 8.5), up = max(0, hop);
    squat(rig, 0.1 + max(0, -hop) * 0.5, up * 0.5 * m.bounce, 0.07 + up * 0.18);
    rig.torso.rotation.set(-0.1 + max(0, -hop) * 0.25, 0, sin(t * 4.25) * 0.08);
    rig.head.rotation.set(-0.2, 0, sin(t * 4.25) * 0.1);
    for (const { shoulder, elbow, side } of rig.arms) {
      shoulder.rotation.set(-0.15, 0, side * (2.35 + sin(t * 17 + side) * 0.45 * m.wide));
      elbow.rotation.set(-0.3 - up * 0.3, 0, 0);
    }
  },
  /** Running behind the hero; `s.run` is 0 standing .. 1 at full speed. */
  follow(rig, t, m, s) {
    const run = s.run ?? 1, stride = s.stride ?? t * 11, breathe = sin(t * 2.4) * 0.02;
    squat(rig, mix(0.08, 0.2, run), run * abs(sin(stride)) * 0.13 * m.bounce);
    for (const { hip, knee, foot, side } of rig.legs) {
      const swing = sin(stride + (side > 0 ? 0 : PI)), fold = max(0, cos(stride + (side > 0 ? 0 : PI)));
      hip.rotation.x += (-swing * 0.85 - 0.1) * run; knee.rotation.x += fold * 1.25 * run; foot.rotation.x += (swing * 0.3) * run;
    }
    const twist = m.stiff ? 0.06 : 0.2;
    rig.torso.rotation.set(0.24 * run + breathe, sin(stride) * twist * run, 0);
    rig.head.rotation.set(-0.16 * run, sin(t * 0.7) * 0.35 * (1 - run), 0);
    for (const { shoulder, elbow, side } of rig.arms) {
      const swing = sin(stride + (side > 0 ? PI : 0));
      shoulder.rotation.set(-swing * 0.95 * run, 0, side * (0.2 + breathe));
      elbow.rotation.set(mix(-0.3, -1.35, run), 0, 0);
    }
  },
  /** At a console: types, looks along the screens, and now and then takes a moment for itself. */
  work(rig, t, m) {
    squat(rig, 0.05 + sin(t * 2.4) * 0.015);
    const look = sin(t * 0.55), reach = window_(t % 6.5, 4.4, 5.8);
    rig.torso.rotation.set(0.12 + reach * 0.12, look * 0.16, 0);
    rig.head.rotation.set(0.18 - reach * 0.3, look * 0.4, 0);
    for (const { shoulder, elbow, hand, side } of rig.arms) {
      const tap = max(0, sin(t * 10 + (side > 0 ? 0 : 1.9))) * (1 - reach);
      shoulder.rotation.set(-0.62 - tap * 0.05, side * -0.1, side * 0.13);
      elbow.rotation.set(-1.0 - tap * 0.12, 0, 0);
      hand.rotation.x = tap * 0.4;
    }
    const { shoulder, elbow } = rig.arms[0];
    toward(shoulder, reach, -1.75, -0.1, -0.15); toward(elbow, reach, -0.3);
  },
};

/**
 * Poses `rig`. `s`: `{mode: 'caged'|'free'|'follow'|'work', time, run, stride}`; `time` is each person's own clock.
 * `s.pose(rig, t, s)` replaces the mode with a pose from elsewhere (see station/pastimes.js).
 */
export function poseCaptive(rig, s) {
  const { manner } = rig.body, t = s.time * manner.tempo, mode = BASES[s.mode] ? s.mode : 'work';
  rig.hips.rotation.set(0, 0, 0);
  rig.hips.position.x = rig.hips.position.z = 0;
  for (const { hand, side } of rig.arms) hand.rotation.set(0, 0, 0 * side);
  if (s.pose) s.pose(rig, t, s);
  else BASES[mode](rig, t, manner, s);
  // A habit of its people: while working, waiting in the cell, or standing about.
  const cycle = t % 13;
  const own = s.habit ?? (s.pose || mode === 'free' ? 0 : mode === 'follow' ? window_(cycle, 5, 8.5) * max(0, 1 - (s.run ?? 1) * 3) : window_(cycle, 8.6, 12.4));
  if (own > 0) HABITS[rig.id](rig, t, own);
  // Ears, feelers and tails trail behind whatever the body does.
  const beat = mode === 'work' ? 0.35 : 1, pace = mode === 'follow' ? s.stride ?? t * 11 : t * 8.5;
  rig.ears.forEach((ear, i) => {
    const side = i ? 1 : -1, twitch = max(0, sin(t * 0.9 + i * 2.2)) ** 14 * sin(t * 30) * 0.25;
    ear.rotation.set(sin(pace - 1.1) * 0.16 * beat, 0, side * (sin(pace - 0.9 + i * 0.4) * 0.2 * beat + sin(t * 1.3) * 0.05) + twitch);
  });
  rig.tail.rotation.set(sin(pace - 1.4) * 0.14 * beat, sin(t * 2.6) * 0.34, 0);
}

/** For the model viewer. */
export const POSES = { idle: { mode: 'work', time: 1.2, habit: 0 }, caged: { mode: 'caged', time: 1, habit: 0 }, wave: { mode: 'caged', time: 6, habit: 0 }, free: { mode: 'free', time: 0.2 }, run: { mode: 'follow', run: 1, stride: 1.1 }, habit: { mode: 'work', time: 2.1, habit: 1 } };
