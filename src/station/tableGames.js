// The game on the lounge table, picked afresh each time the player comes back to the station. Generic
// tabletop games only: no names, logos, lettering or artwork from real products, just the kind of game.
// Everything is drawn into a kit (see interiorKit.js) centred on the table, `top` being the table's surface;
// the two players sit on either side along x. Pieces are tiny, so the kit should be made with cull off.
import * as THREE from 'three';

const { PI } = Math;

export const TABLE_GAMES = ['chess', 'checkers', 'words', 'hexes', 'property', 'marbles', 'dungeon', 'cards', 'quest'];

/** A game other than `last`, from `rng` (0..1). */
export function pickTableGame(rng, last = null) {
  const options = TABLE_GAMES.filter((g) => g !== last);
  return options[Math.floor(rng() * options.length) % options.length];
}

const WOOD = 0x6b4630;
const CREAM = 0xf1e4c8;

/** An 8 x 8 board of `cell` squares, `a` and `b` alternating, with a wooden rim. */
function checkerBoard(k, top, cell, a, b) {
  k.box('solid', 0x4a3428, cell * 8 + 0.08, 0.03, cell * 8 + 0.08, 0, top + 0.015, 0);
  for (let x = 0; x < 8; x++) {
    for (let z = 0; z < 8; z++) k.quad('solid', (x + z) % 2 ? a : b, cell, cell, (x - 3.5) * cell, top + 0.032, (z - 3.5) * cell);
  }
  return top + 0.033;
}

function chess(k, top) {
  const cell = 0.12;
  const y = checkerBoard(k, top, cell, 0x2b2233, 0xe9dcc4);
  const pieces = [[0, 0, 2], [4, 0, 3], [7, 0, 1], [3, 1, 0], [5, 1, 0], [2, 2, 1], [4, 3, 0],
    [3, 4, 0], [5, 5, 1], [1, 6, 0], [4, 6, 0], [6, 6, 0], [3, 7, 3], [7, 7, 2]];
  for (const [bx, bz, rank] of pieces) {
    const color = bz >= 4 ? 0x3a2a52 : 0xfff2dc;
    const tall = [0.09, 0.12, 0.13, 0.17][rank];
    const px = (bx - 3.5) * cell;
    const pz = (bz - 3.5) * cell;
    k.cyl('solid', color, 0.03, 0.045, tall, 8, px, y + tall / 2, pz);
    if (rank === 3) k.cone('solid', color, 0.035, 0.06, 6, px, y + tall + 0.03, pz);
    else k.ball('solid', color, rank ? 0.038 : 0.032, px, y + tall + 0.02, pz, 1, 1, 1, 6);
  }
  // Two captured pieces by each player.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) k.cyl('solid', s < 0 ? 0x3a2a52 : 0xfff2dc, 0.03, 0.045, 0.1, 8, s * 0.62, top + 0.05, -0.2 + i * 0.12);
  }
}

function checkers(k, top) {
  const cell = 0.12;
  const y = checkerBoard(k, top, cell, 0xc8392f, 0x1d1a22); // pieces stand on the dark squares
  const at = [[0, 1], [2, 1], [4, 1], [6, 1], [1, 2], [3, 2], [7, 2], [2, 3], [5, 4], [1, 5], [3, 5], [7, 5], [0, 6], [4, 6], [6, 6], [3, 7]];
  at.forEach(([bx, bz], i) => {
    const color = bz >= 4 ? 0x1f1c26 : 0xd8382e;
    const king = i === 2 || i === 13;
    for (let h = 0; h < (king ? 2 : 1); h++) {
      k.cyl('solid', color, 0.048, 0.05, 0.025, 12, (bx - 3.5) * cell, y + 0.013 + h * 0.027, (bz - 3.5) * cell);
      k.ring('solid', color === 0xd8382e ? 0xff7a6a : 0x4a4458, 0.025, 0.035, 12, (bx - 3.5) * cell, y + 0.027 + h * 0.027, (bz - 3.5) * cell);
    }
  });
}

/** A crossword board: a green grid with coloured bonus squares, cream tiles laid in words, and tile racks. */
function words(k, top) {
  const n = 15;
  const cell = 0.068;
  const y = top + 0.03;
  k.box('solid', 0x2a2f3a, cell * n + 0.06, 0.03, cell * n + 0.06, 0, top + 0.015, 0);
  for (let x = 0; x < n; x++) {
    for (let z = 0; z < n; z++) {
      const dx = Math.abs(x - 7);
      const dz = Math.abs(z - 7);
      let color = 0x3f7a5c;
      if ((dx === 7 || dx === 0) && (dz === 7 || dz === 0) && !(dx === 0 && dz === 0)) color = 0xc8392f;
      else if (dx === dz && dx >= 3) color = 0xe59aa8;
      else if ((dx === 2 && dz === 6) || (dx === 6 && dz === 2) || (dx === 6 && dz === 6)) color = 0x2f5fb8;
      else if ((dx === 4 && dz === 7) || (dx === 7 && dz === 4) || (dx === 1 && dz === 5) || (dx === 5 && dz === 1)) color = 0x7fc6e8;
      else if (dx === 0 && dz === 0) color = 0xe59aa8;
      k.quad('solid', color, cell - 0.008, cell - 0.008, (x - 7) * cell, y + 0.001, (z - 7) * cell);
    }
  }
  // Words across and down, crossing.
  const tiles = [];
  for (let x = 4; x <= 9; x++) tiles.push([x, 7]);
  for (let z = 4; z <= 10; z++) if (z !== 7) tiles.push([6, z]);
  for (let x = 7; x <= 10; x++) tiles.push([x, 10]);
  for (let z = 2; z <= 6; z++) tiles.push([9, z]);
  for (let x = 2; x <= 5; x++) tiles.push([x, 4]);
  for (const [x, z] of tiles) {
    k.box('solid', CREAM, cell - 0.01, 0.014, cell - 0.01, (x - 7) * cell, y + 0.008, (z - 7) * cell);
    k.quad('solid', 0x3a2e28, 0.014, 0.02, (x - 7) * cell - 0.006, y + 0.016, (z - 7) * cell - 0.004);
  }
  // A rack of seven tiles in front of each player, and the tile bag.
  for (const s of [-1, 1]) {
    k.push(s * 0.66, 0, s < 0 ? PI / 2 : -PI / 2);
    k.box('solid', WOOD, 0.5, 0.05, 0.08, 0, top + 0.025, 0, 0, -0.35);
    for (let i = 0; i < 7; i++) k.box('solid', CREAM, 0.055, 0.06, 0.014, -0.18 + i * 0.06, top + 0.06, -0.02, 0, -0.35);
    k.pop();
  }
  k.ball('solid', 0x5a2a6a, 0.1, 0.35, top + 0.08, 0.62, 1, 0.8, 1, 8);
}

/** A hex island of resource tiles in a blue sea, number tokens, roads and settlements. */
function hexes(k, top) {
  const r = 0.12;
  const y = top + 0.03;
  k.cyl('solid', 0x2f6fb5, 0.62, 0.62, 0.03, 6, 0, top + 0.015, 0, 0, PI / 6);
  const kinds = [0x2f7a3a, 0x8fd06a, 0xe8c84a, 0xb5573a, 0x8a8f9a];
  let i = 0;
  const centres = [];
  for (let q = -2; q <= 2; q++) {
    for (let rr = Math.max(-2, -q - 2); rr <= Math.min(2, -q + 2); rr++) {
      const x = r * 1.75 * (q + rr / 2);
      const z = r * 1.52 * rr;
      const desert = q === 0 && rr === 0;
      const color = desert ? 0xdcc08a : kinds[(i * 7 + 3) % kinds.length];
      i++;
      k.cyl('solid', color, r * 0.98, r * 0.98, 0.022, 6, x, y + 0.011, z);
      centres.push([x, z]);
      if (desert) continue;
      k.cyl('solid', CREAM, 0.035, 0.035, 0.012, 10, x, y + 0.028, z);
      k.quad('solid', i % 5 === 0 ? 0xc8392f : 0x2a2420, 0.02, 0.012, x, y + 0.035, z);
    }
  }
  // Roads along edges between neighbouring tiles, with settlements where they start, in two players' colours.
  const edges = [];
  centres.forEach(([ax, az], a) => centres.forEach(([bx, bz], b) => {
    if (b > a && Math.hypot(bx - ax, bz - az) < r * 1.9) edges.push([a, b]);
  }));
  edges.filter((_, e) => e % 5 === 1).slice(0, 7).forEach(([a, b], e) => {
    const color = e % 2 ? 0x2f5fb8 : 0xd8382e;
    const [ax, az] = centres[a];
    const [bx, bz] = centres[b];
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    // The shared edge runs across the line between the two centres.
    const across = Math.atan2(bz - az, bx - ax) + PI / 2;
    k.box('solid', color, 0.1, 0.02, 0.022, mx, y + 0.034, mz, -across);
    if (e % 3 === 0) {
      const sx = mx + Math.cos(across) * 0.06;
      const sz = mz + Math.sin(across) * 0.06;
      k.box('solid', color, 0.045, 0.04, 0.045, sx, y + 0.045, sz);
      k.cone('solid', color, 0.04, 0.035, 4, sx, y + 0.082, sz, 0, PI / 4);
    }
  });
  // Resource cards fanned out by each player.
  for (const s of [-1, 1]) {
    for (let c = 0; c < 5; c++) {
      k.box('solid', kinds[c], 0.07, 0.004, 0.1, s * 0.68, top + 0.003 + c * 0.003, -0.16 + c * 0.08, s * 0.2);
    }
  }
}

/** A property-trading board: a track of coloured property squares, houses, tokens, money and dice. */
function property(k, top) {
  const side = 1.0;
  const y = top + 0.03;
  k.box('solid', 0xd9ead3, side + 0.04, 0.03, side + 0.04, 0, top + 0.015, 0);
  const groups = [0x8a5a3a, 0x9fd4ef, 0xd65aa0, 0xf09a3a, 0xd8382e, 0xf2d84a, 0x3a9a4a, 0x2a4aa8];
  const cell = side / 11;
  for (let edge = 0; edge < 4; edge++) {
    k.push(0, 0, (edge * PI) / 2);
    for (let i = 1; i < 10; i++) {
      const x = side / 2 - cell / 2 - i * cell;
      const z = side / 2 - cell * 0.75;
      k.quad('solid', 0xf6f1e4, cell - 0.006, cell * 1.4, x, y + 0.001, z);
      if (i % 5 !== 0) k.quad('solid', groups[edge * 2 + (i > 5 ? 1 : 0)], cell - 0.006, cell * 0.32, x, y + 0.002, z - cell * 0.5);
    }
    k.quad('solid', 0xf6f1e4, cell * 1.4, cell * 1.4, side / 2 - cell * 0.75, y + 0.001, side / 2 - cell * 0.75);
    k.pop();
  }
  // Card piles in the middle, houses and a hotel, tokens on the track.
  k.box('solid', 0xf0a03a, 0.16, 0.03, 0.1, -0.14, y + 0.015, 0.14, PI / 4);
  k.box('solid', 0x6ab8e0, 0.16, 0.03, 0.1, 0.14, y + 0.015, -0.14, PI / 4);
  for (let i = 0; i < 3; i++) {
    k.box('solid', 0x3a9a4a, 0.03, 0.025, 0.03, -0.42 + i * 0.035, y + 0.02, side / 2 - cell * 0.4);
    k.cone('solid', 0x3a9a4a, 0.024, 0.02, 4, -0.42 + i * 0.035, y + 0.043, side / 2 - cell * 0.4, 0, PI / 4);
  }
  k.box('solid', 0xd8382e, 0.06, 0.035, 0.03, side / 2 - cell * 0.4, y + 0.02, 0.3);
  for (const [x, z, color] of [[0.32, -side / 2 + 0.06, 0xb8bcc8], [-side / 2 + 0.06, -0.1, 0xd8b04a], [0.05, side / 2 - 0.06, 0xb8bcc8]]) {
    k.cyl('solid', color, 0.012, 0.025, 0.05, 6, x, y + 0.025, z);
    k.ball('solid', color, 0.02, x, y + 0.058, z, 1, 1, 1, 6);
  }
  // Money in stacks of colours by each player, and a pair of dice.
  const notes = [0xf2f0e6, 0xf2c8d8, 0xf2e48a, 0x9ad0a0, 0x9ac8e8, 0xf0c08a];
  for (const s of [-1, 1]) {
    notes.forEach((color, i) => k.box('solid', color, 0.06, 0.006 + (i % 3) * 0.004, 0.12, s * 0.68, top + 0.006, -0.3 + i * 0.1));
  }
  for (const [x, z, a] of [[0.05, 0.02, 0.3], [0.13, -0.04, 1.1]]) k.box('solid', 0xf8f8f8, 0.04, 0.04, 0.04, x, y + 0.02, z, a);
}

/** A six-pointed star board of holes, with coloured marbles filling the points. */
function marbles(k, top) {
  const y = top + 0.05;
  // Two triangles make the star (a corner of the first points along +z, like the grid's), a hexagon its middle.
  for (const turn of [0, PI / 3]) k.cyl('solid', 0x8a5a3a, 0.6, 0.6, 0.05, 3, 0, top + 0.025, 0, 0, turn);
  k.cyl('solid', 0x9a6a48, 0.34, 0.34, 0.052, 6, 0, top + 0.026, 0, 0, PI / 6);
  const spacing = 0.07;
  const colors = [0xd8382e, 0xf2d84a, 0x3a9a4a, 0x2f5fb8, 0xffffff, 0x2a2420];
  // A hexagonal grid of holes; those in the six points hold marbles.
  for (let q = -8; q <= 8; q++) {
    for (let r = -8; r <= 8; r++) {
      const s = -q - r;
      const inStar = (q >= -4 && r >= -4 && s >= -4) || (q <= 4 && r <= 4 && s <= 4);
      if (!inStar) continue;
      const x = spacing * (q + r / 2);
      const z = spacing * r * 0.866;
      k.disc('solid', 0x3a2418, 0.018, 8, x, y + 0.001, z);
      const big = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (big <= 4) {
        if ((q * 7 + r * 3) % 9 === 0) k.ball('solid', colors[(q + 8) % 6], 0.026, x, y + 0.02, z, 1, 1, 1, 6);
        continue;
      }
      const point = Math.round(((Math.atan2(z, x) + PI) / (PI * 2)) * 6) % 6;
      if ((q + r) % 5 !== 0) k.ball('solid', colors[point], 0.026, x, y + 0.02, z, 1, 1, 1, 6);
    }
  }
}

/** A tabletop role-playing game: a gridded dungeon map, miniatures, a screen and a spill of many-sided dice. */
function dungeon(k, top) {
  const y = top + 0.005;
  k.quad('solid', 0xd8c8a0, 0.8, 0.7, 0.05, y, 0);
  for (let i = 0; i <= 10; i++) {
    k.quad('solid', 0xb09870, 0.006, 0.7, -0.35 + i * 0.08, y + 0.001, 0);
    if (i <= 8) k.quad('solid', 0xb09870, 0.8, 0.006, 0.05, y + 0.001, -0.32 + i * 0.08);
  }
  // Dungeon walls and a door, drawn as dark strips.
  for (const [x, z, w, d] of [[-0.15, -0.2, 0.42, 0.03], [-0.36, 0.02, 0.03, 0.46], [0.2, 0.12, 0.3, 0.03], [0.34, -0.1, 0.03, 0.42]]) {
    k.box('solid', 0x3a3028, w, 0.03, d, x, y + 0.015, z);
  }
  k.box('solid', 0x8a5a3a, 0.08, 0.02, 0.03, 0.05, y + 0.012, 0.12);
  // Heroes and a monster.
  const minis = [[-0.2, 0.05, 0x5a8ad8], [-0.12, 0.12, 0xd8a03a], [-0.04, 0.04, 0x3a9a4a], [0.2, -0.04, 0x9a3a3a]];
  minis.forEach(([x, z, color], i) => {
    k.cyl('solid', 0x2a2a2a, 0.028, 0.03, 0.01, 10, x, y + 0.005, z);
    const big = i === 3 ? 1.8 : 1;
    k.cyl('solid', color, 0.014 * big, 0.022 * big, 0.06 * big, 6, x, y + 0.04 * big, z);
    k.ball('solid', mixGrey(color), 0.016 * big, x, y + 0.085 * big, z, 1, 1, 1, 6);
  });
  // The game master's screen, standing at one end.
  k.push(0.66, 0, -PI / 2);
  for (const [x, turn] of [[-0.21, 0.5], [0, 0], [0.21, -0.5]]) k.box('solid', 0x5a2a3a, 0.2, 0.2, 0.01, x, top + 0.1, -0.03 * Math.abs(turn) * 4, turn);
  k.pop();
  // Dice: four, six, eight, twelve and twenty sides, more or less.
  const dice = [0xd8382e, 0x5a2a8a, 0x2fb8a8, 0xf2d84a, 0xffffff];
  k.cone('solid', dice[0], 0.03, 0.04, 3, -0.6, top + 0.02, 0.32);
  k.box('solid', dice[1], 0.035, 0.035, 0.035, -0.52, top + 0.018, 0.4, 0.5);
  k.octa('solid', dice[2], 0.028, -0.44, top + 0.026, 0.34, 1, 0.7);
  k.rock('solid', dice[3], 0.03, -0.6, top + 0.028, 0.46, 1, 1, 1, 0.3, 0.8, 0);
  k.add('solid', new THREE.IcosahedronGeometry(0.032, 0), dice[4], -0.5, top + 0.03, 0.5, 0.2, 0.4, 0);
  // Character sheets in front of the players.
  for (const s of [-1, 1]) k.quad('solid', 0xf6f1e4, 0.16, 0.22, s * -0.62, top + 0.004, s * 0.25, -PI / 2, s * 0.2);
}

/** A deck-building card game: rows of supply piles, money and score piles, and each player's deck. */
function cards(k, top) {
  const pile = (x, z, color, height, turn = 0) => {
    k.box('solid', 0xf1e4c8, 0.08, height, 0.115, x, top + height / 2, z, turn);
    k.quad('solid', color, 0.064, 0.06, x, top + height + 0.001, z - 0.012, -PI / 2, turn);
  };
  const supply = [0x8a5ad0, 0x3a9ad8, 0xd85a3a, 0x5ab86a, 0xd8b04a, 0xb04a8a, 0x4a6ad8, 0xd88a4a, 0x6ac8b8, 0x9a7a5a];
  supply.forEach((color, i) => pile(-0.36 + (i % 5) * 0.18, -0.14 + Math.floor(i / 5) * 0.2, color, 0.02 + (i % 3) * 0.008));
  // Money (copper, silver, gold) and score piles (greens).
  [0xb86a3a, 0xb8bcc8, 0xe8c84a].forEach((color, i) => pile(-0.27 + i * 0.18, 0.28, color, 0.03));
  [0x6ab86a, 0x3a9a4a, 0x2a7a3a].forEach((color, i) => pile(-0.27 + i * 0.18, -0.34, color, 0.025));
  // Each player's draw pile, discard and a fanned hand.
  for (const s of [-1, 1]) {
    pile(s * 0.6, -0.22, 0x3a2a52, 0.02, PI / 2);
    pile(s * 0.6, 0.0, 0xb86a3a, 0.008, PI / 2 + 0.2);
    for (let c = 0; c < 5; c++) {
      k.box('solid', CREAM, 0.08, 0.003, 0.115, s * 0.62, top + 0.004 + c * 0.003, 0.22 + c * 0.03, PI / 2 + s * (c - 2) * 0.18);
    }
  }
}

/** A co-operative adventure: map tiles of forest and plain, hero figures, and a tablet showing the map. */
function quest(k, top) {
  const y = top + 0.004;
  const tiles = [[-0.2, -0.1, 0x4a7a3a], [0, -0.1, 0x8a9a5a], [0.2, -0.1, 0x6a8a4a], [0, 0.1, 0x5a6a7a], [0.2, 0.1, 0x8a7a5a], [-0.2, 0.1, 0x3a6a3a]];
  tiles.forEach(([x, z, color], i) => {
    k.box('solid', color, 0.19, 0.012, 0.19, x, y + 0.006, z, (i % 2) * 0.04);
    // Trees and rocks dotted on each tile.
    for (let t = 0; t < 3; t++) {
      const tx = x - 0.05 + ((i * 3 + t) % 4) * 0.035;
      const tz = z - 0.05 + ((i + t * 2) % 3) * 0.045;
      if (color === 0x5a6a7a) k.rock('solid', 0x8a8f9a, 0.018, tx, y + 0.02, tz, 1, 0.8, 1, 0.2, t, 0);
      else k.cone('solid', 0x2a5a2a, 0.018, 0.05, 5, tx, y + 0.035, tz);
    }
  });
  // Heroes on the map and a lurking enemy.
  for (const [x, z, color] of [[-0.05, -0.05, 0xc8c0a8], [0.05, -0.02, 0x8a6a4a], [0.22, 0.14, 0x3a3a48]]) {
    k.cyl('solid', 0x2a2a2a, 0.02, 0.022, 0.008, 8, x, y + 0.016, z);
    k.cyl('solid', color, 0.01, 0.017, 0.055, 6, x, y + 0.05, z);
    k.ball('solid', color, 0.013, x, y + 0.085, z, 1, 1, 1, 6);
  }
  // The tablet that runs the game, on a stand, its screen glowing with an old map.
  k.push(0, -0.48, 0);
  k.box('solid', 0x2a2a30, 0.42, 0.3, 0.02, 0, top + 0.17, 0, 0, -0.35);
  k.box('solid', 0x2a2a30, 0.12, 0.02, 0.14, 0, top + 0.01, 0.04);
  // Points on the screen, which leans back with the tablet.
  const screen = (w, h, x, yy, color) => k.quad('glow', color, w, h, x, top + 0.17 + yy * 0.94, 0.015 - yy * 0.34, -0.35);
  screen(0.38, 0.26, 0, 0, 0xc8b078);
  screen(0.12, 0.08, -0.1, 0.05, 0x5a8a4a);
  screen(0.09, 0.07, 0.08, -0.06, 0x5a8a4a);
  screen(0.2, 0.02, 0.02, 0.0, 0x4a7ab8);
  screen(0.06, 0.06, 0.12, 0.07, 0x8a7a6a);
  k.pop();
  // Item cards by each player.
  for (const s of [-1, 1]) {
    for (let c = 0; c < 3; c++) k.box('solid', 0xe8dcc0, 0.075, 0.003, 0.11, s * 0.62, top + 0.003, -0.15 + c * 0.13, s * 0.1);
  }
}

const mixGrey = (hex) => {
  const r = ((hex >> 16) & 255) * 0.6 + 80;
  const g = ((hex >> 8) & 255) * 0.6 + 80;
  const b = (hex & 255) * 0.6 + 80;
  return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b);
};

const DRAW = { chess, checkers, words, hexes, property, marbles, dungeon, cards, quest };

/** Draws `game` onto a table whose surface is at height `top`. */
export function drawTableGame(k, game, top) {
  (DRAW[game] ?? chess)(k, top);
}
