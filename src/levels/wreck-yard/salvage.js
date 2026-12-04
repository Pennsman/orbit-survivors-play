// Wreck Yard's graveyard of ships: bent hull ribs and torn plates jutting from the walls, wrecks that burn,
// emergency beacons that blink red and cables that spit sparks. Five draw calls; no lights, no textures, nothing
// allocated per frame. Everything stands on wall cells (fires also light the ground beside them) and the
// tall pieces shrink when they would stand between the camera and the player.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE, hash2, TAU, smooth, createMapView } from '../dressing.js?v=e2234b1';
import { rigidBend, standingProp } from '../../horizonBend.js?v=e2234b1';

const { WALL } = TILE;
const RIBS = 28;
const SLABS = 14;
const FIRES = 10;
const SPARKS = 70;
const REACH = 64;
const REFRESH = 3;

const tinted = (geometry, hex) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const block = (w, h, d, x, y, z, hex) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

/** A hull rib: a stub of keel, then a tube that climbs and bends over like a whale's rib. */
function ribGeometry() {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(0, 10.5, 0), new THREE.Vector3(5.6, 8.2, 0));
  return mergeGeometries([
    tinted(new THREE.TubeGeometry(curve, 9, 0.42, 6), 0xa8a6a0),
    tinted(new THREE.CylinderGeometry(0.75, 1, 1.4, 6).translate(0, 0.4, 0), 0x6a5c52),
    tinted(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 3, 0), new THREE.Vector3(0.1, 4, 0.9), new THREE.Vector3(0.5, 4.3, 1.6)), 3, 0.14, 4), 0x3a3a3e),
  ]);
}

/** A torn plate of hull, leaning back, with a row of dark portholes and ragged top corners. */
function slabGeometry() {
  const parts = [
    block(7, 5, 0.6, 0, 2.5, 0, 0x6a7480),
    block(7.02, 1.1, 0.64, 0, 4.45, 0, 0x2a2624),
    block(7.04, 0.5, 0.66, 0, 1.2, 0, 0x8a5434),
    tinted(new THREE.ConeGeometry(0.9, 2.2, 4).translate(-2.3, 6, 0), 0x58626e),
    tinted(new THREE.ConeGeometry(0.7, 1.6, 4).translate(2.6, 5.8, 0), 0x58626e),
  ];
  for (let i = 0; i < 5; i++) parts.push(block(0.62, 0.62, 0.2, -2.4 + i * 1.2, 3.1, 0.3, 0x090b0e));
  return mergeGeometries(parts).rotateX(-0.32);
}

export function createSalvage(game, kit) {
  const { instanced, place, commit, additive, lambert } = kit;
  const metal = (emissive) => {
    const m = lambert();
    m.vertexColors = true;
    m.emissive.set(emissive);
    return m;
  };
  // Hull ribs, leaning slabs and fires bend rigidly (each by its base) so they never tip; the glow pools follow the ground.
  // Ribs and slabs keep their full height and dither away where they would hide the fight, like the walls.
  const ribs = instanced(ribGeometry(), standingProp(metal(0x1a1612)), RIBS);
  const slabs = instanced(slabGeometry(), standingProp(metal(0x1c1410)), SLABS);
  const flames = instanced(new THREE.ConeGeometry(0.55, 1.7, 6, 1, true).translate(0, 0.85, 0), rigidBend(additive(0.8)), FIRES * 3);
  const glows = instanced(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), additive(0.5), FIRES);
  const sparks = instanced(new THREE.OctahedronGeometry(1, 0), additive(0.95), SPARKS);
  const meshes = [ribs, slabs, flames, glows, sparks];
  const color = new THREE.Color();
  const view = createMapView(game);

  const rib = { x: new Float32Array(RIBS), z: new Float32Array(RIBS), s: new Float32Array(RIBS), yaw: new Float32Array(RIBS), n: 0 };
  const slab = { x: new Float32Array(SLABS), z: new Float32Array(SLABS), s: new Float32Array(SLABS), yaw: new Float32Array(SLABS), n: 0 };
  const fire = { x: new Float32Array(FIRES), z: new Float32Array(FIRES), s: new Float32Array(FIRES), n: 0 };
  let lastX = 1e9;
  let lastZ = 1e9;
  let clock = 0;

  function scan(px, pz) {
    lastX = px;
    lastZ = pz;
    const { seed } = view;
    const pc = view.cx(px);
    const pr = view.cz(pz);
    const w = Math.ceil(REACH / 4);
    rib.n = slab.n = fire.n = 0;
    for (let r = pr - w; r <= pr + w; r++) {
      for (let c = pc - w; c <= pc + w; c++) {
        if (view.tile(c, r) !== WALL) continue;
        const x = view.x(c);
        const z = view.z(r);
        if ((x - px) ** 2 + (z - pz) ** 2 > REACH * REACH) continue;
        const roll = hash2(c, r, seed + 1);
        if (roll < 0.16 && rib.n < RIBS) {
          const i = rib.n++;
          rib.x[i] = x;
          rib.z[i] = z;
          rib.s[i] = 0.8 + hash2(c, r, seed + 2) * 0.6;
          // Ribs in one neighbourhood all lean the same way, like the ribcage of one buried ship.
          rib.yaw[i] = hash2(c >> 2, r >> 2, seed + 3) * TAU + (hash2(c, r, seed + 4) - 0.5) * 0.3;
        } else if (roll > 0.94 && slab.n < SLABS) {
          const i = slab.n++;
          slab.x[i] = x;
          slab.z[i] = z;
          slab.s[i] = 0.85 + hash2(c, r, seed + 5) * 0.4;
          slab.yaw[i] = hash2(c >> 1, r >> 1, seed + 6) * TAU;
        } else if (roll > 0.905 && roll <= 0.94 && fire.n < FIRES) {
          const i = fire.n++;
          fire.x[i] = x;
          fire.z[i] = z;
          fire.s[i] = 0.9 + hash2(c, r, seed + 7) * 0.7;
        }
      }
    }
  }

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
      lastX = 1e9;
    },
    draw(sim, dt) {
      const { player } = game;
      if (view.sync()) lastX = 1e9;
      clock += dt;
      const px = player.x;
      const pz = player.z;
      if ((px - lastX) ** 2 + (pz - lastZ) ** 2 > REFRESH * REFRESH) scan(px, pz);
      const fade = (x, z) => 1 - smooth((Math.hypot(x, z) - (REACH - 12)) / 12);

      for (let i = 0; i < rib.n; i++) {
        const x = rib.x[i] - px;
        const z = rib.z[i] - pz;
        const s = rib.s[i] * Math.max(fade(x, z), 0.001);
        place(ribs, i, x, 0, z, rib.yaw[i], rib.s[i], s, rib.s[i]);
        ribs.setColorAt(i, color.setRGB(0.9 + hash2(i, 1, 5) * 0.3, 0.85 + hash2(i, 2, 5) * 0.2, 0.85));
      }
      commit(ribs, rib.n);

      let sp = 0;
      const spark = (x, y, z, size, hex, bright) => {
        if (sp >= SPARKS) return;
        place(sparks, sp, x, y, z, clock * 9 + sp, size);
        sparks.setColorAt(sp++, color.setHex(hex).multiplyScalar(bright));
      };
      for (let i = 0; i < slab.n; i++) {
        const x = slab.x[i] - px;
        const z = slab.z[i] - pz;
        const f = Math.max(fade(x, z), 0.001);
        const s = slab.s[i];
        place(slabs, i, x, 0, z, slab.yaw[i], s, s * f, s);
        slabs.setColorAt(i, color.setRGB(1, 1, 1));
        if (f < 0.5) continue;
        const cos = Math.cos(slab.yaw[i]);
        const sin = Math.sin(slab.yaw[i]);
        // An emergency beacon on the top edge, blinking on its own beat.
        const on = (clock * 0.9 + hash2(i, 3, 9)) % 1 < 0.32;
        if (on) spark(x + cos * 2.7 * s, 5.6 * s * f, z - sin * 2.7 * s, 0.42, 0xff3a22, 1);
        // Torn cable: a flash of sparks somewhere along the plate, a few times a second.
        const bucket = Math.floor(clock * 7 + i * 3.1);
        if (hash2(bucket, i, 11) > 0.55) {
          const lx = (hash2(bucket, i, 12) - 0.5) * 6 * s;
          spark(x + cos * lx, (1.5 + hash2(bucket, i, 13) * 4) * s * f, z - sin * lx, 0.15 + hash2(bucket, i, 14) * 0.12, 0xd8ecff, 1);
          spark(x + cos * lx * 0.9 + 0.3, (1.2 + hash2(bucket, i, 15) * 3) * s * f, z - sin * lx * 0.9, 0.1, 0xffc860, 0.9);
        }
      }
      commit(slabs, slab.n);

      let fl = 0;
      for (let i = 0; i < fire.n; i++) {
        const x = fire.x[i] - px;
        const z = fire.z[i] - pz;
        const f = fade(x, z);
        const s = fire.s[i];
        for (let k = 0; k < 3; k++) {
          const wob = 0.65 + 0.35 * Math.sin(clock * (9 + k * 3.7) + i * 2 + k);
          const a = i + k * 2.1;
          place(flames, fl, x + Math.cos(a) * 0.9 * s, 2.2, z + Math.sin(a) * 0.9 * s, clock * 2 + a,
            (1.3 + k * 0.2) * s * f, (1.9 + k * 0.7) * wob * s * f, (1.3 + k * 0.2) * s * f);
          flames.setColorAt(fl++, color.setHex(k === 1 ? 0xffd25a : 0xff6a1c).multiplyScalar(0.55 + wob * 0.45));
        }
        place(glows, i, x, 0.07, z, 0, 6 * s * f);
        glows.setColorAt(i, color.setHex(0xff7a22).multiplyScalar(0.18 + 0.08 * Math.sin(clock * 11 + i * 3)));
        // Embers.
        const e = (clock * 0.7 + i * 0.37) % 1;
        spark(x + Math.sin(i + e * 7) * 0.8, 3 + e * 6, z + Math.cos(i * 2 + e * 5) * 0.8, 0.14 * (1 - e) * f, 0xff9a3a, 1 - e);
      }
      commit(flames, fl);
      commit(glows, fire.n);
      commit(sparks, sp);
    },
  };
}
