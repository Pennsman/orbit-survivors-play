// Dune Sea looks: creatures, the wyrm, sand whirls, burrow mounds and the rippled ground.
import * as THREE from 'three';
import { createBuilder } from '../../combat/creatures.js?v=e6a436d';
import { ENEMY_TYPES, CAPS } from '../../combat/balance.js?v=e6a436d';
import { VIEW_RADIUS } from '../../core/config.js?v=e6a436d';
import level, { BURROW } from './level.js?v=e6a436d';
import { createDust } from './dust.js?v=e6a436d';
import { forceStorm, forcedStorm } from './storm.js?v=e6a436d';

const SAND = 0xc9914a;
const SAND_DARK = 0x8a5a28;
const SAND_LIGHT = 0xf0c880;
const VENOM = 0xc860ff;
const TWISTER_DUST = 0xb98348;

const ball = (r, detail, sx, sy, sz, x, y, z) =>
  new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z);

/** A broad domed beetle: split shell, shovel head, forked horn. */
function scarab() {
  const k = createBuilder();
  for (const side of [-1, 1]) k.add(ball(0.62, 1, 0.7, 0.75, 1.15, side * 0.27, 0.72, -0.18), 1);
  k.add(ball(0.44, 0, 1.3, 0.6, 0.8, 0, 0.62, 0.66), 0.55);
  k.bone([0, 0.7, 0.9], [0, 1.15, 1.4], 0.13, 0.07, 1.5);
  for (const side of [-1, 1]) {
    k.bone([0, 1.15, 1.4], [side * 0.26, 1.5, 1.5], 0.07, 0.01, 1.8);
    for (let i = 0; i < 3; i++) {
      const z = 0.45 - i * 0.5;
      k.leg([side * 0.5, 0.52, z], [side * 1.08, 0.7, z + (1 - i) * 0.22], [side * 1.2, 0.02, z + (1 - i) * 0.45],
        0.11, i * 2.1 + (side > 0 ? Math.PI : 0), 0.35);
    }
  }
  return k.build();
}

/** A ringed worm arching along the ground, with a four-jawed mouth. */
function borer() {
  const k = createBuilder();
  for (let i = 0; i < 5; i++) {
    const y = 0.52 + Math.abs(Math.sin(i * 1.35 + 1)) * 0.26;
    k.add(new THREE.CylinderGeometry(0.44 - i * 0.065, 0.4 - i * 0.065, 0.36, 7).rotateX(Math.PI / 2)
      .translate(0, y - i * 0.05, 0.25 - i * 0.4), i % 2 ? 0.72 : 1.05, () => [0, 0, i * 0.35]);
    k.bone([0, y + 0.25 - i * 0.08, 0.25 - i * 0.4], [0, y + 0.65 - i * 0.12, 0.05 - i * 0.4], 0.1, 0.005, 1.5,
      () => [0, 0, i * 0.35], 4);
  }
  k.add(ball(0.48, 1, 1, 1, 1.05, 0, 0.74, 0.65), 1.15);
  k.add(ball(0.26, 0, 1, 1, 0.5, 0, 0.62, 1.08), 0.12);
  for (const [x, y] of [[0.34, 0], [-0.34, 0], [0, 0.34], [0, -0.34]]) {
    k.bone([x, 0.62 + y, 1], [x * 0.55, 0.62 + y * 0.55, 1.55], 0.1, 0.005, 2, undefined, 4);
  }
  return k.build();
}

/** A scorpion: eight-limbed, heavy pincers, a tall tail curled over its back. */
function stinger() {
  const k = createBuilder();
  k.add(new THREE.DodecahedronGeometry(0.8, 0).scale(1.15, 0.6, 1.35).translate(0, 0.85, 0), 0.95);
  k.add(ball(0.5, 0, 1.15, 0.75, 0.9, 0, 0.86, 0.95), 0.75);
  const tail = [[0, 0.9, -0.9], [0, 1.5, -1.6], [0, 2.4, -1.75], [0, 3.15, -1.25], [0, 3.35, -0.4]];
  for (let i = 0; i < 4; i++) {
    const sway = () => [0, 0, i * 0.15];
    k.bone(tail[i], tail[i + 1], 0.34 - i * 0.045, 0.28 - i * 0.045, i % 2 ? 0.7 : 0.95, sway);
  }
  k.add(ball(0.34, 0, 1, 1, 1.15, 0, 3.35, -0.25), 1.6, () => [0, 0, 0.6]);
  k.bone([0, 3.3, -0.05], [0, 2.55, 0.5], 0.17, 0.005, 2.2, () => [0, 0, 0.6]);
  for (const side of [-1, 1]) {
    k.bone([side * 0.6, 0.85, 0.85], [side * 1.45, 1.05, 1.15], 0.22, 0.18, 0.65);
    k.add(ball(0.4, 0, 0.85, 0.7, 1.15, side * 1.5, 1.05, 1.5), 1.15);
    k.bone([side * 1.72, 1.05, 1.75], [side * 1.5, 1.05, 2.4], 0.16, 0.005, 1.6, undefined, 4);
    k.bone([side * 1.28, 1.05, 1.75], [side * 1.42, 1.05, 2.25], 0.12, 0.005, 1.4, undefined, 4);
    for (let i = 0; i < 3; i++) {
      const z = 0.4 - i * 0.55;
      k.leg([side * 0.75, 0.8, z], [side * 1.55, 1.2, z - i * 0.2], [side * 1.8, 0.02, z - i * 0.35],
        0.13, i * 2.1 + (side > 0 ? Math.PI : 0), 0.45);
    }
  }
  return k.build();
}

/** The wyrm: a coil rising out of the sand into a huge round maw ringed with teeth. */
function wyrm() {
  const k = createBuilder();
  const spine = [
    [0.95, 0.15, -1.35, 0.5], [0.1, 0.35, -1.55, 0.58], [-0.7, 0.45, -1.05, 0.64],
    [-0.55, 0.65, -0.35, 0.68], [0, 0.95, -0.2, 0.68], [0, 1.35, -0.1, 0.66],
  ];
  spine.forEach(([x, y, z, r], i) => {
    k.add(ball(r, 1, 1, 0.9, 1, x, y, z), i % 2 ? 0.72 : 0.95, () => [0, 0, 0.12]);
    k.bone([x, y + r * 0.6, z - r * 0.4], [x * 1.25, y + r * 1.35, z - r], 0.16, 0.005, 1.5, () => [0, 0, 0.2], 4);
  });
  k.add(ball(0.75, 1, 1.05, 0.95, 0.95, 0, 1.65, 0.3), 1);
  k.add(new THREE.CircleGeometry(0.5, 12).translate(0, 1.4, 1.06), 0.08);
  k.add(new THREE.TorusGeometry(0.54, 0.11, 5, 14).translate(0, 1.4, 1.02), 0.6);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x = Math.cos(a);
    const y = Math.sin(a);
    k.bone([x * 0.5, 1.4 + y * 0.5, 1.08], [x * 0.22, 1.4 + y * 0.22, 1.35], 0.085, 0.005, 2.2, undefined, 4);
  }
  for (const side of [-1, 1]) {
    k.bone([side * 0.62, 1.2, 0.65], [side * 1.2, 0.85, 1.25], 0.2, 0.09, 1.2, () => [0, 0, side * 0.2]);
    k.bone([side * 1.2, 0.85, 1.25], [side * 0.65, 0.55, 1.75], 0.09, 0.005, 1.8, () => [0, 0, side * 0.2]);
  }
  return k.build();
}

/**
 * A twister: while it forms, rings close in on its spot and sand sprays up in a swirl; then a funnel of
 * dust climbs and the whole thing travels. Idle strikes draw nothing (the map's own sites stay inert).
 */
const whirlHazard = {
  color: 0xffb347,
  draw(art, s) {
    if (s.stage === 'idle') return;
    const { x, z, radius: r, clock, index } = s;
    const spin = clock * 4 + index * 1.7 + x * 0.37;
    if (s.stage === 'warn') {
      // Telegraph: a ring shrinking onto the eye, three small ones circling it, sand starting to stand up.
      const p = s.progress;
      art.ring(SAND_LIGHT, x, 0.28, z, r * (1.5 - p * 0.9));
      for (let i = 0; i < 3; i++) {
        const a = spin * 0.7 + i * 2.094 + p * 3;
        art.ring(SAND_LIGHT, x + Math.cos(a) * r * 0.75, 0.3, z + Math.sin(a) * r * 0.75, r * 0.22);
      }
      for (let i = 0; i < 3; i++) {
        const a = spin + i * 2.094;
        art.spike(SAND, x + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5, 0.8, 0.3 + p * 1.6, 0, -a);
      }
      art.mound(SAND_DARK, x, z, r * 0.2 * (0.4 + p), spin * 0.3);
      return;
    }
    const strength = Math.min(1, s.progress * 8, (1 - s.progress) * 6);
    art.ring(SAND_LIGHT, x, 0.26, z, r * (1 - ((clock * 0.8 + index * 0.3) % 1) * 0.85));
    art.mound(SAND_DARK, x, z, r * 0.3, spin);
    // Dust boiling up round the foot: a low skirt, wide at the ground.
    const grow = 0.35 + strength * 0.65;
    art.column(SAND_DARK, x, z, r * 0.62 * grow, 1.1 * strength + 0.2, 0, -spin * 0.8);
    // The funnel: three drums hung upside down (wide at the top), each 1.46 times wider than the one below so
    // their rims meet, from a narrow touchdown at the eye to a broad top, the upper ones leaning round it.
    const height = 3.6 * strength + 0.2;
    for (let i = 0; i < 3; i++) {
      const a = spin * (1 + i * 0.25) + i * 2.1;
      const sway = r * 0.09 * i;
      const wide = r * 0.3 * 1.46 ** i * grow;
      const top = i * 3.2 * strength + height;
      art.column(i === 0 ? SAND : TWISTER_DUST, x + Math.cos(a) * sway, z + Math.sin(a) * sway, wide, -height, top, spin * (i + 1));
    }
    // Debris whirling round it, flung wider the higher it climbs.
    for (let i = 0; i < 3; i++) {
      const a = spin * 1.4 + i * 2.094;
      const out = r * (0.32 + i * 0.16);
      art.rock(SAND_DARK, x + Math.cos(a) * out, 0.9 + i * 2.2, z + Math.sin(a) * out, 0.38 * strength, spin);
    }
    for (let i = 0; i < 2; i++) {
      const a = -spin * 0.9 + i * Math.PI;
      art.spike(SAND, x + Math.cos(a) * r * 0.8, z + Math.sin(a) * r * 0.8, 0.9, 1.4 * strength + 0.2, 0, -a);
    }
  },
};

/** Sand thrown into the air. */
function spray({ burst, blasts }, x, z, size) {
  burst(x, z, SAND, Math.round(8 * size), 6 + size * 3, 0.7 + size * 0.2, 0.8);
  for (let i = 0; i < Math.round(2 + size * 2); i++) {
    blasts.puff(x, z, size * 0.4, { y: 0.4, spread: size * 5, rise: size * 1.5, hex: 0xa87840, life: 0.8 });
  }
}

const effects = {
  'dune-sea-dive': (tools, x, z) => {
    spray(tools, x, z, 2);
    tools.shake(0.3);
  },
  'dune-sea-trail': ({ blasts }, x, z) => {
    blasts.puff(x, z, 0.55, { y: 0.3, spread: 2.5, rise: 1.2, hex: 0xa87840, life: 0.6 });
    blasts.stain(x, z, 0.8, SAND_DARK);
  },
  'dune-sea-erupt': (tools, x, z) => {
    tools.blasts.explode(x, z, 6, 0xffb04a);
    tools.burst(x, z, SAND_LIGHT, 70, 28, 2, 1.5);
    spray(tools, x, z, 3);
    tools.shake(0.85);
  },
  'dune-sea-surface': ({ burst }, x, z) => burst(x, z, SAND, 5, 5, 0.7, 0.5),
  'dune-sea-sting': ({ burst, blasts }, x, z) => {
    blasts.flash(x, z, 1.2, VENOM, 3.2, 0.25);
    burst(x, z, VENOM, 8, 6, 0.8, 3);
  },
  'dune-sea-breach': (tools, x, z) => {
    tools.blasts.explode(x, z, 7, 0xff7a2a);
    tools.burst(x, z, SAND_LIGHT, 90, 30, 2.6, 2);
    spray(tools, x, z, 3.5);
    for (let i = 0; i < 7; i++) tools.blasts.stain(x + Math.cos(i * 2.4) * 5, z + Math.sin(i * 2.4) * 5, 1.8, SAND_DARK);
    tools.shake(1);
  },
  [`hazard-${level.hazard.id}`]: ({ burst }, x, z) => burst(x, z, SAND, 6, 7, 0.8, 0.8),
};

/** Heaps over anything under the sand: borers, the burrowing player and the diving wyrm. */
function create(game, kit) {
  const { instanced, place, commit, lambert, additive } = kit;
  const dome = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const mounds = instanced(dome, lambert(), CAPS.enemies + 8);
  const clods = instanced(new THREE.DodecahedronGeometry(0.4, 0), lambert(), 24);
  const reach = instanced(new THREE.RingGeometry(0.95, 1, 56, 2).rotateX(-Math.PI / 2), additive(0.7), 1);
  const sand = new THREE.Color(SAND);
  const dark = new THREE.Color(SAND_DARK);
  const light = new THREE.Color(SAND_LIGHT);
  const limit = VIEW_RADIUS * VIEW_RADIUS;
  const dust = createDust(game);
  // From the console: game.debug.storm.force(0..1) pins the storm, force(null) lets it run again.
  if (game.debug) game.debug.storm = { force: forceStorm, forced: forcedStorm, now: dust.weather };
  let time = 0;
  let heaps = 0;
  let bits = 0;

  function heap(color, x, z, yaw, width, height, length = width) {
    if (heaps >= mounds.instanceMatrix.count) return;
    place(mounds, heaps, x, 0, z, yaw, width, height, length);
    mounds.setColorAt(heaps++, color);
  }
  function churn(x, z, radius, count) {
    for (let i = 0; i < count && bits < clods.instanceMatrix.count; i++) {
      const a = time * 5 + (i / count) * Math.PI * 2;
      place(clods, bits, x + Math.cos(a) * radius, 0.2 + Math.abs(Math.sin(time * 9 + i * 2)) * 0.8,
        z + Math.sin(a) * radius, a, 0.6 + (i % 3) * 0.25);
      clods.setColorAt(bits++, dark);
    }
  }

  return {
    draw(sim, dt) {
      time += dt;
      dust.draw(sim.hazards.time, dt);
      heaps = bits = 0;
      let rings = 0;
      const { player } = game;
      const pool = sim.enemies;
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        if (e.mode !== 0 || ENEMY_TYPES[e.type].id !== 'dune-sea-borer') continue;
        const x = e.x - player.x;
        const z = e.z - player.z;
        if (x * x + z * z > limit) continue;
        // Low enough that the spines and head still plough through.
        const yaw = Math.atan2(e.faceX, e.faceZ);
        heap(sand, x - e.faceX * 0.25, z - e.faceZ * 0.25, yaw, 0.85, 0.72 + Math.sin(e.phase * 2) * 0.06, 1.35);
      }

      const state = sim.ability.state;
      if (state.id === level.ability.id && state.active > 0) {
        const wobble = Math.sin(time * 18) * 0.12;
        heap(light, 0, 0, time * 3, 2 + wobble, 2.3 - wobble);
        churn(0, 0, 2.2, 7);
        place(reach, 0, 0, 0.25, 0, 0, BURROW.radius);
        reach.setColorAt(0, light);
        rings = 1;
      }

      const structures = sim.structures();
      for (let i = 0; i < structures.length; i++) {
        const boss = structures[i];
        if (boss.type !== 'boss' || boss.destroyed || boss.mode !== 'special') continue;
        const t = 1 - Math.max(0, boss.clock) / level.boss.special.windup;
        const x = boss.x - player.x;
        const z = boss.z - player.z;
        // The body sinks into a heap while a furrow races to the marked spot.
        const sink = Math.min(1, t * 2.5);
        heap(sand, x, z, 0, 5 + sink, 1 + sink * 5);
        const dx = boss.targetX - boss.x;
        const dz = boss.targetZ - boss.z;
        for (let k = 0; k < 4; k++) {
          const along = t - k * 0.1;
          if (along <= 0) break;
          heap(k ? dark : light, x + dx * along, z + dz * along, k, 2.6 - k * 0.45, 1.8 - k * 0.35);
        }
        churn(x + dx * t, z + dz * t, 2.8, 8);
      }

      commit(mounds, heaps);
      commit(clods, bits);
      commit(reach, rings);
    },
    clear() {
      mounds.count = clods.count = reach.count = 0;
      dust.clear();
    },
  };
}

/** Wind ripples running the same way across the whole planet, with a few half-buried stones. */
function paintGround(scatter, tone, { disc }) {
  scatter(120, 56, (ctx, size, r) => {
    ctx.rotate(-0.45 + (r() - 0.5) * 0.18);
    ctx.lineCap = 'round';
    const bend = size * (0.12 + r() * 0.12);
    for (let i = -1; i <= 1; i++) {
      const y = i * 11;
      const half = size * (1 - Math.abs(i) * 0.25);
      for (const [lift, width, color] of [[0, 3, tone(0.09, 0.6)], [3.5, 2.5, tone(-0.09, 0.5)]]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(-half, y + lift);
        ctx.quadraticCurveTo(-half * 0.5, y + lift - bend, 0, y + lift);
        ctx.quadraticCurveTo(half * 0.5, y + lift + bend, half, y + lift);
        ctx.stroke();
      }
    }
  });
  scatter(40, 6, (ctx, size) => disc(ctx, size, tone(-0.16, 0.7)));
}

export default {
  enemies: { 'dune-sea-scarab': scarab, 'dune-sea-borer': borer, 'dune-sea-stinger': stinger },
  boss: { geometry: wyrm, size: 2.7 },
  hazard: whirlHazard,
  effects,
  create,
  paintGround,
};
