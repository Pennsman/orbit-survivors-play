// The refugees' pastimes, drawn: how each one is posed and the things it is done with. refugeeLife.js decides who does what.
import * as THREE from 'three';
import { createKit, scaleHex } from './interiorKit.js?v=65cfb4c';

const { PI, sin, cos, abs, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => max(0, min(1, t));
const smooth = (t) => { const u = clamp01(t); return u * u * (3 - 2 * u); };

const arm = ({ shoulder, elbow }, x, y, z, bend) => { shoulder.rotation.set(x, y, z); elbow.rotation.set(bend, 0, 0); };

/** Standing with the knees bent by `b`, `lift` off the ground. */
function stand(rig, b = 0.05, lift = 0) {
  const { hips, thigh, shin } = rig.body;
  rig.hips.position.y = hips - (thigh + shin) * (1 - cos(b)) + lift;
  for (const { hip, knee, foot, side } of rig.legs) { hip.rotation.set(-b, 0, side * 0.07); knee.rotation.x = b * 2; foot.rotation.x = -b; }
}

/** Down on one knee. */
function kneel(rig) {
  const { thigh } = rig.body;
  rig.hips.position.y = thigh + 0.1;
  const [front, back] = rig.legs;
  front.hip.rotation.set(-1.5, 0, -0.18); front.knee.rotation.x = 1.5; front.foot.rotation.x = 0;
  back.hip.rotation.set(0.12, 0, 0.1); back.knee.rotation.x = 1.5; back.foot.rotation.x = 0.5;
}

/** What each people does that no one else would. `n` is 0..1, easing in and out. */
const OWN = {
  // Leaps as if still on the moon, beside a planted flag.
  'pale-reach'(rig, t) {
    const u = (t * 0.42) % 1, up = u < 0.7 ? 4 * (u / 0.7) * (1 - u / 0.7) : 0, land = u > 0.7 ? sin(((u - 0.7) / 0.3) * PI) : 0;
    stand(rig, 0.1 + land * 0.5 + up * 0.35, up * 1.15);
    rig.torso.rotation.set(0.1 + land * 0.3, 0, sin(t) * 0.06); rig.head.rotation.set(-0.15, 0, 0);
    for (const a of rig.arms) arm(a, -0.3 - land * 0.4, 0, a.side * (0.4 + up * 1.2), -0.4);
  },
  // Juggles hot coals.
  'cinder-maw'(rig, t) {
    stand(rig, 0.14 + abs(sin(t * 4.2)) * 0.05);
    rig.torso.rotation.set(-0.05, 0, sin(t * 4.2) * 0.04); rig.head.rotation.set(-0.35, sin(t * 4.2) * 0.12, 0);
    for (const a of rig.arms) arm(a, -0.5, 0, a.side * 0.2, -1.05 - max(0, sin(t * 4.2 + (a.side > 0 ? 0 : PI))) * 0.45);
  },
  // Plays chimes of floating crystal.
  'glass-hollow'(rig, t) {
    stand(rig, 0.05); rig.hips.rotation.y = sin(t * 0.9) * 0.2;
    rig.torso.rotation.set(0.05, sin(t * 0.9) * 0.3, 0); rig.head.rotation.set(-0.05, sin(t * 0.9) * 0.3, sin(t * 1.8) * 0.1);
    for (const a of rig.arms) { const tap = max(0, sin(t * 3.6 + (a.side > 0 ? 0 : PI))); arm(a, -1.25 - tap * 0.3, 0, a.side * (0.5 - tap * 0.2), -0.6 + tap * 0.35); }
  },
  // Plugs in to recharge.
  'iron-works'(rig, t) {
    const buzz = sin(t * 34) * 0.03 * (sin(t * 2.3) > 0 ? 1 : 0.2);
    stand(rig, 0.08); rig.torso.rotation.set(buzz, 0, buzz); rig.head.rotation.set(-0.1, smooth((t % 5) - 3) * PI * 2, buzz * 2);
    arm(rig.arms[0], buzz, 0, -0.25, -0.2); arm(rig.arms[1], -1.15, 0, 0.75 + buzz, -0.25);
  },
  // Waters a sprout.
  'verdant-deep'(rig, t) {
    stand(rig, 0.16); rig.torso.rotation.set(0.28, 0, sin(t * 1.3) * 0.05); rig.head.rotation.set(0.25, 0, sin(t * 1.3) * 0.12);
    arm(rig.arms[0], -0.2, 0, -0.3, -0.7); arm(rig.arms[1], -1.05 + sin(t * 1.3) * 0.1, -0.2, 0.1, -0.35);
  },
  // Blows bubbles.
  'tidal-shelf'(rig, t) {
    const puff = max(0, sin(t * 1.9)); stand(rig, 0.06);
    rig.torso.rotation.set(-0.12 + puff * 0.22, sin(t * 0.6) * 0.3, 0); rig.head.rotation.set(-0.35 + puff * 0.3, 0, 0);
    arm(rig.arms[0], 0, 0, -0.35, -0.5); arm(rig.arms[1], -1.05, -0.35, 0.1, -1.55);
  },
  // Meditates, risen off its mat, palms together.
  'dune-sea'(rig, t, n) {
    stand(rig, 0.12 + n * 0.2, n * (0.55 + sin(t * 1.4) * 0.1));
    for (const { foot } of rig.legs) foot.rotation.x = 0.7 * n; // toes hang
    rig.hips.rotation.y = sin(t * 0.35) * 0.5 * n; rig.torso.rotation.set(0.05, 0, 0); rig.head.rotation.set(0.3 * n, 0, 0);
    for (const a of rig.arms) arm(a, -0.95 * n, a.side * -0.45 * n, a.side * 0.12, -1.45 * n);
  },
  // Beats its wings until it hangs in the air.
  'storm-spire'(rig, t, n) {
    const beat = sin(t * 12); stand(rig, 0.1 + n * 0.25, n * (0.75 + sin(t * 1.7) * 0.18 - beat * 0.06));
    rig.torso.rotation.set(0.12, sin(t * 0.7) * 0.4, 0); rig.head.rotation.set(-0.1, sin(t * 0.7) * 0.3, 0);
    for (const a of rig.arms) arm(a, 0, a.side * 0.2, a.side * (1.4 + beat * 0.75), -0.2 + beat * 0.2);
  },
  // Rocks an egg and hums to it.
  'brood-hollow'(rig, t) {
    kneel(rig); rig.torso.rotation.set(0.32, 0, sin(t * 2) * 0.12); rig.head.rotation.set(0.2, 0, sin(t * 2) * 0.2);
    for (const a of rig.arms) arm(a, -1.05 + sin(t * 2) * 0.08 * a.side, 0, a.side * 0.28, -0.35);
  },
  // Dances on a floor of light.
  'neon-circuit'(rig, t) {
    const b = t * 7.5, sway = sin(b / 2), pump = abs(sin(b));
    stand(rig, 0.12 + pump * 0.18); rig.hips.rotation.set(0, sway * 0.4, sway * 0.14); rig.torso.rotation.set(0.05, -sway * 0.6, -sway * 0.2);
    rig.head.rotation.set(pump * 0.22, sway * 0.5, 0);
    rig.legs.forEach(({ hip, knee, side }) => { const kick = max(0, sway * side); hip.rotation.x -= kick * 0.5; knee.rotation.x += kick * 0.7; });
    const point = sin(b / 8) > 0 ? 1 : 0;
    rig.arms.forEach((a, i) => arm(a, i === point ? 0 : -0.9, 0, a.side * (i === point ? 2.5 + sway * 0.25 : 0.4), i === point ? -0.15 : -1.5 - pump * 0.3));
  },
  // Built a little machine out of scrap, and claps as it hops.
  'wreck-yard'(rig, t) {
    const clap = abs(sin(t * 5)); stand(rig, 0.3 + clap * 0.12); rig.torso.rotation.set(0.25, 0, 0); rig.head.rotation.set(0.1, 0, sin(t * 5) * 0.12);
    for (const a of rig.arms) arm(a, -0.95, 0, a.side * (-0.12 + clap * 0.42), -0.85);
  },
  // Hammers a glowing blade.
  'corona-forge'(rig, t) {
    const u = (t * 1.15) % 1, up = u < 0.7 ? smooth(u / 0.7) : 1 - smooth((u - 0.7) / 0.12);
    stand(rig, 0.16); rig.torso.rotation.set(0.32 - up * 0.32, 0.12, 0); rig.head.rotation.set(0.2, 0, 0);
    arm(rig.arms[0], -0.85, 0, -0.1, -0.5); arm(rig.arms[1], mix(-0.85, -2.5, up), 0, 0.12, mix(-0.3, -0.9, up));
  },
};

/** `s`: `{clock, until, speaking}`. `t` is each person's own time. */
export const POSES = {
  talk(rig, t, s) {
    stand(rig, 0.05 + sin(t * 2.4) * 0.015);
    const g = sin(t * 3.1), h = sin(t * 2.3 + 1);
    if (s.speaking) {
      rig.torso.rotation.set(0.08, g * 0.1, 0); rig.head.rotation.set(sin(t * 6.2) * 0.07, h * 0.12, g * 0.08);
      arm(rig.arms[0], -0.55 - max(0, g) * 0.5, 0, -0.3 - max(0, h) * 0.35, -1.15 + g * 0.3); arm(rig.arms[1], -0.55 - max(0, -g) * 0.5, 0, 0.3 + max(0, -h) * 0.35, -1.15 - h * 0.3);
    } else {
      rig.torso.rotation.set(0, 0, 0.03); rig.head.rotation.set(max(0, sin(t * 4.5)) * 0.2 * (sin(t * 0.8) > 0 ? 1 : 0.1), 0, 0.1);
      arm(rig.arms[0], 0, 0, -0.18, -0.3); arm(rig.arms[1], -0.1, 0.5, 0.55, -1.5);
    }
  },
  greet(rig, t, s) {
    const n = smooth(s.clock / 0.3) * smooth((2.4 - s.clock) / 0.4);
    stand(rig, 0.05); rig.torso.rotation.set(0, 0, -0.05 * n); rig.head.rotation.set(-0.12 * n, 0, 0.1 * n);
    arm(rig.arms[0], 0, 0, -0.18, -0.3); arm(rig.arms[1], -0.2 * n, 0, mix(0.2, 2.45 + sin(t * 11) * 0.3, n), -0.35);
  },
  stretch(rig, t, s) {
    const u = (s.clock % 6) / 6, down = smooth((u - 0.5) / 0.12) * smooth((0.95 - u) / 0.12), lean = sin(u * PI * 4) * (1 - down);
    stand(rig, 0.05); rig.torso.rotation.set(down * 1.35, 0, lean * 0.3 * (u < 0.5 ? 1 : 0)); rig.hips.rotation.x = down * 0.35; rig.head.rotation.set(down * 0.4 - (1 - down) * 0.15, 0, 0);
    for (const { hip } of rig.legs) hip.rotation.x -= down * 0.35;
    for (const a of rig.arms) arm(a, mix(-0.1, -1.7, down), 0, a.side * mix(2.85, 0.1, down), -0.1);
  },
  pushups(rig, t, s) {
    const { hips, thigh, shin, shoulderY, upper, fore } = rig.body, legs = thigh + shin, back = shoulderY + 0.08;
    const n = smooth(s.clock / 0.9) * smooth((s.until - s.clock) / 0.9), rest = smooth(((s.clock % 7) - 5.8) / 0.4) * 0.6;
    const bend = mix(0.12, 1.12, (0.5 - 0.5 * cos(t * 3.6)) * (1 - rest));
    const reach = (upper + fore) * cos(bend) + 0.06, low = Math.asin(min(0.9, max(0.05, (reach - 0.1) / (legs + back))));
    const pitch = (PI / 2 - low) * n;
    rig.hips.rotation.x = pitch; rig.hips.position.set(0, mix(hips, 0.12 + legs * sin(low), n), -0.25 * n);
    for (const { hip, knee, foot, side } of rig.legs) { hip.rotation.set(0, 0, side * 0.08); knee.rotation.x = 0; foot.rotation.x = -0.5 * n; }
    rig.torso.rotation.set(0, 0, 0); rig.head.rotation.set(-0.5 * n, 0, 0);
    for (const a of rig.arms) arm(a, -pitch + bend * n, 0, a.side * 0.22, -2 * bend * n);
  },
  fix(rig, t) {
    kneel(rig); const crank = sin(t * 5.5);
    rig.torso.rotation.set(0.3, 0.1, 0); rig.head.rotation.set(0.05, sin(t * 0.7) * 0.2, 0.12);
    arm(rig.arms[0], -1.2, 0, -0.1, -0.35); arm(rig.arms[1], -1.15 + crank * 0.18, 0, 0.1 + crank * 0.12, -0.55 - crank * 0.2);
    rig.arms[1].hand.rotation.set(0, 0, crank * 0.6);
  },
  paint(rig, t, s) {
    const shake = (s.clock % 5) > 4.2 ? 1 : 0, k = clamp01(s.clock / (s.until - 1.5));
    stand(rig, 0.05 + abs(sin(t * 1.4)) * 0.1); rig.hips.position.x = mix(-0.35, 0.35, k); // works along the wall
    rig.torso.rotation.set(0, sin(t * 2.1) * 0.12, 0); rig.head.rotation.set(-0.05 + sin(t * 2.8) * 0.1, 0, 0);
    arm(rig.arms[0], 0, 0, -0.4, -1.2);
    arm(rig.arms[1], shake ? -0.9 : -1.45 - sin(t * 2.8) * 0.4, shake ? 0 : -0.2 + sin(t * 2.1) * 0.25, 0.12, shake ? -1.3 + sin(t * 40) * 0.25 : -0.2);
  },
  mop(rig, t) {
    const push = sin(t * 2.6);
    stand(rig, 0.16 + push * 0.04); rig.torso.rotation.set(0.28 + push * 0.1, push * 0.22, 0); rig.head.rotation.set(0.22, -push * 0.1, 0);
    arm(rig.arms[0], -0.75 - push * 0.3, -0.2, 0.1, -0.7); arm(rig.arms[1], -1.1 - push * 0.25, 0.15, -0.12, -0.75);
  },
  nap(rig, t, s) {
    const n = smooth(s.clock / 0.9) * smooth((s.until - s.clock) / 0.7), breath = sin(t * 1.3);
    const { hips, thigh, shin } = rig.body;
    rig.hips.position.y = mix(hips, 0.2, n);
    // Knees up, feet flat on the floor.
    const raise = 2.15 * n, shinDown = Math.acos(clamp01((0.12 + thigh * 0.55) / shin));
    rig.legs.forEach(({ hip, knee, foot, side }) => { hip.rotation.set(-raise, 0, side * 0.12); knee.rotation.x = (raise + shinDown) * n; foot.rotation.x = -shinDown * n; });
    rig.torso.rotation.set(-0.12 * n + breath * 0.025, 0, 0.05); rig.head.rotation.set(0.42 * n + breath * 0.04, 0, 0.26 * n);
    for (const a of rig.arms) arm(a, -0.75 * n, 0, a.side * 0.12, -0.75 * n);
  },
  own(rig, t, s) { OWN[rig.id](rig, t, smooth(s.clock / 0.8) * smooth((s.until - s.clock) / 0.8)); },
};

// ---- The things they use. Each builds into the person's own frame (feet at the origin, facing +z), in model units. ----

/** Little lights that fly about: `[meshes]` sharing one shape. */
function bits(p, n, colour, size = 0.05) {
  const kit = createKit({ cull: false });
  kit.octa('glow', colour, size, 0, 0, 0);
  const geometry = kit.geometry('glow');
  p.own.push(geometry);
  return Array.from({ length: n }, () => { const mesh = new THREE.Mesh(geometry, p.materials.glow); p.group.add(mesh); return mesh; });
}
/** A piece that moves on its own; `into` is the person (default) or a hand. */
function piece(p, draw, into = p.group) {
  const kit = createKit({ cull: false }), group = new THREE.Group();
  draw(kit);
  for (const mesh of kit.build(group, p.materials)) p.own.push(mesh.geometry);
  into.add(group);
  if (into !== p.group) p.loose.push(group);
  return group;
}
/** Sparks thrown from (x, y, z) at each strike; `u` 0..1 since the last one. */
const fly = (sparks, u, x, y, z) => sparks.forEach((m, i) => {
  const a = i * 2.4, v = 0.35 + (i % 3) * 0.16;
  m.visible = u < 0.6; m.position.set(x + cos(a) * v * u * 1.6, y + (0.9 + (i % 2) * 0.4) * u - 2.4 * u * u, z + sin(a) * v * u * 1.6); m.scale.setScalar(max(0.05, 1 - u * 1.5));
});
const wrench = (k) => { k.box('solid', 0xb8c0d4, 0.05, 0.3, 0.05, 0, -0.18, 0); k.box('solid', 0xd8deec, 0.14, 0.08, 0.06, 0, -0.35, 0); k.box('solid', 0xc8402e, 0.06, 0.12, 0.06, 0, -0.06, 0); };

const OWN_THINGS = {
  'pale-reach'(p) {
    piece(p, (k) => { k.cyl('solid', 0xe6ecfa, 0.025, 0.025, 1.7, 5, 0.85, 0.85, 0); k.cyl('solid', 0x434e78, 0.16, 0.2, 0.08, 8, 0.85, 0.04, 0); });
    const cloth = piece(p, (k) => { k.box('solid', 0xe0641c, 0.62, 0.4, 0.025, 0.32, 0, 0); k.box('solid', 0xffffff, 0.62, 0.1, 0.03, 0.32, 0, 0); });
    cloth.position.set(0.87, 1.45, 0);
    return (t) => { cloth.rotation.y = sin(t * 2.2) * 0.25; };
  },
  'cinder-maw'(p) {
    const balls = bits(p, 3, 0xffe27a, 0.12);
    return (t) => balls.forEach((m, i) => { const u = (t * 0.67 + i / 3) % 1, way = Math.floor(t * 0.67 + i / 3) % 2 ? 1 : -1; m.position.set(way * mix(-0.5, 0.5, u), 1.05 + 4 * u * (1 - u) * 1.35, 0.55); m.rotation.set(t * 5, t * 3, 0); });
  },
  'glass-hollow'(p) {
    const colours = [0xff9cf0, 0xc89cf4, 0x8fd0ee, 0x8affea, 0xfff0b0];
    const chimes = colours.map((c) => piece(p, (k) => k.octa('holo', scaleHex(c, 0.16), 0.13, 0, 0, 0, 2.1)));
    return (t) => chimes.forEach((m, i) => { const a = (i - 2) * 0.42, hit = max(0, sin(t * 3.6 + i * 1.9)) ** 6; m.position.set(sin(a) * 0.95, 1.35 + sin(t * 1.5 + i) * 0.06, cos(a) * 0.95); m.scale.setScalar(0.8 + hit * 0.7); m.rotation.y = t + i; });
  },
  'iron-works'(p) {
    piece(p, (k) => {
      k.box('solid', 0x434e78, 0.42, 0.9, 0.36, 1.0, 0.45, 0.1); k.box('solid', 0xc8a02a, 0.44, 0.12, 0.38, 1.0, 0.86, 0.1); k.box('glow', 0x7dffe0, 0.22, 0.3, 0.02, 1.0, 0.5, 0.29);
      for (let i = 0; i < 5; i++) k.ball('solid', 0x1c1c28, 0.06, 0.92 - i * 0.05, 1.0 + sin((i / 4) * PI) * 0.12 + i * 0.05, 0.15, 1, 1, 1, 5);
    });
    const sparks = bits(p, 5, 0x7dffe0, 0.045);
    return (t) => fly(sparks, (t * 1.6) % 1, 0.72, 1.25, 0.25);
  },
  'verdant-deep'(p) {
    piece(p, (k) => { k.cyl('solid', 0x8a5a3c, 0.2, 0.15, 0.24, 8, 0, 0.12, 0.85); k.cyl('solid', 0x2a1c18, 0.17, 0.17, 0.02, 8, 0, 0.24, 0.85); });
    const sprout = piece(p, (k) => { k.cyl('solid', 0x4c9a3a, 0.02, 0.035, 0.5, 5, 0, 0.25, 0); for (const [y, a] of [[0.2, 0], [0.32, 2.2], [0.42, 4.2]]) k.ball('solid', 0x6fd050, 0.09, cos(a) * 0.1, y, sin(a) * 0.1, 1.2, 0.35, 1.2, 6); k.octa('glow', 0x9dffb4, 0.08, 0, 0.55, 0); });
    sprout.position.set(0, 0.24, 0.85);
    piece(p, (k) => { k.cyl('solid', 0x5a8ad0, 0.09, 0.11, 0.2, 8, 0, -0.14, 0.02); k.cyl('solid', 0x5a8ad0, 0.02, 0.03, 0.24, 5, 0, -0.26, 0.04); }, p.rig.arms[1].hand);
    const drops = bits(p, 5, 0x8fe4ff, 0.03);
    return (t, k) => { sprout.scale.setScalar(0.25 + smooth(k * 1.2) * 0.95); sprout.rotation.z = sin(t * 1.6) * 0.08; drops.forEach((m, i) => { const u = (t * 1.4 + i / 5) % 1; m.position.set(0.04 * sin(i * 3), 0.78 - u * 0.5, 0.78 + 0.06 * cos(i * 2)); }); };
  },
  'tidal-shelf'(p) {
    piece(p, (k) => { k.cyl('solid', 0xffb27a, 0.015, 0.015, 0.2, 5, 0, -0.14, 0); k.add('glow', new THREE.TorusGeometry(0.06, 0.012, 4, 10), 0x8afff0, 0, -0.28, 0); }, p.rig.arms[1].hand);
    const bubbles = [0, 1, 2, 3, 4, 5].map((i) => piece(p, (k) => { k.ball('holo', i % 2 ? 0x12303a : 0x241a3c, 0.13, 0, 0, 0, 1, 1, 1, 9); k.ball('glow', 0xffffff, 0.02, 0.05, 0.07, 0.08, 1, 1, 1, 4); }));
    return (t) => bubbles.forEach((m, i) => { const u = (t * 0.28 + i / 6) % 1; m.position.set(sin(u * 5 + i * 2) * 0.3 * u, 1.25 + u * 1.7, 0.45 + u * 0.7); m.scale.setScalar(max(0.01, min(1, u * 7) * (u > 0.95 ? 0 : 0.6 + (i % 3) * 0.35))); });
  },
  'dune-sea'(p) {
    piece(p, (k) => { k.disc('solid', 0xa82c38, 0.62, 16, 0, 0.03, 0); k.ring('solid', 0xe0b050, 0.5, 0.56, 20, 0, 0.035, 0); });
    const sand = bits(p, 9, 0xe8c078, 0.04);
    return (t, k) => sand.forEach((m, i) => { const a = t * 1.5 + (i / 9) * PI * 2; m.position.set(cos(a) * 0.75, 0.15 + (i % 3) * 0.22 + sin(t * 2 + i) * 0.08, sin(a) * 0.75); m.scale.setScalar(min(1, k * 8)); });
  },
  'storm-spire'(p) {
    const orbs = bits(p, 6, 0x9ce4ff, 0.06);
    piece(p, (k) => { k.ring('holo', 0x2a4a7a, 0.45, 0.75, 20, 0, 0.04, 0); k.ring('holo', 0x4a8ad0, 0.7, 0.75, 20, 0, 0.045, 0); });
    return (t) => orbs.forEach((m, i) => { const a = -t * 2.2 + (i / 6) * PI * 2; m.position.set(cos(a) * 0.6, 0.12 + abs(sin(t * 3 + i * 1.7)) * 0.35, sin(a) * 0.6); m.visible = sin(t * 19 + i * 4) > -0.6; });
  },
  'brood-hollow'(p) {
    const egg = piece(p, (k) => { k.ball('solid', 0xc8a8d8, 0.27, 0, 0.32, 0, 1, 1.3, 1, 10); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.ball('glow', 0xd4ff6a, 0.045, cos(a) * 0.235, 0.22 + (i % 3) * 0.13, sin(a) * 0.235, 1, 1, 1, 5); } });
    piece(p, (k) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; k.box('solid', 0x9a8a4a, 0.3, 0.09, 0.1, cos(a) * 0.3, 0.05, 0.72 + sin(a) * 0.3, -a + PI / 2, 0, 0.2); } });
    egg.position.set(0, 0, 0.72);
    return (t) => { egg.rotation.z = sin(t * 2) * 0.13 + (sin(t * 0.7) > 0.8 ? sin(t * 26) * 0.05 : 0); };
  },
  'neon-circuit'(p) {
    const tiles = [0xff3f9e, 0x3cf4ff, 0x7cf03c, 0xffe14a].map((c, i) => { const m = piece(p, (k) => k.quad('glow', scaleHex(c, 0.6), 0.72, 0.72, 0, 0, 0)); m.position.set(i % 2 ? 0.38 : -0.38, 0.04, i < 2 ? -0.38 : 0.38); return m; });
    const bars = [0, 1, 2, 3, 4].map((i) => { const m = piece(p, (k) => k.box('holo', scaleHex([0xff3f9e, 0xc85aff, 0x3cf4ff, 0x7cf03c, 0xffe14a][i], 0.25), 0.14, 1, 0.04, 0, 0.5, 0)); m.position.set((i - 2) * 0.24, 0.05, -0.85); return m; });
    return (t) => { const beat = Math.floor((t * 7.5) / PI); tiles.forEach((m, i) => { m.visible = (beat + i) % 4 !== 0; }); bars.forEach((m, i) => { m.scale.y = 0.25 + abs(sin(t * 7.5 + i * 1.3) * cos(t * 3.1 + i)) * 1.1; }); };
  },
  'wreck-yard'(p) {
    const bot = piece(p, (k) => {
      k.box('solid', 0x8c8478, 0.3, 0.24, 0.26, 0, 0.3, 0); k.box('solid', 0x7a4c30, 0.22, 0.14, 0.2, 0, 0.5, 0); k.box('glow', 0xffe07a, 0.05, 0.05, 0.02, -0.05, 0.51, 0.11); k.box('glow', 0xffe07a, 0.05, 0.05, 0.02, 0.05, 0.51, 0.11);
      for (const x of [-0.09, 0.09]) k.box('solid', 0x434e78, 0.06, 0.2, 0.08, x, 0.1, 0); k.cyl('solid', 0xb8c0d4, 0.01, 0.01, 0.16, 4, 0.05, 0.64, 0); k.octa('glow', 0xff5a3a, 0.04, 0.05, 0.74, 0);
    });
    return (t) => { const hop = abs(sin(t * 5)); bot.position.set(sin(t * 0.8) * 0.3, hop * 0.28, 0.9 + cos(t * 0.8) * 0.12); bot.rotation.set(0, sin(t * 0.8) * 0.8 + PI, sin(t * 5) * 0.12); };
  },
  'corona-forge'(p) {
    piece(p, (k) => { k.box('solid', 0x2a2e42, 0.36, 0.4, 0.3, 0, 0.2, 0.72); k.box('solid', 0x59658f, 0.62, 0.16, 0.34, 0, 0.48, 0.72); k.cone('solid', 0x59658f, 0.12, 0.3, 6, -0.44, 0.5, 0.72, 0, 0, PI / 2); k.box('glow', 0xffa03a, 0.7, 0.035, 0.1, 0.12, 0.58, 0.72); k.box('glow', 0xfff0a0, 0.3, 0.04, 0.06, 0.05, 0.585, 0.72); });
    piece(p, (k) => { k.cyl('solid', 0x7a4c30, 0.025, 0.025, 0.36, 5, 0, -0.12, 0.08, PI / 2 - 0.3); k.box('solid', 0xb8c0d4, 0.13, 0.22, 0.13, 0, -0.17, 0.26); }, p.rig.arms[1].hand);
    const sparks = bits(p, 7, 0xffd04a, 0.045);
    return (t) => fly(sparks, ((t * 1.15 + 0.2) % 1) * 1.1, 0.08, 0.62, 0.72);
  },
};

const THINGS = {
  fix(p) {
    piece(p, wrench, p.rig.arms[1].hand);
    // An open panel, its light flickering.
    piece(p, (k) => { k.box('solid', 0x7683b0, 0.34, 0.14, 0.2, -0.75, 0.07, 0.35); k.box('solid', 0xc8402e, 0.36, 0.05, 0.22, -0.75, 0.16, 0.35); k.box('solid', 0x232a44, 0.2, 0.03, 0.03, -0.75, 0.23, 0.35); });
    const sparks = bits(p, 6, 0xffe9a0, 0.05);
    return (t) => fly(sparks, ((t * 0.875) % 1) * 1.3, 0.15, 0.62, 0.62);
  },
  paint(p, colour) {
    piece(p, (k) => { k.cyl('solid', 0xdfe6ff, 0.05, 0.05, 0.17, 8, 0, -0.1, 0.05, 0.5); k.cyl('glow', colour, 0.052, 0.052, 0.07, 8, 0, -0.1, 0.05, 0.5); k.cyl('solid', 0x232a44, 0.02, 0.03, 0.05, 6, 0, -0.01, 0.1, 0.5); }, p.rig.arms[1].hand);
    piece(p, (k) => { for (const [x, c] of [[-0.62, 0xffe14a], [-0.78, 0x3cf4ff], [-0.7, 0xff4fa0]]) { k.cyl('solid', 0xdfe6ff, 0.055, 0.055, 0.18, 8, x, 0.09, x === -0.7 ? 0.3 : 0.12); k.cyl('glow', c, 0.057, 0.057, 0.06, 8, x, 0.1, x === -0.7 ? 0.3 : 0.12); } });
    return null;
  },
  mop(p) {
    const mop = piece(p, (k) => { k.cyl('solid', 0xc8a070, 0.022, 0.022, 1.35, 5, 0, 0.72, 0); k.box('solid', 0x59658f, 0.36, 0.05, 0.1, 0, 0.07, 0); for (let i = 0; i < 6; i++) k.box('solid', i % 2 ? 0xe6ecfa : 0xb9cce2, 0.06, 0.07, 0.24, -0.15 + i * 0.06, 0.035, 0); });
    piece(p, (k) => { k.cyl('solid', 0x3c7ac0, 0.19, 0.15, 0.28, 9, -0.75, 0.14, -0.1); k.cyl('solid', 0x9ae0ff, 0.17, 0.17, 0.02, 9, -0.75, 0.27, -0.1); });
    const wet = piece(p, (k) => { k.disc('holo', 0x1c2c40, 0.95, 20, 0, 0.04, 0); k.disc('holo', 0x24384e, 0.6, 16, 0.15, 0.045, 0.05); });
    wet.position.z = 0.75;
    return (t, k) => { const push = sin(t * 2.6); mop.position.set(push * 0.14, 0, 0.72 + push * 0.22); mop.rotation.set(-0.42 - push * 0.08, 0, -push * 0.1); wet.scale.setScalar(0.3 + smooth(k * 1.5) * 0.7); };
  },
  own(p) { return OWN_THINGS[p.rig.id](p); },
};

/** Puts the things for `name` in the person's hands and at their feet: `{update(t, k), dispose()}`, or null when it needs none. */
export function takeThings(name, rig, materials, colour = 0xff4fa0) {
  if (!THINGS[name]) return null;
  const p = { rig, materials, group: new THREE.Group(), own: [], loose: [] };
  rig.model.add(p.group);
  const move = THINGS[name](p, colour);
  return {
    update(t, k) { move?.(t, k); },
    dispose() {
      p.group.removeFromParent();
      for (const g of p.loose) g.removeFromParent();
      for (const g of p.own) g.dispose();
    },
  };
}

/** Speech bubbles: `at(i, x, y, z, clock)` shows one over a speaker this frame. */
export function createBubbles(scene) {
  const draw = {
    dots(g) { for (const x of [20, 32, 44]) { g.beginPath(); g.arc(x, 28, 4.5, 0, PI * 2); g.fill(); } },
    heart(g) { g.fillStyle = '#ff4a6a'; g.beginPath(); g.moveTo(32, 42); g.bezierCurveTo(8, 26, 20, 10, 32, 21); g.bezierCurveTo(44, 10, 56, 26, 32, 42); g.fill(); },
    star(g) { g.fillStyle = '#f0a000'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, r = i % 2 ? 6 : 14; g.lineTo(32 + cos(a) * r, 28 + sin(a) * r); } g.fill(); },
    note(g) { g.lineWidth = 4; g.strokeStyle = '#6a3cd0'; g.fillStyle = '#6a3cd0'; g.beginPath(); g.moveTo(27, 36); g.lineTo(27, 16); g.lineTo(42, 13); g.lineTo(42, 32); g.stroke(); for (const [x, y] of [[23, 37], [38, 34]]) { g.beginPath(); g.arc(x, y, 5, 0, PI * 2); g.fill(); } },
    wow(g) { g.font = '900 32px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 29); },
    ha(g) { g.font = '900 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a8a5a'; g.fillText('HA', 32, 29); },
  };
  const materials = Object.values(draw).map((fn) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = canvas.getContext('2d');
    g.fillStyle = '#f4f7ff'; g.strokeStyle = '#1a2038'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(4, 6, 56, 44, 14); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(24, 48); g.lineTo(28, 61); g.lineTo(38, 48); g.fill(); g.stroke(); g.fillRect(25, 44, 12, 6);
    g.fillStyle = '#1a2038'; fn(g);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false });
  });
  const sprites = [];
  let used = 0;
  return {
    start() { used = 0; },
    at(i, x, y, z, clock) {
      const sprite = sprites[used] ?? (sprites[used] = scene.add(new THREE.Sprite(materials[0])).children.at(-1));
      used++;
      const turn = Math.floor(clock / 1.3), u = (clock % 1.3) / 1.3;
      sprite.material = materials[(turn * 7 + i * 3) % materials.length];
      sprite.visible = true;
      sprite.position.set(x, y + smooth(u * 5) * 0.12, z);
      sprite.scale.setScalar(0.85 * smooth(u * 7) * smooth((1 - u) * 9) + 0.001);
    },
    end() { for (let i = used; i < sprites.length; i++) sprites[i].visible = false; },
  };
}
