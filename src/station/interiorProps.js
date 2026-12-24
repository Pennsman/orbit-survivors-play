// Furniture and fittings for the station rooms. Every prop is drawn in a "wall frame": the wall is at
// z = 0, the room is towards +z, x runs along the wall and y is up. Callers push a transform first.
// Thin lit details are flat quads rather than boxes, to keep the triangle count down.
import * as THREE from 'three';
import { mixHex, scaleHex } from './interiorKit.js?v=65cfb4c';

const { PI } = Math;

export const STEEL = 0x434e78;
export const STEEL_D = 0x232a44;
export const STEEL_L = 0x7683b0;
export const PLATE = 0x59658f;
export const WHITE = 0xe6ecfa;
export const DARK = 0x151a2e;
const RUST = 0x7a4b32;

/** Rows of little bars on a screen, like a live readout. */
function readout(k, tint, x, y, z, w, h, seed) {
  const n = Math.max(3, Math.floor(w / 0.25));
  for (let i = 0; i < n; i++) {
    const bar = 0.15 + 0.8 * Math.abs(Math.sin(seed * 3.1 + i * 1.9));
    k.quad('glow', tint, 0.12, h * bar, x - w / 2 + 0.12 + i * ((w - 0.2) / (n - 1)), y - h / 2 + (h * bar) / 2, z, 0);
  }
}

/** A framed wall screen. */
export function wallScreen(k, tint, x, y, w, h, seed = 0) {
  k.box('solid', DARK, w + 0.16, h + 0.16, 0.14, x, y, 0.08);
  k.quad('glow', scaleHex(tint, 0.3), w, h, x, y, 0.16, 0);
  readout(k, tint, x, y, 0.17, w - 0.1, h - 0.14, seed);
  k.quad('glow', tint, w, 0.05, x, y + h / 2 + 0.1, 0.16, 0);
}

/** A vent grille with slats. */
export function vent(k, x, y) {
  k.box('solid', DARK, 0.9, 0.6, 0.08, x, y, 0.05);
  for (let i = 0; i < 3; i++) k.quad('glow', 0x3a4468, 0.8, 0.06, x, y - 0.18 + i * 0.18, 0.1, 0);
}

/** The room's control desk, wall screens, and the lit level gauge (a 4th gold bar: transmitting). About 4.2 along the wall. */
export function consoleBank(k, tint, level, transmitting = false) {
  wallScreen(k, tint, -1.0, 1.85, 1.1, 0.75, 1);
  wallScreen(k, tint, 0.45, 2.0, 1.4, 0.95, 2);
  if (level >= 2) wallScreen(k, tint, 1.7, 1.85, 0.9, 0.75, 3);
  // Desk, with a sloped screen deck, keys and a lit front.
  k.box('solid', STEEL_D, 3.0, 0.75, 0.95, -0.3, 0.375, 0.85);
  k.box('solid', PLATE, 3.1, 0.08, 1.05, -0.3, 0.79, 0.85);
  k.box('solid', DARK, 2.7, 0.07, 0.62, -0.3, 1.0, 0.72, 0, 0.38);
  k.quad('glow', scaleHex(tint, 0.55), 2.5, 0.5, -0.3, 1.04, 0.735, -PI / 2 + 0.38);
  for (let i = 0; i < 4; i++) k.quad('glow', i % 2 ? WHITE : tint, 0.2, 0.12, -1.2 + i * 0.6, 0.94, 1.12, -PI / 2 + 0.38);
  k.quad('glow', tint, 2.8, 0.08, -0.3, 0.45, 1.34, 0);
  k.quad('glow', scaleHex(tint, 0.5), 2.8, 0.05, -0.3, 0.3, 1.34, 0);
  // Level gauge: one lit bar per level.
  k.box('solid', STEEL_D, 0.95, 0.4, 0.8, 1.75, 0.2, 0.85);
  k.quad('glow', tint, 0.95, 0.06, 1.75, 0.38, 1.28, 0);
  for (let i = 0; i < 3; i++) {
    const h = 0.6 + i * 0.35;
    const lit = i < level;
    k.box(lit ? 'glow' : 'solid', lit ? tint : 0x2b3253, 0.22, h, 0.22, 1.5 + i * 0.26, 0.4 + h / 2, 0.85);
  }
  if (level >= 3) k.octa('glow', 0xffe27a, 0.2, 1.76, 2.05, 0.85, 1.4);
  if (transmitting) k.box('glow', 0xffc21a, 0.22, 1.95, 0.22, 2.28, 0.4 + 1.95 / 2, 0.85);
}

export function weaponRack(k, tint) {
  k.box('solid', DARK, 1.9, 1.75, 0.12, 0, 1.2, 0.08);
  k.box('solid', STEEL_D, 2.0, 0.12, 0.45, 0, 0.18, 0.28);
  for (let i = 0; i < 4; i++) {
    const y = 0.62 + i * 0.4;
    k.box('solid', STEEL_L, 1.5, 0.09, 0.1, 0.1, y, 0.2);
    k.box('solid', mixHex(STEEL, DARK, 0.4), 0.55, 0.22, 0.16, -0.35, y, 0.22);
    k.quad('glow', tint, 0.9, 0.04, 0.35, y + 0.09, 0.26, 0);
  }
  k.quad('glow', tint, 1.9, 0.06, 0, 2.1, 0.16, 0);
}

export function missileRack(k, tint) {
  k.box('solid', STEEL_D, 1.8, 0.2, 1.0, 0, 0.1, 0.7);
  for (const x of [-0.85, 0.85]) k.box('solid', STEEL, 0.1, 2.4, 0.1, x, 1.2, 0.35);
  k.box('solid', STEEL, 1.8, 0.1, 0.1, 0, 2.4, 0.35);
  for (let i = 0; i < 3; i++) {
    const x = -0.5 + i * 0.5;
    k.cyl('solid', WHITE, 0.16, 0.16, 1.5, 6, x, 1.0, 0.6);
    k.cone('glow', tint, 0.16, 0.5, 6, x, 2.0, 0.6);
    k.cyl('glow', tint, 0.17, 0.17, 0.1, 6, x, 0.7, 0.6);
  }
}

export function tankTower(k, tint, h = 3.2) {
  k.cyl('solid', STEEL_D, 0.75, 0.8, 0.3, 6, 0, 0.15, 0.9);
  k.cyl('solid', mixHex(0xb9cce2, tint, 0.25), 0.55, 0.55, h, 7, 0, 0.3 + h / 2, 0.9);
  k.ball('solid', mixHex(0xb9cce2, tint, 0.25), 0.55, 0, 0.3 + h, 0.9, 1, 0.55, 1, 7);
  for (const y of [0.9, h - 0.3]) k.cyl('solid', STEEL_D, 0.6, 0.6, 0.14, 7, 0, y, 0.9);
  for (const y of [h * 0.45, h * 0.75]) k.cyl('glow', tint, 0.585, 0.585, 0.12, 7, 0, y, 0.9);
  k.cyl('solid', STEEL_L, 0.09, 0.09, 0.9, 5, 0, h * 0.5, 0.25, PI / 2);
}

export function medBed(k, tint, x) {
  k.box('solid', STEEL_D, 0.6, 0.45, 1.7, x, 0.23, 1.5);
  k.box('solid', STEEL_L, 0.95, 0.12, 2.0, x, 0.55, 1.45);
  k.box('solid', 0xdff7e8, 0.82, 0.16, 1.85, x, 0.68, 1.45);
  k.box('solid', 0xffffff, 0.6, 0.12, 0.4, x, 0.82, 0.75);
  k.quad('glow', tint, 0.1, 1.8, x, 0.77, 1.45);
  // Monitor arm at the bedhead.
  k.box('solid', STEEL_L, 0.07, 1.5, 0.07, x + 0.62, 0.75, 0.5);
  k.box('solid', DARK, 0.5, 0.34, 0.08, x + 0.5, 1.6, 0.5);
  k.quad('glow', scaleHex(tint, 0.6), 0.42, 0.26, x + 0.5, 1.6, 0.55, 0);
}

export function cryoPod(k, tint, x) {
  k.cyl('solid', STEEL_D, 0.55, 0.6, 0.3, 6, x, 0.15, 1.0);
  k.cyl('solid', STEEL_D, 0.55, 0.5, 0.2, 6, x, 2.3, 1.0);
  for (const a of [0.8, 2.4]) k.box('solid', STEEL_L, 0.07, 2.0, 0.07, x + Math.cos(a) * 0.5, 1.3, 1.0 + Math.sin(a) * 0.5);
  k.cyl('holo', scaleHex(tint, 0.3), 0.46, 0.46, 2.0, 6, x, 1.3, 1.0, 0, 0, 0, true);
  // A sleeper inside.
  k.box('glow', scaleHex(tint, 0.45), 0.3, 0.7, 0.18, x, 1.2, 1.0);
  k.box('glow', scaleHex(tint, 0.6), 0.25, 0.25, 0.25, x, 1.75, 1.0);
}

export function crates(k, tint, rng) {
  const stack = [[0, 0, 0, 0.9], [0.95, 0, 0.1, 0.7], [0.3, 0.9, 0.05, 0.7], [-0.9, 0, 0.1, 0.6]];
  for (const [x, y, z, s] of stack) {
    const turn = (rng() - 0.5) * 0.3;
    k.box('solid', mixHex(RUST, STEEL, 0.3), s, s * 0.9, s, x, y + s * 0.45, 0.6 + z, turn);
    k.quad('glow', tint, s * 0.5, 0.08, x, y + s * 0.62, 0.6 + z + s / 2 + 0.01, 0, turn);
  }
}

export function fabricator(k, tint) {
  k.box('solid', STEEL_D, 1.8, 1.0, 0.9, 0, 0.5, 0.8);
  k.box('solid', PLATE, 1.9, 0.1, 1.0, 0, 1.05, 0.8);
  k.quad('glow', scaleHex(tint, 0.6), 1.0, 0.45, -0.3, 0.55, 1.27, 0);
  k.quad('glow', tint, 0.16, 0.16, 0.55, 0.55, 1.28, 0);
  // A tall arm with a claw.
  k.box('solid', STEEL_L, 0.3, 1.4, 0.3, 0.6, 1.8, 0.5);
  k.box('solid', STEEL, 0.25, 0.25, 1.0, 0.6, 2.4, 0.95);
  k.box('glow', tint, 0.14, 0.14, 0.14, 0.6, 2.2, 1.45);
  k.cyl('solid', STEEL_D, 0.28, 0.28, 0.4, 6, -0.5, 1.4, 0.6);
}

/** A reactor column: dark housing with a glowing core. */
export function reactorColumn(k, tint) {
  k.cyl('solid', STEEL_D, 0.7, 0.8, 0.4, 6, 0, 0.2, 0);
  k.cyl('solid', STEEL, 0.5, 0.5, 2.6, 6, 0, 1.7, 0);
  k.cyl('glow', tint, 0.35, 0.35, 2.0, 6, 0, 1.7, 0);
  for (const y of [0.8, 2.6]) k.cyl('solid', STEEL_D, 0.6, 0.6, 0.15, 6, 0, y, 0);
}

export function plant(k, rng) {
  k.cyl('solid', 0x5a6a92, 0.4, 0.3, 0.55, 6, 0, 0.28, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + rng();
    const lean = 0.3 + rng() * 0.5;
    const h = 0.9 + rng() * 0.7;
    k.cone('solid', mixHex(0x3fbf6a, 0x1f7a48, rng()), 0.16, h, 5, Math.cos(a) * 0.22 * lean, 0.55 + h / 2, Math.sin(a) * 0.22 * lean, Math.sin(a) * lean * 0.5, 0, -Math.cos(a) * lean * 0.5);
  }
}

/** The ability room: a stepped pedestal with a glowing ring and posts. */
export function pedestal(k, tint, z = 2.3) {
  k.cyl('solid', STEEL_D, 1.6, 1.7, 0.14, 10, 0, 0.07, z);
  k.cyl('solid', STEEL, 1.25, 1.35, 0.25, 10, 0, 0.26, z);
  k.cyl('solid', PLATE, 0.8, 0.9, 0.4, 10, 0, 0.5, z);
  k.ring('glow', tint, 1.38, 1.5, 20, 0, 0.16, z);
  k.ring('glow', scaleHex(tint, 0.7), 0.95, 1.05, 16, 0, 0.4, z);
  k.disc('glow', scaleHex(tint, 0.6), 0.55, 10, 0, 0.72, z);
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2;
    k.box('solid', STEEL_D, 0.22, 0.9, 0.22, Math.cos(a) * 1.55, 0.45, z + Math.sin(a) * 1.55, a);
    k.box('glow', tint, 0.16, 0.16, 0.16, Math.cos(a) * 1.55, 1.0, z + Math.sin(a) * 1.55, a);
  }
  k.cyl('holo', scaleHex(tint, 0.35), 0.1, 0.35, 3.0, 6, 0, 2.2, z, 0, 0, 0, true);
}

export function holoTable(k, tint, z = 2.2) {
  k.cyl('solid', STEEL_D, 0.45, 0.65, 0.7, 6, 0, 0.35, z);
  k.cyl('solid', PLATE, 1.15, 1.0, 0.16, 10, 0, 0.78, z);
  k.disc('glow', scaleHex(tint, 0.5), 0.9, 10, 0, 0.87, z);
  k.ring('glow', tint, 1.0, 1.12, 20, 0, 0.88, z);
}

/** A square corner pylon with a lit band and cap. */
export function pylon(k, tint, h = 1.9) {
  k.box('solid', STEEL, 0.7, h, 0.7, 0, h / 2, 0);
  k.box('glow', tint, 0.76, 0.3, 0.76, 0, h * 0.62, 0);
  if (h > 1) k.box('solid', STEEL_L, 0.8, 0.1, 0.8, 0, h, 0);
}

/** A slim antenna mast with a lamp. */
export function antenna(k, tint, h = 1.6) {
  k.cyl('solid', STEEL_L, 0.05, 0.08, h, 5, 0, h / 2, 0);
  k.box('glow', tint, 0.14, 0.14, 0.14, 0, h + 0.08, 0);
  k.box('solid', STEEL_L, 0.5, 0.03, 0.03, 0, h * 0.7, 0);
}

export function dish(k, tint) {
  k.cyl('solid', STEEL_D, 0.1, 0.16, 0.7, 5, 0, 0.35, 0);
  k.add('solid', new THREE.SphereGeometry(0.7, 7, 3, 0, PI * 2, 0, PI / 2).scale(1, 0.45, 1), PLATE, 0, 0.85, 0, -0.7, 0, 0);
  k.box('glow', tint, 0.1, 0.1, 0.1, 0, 1.4, 0.5);
}

export function solarBoom(k, length, tint) {
  k.box('solid', STEEL_L, 0.14, 0.14, length, 0, -0.5, length / 2);
  k.box('solid', mixHex(0x1c3a78, tint, 0.15), 3.2, 0.05, length * 0.8, 0, -0.45, length * 0.55);
}
