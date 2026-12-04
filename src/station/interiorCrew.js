// The prisoners at work: small stylised figures (big head, jumpsuit, headgear), each one merged mesh.
import { createKit, scaleHex, mixHex } from './interiorKit.js?v=e6a436d';

const { PI } = Math;

const SKIN = [0xf2d3b5, 0xd9a47a, 0x9a6a48, 0x6fb39a, 0xe8c2e8];
const HAIR = [0x2a2018, 0xd8b04a, 0xc4463a, 0x3a4a9a, 0xeaeaf2];

/** A merged geometry (solid vertex colours) of a figure facing +Z, feet at y = 0, about 2.2 tall. */
export function crewGeometry(suit, kind) {
  const k = createKit({ cull: false });
  const skin = SKIN[kind % SKIN.length];
  const hair = HAIR[(kind * 3 + 1) % HAIR.length];
  const dark = scaleHex(suit, 0.55);
  k.box('solid', dark, 0.7, 0.86, 0.34, 0, 0.43, 0);
  k.box('solid', 0x20232f, 0.74, 0.2, 0.5, 0, 0.1, 0.07);
  k.box('solid', suit, 0.84, 0.86, 0.5, 0, 1.3, 0);
  k.quad('solid', mixHex(suit, 0xffffff, 0.6), 0.3, 0.2, -0.18, 1.45, 0.26, 0);
  k.quad('solid', 0xffd45e, 0.12, 0.12, 0.22, 1.45, 0.26, 0);
  // Arms held forward, as if working a console, with a lit slate between the hands.
  for (const s of [-1, 1]) k.box('solid', suit, 0.24, 0.66, 0.26, s * 0.54, 1.25, 0.25, 0, -0.9);
  k.quad('solid', 0x8ff0ff, 0.4, 0.26, 0, 1.02, 0.6, -PI / 2 + 0.2);
  // The head: big and round, with eyes and headgear that changes by kind.
  k.ball('solid', skin, 0.5, 0, 2.0, 0.02, 1, 0.95, 1, 6);
  for (const s of [-1, 1]) k.quad('solid', 0x161a28, 0.11, 0.17, s * 0.19, 2.0, 0.5, 0);
  if (kind % 3 === 0) {
    k.ball('solid', hair, 0.54, 0, 2.1, -0.06, 1, 0.8, 1, 5);
  } else if (kind % 3 === 1) {
    k.ball('solid', suit, 0.54, 0, 2.12, -0.02, 1, 0.7, 1, 5);
    k.box('solid', suit, 0.7, 0.07, 0.3, 0, 2.15, 0.5);
  } else {
    k.ball('solid', 0xeceff8, 0.56, 0, 2.12, -0.04, 1, 0.75, 1, 5);
    k.box('solid', 0xffa83a, 0.16, 0.14, 0.2, 0, 2.5, 0.2);
  }
  const geometry = k.geometry('solid');
  geometry.computeBoundingSphere();
  return geometry;
}
