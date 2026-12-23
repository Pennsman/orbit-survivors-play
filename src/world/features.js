// Rock gardens with bare ground between them, landmarks to walk towards, and the soft shadows under
// whatever stands on the ground. Placement is pure and fixed by the planet seed. Five draw calls.
import * as THREE from 'three';
import { CELL_SIZE } from '../core/config.js?v=dab3088';
import { hash2, valueNoise } from './noise.js?v=dab3088';
import { createInstancer } from '../combat/instancer.js?v=dab3088';
import { createField, mesher, solid, ramp } from '../levels/classic/propKit.js?v=dab3088';
import { openGround, keepOut } from '../levels/classic/placement.js?v=dab3088';
import { rigidBend, standingProp } from '../horizonBend.js?v=dab3088';
import { themeFor } from './theme.js?v=dab3088';
import { solidify } from './solids.js?v=dab3088';

const TAU = Math.PI * 2;
const BUILT = ['industrial', 'neon-circuit', 'wreck-yard'];
const SHADOWS = 420;
// The sun stands to the left, at (-6, 7, 2.5), so shadows fall to the right of things.
const SUN = { x: 0.92, z: -0.38 };

const item = (x, z, yaw, scale, tone, sy = scale) => ({ x, z, yaw, scale, sy, tone, phase: 0 });

/** Calls `make(x, z, roll, bx, bz)` for one jittered point in each square block of the map. */
function eachBlock(map, seed, block, make) {
  const half = (map.cols * CELL_SIZE) / 2;
  const n = Math.ceil((map.cols * CELL_SIZE) / block);
  for (let bz = 0; bz < n; bz++) {
    for (let bx = 0; bx < n; bx++) {
      const x = -half + (bx + 0.2 + hash2(bx, bz, seed + 1) * 0.6) * block;
      const z = -half + (bz + 0.2 + hash2(bx, bz, seed + 2) * 0.6) * block;
      make(x, z, hash2(bx, bz, seed + 3), bx, bz);
    }
  }
}

/** Where everything stands, in map coordinates. */
export function placeFeatures(map, planet) {
  const seed = (planet.seed ^ 0xfea7) >>> 0;
  const crowd = keepOut(map);
  const out = { rocks: [], stacks: [], stones: [], crystals: [], pools: [] };

  // Landmarks: about one a screen.
  eachBlock(map, seed, 52, (x, z, h, bx, bz) => {
    if (h > 0.8 || !openGround(map, x, z, 7, 8) || crowd(x, z, 6)) return;
    const turn = hash2(bx, bz, seed + 4) * TAU;
    const kind = Math.floor(hash2(bx, bz, seed + 5) * 3);
    const big = 0.9 + hash2(bx, bz, seed + 6) * 0.5;
    if (kind === 0) out.stacks.push(item(x, z, turn, big * 1.25, 1));
    else if (kind === 1) out.crystals.push(item(x, z, turn, big * 1.2, 1));
    else {
      // A broken ring of standing stones round a glowing pool.
      out.pools.push(item(x, z, turn, 2.8 * big, 1, 1));
      for (let i = 0; i < 6; i++) {
        if (hash2(i, bx * 31 + bz, seed + 7) < 0.2) continue;
        const a = turn + (i / 6) * TAU;
        out.stones.push(item(x + Math.cos(a) * 5 * big, z + Math.sin(a) * 5 * big, -a, big, 0.9 + hash2(i, bz, seed) * 0.25,
          big * (0.75 + hash2(i, bx, seed + 8) * 0.6)));
      }
    }
  });
  const marks = [...out.stacks, ...out.crystals, ...out.pools];

  // Rock gardens: a boulder or two with rubble round them, only in some stretches.
  eachBlock(map, seed + 100, 21, (x, z, h, bx, bz) => {
    if (valueNoise(x / 55, z / 55, seed + 9) < 0.05 || h > 0.75) return;
    if (!openGround(map, x, z, 3.4, 6) || crowd(x, z, 4) || marks.some((m) => Math.hypot(m.x - x, m.z - z) < 11)) return;
    const big = 1.3 + h * 1.6;
    out.rocks.push(item(x, z, h * TAU * 7, big, 0.95 + h * 0.2, big * (0.8 + h)));
    const small = 4 + Math.floor(hash2(bx, bz, seed + 10) * 5);
    for (let i = 0; i < small; i++) {
      const a = hash2(i, bx * 57 + bz, seed + 11) * TAU;
      const d = big * 1.1 + hash2(i, bz * 57 + bx, seed + 12) * 3.2;
      const size = 0.25 + hash2(i, bx + bz, seed + 13) * 0.55;
      out.rocks.push(item(x + Math.cos(a) * d, z + Math.sin(a) * d, a * 3, size, 0.8 + size * 0.5));
    }
  });
  return out;
}

// ---- Shapes: pale greys, tinted by each planet's material colour. ----

const stone = (top) => ramp(0, 0x8a8a8a, top, 0xffffff);

function rock(built) {
  const m = mesher();
  if (built) {
    m.add(new THREE.BoxGeometry(1.3, 1, 1.3), { p: [0, 0.45, 0] }, stone(1));
    m.add(new THREE.BoxGeometry(0.8, 0.6, 0.8), { p: [0.15, 1.2, -0.1], r: [0, 0.5, 0] }, stone(1.4));
  } else {
    m.add(new THREE.DodecahedronGeometry(0.9, 0), { p: [0, 0.4, 0], s: [1, 0.8, 0.85], r: [0.2, 0.5, 0.1] }, stone(1.2));
  }
  return m.build();
}

/** A tall leaning pile of slabs with rubble at its foot. */
function stack(built) {
  const m = mesher();
  const shape = () => (built ? new THREE.BoxGeometry(1.7, 1.25, 1.7) : new THREE.DodecahedronGeometry(1, 0));
  const tiers = [[0, 0.7, 0, 1.9, 1.1], [0.25, 2.3, -0.1, 1.45, 1], [-0.1, 3.7, 0.15, 1.15, 1], [0.2, 4.9, 0, 0.8, 1.1], [0.1, 5.9, -0.1, 0.45, 1.4]];
  tiers.forEach(([x, y, z, s, tall], i) => {
    m.add(shape(), { p: [x, y, z], s: [s, s * tall * 0.75, s], r: [i * 0.11, i * 1.3, -i * 0.07] }, stone(6));
  });
  for (const [x, z, s] of [[2.1, 0.7, 0.7], [-1.9, -1.1, 0.6], [-1.3, 1.9, 0.45]]) {
    m.add(shape(), { p: [x, s * 0.4, z], s, r: [0.3, x, 0.1] }, stone(2));
  }
  return m.build();
}

function standingStone(built) {
  const m = mesher();
  if (built) {
    m.add(new THREE.CylinderGeometry(0.34, 0.55, 3.2, 6), { p: [0, 1.5, 0] }, stone(3));
    m.add(new THREE.BoxGeometry(1.1, 0.22, 1.1), { p: [0, 3.15, 0] }, 0xffffff);
  } else {
    m.add(new THREE.CylinderGeometry(0.42, 0.72, 3.2, 5), { p: [0, 1.45, 0], r: [0.06, 0.3, -0.07] }, stone(3));
    m.add(new THREE.DodecahedronGeometry(0.5, 0), { p: [-0.1, 3.1, 0.05], s: [1, 0.7, 0.9] }, 0xffffff);
  }
  return m.build();
}

/** A big cluster of glowing crystals. */
function crystals() {
  const m = mesher();
  const glow = ramp(0, 0x555555, 4.2, 0xffffff);
  const shards = [[0, 0, 4.4, 0.62, 0], [1, 0.2, 2.8, 0.45, -0.45], [-0.9, -0.3, 3.1, 0.48, 0.42], [0.1, 1, 2.2, 0.38, 0.2], [-0.3, -1, 1.7, 0.32, -0.15]];
  shards.forEach(([x, z, h, r, tilt], i) => {
    m.add(new THREE.ConeGeometry(r, h, 5), { p: [x, h * 0.45, z], r: [z * 0.3, i, tilt] }, glow);
  });
  return m.build();
}

function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.68, '#ddd');
  fade.addColorStop(1, '#000');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createFeatures(game) {
  const kit = createInstancer(game);
  const soft = shadowTexture();
  const shade = kit.instanced(
    new THREE.PlaneGeometry(2, 2, 2, 2).rotateX(-Math.PI / 2),
    kit.glow({ color: 0x000000, alphaMap: soft, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    SHADOWS,
  );
  shade.renderOrder = -1;
  shade.frustumCulled = false;

  let fields = null;
  let meshes = [];
  let map = null;
  let shadowX = 0;
  let shadowZ = 0;

  function dispose() {
    for (const mesh of meshes) {
      game.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
      mesh.count = 0; // no longer solid
    }
    meshes = [];
  }

  function prepare() {
    dispose();
    map = game.map;
    const { planet } = game;
    const theme = themeFor(planet);
    const built = BUILT.includes(planet.terrain);
    const data = placeFeatures(map, planet);
    // Part bare stone, so rocks stand out from a ground of the planet's own colour.
    const rockColor = new THREE.Color(theme.mountain.top).lerp(new THREE.Color(0xa39a8c), 0.45);
    const accent = new THREE.Color(planet.colors.accent);
    const stoneMaterial = () => solid({ color: rockColor, emissive: rockColor.clone().multiplyScalar(0.08) });
    const make = (geometry, material, list, cap, range) => {
      const field = createField(kit, geometry, material, { cap, range });
      field.set(list);
      meshes.push(field.mesh);
      return field;
    };
    fields = [
      make(rock(built), rigidBend(stoneMaterial()), data.rocks, 190, 68),
      make(stack(built), standingProp(stoneMaterial()), data.stacks, 14, 105),
      make(standingStone(built), standingProp(stoneMaterial()), data.stones, 48, 95),
      make(crystals(), standingProp(solid({ color: accent, emissive: accent.clone().multiplyScalar(0.45) })), data.crystals, 14, 105),
    ];
    for (const field of fields) solidify(field.mesh);
    // Light on the ground round the pools: walked over, never into.
    const pool = make(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).translate(0, 0.06, 0), rigidBend(new THREE.MeshBasicMaterial({
      color: accent, alphaMap: soft, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending,
    })), data.pools, 14, 95);
    fields.push(pool);
  }

  return {
    update(player) {
      if (map !== game.map) prepare();
      for (const field of fields) field.refresh(player.x, player.z);
      shade.position.set(shadowX - player.x, 0, shadowZ - player.z);
    },
    /** Lays a shadow under each solid thing (`{x, z, r, h}` in map coordinates). */
    shadows(list) {
      const { player } = game;
      shadowX = player.x;
      shadowZ = player.z;
      const yaw = Math.atan2(-SUN.z, SUN.x); // turns local +x to point away from the sun
      const count = Math.min(SHADOWS, list.length);
      for (let i = 0; i < count; i++) {
        const s = list[i];
        const long = s.r * (1.45 + Math.min(5, s.h) * 0.22);
        const off = long - s.r * 0.75;
        kit.place(shade, i, s.x - shadowX + SUN.x * off, 0.045, s.z - shadowZ + SUN.z * off, yaw, long * 1.2, 1, s.r * 1.55);
      }
      kit.commit(shade, count);
      shade.position.set(0, 0, 0);
    },
  };
}
