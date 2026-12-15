// Brood Hollow's living hive: tendon columns that throb with the hive's heartbeat, clutches of eggs that
// shudder and hatch, spores drifting up out of the flesh, and a red pulse round the edge of the screen that
// beats faster the more creatures are awake. Four draw calls and one CSS layer; no lights, no textures, nothing
// allocated per frame. Everything stands on walls or small on open ground and never on a site.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE, hash2, TAU, smooth, createMapView, createOverlay } from '../dressing.js?v=f47e5cd';
import { standingProp } from '../../horizonBend.js?v=f47e5cd';
import { solidify } from '../../world/solids.js?v=f47e5cd';

const { GROUND, WALL } = TILE;
const PILLARS = 26;
const CLUTCHES = 12;
const SPORES = 90;
const SPORE_BOX = 46;
const REACH = 62;      // props this far from the player are drawn
const REFRESH = 3;     // units of travel between re-scans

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

/** A swollen tendon: a tapering stalk, pale knuckles of bone and a glowing bud on top. */
function pillarGeometry() {
  const parts = [tinted(new THREE.CylinderGeometry(0.26, 0.55, 5, 7, 1).translate(0, 2.5, 0), 0xb04a68)];
  for (const [y, r] of [[1.1, 0.7], [2.9, 0.55], [4.3, 0.42]]) {
    parts.push(tinted(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.8, 1).translate(0, y, 0), 0xe8b0a8));
  }
  parts.push(tinted(new THREE.IcosahedronGeometry(0.38, 1).translate(0, 5.2, 0), 0xffb22e));
  return mergeGeometries(parts);
}

/** Five eggs heaped together, with a couple of cracked, glowing ones. */
function clutchGeometry() {
  const parts = [];
  const eggs = [[0, 0.62, 0, 0.62, 0xf0d8b8], [0.78, 0.45, 0.2, 0.46, 0xe8c090], [-0.7, 0.42, 0.34, 0.44, 0xf0d8b8],
    [0.2, 0.4, -0.78, 0.42, 0xe8c090], [-0.3, 0.98, -0.1, 0.36, 0xffb22e]];
  for (const [x, y, z, r, hex] of eggs) parts.push(tinted(new THREE.IcosahedronGeometry(r, 1).scale(0.92, 1.18, 0.92).translate(x, y, z), hex));
  return mergeGeometries(parts);
}

export function createHive(game, kit) {
  const { instanced, place, commit, additive } = kit;
  // Pillars and egg clutches bend rigidly (each by its base) so they never lean, keep their full height and dither away
  // where they would hide the fight, like the walls. The flat halos follow the ground.
  const material = (emissive) => standingProp(new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true, emissive }));
  const pillars = instanced(pillarGeometry(), material(0x3a0c1c), PILLARS);
  const clutches = instanced(clutchGeometry(), material(0x3a2008), CLUTCHES);
  solidify(clutches);
  const halos = instanced(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), additive(0.5), CLUTCHES);
  const spores = instanced(new THREE.OctahedronGeometry(1, 0), additive(0.85), SPORES);
  const meshes = [pillars, clutches, halos, spores];
  const color = new THREE.Color();
  const view = createMapView(game);
  // Red at the edges of the screen, throbbing.
  const veil = createOverlay(game, 'background:radial-gradient(ellipse at 50% 55%,rgba(120,0,30,0) 28%,rgba(170,10,60,0.85) 92%);');

  const pillar = { x: new Float32Array(PILLARS), z: new Float32Array(PILLARS), h: new Float32Array(PILLARS), yaw: new Float32Array(PILLARS), n: 0 };
  const clutch = { x: new Float32Array(CLUTCHES), z: new Float32Array(CLUTCHES), s: new Float32Array(CLUTCHES), ph: new Float32Array(CLUTCHES), n: 0 };
  let lastX = 1e9;
  let lastZ = 1e9;
  let clock = 0;
  let beat = 0;
  let pulse = 0;

  function scan(px, pz) {
    lastX = px;
    lastZ = pz;
    const { seed } = view;
    const pc = view.cx(px);
    const pr = view.cz(pz);
    const w = Math.ceil(REACH / 4);
    pillar.n = clutch.n = 0;
    for (let r = pr - w; r <= pr + w; r++) {
      for (let c = pc - w; c <= pc + w; c++) {
        const t = view.tile(c, r);
        if (t !== WALL && t !== GROUND) continue;
        const x = view.x(c);
        const z = view.z(r);
        if ((x - px) ** 2 + (z - pz) ** 2 > REACH * REACH) continue;
        if (t === WALL) {
          if (hash2(c, r, seed + 1) > 0.2 || pillar.n >= PILLARS) continue;
          const i = pillar.n++;
          pillar.x[i] = x + (hash2(c, r, seed + 2) - 0.5) * 2;
          pillar.z[i] = z + (hash2(c, r, seed + 3) - 0.5) * 2;
          pillar.h[i] = 1.1 + hash2(c, r, seed + 4) * 0.9;
          pillar.yaw[i] = hash2(c, r, seed + 5) * TAU;
        } else if (hash2(c, r, seed + 6) < 0.03 && clutch.n < CLUTCHES && !view.near(x, z, 9)) {
          // Only on open ground with ground all round, so no clutch sits in a doorway.
          let open = true;
          for (let dz = -1; dz <= 1 && open; dz++) for (let dx = -1; dx <= 1; dx++) if (view.tile(c + dx, r + dz) !== GROUND) { open = false; break; }
          if (!open) continue;
          const i = clutch.n++;
          clutch.x[i] = x;
          clutch.z[i] = z;
          clutch.s[i] = 0.8 + hash2(c, r, seed + 7) * 0.5;
          clutch.ph[i] = hash2(c, r, seed + 8);
        }
      }
    }
  }

  return {
    clear() {
      for (const mesh of meshes) mesh.count = 0;
      veil.hide();
      lastX = 1e9;
    },
    /** The hive's pulse, 0..1 (lub-dub). `awake` is how many creatures are alive. */
    draw(sim, dt) {
      const { player } = game;
      if (view.sync()) lastX = 1e9;
      clock += dt;
      const bpm = 52 + Math.min(40, sim.enemies.count * 0.35);
      beat = (beat + (dt * bpm) / 60) % 1;
      const lub = Math.exp(-(((beat - 0.02) / 0.06) ** 2));
      const dub = 0.65 * Math.exp(-(((beat - 0.24) / 0.07) ** 2));
      pulse = Math.max(lub, dub);
      veil.set(0.45 + pulse * 0.55);

      const px = player.x;
      const pz = player.z;
      if ((px - lastX) ** 2 + (pz - lastZ) ** 2 > REFRESH * REFRESH) scan(px, pz);

      const fade = (x, z) => 1 - smooth((Math.hypot(x, z) - (REACH - 10)) / 10);
      for (let i = 0; i < pillar.n; i++) {
        const x = pillar.x[i] - px;
        const z = pillar.z[i] - pz;
        const f = fade(x, z);
        const swell = 1 + pulse * 0.16 + Math.sin(clock * 1.3 + i) * 0.03;
        place(pillars, i, x, 0, z, pillar.yaw[i], swell, pillar.h[i] * Math.max(f, 0.001), swell);
        pillars.setColorAt(i, color.setRGB(0.9 + pulse * 0.4, 0.8 + pulse * 0.1, 0.85));
      }
      commit(pillars, pillar.n);

      for (let i = 0; i < clutch.n; i++) {
        const x = clutch.x[i] - px;
        const z = clutch.z[i] - pz;
        const f = fade(x, z);
        // Every so often a clutch trembles, glows and bursts its shells.
        const cycle = (clock / 11 + clutch.ph[i]) % 1;
        const hatching = cycle > 0.88 ? (cycle - 0.88) / 0.12 : 0;
        const shake = Math.sin(clock * 38 + i * 5) * 0.05 * hatching;
        const s = clutch.s[i] * f * (1 + pulse * 0.05 + hatching * 0.12);
        place(clutches, i, x + shake, 0, z, i * 1.7, s, s * (1 - hatching * 0.15), s);
        clutches.setColorAt(i, color.setRGB(1 + hatching, 1 + hatching * 0.6, 1));
        place(halos, i, x, 0.07, z, 0, 2.4 * clutch.s[i] * f);
        halos.setColorAt(i, color.setHex(0xff9a1e).multiplyScalar(0.12 + pulse * 0.2 + hatching * 0.6));
      }
      commit(clutches, clutch.n);
      commit(halos, clutch.n);

      // Spores climb out of the ground, glowing in time with the beat. They wrap round the player.
      const half = SPORE_BOX / 2;
      for (let i = 0; i < SPORES; i++) {
        const a = hash2(i, 1, 77);
        const b = hash2(i, 2, 77);
        const rise = (clock * (0.35 + b * 0.4) + a * 9) % 9;
        let x = a * SPORE_BOX + Math.sin(clock * 0.4 + i) * 1.5 - px;
        let z = b * SPORE_BOX + Math.cos(clock * 0.33 + i * 1.3) * 1.5 - pz;
        x -= SPORE_BOX * Math.floor(x / SPORE_BOX) + half;
        z -= SPORE_BOX * Math.floor(z / SPORE_BOX) + half;
        const edge = 1 - smooth((Math.max(Math.abs(x), Math.abs(z)) - half * 0.6) / (half * 0.4));
        const life = Math.sin((rise / 9) * Math.PI);
        const size = (0.1 + hash2(i, 3, 77) * 0.12) * (0.5 + life) * edge;
        place(spores, i, x, 0.4 + rise, z, clock + i, size);
        const hue = i % 3;
        spores.setColorAt(i, color.setHex(hue === 0 ? 0x7dffd8 : hue === 1 ? 0xffc050 : 0xff8ac0).multiplyScalar((0.35 + pulse * 0.65) * life));
      }
      commit(spores, SPORES);
    },
  };
}
