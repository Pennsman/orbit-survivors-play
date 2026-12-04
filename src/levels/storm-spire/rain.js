// Storm Spire weather: wind-slanted rain in three depth layers (one draw call), splashes round the
// player, and the sky, mist and light that darken with the downpour and flash with the lightning.
// No lights are added: the scene's own sky dome, haze and hemisphere light are borrowed and put back.
import * as THREE from 'three';
import { bendUniforms } from '../../horizonBend.js?v=e6a436d';
import { stormAt, gustAt } from './level.js?v=e6a436d';

const DROPS = 1300;
const SPLASHES = 44;
const FALL = 40;        // nominal fall speed; the layers scale it
const SIDEWAYS = 15;    // how fast a full gust pushes the rain sideways
// half: half width of the box of rain; top: its height; ahead: how far past the camera its middle is.
const LAYERS = [
  { half: 18, top: 22, ahead: 16, speed: 0.8, length: 1.2, width: 0.03, share: 0.4, bright: 1 },
  { half: 36, top: 32, ahead: 36, speed: 1, length: 3.2, width: 0.07, share: 0.38, bright: 0.75 },
  { half: 66, top: 48, ahead: 72, speed: 1.25, length: 6.5, width: 0.13, share: 0.22, bright: 0.55 },
];
const RAIN = new THREE.Color(0.62, 0.74, 1);
const FLASH = new THREE.Color(0.78, 0.82, 1);
const MIST = new THREE.Color(0.2, 0.24, 0.34);
const wrap = (a, b) => a - Math.floor(a / b) * b;

/** A colour the weather borrows: its own value is kept, and put back when the weather is done. */
const borrowed = () => ({ base: new THREE.Color(), written: null });

export function createRain(game, kit) {
  const { instanced, place, commit, additive } = kit;
  const gust = { x: 0, z: 0 };
  const wind = { x: 0, z: 0 };   // how far the wind has carried the rain so far
  const scratch = new THREE.Color();
  const color = new THREE.Color();

  // ---- The rain: every drop is fixed in the world and wraps round the camera. ----
  const streaks = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.5), DROPS);
  const drop = { layer: new Uint8Array(DROPS), ux: new Float32Array(DROPS), uz: new Float32Array(DROPS),
    y: new Float32Array(DROPS), size: new Float32Array(DROPS) };
  let seed = 4242;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < DROPS; i++) {
    let pick = random();
    let layer = 0;
    while (layer < LAYERS.length - 1 && pick > LAYERS[layer].share) pick -= LAYERS[layer++].share;
    const spec = LAYERS[layer];
    drop.layer[i] = layer;
    drop.ux[i] = random() * spec.half * 2;
    drop.uz[i] = random() * spec.half * 2;
    drop.y[i] = random() * spec.top;
    drop.size[i] = 0.7 + random() * 0.6;
    streaks.setColorAt(i, color.copy(RAIN).multiplyScalar(spec.bright * (0.55 + random() * 0.45)));
  }
  streaks.instanceColor.needsUpdate = true;

  // ---- Splashes: little rings that open where drops hit the ground. ----
  const splash = instanced(new THREE.RingGeometry(0.62, 1, 12, 1).rotateX(-Math.PI / 2), additive(0.9), SPLASHES);
  const pool = Array.from({ length: SPLASHES }, () => ({ x: 0, z: 0, age: 9, life: 0.4 }));

  // ---- What the weather borrows from the scene. ----
  let dome = null;
  let light = null;
  const held = {
    sky: borrowed(), cloud: borrowed(), back: borrowed(), haze: borrowed(), amount: { base: 0, written: null }, lamp: { base: 0, written: null },
  };
  let time = 0;
  let level = 0;

  function adopt() {
    if (dome && light) return;
    game.scene.traverse((o) => {
      if (!light && o.isHemisphereLight) light = o;
      else if (!dome && o.material?.uniforms?.uSky) dome = o.material.uniforms;
    });
  }

  const same = (a, b) => b !== null && a.r === b.r && a.g === b.g && a.b === b.b;
  /** Reads `target`; if something else changed it since the last write, that is the new base. */
  function lend(item, target) {
    if (!same(target, item.written)) item.base.copy(target);
    return item.base;
  }
  function give(item, target, value) {
    target.copy(value);
    (item.written ??= new THREE.Color()).copy(value);
  }
  function weather(flash) {
    adopt();
    const dark = 1 - 0.5 * level;
    if (dome) {
      give(held.sky, dome.uSky.value, scratch.copy(lend(held.sky, dome.uSky.value)).multiplyScalar(dark)
        .lerp(FLASH, flash * 0.4));
      give(held.cloud, dome.uCloud.value, scratch.copy(lend(held.cloud, dome.uCloud.value)).multiplyScalar(1 - 0.3 * level)
        .lerp(FLASH, flash * 0.5));
    }
    const back = game.scene.background;
    if (back?.isColor) give(held.back, back, scratch.copy(lend(held.back, back)).multiplyScalar(dark).lerp(FLASH, flash * 0.4));
    // Mist: the haze that gathers toward the horizon goes grey and thick.
    const haze = bendUniforms.uHazeColor.value;
    give(held.haze, haze, scratch.copy(lend(held.haze, haze)).lerp(MIST, 0.5 * level).lerp(FLASH, flash * 0.7));
    const amount = bendUniforms.uHaze;
    if (held.amount.written === null || amount.value !== held.amount.written) held.amount.base = amount.value;
    amount.value = Math.min(0.95, held.amount.base + 0.3 * level + flash * 0.1);
    held.amount.written = amount.value;
    if (light) {
      if (held.lamp.written === null || light.intensity !== held.lamp.written) held.lamp.base = light.intensity;
      light.intensity = held.lamp.base * (1 - 0.35 * level) + flash * 3;
      held.lamp.written = light.intensity;
    }
  }

  let wasBorrowing = false;
  function putBack() {
    if (!wasBorrowing) return;
    wasBorrowing = false;
    // Only what is still our own value goes back: a new planet may already have set its own.
    if (dome) {
      if (same(dome.uSky.value, held.sky.written)) dome.uSky.value.copy(held.sky.base);
      if (same(dome.uCloud.value, held.cloud.written)) dome.uCloud.value.copy(held.cloud.base);
    }
    const back = game.scene.background;
    if (back?.isColor && same(back, held.back.written)) back.copy(held.back.base);
    if (same(bendUniforms.uHazeColor.value, held.haze.written)) bendUniforms.uHazeColor.value.copy(held.haze.base);
    if (bendUniforms.uHaze.value === held.amount.written) bendUniforms.uHaze.value = held.amount.base;
    if (light && light.intensity === held.lamp.written) light.intensity = held.lamp.base;
    for (const item of [held.sky, held.cloud, held.back, held.haze, held.amount, held.lamp]) item.written = null;
  }

  function drawRain(dt, flash, player) {
    const fall = FALL * (0.9 + 0.3 * level);
    const dx = gust.x * SIDEWAYS;
    const dz = gust.z * SIDEWAYS;
    // Every drop leans the same way: a unit direction a and two axes b, c across it.
    const length = Math.hypot(dx, fall, dz);
    const ax = dx / length;
    const ay = -fall / length;
    const az = dz / length;
    let bx = -ay;
    let by = ax;
    const side = Math.hypot(bx, by) || 1;
    bx /= side;
    by /= side;
    const cx = -az * by;
    const cy = az * bx;
    const cz = ax * by - ay * bx;

    const count = Math.round(DROPS * (0.22 + 0.78 * level));
    const camera = game.camera.position;
    const away = Math.hypot(camera.x, camera.z) || 1;
    const fx = -camera.x / away;
    const fz = -camera.z / away;
    const te = streaks.instanceMatrix.array;
    wind.x += dx * dt;
    wind.z += dz * dt;
    for (let i = 0; i < count; i++) {
      const spec = LAYERS[drop.layer[i]];
      const span = spec.half * 2;
      // Where the box of rain is centred, in map coordinates and in render coordinates.
      const mx = camera.x + fx * spec.ahead;
      const mz = camera.z + fz * spec.ahead;
      const px = mx + wrap(drop.ux[i] + wind.x - (player.x + mx) + spec.half, span) - spec.half;
      const pz = mz + wrap(drop.uz[i] + wind.z - (player.z + mz) + spec.half, span) - spec.half;
      // Drops right by the lens shrink away, so none fills the screen.
      const py0 = wrap(drop.y[i] - fall * spec.speed * time, spec.top);
      const ex = px - camera.x;
      const ey = py0 - camera.y;
      const ez = pz - camera.z;
      const lens = Math.min(1, (ex * ex + ey * ey + ez * ez) / 196);
      const long = spec.length * drop.size[i] * (1 + 0.3 * level) * lens;
      const py = py0 + long * 0.5;
      const thick = spec.width * drop.size[i] * (1 + flash) * (0.4 + 0.6 * lens);
      const o = i * 16;
      te[o] = bx * thick;
      te[o + 1] = by * thick;
      te[o + 2] = 0;
      te[o + 3] = 0;
      te[o + 4] = ax * long;
      te[o + 5] = ay * long;
      te[o + 6] = az * long;
      te[o + 7] = 0;
      te[o + 8] = cx * thick;
      te[o + 9] = cy * thick;
      te[o + 10] = cz * thick;
      te[o + 11] = 0;
      te[o + 12] = px;
      te[o + 13] = py;
      te[o + 14] = pz;
      te[o + 15] = 1;
    }
    commit(streaks, count);
    streaks.material.opacity = 0.34 + 0.4 * level + flash * 0.25;
  }
  function drawSplashes(dt, player) {
    const live = Math.round(SPLASHES * (0.25 + 0.75 * level));
    let n = 0;
    for (let i = 0; i < live; i++) {
      const s = pool[i];
      s.age += dt;
      if (s.age >= s.life) {
        const angle = random() * Math.PI * 2;
        const reach = 2 + Math.sqrt(random()) * 17;
        s.x = player.x + Math.cos(angle) * reach;
        s.z = player.z + Math.sin(angle) * reach;
        s.age = 0;
        s.life = 0.3 + random() * 0.3;
      }
      const t = s.age / s.life;
      place(splash, n, s.x - player.x, 0.16, s.z - player.z, 0, 0.12 + t * 0.55);
      splash.setColorAt(n++, color.copy(RAIN).multiplyScalar((1 - t) * 0.9));
    }
    commit(splash, n);
  }

  return {
    /** `flash` (0..1) is how brightly lightning lights the world this frame. */
    draw(sim, dt, flash) {
      time += dt;
      const { player } = game;
      const t = sim.hazards.time;
      level = stormAt(t);
      gustAt(t, gust);
      wasBorrowing = true;
      weather(flash);
      drawRain(dt, flash, player);
      drawSplashes(dt, player);
    },
    get level() { return level; },
    clear() {
      putBack();
      streaks.count = 0;
      splash.count = 0;
      streaks.visible = splash.visible = false;
      for (const s of pool) s.age = 9;
    },
  };
}
