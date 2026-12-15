// Corona Forge's slag crawlers, ember sprites, hammer golems and the Forge Colossus. Painted models
// (combat/painted.js).
import { createPainter, sway } from '../../combat/painted.js?v=f47e5cd';
import { MOTH } from './level.js?v=f47e5cd';

const IRON = 0x3a4660;
const STEEL = 0x8a9ab8;
const SOOT = 0x17141c;
const EMBER = 0xd8501a;
const HOT = 0xff8a1a;
const WHITEHOT = 0xfff0b0;
const GOLD = 0xc89a32;

/** A slag crawler: a heavy lump of cooling metal under iron plates, a molten seam down its back, stubby legs. */
export function crawler() {
  const k = createPainter();
  k.ball([0, 0.54, 0.12], [0.62, 0.4, 0.74], EMBER, undefined, 2);
  k.ball([0, 0.34, 0.1], [0.54, 0.22, 0.66], HOT, { glow: 0.8 });
  k.box([0, 0.92, 0.1], [0.14, 0.08, 1.4], WHITEHOT, { glow: 1 });
  for (const [z, w] of [[0.62, 0.34], [0.14, 0.4], [-0.36, 0.34]]) {
    for (const side of [-1, 1]) {
      k.box([side * (w / 2 + 0.09), 0.91, z], [w, 0.14, 0.4], IRON, undefined, { rz: side * -0.22 });
      k.box([side * (w + 0.18), 0.76, z], [0.26, 0.13, 0.36], SOOT, undefined, { rz: side * -0.75 });
      k.gem([side * (w / 2 + 0.1), 1.0, z], [0.06, 0.06, 0.06], STEEL);
    }
    k.spike([0, 0.96, z - 0.2], [0, 1.24, z - 0.36], 0.08, GOLD);
  }
  k.chunk([0, 0.62, 0.82], [0.38, 0.32, 0.34], IRON);
  k.box([0, 0.5, 1.13], [0.42, 0.09, 0.04], WHITEHOT, { glow: 1 });
  for (const side of [-1, 1]) {
    k.box([side * 0.17, 0.68, 1.12], [0.16, 0.09, 0.03], 0xffe040, { glow: 1 }, { rz: side * 0.35 });
    k.spike([side * 0.3, 0.55, 1.0], [side * 0.16, 0.3, 1.34], 0.09, STEEL);
    for (let i = 0; i < 3; i++) {
      const z = 0.55 - i * 0.5;
      k.leg([side * 0.45, 0.48, z], [side * 0.88, 0.56, z + 0.06], [side * 0.93, 0.02, z + 0.12],
        0.14, i * 2.1 + (side > 0 ? Math.PI : 0), SOOT, IRON, HOT);
    }
  }
  k.tube([[0, 0.5, -0.6], [0, 0.28, -1.0], [0, 0.12, -1.42]], 0.2, 0.02, HOT, { glow: 1, limb: sway(0.9) });
  return k.build(0.8);
}

/** An ember sprite: a white-hot core in a burst of spikes, flickering wings of flame, a tail of sparks. */
export function sprite() {
  const k = createPainter();
  const at = [0, 1.5, 0.15];
  k.ball(at, 0.32, WHITEHOT, { glow: 0.85 }, 2);
  k.gem([0, 1.5, -0.02], [0.36, 0.36, 0.3], EMBER);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const len = i % 2 ? 0.66 : 1.0;
    k.spike(at, [Math.cos(a) * len, 1.5 + Math.sin(a) * len, 0.05 - (i % 2) * 0.12], 0.11, i % 2 ? EMBER : HOT,
      { glow: 0.9, limb: sway(0.6), flat: true });
  }
  const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.5) * 1.3, 0, 0];
  for (const side of [-1, 1]) {
    k.eye([side * 0.14, 1.56, 0.44], 0.1, 0xff3a10, SOOT);
    for (const [z, y, len, lean] of [[0.05, 1.6, 1.5, 0.35], [-0.42, 1.4, 1.05, -0.55]]) {
      k.gem([side * len * 0.62, y, z], [len * 0.5, 0.05, 0.24], (p) => (Math.abs(p.x) > len * 0.75 ? 0xd8301a : HOT),
        { glow: 0.75, limb: flap }, { ry: side * lean });
    }
  }
  for (let i = 0; i < 3; i++) {
    k.gem([0.14 * (i - 1), 1.14 - i * 0.24, -0.5 - i * 0.4], [0.13 - i * 0.025, 0.2 - i * 0.04, 0.13 - i * 0.025], i ? EMBER : HOT,
      { glow: 1, limb: sway(0.7) });
  }
  const body = k.build(0.4);
  body.userData.pose = (e) => {
    if (e.mode === MOTH.POISE) return { y: 0.5, pitch: -0.25 };
    if (e.mode === MOTH.DIVE) return { y: -0.5, pitch: 0.6 };
    if (e.mode === MOTH.CLIMB) return { y: 0.15, pitch: -0.3 };
    return { y: Math.sin(e.phase * 2) * 0.15 };
  };
  return body;
}

/** A hammer golem: slabs of black iron, a furnace in its chest, an anvil for a head and a hammer for an arm. */
export function golem() {
  const k = createPainter();
  const RUSSET = 0xb8683a;
  k.box([0, 1.9, 0], [1.7, 1.25, 1.5], RUSSET);
  k.ball([0, 1.85, 0.76], [0.46, 0.36, 0.14], HOT, { glow: 1 });
  for (let i = -1; i <= 1; i++) k.box([i * 0.24, 1.85, 0.9], [0.07, 0.74, 0.06], SOOT);
  for (const y of [1.42, 2.36]) k.box([0, y, 0], [1.8, 0.16, 1.6], IRON);
  k.box([0, 2.72, 0.15], [1.15, 0.3, 0.8], STEEL);
  k.box([0, 2.98, 0.1], [0.62, 0.34, 0.5], IRON);
  k.spike([0, 2.72, 0.55], [0, 2.72, 1.45], 0.22, STEEL);
  k.rod([0, 2.95, -0.32], [0, 3.45, -0.4], 0.2, 0.16, SOOT);
  k.spike([0, 3.45, -0.4], [0.05, 3.95, -0.65], 0.13, HOT, { glow: 1, limb: sway(0.4) });
  for (const side of [-1, 1]) {
    const phase = side > 0 ? Math.PI : 0;
    k.box([side * 0.22, 2.55, 0.77], [0.26, 0.11, 0.03], 0xffe040, { glow: 1 }, { rz: side * 0.3 });
    k.box([side * 1.2, 2.35, 0], [0.9, 0.62, 0.9], IRON);
    k.box([side * 1.2, 2.69, 0], [0.96, 0.1, 0.96], GOLD);
    k.leg([side * 0.5, 1.4, -0.1], [side * 0.72, 0.85, 0.1], [side * 0.75, 0.32, 0.2], 0.34, phase + Math.PI, SOOT, STEEL, IRON);
    k.box([side * 0.75, 0.15, 0.2], [0.95, 0.3, 1.15], IRON, { limb: () => [0.8, phase + Math.PI, 0] });
  }
  // One arm hangs, ending in a lump of an anvil-base fist, and the other holds a hammer high.
  k.leg([-1.25, 2.1, 0], [-1.52, 1.4, 0.2], [-1.46, 0.75, 0.55], 0.3, 0, SOOT, STEEL, IRON);
  k.chunk([-1.45, 0.5, 0.62], [0.5, 0.42, 0.5], STEEL);
  k.rod([1.25, 2.3, 0], [1.55, 2.9, 0.4], 0.3, 0.22, SOOT);
  k.rod([1.55, 2.9, 0.4], [1.6, 4.0, 0.15], 0.13, 0.13, GOLD);
  k.box([1.62, 4.1, 0.15], [1.5, 0.8, 0.8], IRON, undefined, { rz: 0.12 });
  for (const side of [-1, 1]) k.box([1.62 + side * 0.78, 4.1 + side * 0.09, 0.15], [0.14, 0.7, 0.7], HOT, { glow: 0.9 }, { rz: 0.12 });
  return k.build(1.5);
}

/** The Forge Colossus: a furnace for a body with chimneys flaring, a door of a mouth, pillar legs, tongs and a hammer. */
export function colossus() {
  const k = createPainter();
  const HULL = 0x7a3a28;
  k.box([0, 1.6, 0.1], [2.1, 1.5, 1.9], HULL);
  k.box([0, 2.5, 0.1], [2.35, 0.3, 2.15], IRON);
  k.box([0, 0.88, 0.1], [2.3, 0.3, 2.1], IRON);
  for (const y of [1.25, 1.95]) k.box([0, y, 0.1], [2.24, 0.12, 2.0], SOOT);
  for (const side of [-1, 1]) {
    for (const z of [0.55, -0.35]) k.box([side * 1.07, 1.6, z], [0.08, 1.1, 0.3], HOT, { glow: 1 });
  }
  // The furnace door: a wide glowing mouth with teeth, and two slit eyes above.
  k.box([0, 1.3, 1.07], [1.6, 0.56, 0.06], HOT, { glow: 1 });
  for (let i = -3; i <= 3; i++) {
    k.spike([i * 0.23, 1.62, 1.12], [i * 0.23, 1.32, 1.16], 0.09, STEEL);
    k.spike([i * 0.23 + 0.11, 0.98, 1.12], [i * 0.23 + 0.11, 1.24, 1.16], 0.08, STEEL);
  }
  for (const side of [-1, 1]) {
    k.box([side * 0.45, 2.08, 1.08], [0.5, 0.2, 0.05], 0xffe040, { glow: 1 }, { rz: side * 0.25 });
    k.box([side * 0.46, 2.27, 1.12], [0.68, 0.13, 0.12], IRON, undefined, { rz: side * 0.3 });
  }
  k.ball([0, 1.7, -0.9], [0.62, 0.4, 0.14], HOT, { glow: 1 });
  for (let i = -2; i <= 2; i++) k.spike([i * 0.42, 2.62, 0.95], [i * 0.54, 3.2 - Math.abs(i) * 0.14, 1.1], 0.14, GOLD);
  for (const x of [-0.7, 0.7]) {
    k.rod([x, 2.55, -0.25], [x, 3.55, -0.35], 0.36, 0.28, SOOT, undefined, 7);
    k.ring([x, 3.55, -0.35], 0.3, 0.09, GOLD, undefined, { rx: Math.PI / 2 }, 9);
    k.spike([x, 3.55, -0.35], [x * 1.25, 4.4, -0.75], 0.24, HOT, { glow: 1, limb: sway(0.4) });
  }
  for (const side of [-1, 1]) {
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 0.65, 0.95, 0.05], [side * 0.82, 0.6, 0.15], [side * 0.86, 0.18, 0.3], 0.36, phase, SOOT, STEEL, IRON);
    k.box([side * 0.85, 0.15, 0.32], [1.0, 0.3, 1.4], IRON, { limb: () => [0.9, phase, 0] });
    k.box([side * 1.5, 2.25, 0.05], [0.9, 0.75, 1.0], HULL);
    k.box([side * 1.5, 2.66, 0.05], [0.98, 0.12, 1.08], GOLD);
  }
  // Left: tongs gripping a glowing ingot. Right: the hammer, held up over the shoulder.
  k.leg([-1.55, 2.05, 0.05], [-1.82, 1.4, 0.4], [-1.76, 0.85, 0.8], 0.3, 0, SOOT, STEEL, IRON);
  for (const dx of [-0.17, 0.17]) k.rod([-1.75, 0.85, 0.8], [-1.75 + dx, 0.45, 1.75], 0.11, 0.07, STEEL, undefined, 4);
  k.box([-1.75, 0.45, 1.65], [0.34, 0.3, 0.65], WHITEHOT, { glow: 0.9 });
  k.rod([1.55, 2.1, 0.05], [1.85, 2.0, 0.6], 0.3, 0.26, SOOT);
  k.rod([1.85, 2.0, 0.6], [2.1, 3.5, 0.1], 0.15, 0.15, GOLD);
  k.box([2.15, 3.75, 0.1], [1.5, 1.0, 1.0], IRON, undefined, { rz: 0.18 });
  k.box([2.15, 3.75, 0.62], [0.5, 0.4, 0.05], HOT, { glow: 1 }, { rz: 0.18 });
  for (const side of [-1, 1]) k.box([2.15 + side * 0.78, 3.75 + side * 0.14, 0.1], [0.14, 0.9, 0.9], HOT, { glow: 0.9 }, { rz: 0.18 });
  return k.build(1.5);
}
