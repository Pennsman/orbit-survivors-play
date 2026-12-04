// Tidal Shelf water: a knee-deep, translucent sheet over the whole level that sloshes as things move through it.
//
// One draw call for the sheet: a grid that follows the player (snapped, so waves never swim) shaded by
// a patched MeshBasicMaterial. A few analytic swells, a caustic shimmer, shoreline foam (from a tiny
// per-cell mask of the map) and a ring buffer of ripple events are all summed in the fragment shader.
// One more draw call for the spray. Nothing here allocates per frame.
import * as THREE from 'three';
import { CELL_SIZE, PAD_RADIUS, VIEW_RADIUS } from '../../core/config.js?v=e2234b1';
import { TILE, tileAtCell } from '../../core/map.js?v=e2234b1';
import { applyHorizonBend } from '../../horizonBend.js?v=e2234b1';
import { CAPS } from '../../combat/balance.js?v=e2234b1';

export const WATER_Y = 0.6;      // about two feet: the player stands about 2.5 units tall
const SIZE = 240;                // the sheet covers the view radius all round
const SEGMENTS = 96;
const SPACING = SIZE / SEGMENTS; // the sheet moves in steps of this, so the waves stay put
const SMALL = 64;                // ripple slots for footfalls and wakes
const BIG = 16;                  // and for things that must not be overwritten at once: blasts, slams, waves
const RIPPLES = SMALL + BIG;
const CLEARINGS = 4;             // places where the water thins so markers stay readable
const SPRAY = 240;
const GRAVITY = 15;
const WAKE_RANGE = 40;           // enemies farther than this leave no wake

const vertexHead = /* glsl */ `
uniform vec2 uSnap;
uniform float uTime;
varying vec2 vMap;
varying vec3 vRender;`;

const vertexBody = /* glsl */ `
vMap = position.xz + uSnap;
transformed.y += sin(dot(vMap, vec2(0.8, 0.6)) * 0.55 + uTime * 0.9) * 0.035
  + sin(dot(vMap, vec2(-0.5, 0.87)) * 0.9 + uTime * 1.25 + 1.3) * 0.025;
vRender = (modelMatrix * vec4(transformed, 1.0)).xyz;`;

const fragmentHead = /* glsl */ `
uniform float uTime;
uniform vec4 uRipples[${RIPPLES}];
uniform vec3 uClear[${CLEARINGS}];
uniform sampler2D uMask;
uniform vec2 uMaskScale;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uShore;
uniform vec3 uSky;
varying vec2 vMap;
varying vec3 vRender;`;

const fragmentBody = /* glsl */ `
{
  vec2 p = vMap;
  float t = uTime;
  vec3 mask = texture2D(uMask, p * uMaskScale + 0.5).rgb;
  float solid = mask.r;
  float ravine = mask.g;
  float river = mask.b;

  // Gentle swell: the gradient of a few travelling waves.
  vec2 slope = vec2(0.0);
  slope += vec2(0.80, 0.60) * (cos(dot(p, vec2(0.80, 0.60)) * 0.55 + t * 0.9) * 0.05);
  slope += vec2(-0.50, 0.87) * (cos(dot(p, vec2(-0.50, 0.87)) * 0.9 + t * 1.25 + 1.3) * 0.05);
  slope += vec2(0.20, -0.98) * (cos(dot(p, vec2(0.20, -0.98)) * 1.7 + t * 1.7 + 2.1) * 0.05);
  slope += vec2(0.62, -0.78) * (cos(dot(p, vec2(0.62, -0.78)) * 3.7 + t * 2.9 + 4.2) * 0.04);
  slope += vec2(-0.90, -0.43) * (cos(dot(p, vec2(-0.90, -0.43)) * 2.9 + t * 2.3 + 0.4) * 0.045);

  // Ripples: rings that spread, thin out and fade.
  float rise = 0.0;
  float crest = 0.0;
  vec2 push = vec2(0.0);
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = t - r.z;
    float s = r.w;
    float life = 1.0 + 0.7 * s;
    if (s <= 0.0 || age < 0.0 || age > life) continue;
    float a = age / life;
    float front = age * (2.4 + 1.4 * s);
    float w = 0.45 + 0.8 * a * (1.0 + 0.3 * s);
    vec2 dv = p - r.xy;
    float d2 = dot(dv, dv);
    float reach = front + 2.6 * w;
    if (d2 > reach * reach) continue;
    float d = sqrt(d2);
    float x = d - front;
    float env = exp(-x * x / (w * w));
    float fade = (1.0 - a) * (1.0 - a);
    float amp = min(s * 1.3 * fade / (1.0 + front * 0.35), 1.6);
    float ph = x * 4.2;
    float h = amp * cos(ph) * env;
    float dh = amp * env * (-4.2 * sin(ph) - 2.0 * x / (w * w) * cos(ph));
    rise += h;
    crest += amp * env * (0.5 + 0.5 * cos(ph));
    push += dv / max(d, 0.001) * dh;
  }
  slope += push * 0.3;

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 V = normalize(cameraPosition - vRender);
  float facing = clamp(dot(N, V), 0.0, 1.0);
  float fres = clamp(0.07 + 0.75 * pow(1.0 - facing, 2.5), 0.0, 0.8);
  vec3 H = normalize(normalize(vec3(0.3, 0.45, -0.85)) + V);
  float spec = pow(max(dot(N, H), 0.0), 180.0) * 0.6;

  // Depth: rivers and ravines run deeper, so the sheet darkens and turns opaque over them.
  float depth = clamp(river * 0.6 + ravine, 0.0, 1.0);
  float shore = smoothstep(0.1, 0.5, solid);
  vec3 col = mix(uShallow, uDeep, depth);
  col = mix(col, uShore, shore * (1.0 - depth) * 0.55);
  float alpha = mix(0.4, 0.88, depth);
  alpha = mix(alpha, 0.28, shore * (1.0 - depth));

  // Caustic shimmer across the seabed.
  vec2 q = p * 0.42;
  float c1 = sin(q.x * 2.1 + t * 0.55 + sin(q.y * 1.7 - t * 0.4) * 1.4);
  float c2 = sin(q.y * 2.3 - t * 0.5 + sin(q.x * 1.9 + t * 0.35) * 1.4);
  float caustic = pow(clamp(1.0 - abs(c1 + c2) * 0.5, 0.0, 1.0), 9.0) * (1.0 - depth) * (1.0 - smoothstep(18.0, 60.0, length(vRender.xz)));
  col += caustic * vec3(0.16, 0.26, 0.22);
  alpha += caustic * 0.04;

  // Foam where walls, mountains and banks meet the water, lapping with the swell.
  float lap = sin(t * 1.4 + p.x * 0.7 + p.y * 0.5) * 0.05 + sin(t * 2.3 - p.x * 1.3 + p.y) * 0.025;
  float grain = 0.6 + 0.4 * sin(p.x * 3.3 + t * 0.8) * sin(p.y * 3.7 - t * 0.7);
  float edge = (1.0 - smoothstep(0.0, 0.15, abs(solid + lap - 0.5))) * grain;
  edge += (1.0 - smoothstep(0.0, 0.2, abs(solid + lap - 0.32))) * grain * 0.3;
  edge += (1.0 - smoothstep(0.0, 0.12, abs(ravine + lap - 0.5))) * grain * 0.5;
  edge += (1.0 - smoothstep(0.0, 0.12, abs(river + lap * 0.5 - 0.5))) * grain * 0.35;
  float foam = clamp(edge + smoothstep(0.3, 0.95, crest) * 0.8, 0.0, 1.0);

  // Markers (the pad, cages) keep clear water.
  float clear = 0.0;
  for (int i = 0; i < ${CLEARINGS}; i++) {
    vec3 c = uClear[i];
    if (c.z > 0.0) clear = max(clear, 1.0 - smoothstep(c.z * 0.55, c.z, distance(p, c.xy)));
  }

  col += max(rise, 0.0) * vec3(0.3, 0.42, 0.44);
  col *= 1.0 + min(rise, 0.0) * 0.3;
  col = mix(col, uSky, fres * 0.7);
  col = mix(col, vec3(0.92, 0.99, 1.0), foam * (1.0 - clear * 0.6));
  col += spec * vec3(1.0, 0.97, 0.88);
  alpha = alpha + fres * 0.3 + foam * 0.7 + spec * 0.5;
  alpha *= 1.0 - 0.75 * clear;
  alpha *= 1.0 - smoothstep(0.6, 0.85, solid);
  alpha *= 1.0 - smoothstep(${(VIEW_RADIUS - 20).toFixed(1)}, ${(VIEW_RADIUS + 3).toFixed(1)}, length(vRender.xz));
  outgoingLight = col;
  diffuseColor.a = clamp(alpha, 0.0, 0.95);
}`;

export function createWater(game, kit) {
  const { instanced, place, commit, additive } = kit;
  const uniforms = {
    uTime: { value: 0 },
    uSnap: { value: new THREE.Vector2() },
    uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) },
    uClear: { value: Array.from({ length: CLEARINGS }, () => new THREE.Vector3(0, 0, 0)) },
    uMask: { value: null },
    uMaskScale: { value: new THREE.Vector2(1 / 960, 1 / 960) },
    uShallow: { value: new THREE.Color(0x3fb8c0) },
    uDeep: { value: new THREE.Color(0x0b4f86) },
    uShore: { value: new THREE.Color(0x9aeadf) },
    uSky: { value: new THREE.Color(0xa8d6ee) },
  };
  const ripples = uniforms.uRipples.value;

  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentHead}`)
      .replace('#include <opaque_fragment>', `${fragmentBody}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'horizon-bend-tidal-water';
  material.userData.horizonBent = true; // addBent must not replace the combined shader

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2), material);
  sheet.renderOrder = -5; // before the other see-through things, so glows and pickups draw over it
  sheet.visible = false;
  game.addBent(sheet);

  // ---- Mask of the map: one texel per cell. R solid (wall, mountain), G ravine, B river. ----
  let mask = null;
  let maskMap = null;
  function ensureMask() {
    const { map } = game;
    if (map === maskMap) return;
    maskMap = map;
    const { cols, rows } = map;
    if (!mask || mask.image.width !== cols || mask.image.height !== rows) {
      mask?.dispose();
      mask = new THREE.DataTexture(new Uint8Array(cols * rows * 4), cols, rows, THREE.RGBAFormat);
      mask.magFilter = mask.minFilter = THREE.LinearFilter;
      mask.wrapS = mask.wrapT = THREE.ClampToEdgeWrapping;
      mask.generateMipmaps = false;
    }
    const data = mask.image.data;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = tileAtCell(map, c, r);
        const i = (r * cols + c) * 4;
        data[i] = tile === TILE.MOUNTAIN || tile === TILE.WALL ? 255 : 0;
        data[i + 1] = tile === TILE.RAVINE ? 255 : 0;
        data[i + 2] = tile === TILE.RIVER ? 255 : 0;
        data[i + 3] = 255;
      }
    }
    mask.needsUpdate = true;
    uniforms.uMask.value = mask;
    uniforms.uMaskScale.value.set(1 / (cols * CELL_SIZE), 1 / (rows * CELL_SIZE));
  }

  // ---- Ripples. ----
  let time = 0;
  let small = 0;
  let big = 0;
  /** A ring at a map position. `strength` about 0.15 (a footfall) to 4 (a slam); 1 and up use the protected slots. */
  function ripple(x, z, strength) {
    if (strength >= 1) {
      ripples[SMALL + big].set(x, z, time, strength);
      big = (big + 1) % BIG;
    } else {
      ripples[small].set(x, z, time, strength);
      small = (small + 1) % SMALL;
    }
  }

  // ---- Spray. ----
  const drops = instanced(new THREE.OctahedronGeometry(1, 0), additive(0.9), SPRAY);
  const dropState = new Float32Array(SPRAY * 7); // x, y, z, vx, vy, vz, life (map coordinates, y above the ground)
  const white = new THREE.Color();
  let dropHead = 0;
  function droplet(x, z, vx, vy, vz, life) {
    const o = dropHead * 7;
    dropHead = (dropHead + 1) % SPRAY;
    dropState[o] = x;
    dropState[o + 1] = WATER_Y + 0.05;
    dropState[o + 2] = z;
    dropState[o + 3] = vx;
    dropState[o + 4] = vy;
    dropState[o + 5] = vz;
    dropState[o + 6] = life;
  }
  /** Droplets kicked up at (x, z), mostly flung along (dirX, dirZ). */
  function splash(x, z, count, power, dirX = 0, dirZ = 0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = (0.3 + Math.random()) * power * 0.45;
      droplet(x, z, Math.cos(a) * out + dirX * power * 0.5, power * (0.55 + Math.random() * 0.7),
        Math.sin(a) * out + dirZ * power * 0.5, 0.5 + Math.random() * 0.5);
    }
  }
  function stepSpray(dt) {
    let n = 0;
    const px = game.player.x;
    const pz = game.player.z;
    for (let i = 0; i < SPRAY; i++) {
      const o = i * 7;
      if (dropState[o + 6] <= 0) continue;
      dropState[o + 6] -= dt;
      dropState[o + 4] -= GRAVITY * dt;
      dropState[o] += dropState[o + 3] * dt;
      dropState[o + 1] += dropState[o + 4] * dt;
      dropState[o + 2] += dropState[o + 5] * dt;
      if (dropState[o + 1] < WATER_Y) {
        dropState[o + 6] = 0;
        if (Math.random() < 0.3) ripple(dropState[o], dropState[o + 2], 0.12);
        continue;
      }
      const size = 0.07 + Math.min(dropState[o + 6], 0.4) * 0.12;
      place(drops, n, dropState[o] - px, dropState[o + 1], dropState[o + 2] - pz, i, size, size * 1.5, size);
      drops.setColorAt(n++, white.setRGB(0.55, 0.85, 0.95).multiplyScalar(0.4 + Math.min(dropState[o + 6], 0.5)));
    }
    commit(drops, n);
  }

  // ---- Wakes: moving things leave rings behind them, one per stretch walked. ----
  let lastX = NaN;
  let lastZ = 0;
  let walked = 0;
  let idle = 0;
  function playerWake(dt) {
    const p = game.player;
    if (Number.isNaN(lastX) || (p.x - lastX) ** 2 + (p.z - lastZ) ** 2 > 100) {
      lastX = p.x;
      lastZ = p.z;
      return;
    }
    const d = Math.hypot(p.x - lastX, p.z - lastZ);
    lastX = p.x;
    lastZ = p.z;
    const speed = d / dt;
    if (speed > 0.8) {
      idle = 0;
      walked += d;
      if (walked >= 0.8) {
        walked = 0;
        ripple(p.x - p.dirX * 0.2, p.z - p.dirZ * 0.2, Math.min(1.5, 0.4 + speed * 0.04));
        splash(p.x - p.dirX * 0.3, p.z - p.dirZ * 0.3, speed > 7 ? 3 : 2, 2.2 + speed * 0.25, -p.dirX * 0.6, -p.dirZ * 0.6);
      }
    } else if ((idle += dt) > 1.2) {
      idle = 0;
      ripple(p.x, p.z, 0.14);
    }
  }

  const seenX = new Float32Array(CAPS.enemies);
  const seenZ = new Float32Array(CAPS.enemies);
  const seenT = new Float32Array(CAPS.enemies);
  let cursor = 0;
  function enemyWakes(pool) {
    const n = pool.count;
    if (!n) return;
    const { x: px, z: pz } = game.player;
    let scan = Math.min(n, 16);
    let budget = 3;
    for (; scan > 0 && budget > 0; scan--) {
      if (cursor >= n) cursor = 0;
      const i = cursor++;
      const e = pool.items[i];
      if ((e.x - px) ** 2 + (e.z - pz) ** 2 > WAKE_RANGE * WAKE_RANGE) continue;
      const since = time - seenT[i];
      const moved = Math.hypot(e.x - seenX[i], e.z - seenZ[i]);
      if (since > 1.5 || moved > 9) { // a new creature in this slot, or not looked at for a while
        seenX[i] = e.x;
        seenZ[i] = e.z;
        seenT[i] = time;
        continue;
      }
      if (moved < 1.0) continue;
      const speed = moved / Math.max(since, 0.016);
      seenX[i] = e.x;
      seenZ[i] = e.z;
      seenT[i] = time;
      budget--;
      ripple(e.x, e.z, Math.min(1.1, 0.16 + e.radius * 0.28 + speed * 0.025));
      if (speed > 4.5) splash(e.x, e.z, 2, 1.8 + speed * 0.2);
    }
  }

  const followX = new Float32Array(32);
  const followZ = new Float32Array(32);
  let follower = 0;
  function prisonerWakes() {
    const list = game.prisoners?.list() ?? [];
    const n = Math.min(list.length, 32);
    if (!n) return;
    follower = (follower + 1) % n;
    const p = list[follower];
    if (p.state !== 'following') {
      followX[follower] = p.x;
      followZ[follower] = p.z;
      return;
    }
    const moved = Math.hypot(p.x - followX[follower], p.z - followZ[follower]);
    if (moved > 0.9) {
      followX[follower] = p.x;
      followZ[follower] = p.z;
      if (moved < 8) ripple(p.x, p.z, 0.4);
    }
  }

  let beat = 0;
  let pick = 0;
  /** Structures rise out of the water: a slow ring spreads from the foot of each near one. */
  function structureRipples(sim, dt) {
    beat -= dt;
    if (beat > 0) return;
    beat = 0.35;
    const list = sim.structures();
    if (!list.length) return;
    pick = (pick + 1) % list.length;
    const s = list[pick];
    if (!s || s.destroyed || (s.x - game.player.x) ** 2 + (s.z - game.player.z) ** 2 > 60 * 60) return;
    ripple(s.x, s.z, s.type === 'boss' ? 0.7 : 0.3);
  }

  let waveClock = 0;
  /** The surge ability shoves a front of ripples ahead of it. */
  function waveRipples(sim, dt) {
    const state = sim.ability.state;
    const d = state.data;
    if (state.id !== 'tidal-shelf-surge' || state.active <= 0 || d.front === undefined) return;
    waveClock -= dt;
    if (waveClock > 0) return;
    waveClock = 0.09;
    for (let k = -2; k <= 2; k++) {
      const off = k * 3.5;
      const front = d.front;
      ripple(d.x + state.dirX * front - state.dirZ * off, d.z + state.dirZ * front + state.dirX * off, 0.9);
    }
  }

  const clearings = uniforms.uClear.value;
  function markClearings() {
    const { map, player } = game;
    clearings[0].set(map.start.x, map.start.z, PAD_RADIUS + 3);
    let n = 1;
    const list = game.prisoners?.list() ?? [];
    for (let i = 0; i < list.length && n < CLEARINGS; i++) {
      const p = list[i];
      if (p.state === 'caged' && (p.x - player.x) ** 2 + (p.z - player.z) ** 2 < 120 * 120) clearings[n++].set(p.x, p.z, 4.5);
    }
    for (; n < CLEARINGS; n++) clearings[n].set(0, 0, 0);
  }

  /** What happens in the world, as rings and spray. Kinds are the simulation's `fx` names. */
  const BLASTS = {
    kill: [0.55, 6], blast: [1.3, 8], mortar: [1.6, 10], missile: [1.9, 14], erupt: [3.4, 34], destroy: [3.8, 40],
    burst: [1.6, 10], sonic: [3.2, 20], jet: [1.3, 8], deploy: [1.5, 8], rebuild: [3, 18], hurt: [0.9, 6],
    barrier: [0.9, 4], spawn: [0.3, 0], air: [1.2, 8],
    'tidal-shelf-wave': [2.4, 20], 'tidal-shelf-crash': [3.8, 38], 'tidal-shelf-break': [1.6, 16],
    'tidal-shelf-whirl': [2.6, 16], 'tidal-shelf-spit': [0.5, 4], 'hazard-tidal-shelf-geyser': [1.6, 14],
  };
  function fx(kind, x, z, subject) {
    const entry = BLASTS[kind];
    if (!entry) return;
    const reach = kind === 'kill' ? (subject?.radius ?? 0.8) * 0.4 : 0;
    ripple(x, z, entry[0] + reach);
    if (entry[1]) splash(x, z, entry[1], 3 + entry[0] * 1.6);
  }

  return {
    ripple,
    splash,
    fx,
    draw(sim, dt) {
      ensureMask();
      const { x: px, z: pz } = game.player;
      const snapX = Math.round(px / SPACING) * SPACING;
      const snapZ = Math.round(pz / SPACING) * SPACING;
      sheet.visible = true;
      sheet.position.set(snapX - px, WATER_Y, snapZ - pz);
      uniforms.uSnap.value.set(snapX, snapZ);
      if (dt > 0) {
        time += dt;
        playerWake(dt);
        enemyWakes(sim.enemies);
        prisonerWakes();
        structureRipples(sim, dt);
        waveRipples(sim, dt);
      }
      uniforms.uTime.value = time;
      markClearings();
      stepSpray(dt);
    },
    clear() {
      sheet.visible = false;
      drops.count = 0;
      drops.visible = false;
      dropState.fill(0);
      for (const r of ripples) r.set(0, 0, -100, 0);
      seenT.fill(0);
      lastX = NaN;
    },
  };
}
