// Verdant Deep's looks: jungle creatures, spore blooms, vines and mossy ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMY_TYPES } from '../../combat/balance.js?v=dab3088';
import { createFlora } from './flora.js?v=dab3088';
import { budling, stalker, pod, queen } from './creatures.js?v=dab3088';

const TAU = Math.PI * 2;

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
    crack(ctx, size, r, [[7, tone(-0.05, 0.22)], [2.5, tone(0.05, 0.28)]]);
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
    'verdant-deep-budling': budling,
    'verdant-deep-stalker': stalker,
    'verdant-deep-pod': pod,
  },
  boss: { geometry: queen, size: 2.7, crown: false, eyes: false },
  hazard: { color: 0xb8e04a, draw: drawBloom },
  effects,
  create,
  paintGround,
  paintLiquid,
};
