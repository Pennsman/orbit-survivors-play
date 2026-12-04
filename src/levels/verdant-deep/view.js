// Verdant Deep's looks: jungle creatures, spore blooms, vines and mossy ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBuilder } from '../../combat/creatures.js?v=9b25b7f';
import { ENEMY_TYPES } from '../../combat/balance.js?v=9b25b7f';
import { createFlora } from './flora.js?v=9b25b7f';

const TAU = Math.PI * 2;

// ---- Creatures. ----

/** A round flower bud hopping on three root toes, its petals half open. */
function budlingGeometry() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.46, 1).scale(1, 1.05, 1).translate(0, 0.62, 0), 1);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.bone([x * 0.26, 0.94, z * 0.26], [x * 0.5, 1.4, z * 0.5], 0.17, 0.01, i % 2 ? 1.45 : 1.2, () => [0, 0, 0.5], 4);
  }
  k.add(new THREE.OctahedronGeometry(0.16, 0).translate(0, 1.2, 0), 2);
  k.add(new THREE.SphereGeometry(0.25, 6, 4).scale(1, 0.45, 0.5).translate(0, 0.46, 0.4), 0.15);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 2 + Math.PI;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.22, 0.38, z * 0.22], [x * 0.6, 0.42, z * 0.6], [x * 0.66, 0.02, z * 0.66], 0.1, i * 2.1, 0.45);
  }
  return k.build();
}

/** A tall mantis of thorn and leaf: stilt legs, a raised neck and two hooked scythes. */
function stalkerGeometry() {
  const k = createBuilder();
  k.add(new THREE.OctahedronGeometry(0.34, 1).scale(0.75, 0.65, 1.9).translate(0, 0.98, -0.35), 0.85);
  // Leaf blades fanned over the back.
  for (const side of [-1, 0, 1]) {
    k.bone([side * 0.1, 1.12, -0.25], [side * 0.62, 1.38 - Math.abs(side) * 0.15, -1.45], 0.17, 0.005, 1.25,
      () => [0, 0, 0.35], 3);
  }
  k.bone([0, 1.0, 0.15], [0, 1.4, 0.7], 0.15, 0.11, 0.9);
  k.add(new THREE.OctahedronGeometry(0.28, 0).scale(1.15, 0.75, 1.25).translate(0, 1.4, 0.82), 1.15);
  for (const side of [-1, 1]) {
    k.bone([side * 0.14, 1.52, 0.72], [side * 0.42, 1.98, 0.4], 0.05, 0.005, 1.7, () => [0, 0, side * 0.4], 3);
    // Scythes: folded elbow forward, blade hooking down.
    k.bone([side * 0.2, 1.05, 0.35], [side * 0.58, 1.5, 0.75], 0.11, 0.08, 0.7);
    k.bone([side * 0.58, 1.5, 0.75], [side * 0.34, 0.5, 1.4], 0.12, 0.005, 1.8, () => [0, 0, side * 0.15], 4);
    for (let i = 0; i < 2; i++) {
      const z = 0.05 - i * 0.75;
      k.leg([side * 0.18, 0.95, z], [side * 0.72, 1.38, z - 0.2], [side * 0.88, 0.02, z + (i ? -0.35 : 0.25)],
        0.08, i * Math.PI + (side > 0 ? Math.PI : 0), 0.6);
    }
  }
  return k.build();
}

/** A swollen seed pod, ribbed and warted, dragging itself on thick roots. */
function podGeometry() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(1.08, 1).scale(1, 1.12, 1).translate(0, 1.38, 0), 0.85);
  // Seams from base to tip.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.bone([x * 0.95, 0.75, z * 0.95], [x * 1.12, 1.55, z * 1.12], 0.1, 0.13, 0.5, undefined, 3);
    k.bone([x * 1.12, 1.55, z * 1.12], [x * 0.22, 2.7, z * 0.22], 0.13, 0.02, 0.5, undefined, 3);
  }
  // Glowing spore blisters.
  for (const [x, y, z, r] of [[0.7, 2.05, 0.45, 0.26], [-0.75, 1.75, 0.35, 0.32], [0.15, 2.2, -0.75, 0.34], [-0.55, 1.1, -0.8, 0.24]]) {
    k.add(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), 1.9, () => [0, 0, 0.15]);
  }
  k.bone([0, 2.45, 0], [0.12, 3.15, -0.18], 0.2, 0.02, 1.3, () => [0, 0, 0.5]);
  k.add(new THREE.SphereGeometry(0.5, 8, 5).scale(1, 0.35, 0.45).translate(0, 0.76, 0.94), 0.15);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Math.PI / 2 + 0.63;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.65, 0.72, z * 0.65], [x * 1.3, 0.7, z * 1.3], [x * 1.5, 0.02, z * 1.5], 0.27, i * 1.25, 0.55);
  }
  return k.build();
}

/** The Thornmaw Queen: a great toothed flower head on a stem, spread on a skirt of roots. */
function queenGeometry() {
  const k = createBuilder();
  k.bone([0, 0.25, -0.35], [0, 1.25, -0.15], 0.62, 0.38, 0.55, undefined, 7);
  // Two jaw shells gaping towards +Z, with a dark gullet between them.
  const shell = () => new THREE.SphereGeometry(1, 10, 4, 0, TAU, 0, Math.PI / 2);
  k.add(shell().scale(1, 0.72, 1.05).rotateX(-0.28).translate(0, 1.67, 0.05), 1.05);
  k.add(shell().scale(0.96, 0.58, 1.05).rotateX(Math.PI + 0.3).translate(0, 1.35, 0.05), 0.85);
  k.add(new THREE.IcosahedronGeometry(0.72, 1).scale(1.05, 0.5, 0.9).translate(0, 1.5, -0.05), 0.12);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.3;
    const x = Math.sin(a) * 0.95;
    const z = Math.cos(a) * 1.0 + 0.05;
    const long = i % 2 ? 0.24 : 0.36;
    k.bone([x, 1.9 - Math.abs(a) * 0.12, z], [x * 1.03, 1.9 - long - Math.abs(a) * 0.12, z * 1.07], 0.08, 0.005, 2.3, undefined, 3);
    k.bone([x * 0.95, 1.1 + Math.abs(a) * 0.1, z * 0.96], [x, 1.1 + long + Math.abs(a) * 0.1, z * 1.02], 0.08, 0.005, 2.3, undefined, 3);
  }
  k.add(new THREE.OctahedronGeometry(0.2, 0).scale(0.8, 0.35, 2.2).translate(0, 1.36, 0.95), 1.9, () => [0, 0, 0.35]);
  // A ruff of broad petals behind the head.
  for (let i = 0; i < 8; i++) {
    const a = (i / 7) * Math.PI * 1.5 - Math.PI * 0.25;
    const x = Math.cos(a);
    const y = Math.sin(a);
    k.bone([x * 0.55, 1.6 + y * 0.45, -0.5], [x * 1.75, 1.6 + y * 1.3, -0.85], 0.4, 0.01, i % 2 ? 1.6 : 1.3,
      () => [0, 0, 0.18], 4);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.leg([x * 0.4, 0.65, z * 0.4 - 0.25], [x * 1.15, 0.72, z * 1.1 - 0.2], [x * 1.65, 0.02, z * 1.5], 0.23, i * 1.05, 0.5);
  }
  for (const side of [-1, 1]) {
    // Whipping tendrils.
    k.bone([side * 0.45, 1.0, -0.3], [side * 1.55, 1.55, 0.25], 0.16, 0.1, 0.65, () => [0, 0, side * 0.4]);
    k.bone([side * 1.55, 1.55, 0.25], [side * 1.75, 0.8, 1.15], 0.1, 0.01, 1.5, () => [0, 0, side * 0.9]);
  }
  return k.build();
}

// ---- Roots that burst out where the queen aims. Effects mark the spots; `create` draws them. ----

const eruptions = Array.from({ length: 24 }, () => ({ x: 0, z: 0, age: 99 }));
let nextEruption = 0;
const ERUPT_AFTER = 0.8; // matches the rules' delay
const ERUPT_LIFE = 0.9;

function markRoot(x, z) {
  const r = eruptions[nextEruption];
  nextEruption = (nextEruption + 1) % eruptions.length;
  r.x = x;
  r.z = z;
  r.age = 0;
}

// ---- Hazard art: a fat bloom that swells, then a drifting cloud. ----

function drawBloom(art, s) {
  const { x, z, radius: r, stage, progress, clock, index } = s;
  if (stage !== 'active') {
    const swell = stage === 'warn' ? progress : 0;
    const pulse = swell * Math.sin(clock * (12 + swell * 14)) * 0.05;
    art.mound(0x2c5a34, x, z, r * 0.36, index);
    for (let i = 0; i < 3; i++) {
      const a = index + (i / 3) * TAU;
      const out = r * (0.5 + swell * 0.14);
      art.nub(0x8a3f78, x + Math.cos(a) * out, z + Math.sin(a) * out, 0.9 + swell * 0.5, a);
    }
    art.rock(swell > 0.6 ? 0xd8e860 : swell > 0 ? 0xb0609a : 0x6e3566, x, 0.55 + swell * 0.7, z,
      r * (0.22 + swell * 0.28 + pulse), index);
    return;
  }
  const strength = Math.min(1, progress * 6) * Math.min(1, (1 - progress) * 4);
  const height = 1.2 + strength * 1.6;
  art.column(strength > 0.5 ? 0x5a7a20 : 0x2c3c10, x, z, r * 0.95, height, 0.1, clock * 0.7);
  art.column(strength > 0.5 ? 0x4a2a60 : 0x251530, x, z, r * 0.6, height * 1.35, 0.2, -clock * 1.1);
  for (let i = 0; i < 4; i++) {
    const a = clock * (0.8 + i * 0.17) + i * 1.7 + index;
    const out = r * (0.3 + 0.17 * i);
    art.rock(i % 2 ? 0x9cc840 : 0x9a60b8, x + Math.cos(a) * out, 0.8 + Math.sin(a * 1.9) * 0.45 + i * 0.25,
      z + Math.sin(a) * out, 0.13 + strength * 0.16, a);
  }
}

// ---- Effects. ----

const effects = {
  'verdant-deep-snare': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, 0x7dff9a, 50, 30, 1.4, 0.6);
    blasts.flash(x, z, 4.5, 0x2fbf6a, 1, 0.4);
    shake(0.55);
  },
  'verdant-deep-thorns': ({ burst }, x, z) => {
    burst(x, z, 0xc8ff70, 14, 22, 0.8, 0.4);
  },
  'verdant-deep-crouch': ({ burst }, x, z) => burst(x, z, 0xffd060, 4, 3, 0.6, 0.3),
  'verdant-deep-pounce': ({ blasts }, x, z) => {
    for (let i = 0; i < 3; i++) blasts.puff(x, z, 0.4, { y: 0.2, life: 0.45, hex: 0x3a6a40, spread: 4, rise: 1 });
  },
  'verdant-deep-cloud': ({ burst, blasts, shake }, x, z) => {
    for (let i = 0; i < 12; i++) {
      blasts.puff(x, z, 1.1, { y: 0.8, life: 1.3, hex: i % 2 ? 0x7a9a2c : 0x6a3a80, spread: 8, rise: 0.8 });
    }
    burst(x, z, 0xc8e850, 20, 10, 1.1, 1.4);
    shake(0.2);
  },
  'verdant-deep-hatch': ({ burst, blasts }, x, z) => {
    burst(x, z, 0xe0559a, 24, 11, 1.2, 1.2);
    blasts.stain(x, z, 1.8, 0x3a1c48);
  },
  'verdant-deep-root': (tools, x, z) => {
    markRoot(x, z);
    tools.burst(x, z, 0x8a6a30, 5, 4, 0.8, 0.2);
  },
  'verdant-deep-spit': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, 0xff70c0, 30, 14, 1.5, 4);
    blasts.flash(x, z, 3, 0x9a2a70, 4, 0.3);
    shake(0.3);
  },
  'hazard-verdant-deep-bloom': ({ burst, blasts }, x, z) => {
    burst(x, z, 0xc8e850, 12, 7, 0.9, 1.2);
    for (let i = 0; i < 3; i++) blasts.puff(x, z, 0.8, { y: 0.9, life: 1, hex: 0x6f8c30, spread: 5, rise: 0.8 });
  },
};

// ---- Vines, pounce warnings and erupting roots. ----

/** Three thorny tendrils leaning in round a unit circle. */
function vineGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const turn = (i / 3) * TAU;
    parts.push(new THREE.ConeGeometry(0.2, 1.8, 4).translate(0, 0.9, 0).rotateZ(0.5).translate(1, 0, 0).rotateY(turn));
    parts.push(new THREE.ConeGeometry(0.09, 0.6, 3).translate(0, 0.3, 0).rotateZ(-0.9).translate(0.7, 0.8, 0).rotateY(turn));
  }
  return mergeGeometries(parts);
}

/** A gnarled root cluster, one unit tall. */
function rootGeometry() {
  const parts = [new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0)];
  for (let i = 0; i < 4; i++) {
    parts.push(new THREE.ConeGeometry(0.28, 0.75, 4).translate(0, 0.37, 0).rotateZ(-0.45).translate(0.55, 0, 0)
      .rotateY((i / 4) * TAU + 0.4));
  }
  return mergeGeometries(parts);
}

const VINES = 130;
const THORNS = 48; // round the edge of the snare
const DOTS = 90;

function create(game, kit) {
  const { instanced, place, commit, lambert, additive } = kit;
  const vines = instanced(vineGeometry(), lambert(), VINES);
  const coils = instanced(new THREE.TorusGeometry(1, 0.12, 4, 10).rotateX(Math.PI / 2), lambert(), VINES);
  const border = instanced(new THREE.ConeGeometry(0.28, 1.5, 4).translate(0, 0.75, 0), lambert(), THORNS);
  const dots = instanced(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), additive(0.8), DOTS);
  const roots = instanced(rootGeometry(), lambert(), eruptions.length);
  const VINE = new THREE.Color(0x4f9a3a);
  const COIL = new THREE.Color(0x8ac846);
  const THORN = new THREE.Color(0x6a8a30);
  const WARN = new THREE.Color(0xffa020);
  const BARK = new THREE.Color(0x7a5430);
  const color = new THREE.Color();
  const flora = createFlora(game, kit);
  game.verdantFlora = flora; // for console debugging

  function drawSnare(sim) {
    const state = sim.ability.state;
    const on = state.id === 'verdant-deep-snare' && state.active > 0 && state.data.held;
    let n = 0;
    let edge = 0;
    if (on) {
      const { data } = state;
      const { x: px, z: pz } = game.player;
      // Shoots up fast, sinks away at the end.
      const age = 3.6 - state.active;
      const grown = Math.max(0.05, Math.min(1, age * 5, state.active * 3));
      const pool = sim.enemies;
      for (let i = 0; i < pool.count && n < VINES; i++) {
        const e = pool.items[i];
        if (!data.held.has(e.uid)) continue;
        const x = e.x - px;
        const z = e.z - pz;
        const size = e.radius * 1.15;
        place(vines, n, x, 0, z, e.uid, size, size * grown, size);
        vines.setColorAt(n, VINE);
        place(coils, n, x, 0.55 * size * grown, z, e.uid, size * 0.95, size * grown, size * 0.95);
        coils.setColorAt(n++, COIL);
      }
      const reach = 17 * Math.min(1, age * 4);
      for (; edge < THORNS; edge++) {
        const a = (edge / THORNS) * TAU;
        const tall = grown * (edge % 2 ? 0.7 : 1.15);
        place(border, edge, data.x + Math.cos(a) * reach - px, 0, data.z + Math.sin(a) * reach - pz, a, 1, tall, 1);
        border.setColorAt(edge, THORN);
      }
    }
    commit(vines, n);
    commit(coils, n);
    commit(border, edge);
  }

  /** A trail of dots along a crouching hunter's line, filling as it gets ready. */
  function drawPounces(sim) {
    let n = 0;
    const pool = sim.enemies;
    const { x: px, z: pz } = game.player;
    for (let i = 0; i < pool.count && n + 5 <= DOTS; i++) {
      const e = pool.items[i];
      if (e.mode !== 1 || ENEMY_TYPES[e.type].id !== 'verdant-deep-stalker') continue;
      const ready = 1 - Math.min(1, e.clock / 0.7);
      for (let k = 1; k <= 5; k++) {
        place(dots, n, e.x + e.aimX * k * 1.7 - px, 0.16, e.z + e.aimZ * k * 1.7 - pz, 0, 0.42 - k * 0.04);
        dots.setColorAt(n++, color.copy(WARN).multiplyScalar(k / 5 <= ready ? 1 : 0.3));
      }
    }
    commit(dots, n);
  }

  function drawRoots(dt) {
    let n = 0;
    const { x: px, z: pz } = game.player;
    for (let i = 0; i < eruptions.length; i++) {
      const r = eruptions[i];
      if (r.age >= ERUPT_AFTER + ERUPT_LIFE) continue;
      r.age += dt;
      const up = r.age - ERUPT_AFTER;
      if (up < 0 || up >= ERUPT_LIFE) continue;
      const rise = Math.min(1, up * 9, (ERUPT_LIFE - up) * 2.5);
      place(roots, n, r.x - px, 0, r.z - pz, i * 1.3, 2.4, 0.1 + rise * 5.2, 2.4);
      roots.setColorAt(n++, BARK);
    }
    commit(roots, n);
  }

  return {
    draw(sim, dt) {
      flora.draw(dt);
      drawSnare(sim);
      drawPounces(sim);
      drawRoots(dt);
    },
    clear() {
      flora.clear();
      for (const r of eruptions) r.age = 99;
      for (const mesh of [vines, coils, border, dots, roots]) mesh.count = 0;
    },
  };
}

// ---- Ground and river paint. ----

function paintGround(scatter, tone, { disc, crack }) {
  // Moss cushions, creeping vines, fallen leaves and faint glowing spores.
  scatter(46, 34, (ctx, size, r) => {
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate((r() - 0.5) * size * 1.6, (r() - 0.5) * size * 1.6);
      disc(ctx, size * (0.2 + r() * 0.35), tone(r() < 0.6 ? 0.04 : -0.07, 0.55));
      ctx.restore();
    }
  });
  scatter(26, 80, (ctx, size, r) => {
    ctx.lineCap = 'round';
    crack(ctx, size, r, [[6, tone(-0.12, 0.7)], [2, 'rgba(96, 150, 62, 0.55)']]);
  });
  scatter(90, 11, (ctx, size, r) => {
    ctx.rotate(r() * Math.PI * 2);
    ctx.fillStyle = r() < 0.7 ? 'rgba(72, 128, 60, 0.6)' : 'rgba(120, 96, 52, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  scatter(18, 9, (ctx, size, r) => {
    const hue = r() < 0.65 ? '93, 255, 200' : '224, 110, 220';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate((r() - 0.5) * size * 5, (r() - 0.5) * size * 5);
      disc(ctx, size * 0.55, `rgba(${hue}, 0.14)`);
      disc(ctx, 1.8, `rgba(${hue}, 0.75)`);
      ctx.restore();
    }
  });
}

function paintLiquid(scatter, css, river, { disc }) {
  const { bank, rim } = river;
  // Slow murk, lazy ripples and lily pads.
  scatter(26, 70, (ctx, size) => disc(ctx, size, css(bank, 0.4)));
  scatter(22, 36, (ctx, size, r) => {
    ctx.lineWidth = 2;
    ctx.strokeStyle = css(rim, 0.3);
    ctx.beginPath();
    const from = r() * Math.PI * 2;
    ctx.arc(0, 0, size, from, from + 1.4 + r() * 2);
    ctx.stroke();
  });
  scatter(20, 22, (ctx, size, r) => {
    const notch = r() * Math.PI * 2;
    ctx.fillStyle = 'rgba(84, 140, 58, 0.9)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size, notch + 0.35, notch + Math.PI * 2 - 0.1);
    ctx.fill();
    if (r() < 0.3) disc(ctx, size * 0.25, 'rgba(232, 130, 200, 0.9)');
  });
  scatter(60, 3, (ctx, size) => disc(ctx, size, css(rim, 0.65)));
}

export default {
  enemies: {
    'verdant-deep-budling': budlingGeometry,
    'verdant-deep-stalker': stalkerGeometry,
    'verdant-deep-pod': podGeometry,
  },
  boss: { geometry: queenGeometry, size: 2.7 },
  hazard: { color: 0xb8e04a, draw: drawBloom },
  effects,
  create,
  paintGround,
  paintLiquid,
};
