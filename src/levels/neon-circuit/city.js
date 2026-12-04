// Neon Circuit's derelict machine city: a lane grid on the floor with data pulses racing along it, dark towers
// with flickering neon trim standing on the walls, glitching holo-billboards high above them and a CRT layer of
// scanlines over the whole screen. When time is stopped the pulses freeze and the screen goes cold.
// Five draw calls and three CSS layers; no lights, no textures, nothing allocated per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE, hash2, TAU, smooth, createMapView, createOverlay } from '../dressing.js?v=e2234b1';
import { standingProp } from '../../horizonBend.js?v=e2234b1';

const { GROUND, WALL } = TILE;
const LANE = 12;          // distance between the lanes of the floor grid
const REACH = 48;         // lanes and pulses are drawn this far round the player
const SPAN = REACH * 2;
const SEGMENTS = 170;
const PULSES = 70;
const TOWERS = 30;
const BOARDS = 14;
const REFRESH = 4;
const CYAN = 0x28f0ff;
const MAGENTA = 0xff2fd0;
const GREEN = 0x7dff6a;
const HUES = [CYAN, MAGENTA, GREEN, CYAN];

const tinted = (geometry, shade) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3).fill(shade);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const box = (w, h, d, x, y, z, shade = 1) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), shade);

/** A pulse: a bright head with a fading tail, lying along +Z. */
const pulseGeometry = () => mergeGeometries([
  box(0.26, 0.12, 0.9, 0, 0, 0.45, 1), box(0.2, 0.1, 1.4, 0, 0, -0.7, 0.5), box(0.14, 0.08, 1.8, 0, 0, -2.2, 0.22),
]);

/** A tower of unit height: dark slab, stepped crown. */
function towerGeometry() {
  const dark = new THREE.Color(0x141a32);
  const parts = [box(3.2, 1, 3.2, 0, 0.5, 0, 1), box(2.2, 0.35, 2.2, 0, 1.17, 0, 1.3), box(0.2, 0.5, 0.2, 0, 1.6, 0, 1.6)];
  for (const g of parts) {
    const a = g.attributes.color;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, dark.r * a.getX(i), dark.g * a.getX(i), dark.b * a.getX(i));
  }
  return mergeGeometries(parts);
}

/** The neon on a tower: window bands round it and a lit strip up each corner. */
function trimGeometry() {
  const parts = [];
  for (const y of [0.2, 0.4, 0.6, 0.8]) parts.push(box(3.28, 0.018, 3.28, 0, y, 0, 0.8));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.09, 1, 0.09, sx * 1.62, 0.5, sz * 1.62, 1));
  parts.push(box(2.26, 0.03, 2.26, 0, 1.2, 0, 1), box(0.34, 0.34, 0.34, 0, 1.75, 0, 1.2));
  return mergeGeometries(parts);
}

/** A holo-billboard in the XY plane: a frame, three lines of "text" and a glyph. */
function boardGeometry() {
  const parts = [];
  for (const y of [-1.3, 1.3]) parts.push(box(5.2, 0.12, 0.04, 0, y, 0, 1));
  for (const x of [-2.6, 2.6]) parts.push(box(0.12, 2.72, 0.04, x, 0, 0, 1));
  parts.push(box(3, 0.22, 0.03, -0.6, 0.7, 0, 0.55), box(2.2, 0.22, 0.03, -1, 0.1, 0, 0.4), box(3.4, 0.22, 0.03, -0.4, -0.5, 0, 0.3));
  parts.push(box(0.9, 0.9, 0.03, 1.8, 0.25, 0, 0.7));
  return mergeGeometries(parts);
}

export function createCity(game, kit) {
  const { instanced, place, commit, additive, lambert } = kit;
  const glowing = (opacity) => {
    const m = additive(opacity);
    m.vertexColors = true;
    return m;
  };
  const dark = lambert();
  dark.vertexColors = true;
  const lanes = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.55), SEGMENTS);
  const pulses = instanced(pulseGeometry(), glowing(0.95), PULSES);
  // Towers, their trims and the billboards bend rigidly (each by its base) so they never lean, keep their full height
  // and dither away where they would hide the fight, like the walls. Lanes follow the ground.
  const towers = instanced(towerGeometry(), standingProp(dark), TOWERS);
  const trims = instanced(trimGeometry(), standingProp(glowing(0.85)), TOWERS);
  const boards = instanced(boardGeometry(), standingProp(glowing(0.8)), BOARDS);
  const meshes = [lanes, pulses, towers, trims, boards];
  const color = new THREE.Color();
  const view = createMapView(game);

  const scan = createOverlay(game, 'background:repeating-linear-gradient(0deg,rgba(0,8,24,0) 0,rgba(0,8,24,0) 2px,rgba(0,8,24,0.22) 2px,rgba(0,8,24,0.22) 3px);');
  const glitch = createOverlay(game, 'bottom:auto;height:7%;background:linear-gradient(rgba(40,240,255,0),rgba(40,240,255,0.16),rgba(255,47,208,0.1),rgba(40,240,255,0));');
  const cold = createOverlay(game, 'background:radial-gradient(ellipse at 50% 55%,rgba(30,70,255,0.08) 20%,rgba(10,30,200,0.5) 100%);');

  const tower = { x: new Float32Array(TOWERS), z: new Float32Array(TOWERS), h: new Float32Array(TOWERS), w: new Float32Array(TOWERS), yaw: new Float32Array(TOWERS), hue: new Uint8Array(TOWERS), n: 0 };
  const board = { x: new Float32Array(BOARDS), z: new Float32Array(BOARDS), y: new Float32Array(BOARDS), yaw: new Float32Array(BOARDS), hue: new Uint8Array(BOARDS), n: 0 };
  let lastX = 1e9;
  let lastZ = 1e9;
  let clock = 0;   // real time: flicker and glitches
  let flow = 0;    // the data's own time: it stands still while time is stopped
  let cool = 0;

  const floor = (x, z) => view.tile(view.cx(x), view.cz(z)) === GROUND;

  function scanMap(px, pz) {
    lastX = px;
    lastZ = pz;
    const { seed } = view;
    // The lane grid, over open floor only.
    let n = 0;
    const m0 = Math.floor((px - REACH) / LANE);
    const m1 = Math.floor((px + REACH) / LANE);
    const k0 = Math.floor((pz - REACH) / LANE);
    const k1 = Math.floor((pz + REACH) / LANE);
    for (let k = k0; k <= k1; k++) {
      for (let m = m0; m <= m1; m++) {
        const x = m * LANE;
        const z = k * LANE;
        // One segment east of the crossing and one south of it.
        for (let axis = 0; axis < 2 && n < SEGMENTS; axis++) {
          const cx = x + (axis ? 0 : LANE / 2);
          const cz = z + (axis ? LANE / 2 : 0);
          if (Math.hypot(cx - px, cz - pz) > REACH + 4) continue;
          const ax = axis ? 0 : LANE / 2 - 0.5;
          const az = axis ? LANE / 2 - 0.5 : 0;
          if (!floor(cx, cz) || !floor(cx - ax, cz - az) || !floor(cx + ax, cz + az)) continue;
          const lit = hash2(m, k, seed + 9 + axis) < 0.5;
          place(lanes, n, cx, 0.05, cz, 0, axis ? 0.09 : LANE - 0.4, 0.03, axis ? LANE - 0.4 : 0.09);
          lanes.setColorAt(n++, color.setHex((m + k + axis) & 1 ? MAGENTA : CYAN).multiplyScalar(lit ? 0.22 : 0.1));
        }
      }
    }
    commit(lanes, n);

    tower.n = board.n = 0;
    const pc = view.cx(px);
    const pr = view.cz(pz);
    const w = Math.ceil((REACH + 14) / 4);
    for (let r = pr - w; r <= pr + w; r++) {
      for (let c = pc - w; c <= pc + w; c++) {
        if (view.tile(c, r) !== WALL) continue;
        const x = view.x(c);
        const z = view.z(r);
        if ((x - px) ** 2 + (z - pz) ** 2 > (REACH + 14) ** 2) continue;
        const roll = hash2(c, r, seed + 1);
        if (roll < 0.3 && tower.n < TOWERS) {
          const i = tower.n++;
          tower.x[i] = x;
          tower.z[i] = z;
          tower.h[i] = 5 + hash2(c, r, seed + 2) * 11;
          tower.w[i] = 0.8 + hash2(c, r, seed + 3) * 0.5;
          tower.yaw[i] = (hash2(c, r, seed + 4) < 0.5 ? 0 : 0.35);
          tower.hue[i] = Math.floor(hash2(c, r, seed + 5) * 4);
        } else if (roll > 0.93 && board.n < BOARDS) {
          const i = board.n++;
          board.x[i] = x;
          board.z[i] = z;
          board.y[i] = 8 + hash2(c, r, seed + 6) * 4;
          board.yaw[i] = hash2(c, r, seed + 7) * TAU;
          board.hue[i] = Math.floor(hash2(c, r, seed + 8) * 4);
        }
      }
    }
  }

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
      scan.hide();
      glitch.hide();
      cold.hide();
      lastX = 1e9;
      cool = 0;
    },
    draw(sim, dt) {
      const { player } = game;
      if (view.sync()) lastX = 1e9;
      const { state } = sim.ability;
      const stopped = state.id === 'neon-circuit-stop' && state.active > 0;
      clock += dt;
      if (!stopped) flow += dt;
      cool += ((stopped ? 1 : 0) - cool) * Math.min(1, dt * 6);
      const px = player.x;
      const pz = player.z;
      if ((px - lastX) ** 2 + (pz - lastZ) ** 2 > REFRESH * REFRESH) scanMap(px, pz);
      lanes.position.set(-px, 0, -pz);

      scan.set(1);
      cold.set(cool);
      // Every nine seconds a glitch band rolls down the screen.
      const sweep = (clock % 9) / 1.6;
      if (sweep < 1) {
        glitch.set(0.9);
        glitch.el.style.transform = `translateY(${Math.round(sweep * 105)}vh)`;
      } else glitch.set(0);

      // Data pulses race along the lanes.
      let n = 0;
      for (let i = 0; i < PULSES; i++) {
        const axis = i & 1;
        const dir = i & 2 ? 1 : -1;
        const speed = 9 + hash2(i, 1, 31) * 12;
        const across = axis ? px : pz;
        const lane = (Math.floor(across / LANE) + ((i * 5) % 9) - 4) * LANE;
        const base = hash2(i, 2, 31) * SPAN;
        const alongPlayer = axis ? pz : px;
        let rel = base + flow * speed * dir - alongPlayer;
        rel -= SPAN * Math.floor(rel / SPAN) + REACH;
        const side = lane - across;
        const edge = (1 - smooth((Math.abs(rel) - 34) / 14)) * (1 - smooth((Math.abs(side) - 34) / 14));
        if (edge <= 0.01) continue;
        const wx = axis ? lane : px + rel;
        const wz = axis ? pz + rel : lane;
        if (!floor(wx, wz)) continue;
        place(pulses, n, wx - px, 0.09, wz - pz, axis ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2), 1);
        pulses.setColorAt(n++, color.setHex(stopped ? 0x8aa8ff : (Math.floor(lane / LANE) & 1 ? MAGENTA : CYAN)).multiplyScalar(edge * (0.6 + 0.4 * hash2(i, 3, 31))));
      }
      commit(pulses, n);

      // Towers: dark slabs with trim that stutters. Where they would hide the player they dither (see standingProp).
      for (let i = 0; i < tower.n; i++) {
        const x = tower.x[i] - px;
        const z = tower.z[i] - pz;
        const f = 1 - smooth((Math.hypot(x, z) - (REACH + 2)) / 12);
        const h = tower.h[i] * Math.max(f, 0.001);
        place(towers, i, x, 0, z, tower.yaw[i], tower.w[i], h, tower.w[i]);
        towers.setColorAt(i, color.setRGB(1, 1, 1));
        place(trims, i, x, 0, z, tower.yaw[i], tower.w[i], h, tower.w[i]);
        const flick = hash2(Math.floor(clock * 7) + i * 13, i, 5) > 0.93 ? 0.15 : 1;
        trims.setColorAt(i, color.setHex(HUES[tower.hue[i]]).multiplyScalar(0.85 * flick * (stopped ? 0.4 : 1)));
      }
      commit(towers, tower.n);
      commit(trims, tower.n);

      // Billboards hover high above the walls and glitch.
      for (let i = 0; i < board.n; i++) {
        const x = board.x[i] - px;
        const z = board.z[i] - pz;
        const f = 1 - smooth((Math.hypot(x, z) - (REACH + 2)) / 12);
        const tick = Math.floor(clock * 11) + i * 17;
        const bad = hash2(tick, i, 6) > 0.9;
        const jump = bad ? (hash2(tick, i, 7) - 0.5) * 1.6 : 0;
        place(boards, i, x + jump, board.y[i] + Math.sin(clock * 0.8 + i) * 0.4, z, board.yaw[i] + Math.sin(clock * 0.3 + i) * 0.15,
          1 + (bad ? 0.2 : 0), Math.max(f, 0.001) * (bad ? 0.6 : 1), 1);
        boards.setColorAt(i, color.setHex(HUES[board.hue[i]]).multiplyScalar((bad ? 0.35 : 0.8) * (stopped ? 0.4 : 1)));
      }
      commit(boards, board.n);
    },
  };
}
