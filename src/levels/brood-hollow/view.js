// Brood Hollow: looks only. Creatures face +Z and stand on y = 0.
import * as THREE from 'three';
import { createBuilder } from '../../combat/creatures.js?v=76dae3f';
import level, { TUNING } from './level.js?v=76dae3f';
import { createHive } from './hive.js?v=76dae3f';

const ball = (radius, detail, sx, sy, sz, x, y, z) =>
  new THREE.IcosahedronGeometry(radius, detail).scale(sx, sy, sz).translate(x, y, z);

/** A tiny low grub: a chain of shrinking beads that lashes as it crawls. */
function larva() {
  const k = createBuilder();
  k.add(ball(0.3, 1, 1, 0.9, 1.05, 0, 0.32, 0.34), 1.1);
  for (let i = 0; i < 4; i++) {
    const size = 0.27 - i * 0.045;
    k.add(ball(size, 0, 1.1, 0.85, 1, 0, size * 0.85, -0.02 - i * 0.29), i % 2 ? 0.75 : 1,
      () => [0, 0, 0.35 + i * 0.4]);
  }
  for (const side of [-1, 1]) {
    k.bone([side * 0.14, 0.26, 0.58], [side * 0.05, 0.16, 0.88], 0.07, 0.005, 0.35, () => [0, 0, side * 0.3], 4);
    for (let i = 0; i < 3; i++) {
      const z = 0.2 - i * 0.33;
      k.leg([side * 0.2, 0.25, z], [side * 0.38, 0.24, z], [side * 0.44, 0.02, z + 0.06],
        0.05, i * 2 + (side > 0 ? Math.PI : 0));
    }
  }
  return k.build();
}

/** A squat beetle buried under a heap of swollen eggs. */
function eggCarrier() {
  const k = createBuilder();
  k.add(ball(0.55, 0, 1.15, 0.6, 1.2, 0, 0.55, 0), 0.6);
  k.add(ball(0.3, 0, 1.1, 0.85, 1, 0, 0.55, 0.72), 0.8);
  // Eggs: [x, y, z, size].
  const eggs = [[-0.36, 0.98, 0.1, 0.32], [0.36, 0.98, 0.04, 0.34], [0, 1.08, -0.46, 0.4],
    [-0.28, 0.82, -0.7, 0.26], [0.34, 0.8, -0.66, 0.24], [0.02, 1.4, -0.08, 0.3]];
  for (const [x, y, z, size] of eggs) {
    k.add(ball(size, size >= 0.32 ? 1 : 0, 0.9, 1.15, 0.9, x, y, z), 1.65, () => [0, 0, 0.12]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.35 - i * 0.7;
      k.leg([side * 0.48, 0.55, z], [side * 0.98, 0.78, z + 0.1], [side * 1.05, 0.02, z + (i ? -0.2 : 0.3)],
        0.13, i * Math.PI + (side > 0 ? Math.PI : 0));
    }
    k.bone([side * 0.16, 0.46, 0.9], [side * 0.08, 0.3, 1.18], 0.07, 0.005, 1.4, () => [0, 0, side * 0.3], 4);
  }
  return k.build();
}

/** A tall stilt-legged beast with a bloated acid sac and a nozzle held high. */
function spitter() {
  const k = createBuilder();
  k.add(ball(0.9, 1, 1, 1.05, 1.1, 0, 1.55, -0.65), 1.35, () => [0, 0, 0.1]); // the sac
  k.add(ball(0.65, 1, 1, 1, 1, 0, 1.35, 0.25), 0.7);
  k.bone([0, 1.5, 0.45], [0, 2.3, 0.85], 0.38, 0.24, 0.8, undefined, 6);
  k.add(ball(0.36, 0, 1, 0.9, 1.15, 0, 2.35, 0.95), 0.9);
  k.bone([0, 2.25, 1.15], [0, 2.05, 1.8], 0.22, 0.32, 0.55, undefined, 7); // flared nozzle
  k.add(ball(0.2, 0, 1, 1, 0.5, 0, 2.05, 1.8), 2);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 1 : -1) * 0.45;
    const z = -0.45 - Math.floor(i / 2) * 0.55;
    k.bone([x * 0.7, 2.15, z], [x * 1.4, 2.8, z - 0.3], 0.14, 0.01, 1.7, undefined, 4);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.4 - i * 0.95;
      k.leg([side * 0.5, 1.3, z], [side * 1.45, 1.85, z + (i ? -0.2 : 0.3)], [side * 1.6, 0.02, z + (i ? -0.55 : 0.75)],
        0.19, i * Math.PI + (side > 0 ? Math.PI : 0), 0.5);
    }
  }
  return k.build();
}

/** The brood mother: a queen's head and claws in front of an enormous egg-laden abdomen. */
function broodMother() {
  const k = createBuilder();
  k.add(ball(1.05, 1, 1, 0.95, 1.35, 0, 1.15, -1.15), 0.9, () => [0, 0, 0.08]);
  k.add(ball(0.75, 1, 1, 1.1, 0.95, 0, 1.45, 0.15), 0.65);
  k.add(ball(0.55, 1, 1.3, 0.95, 1.1, 0, 1.52, 0.65), 0.85);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const lift = i % 2 ? 0.35 : 0;
    k.add(ball(0.27, 0, 1, 1.2, 1, Math.cos(a) * 0.86, 1.4 + lift + Math.max(0, Math.sin(a)) * 0.25, -1.35 + Math.sin(a) * 0.85),
      1.8, () => [0, 0, 0.14]);
  }
  k.bone([0, 0.9, -2.3], [0, 0.35, -2.85], 0.34, 0.02, 1.2, () => [0, 0, 0.6], 6);
  for (const side of [-1, 1]) {
    k.bone([side * 0.38, 1.25, 0.9], [side * 0.62, 0.85, 1.4], 0.18, 0.1, 1.3);
    k.bone([side * 0.62, 0.85, 1.4], [side * 0.12, 0.6, 1.65], 0.1, 0.005, 1.9, () => [0, 0, side * 0.25]);
    k.bone([side * 0.3, 1.9, 0.5], [side * 1.05, 2.45, 0.1], 0.14, 0.01, 1.6);
    for (let i = 0; i < 3; i++) {
      const z = 0.45 - i * 0.65;
      k.leg([side * 0.65, 1.25, z], [side * 1.55, 1.8, z + (1 - i) * 0.3], [side * 1.85, 0.02, z + (1 - i) * 0.65],
        0.2, i * 2.1 + (side > 0 ? Math.PI : 0), 0.55);
    }
  }
  return k.build();
}

const ACID = 0xa8f020;
const ACID_PALE = 0xe8ff80;
const AMBER = 0xffb22e;
const HOLO = 0x4ff0ff;

const hazard = {
  color: ACID,
  draw(art, s) {
    const { x, z, radius: r, stage, progress, clock, index } = s;
    // The crusted rim of the pool stays between eruptions.
    art.mound(0x5a1e3c, x, z, r * 0.3, index);
    if (stage === 'idle') {
      art.nub(0x8a4a58, x + r * 0.55, z, 0.6, index);
      art.rock(0x4a7010, x, 0.3, z, 0.35 + Math.sin(clock * 2 + index) * 0.08, index);
      return;
    }
    const active = stage === 'active';
    // Swells in while it fills, drains away at the very end.
    const fill = active ? Math.min(1, (1 - progress) * 5) : progress;
    if (active) {
      art.disc(0x508808, x, 0.24, z, r * 0.92 * fill);
      art.ring(ACID_PALE, x, 0.28, z, r * ((clock * 0.8 + index * 0.37) % 1));
    }
    for (let i = 0; i < (active ? 3 : 2); i++) {
      const beat = (clock * (active ? 1.5 : 0.9) + i * 0.29 + index * 0.17) % 1;
      const a = i * 2.4 + index + Math.floor(clock * (active ? 1.5 : 0.9) + i * 0.29 + index * 0.17) * 1.9;
      const out = r * (0.2 + 0.18 * i);
      art.rock(i % 2 ? ACID_PALE : ACID, x + Math.cos(a) * out, 0.2 + beat * (active ? 1.4 : 0.5), z + Math.sin(a) * out,
        Math.sin(beat * Math.PI) * (active ? 0.5 : 0.32) * fill + 0.04, a);
    }
    if (active) art.column(0x3c6a08, x, z, r * 0.55, (0.8 + Math.sin(clock * 9 + index) * 0.3) * fill, 0.1, clock);
  },
};

const effects = {
  'brood-hollow-decoy': ({ burst, blasts }, x, z) => {
    burst(x, z, HOLO, 40, 10, 1.1, 1.6);
    blasts.flash(x, z, 3.5, 0x1fb8d8, 1.4, 0.35);
  },
  'brood-hollow-burst': ({ burst, blasts, shake }, x, z) => {
    blasts.explode(x, z, 8, 0x2fd8ff);
    for (let i = 0; i < 6; i++) blasts.explode(x + Math.cos(i * 1.05) * 6, z + Math.sin(i * 1.05) * 6, 2.8, i % 2 ? HOLO : 0x8a6cff);
    burst(x, z, 0xd8ffff, 70, 30, 1.8, 1.5);
    shake(0.8);
  },
  'brood-hollow-hatch': ({ burst, blasts }, x, z) => {
    burst(x, z, AMBER, 12, 8, 1, 0.8);
    blasts.stain(x, z, 1.1, 0x5a3404);
  },
  'brood-hollow-gulp': ({ blasts }, x, z) => blasts.flash(x, z, 1.4, 0x5a9a10, 2.2, 0.5),
  'brood-hollow-spit': ({ burst, blasts }, x, z) => {
    burst(x, z, ACID, 10, 8, 0.9, 2);
    blasts.flash(x, z, 1.1, 0x6ab010, 2, 0.18);
  },
  'brood-hollow-clutch': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, AMBER, 36, 18, 1.5, 1.5);
    blasts.flash(x, z, 4, 0xb86a08, 1, 0.35);
    shake(0.45);
  },
  'hazard-brood-hollow-acid': ({ burst, blasts }, x, z) => {
    burst(x, z, ACID, 10, 7, 1, 0.8);
    blasts.puff(x, z, 0.8, { y: 0.5, hex: 0x4a6a14, spread: 2, rise: 1.6, life: 0.8 });
  },
};

/** The decoy: a see-through copy of the player, with a ring showing how far the blast will reach. */
function create(game, kit) {
  const { instanced, place, commit, additive } = kit;
  const body = instanced(new THREE.CylinderGeometry(0.45, 0.65, 1.5, 8, 3, true).translate(0, 1.05, 0), additive(0.6), 1);
  const head = instanced(new THREE.IcosahedronGeometry(0.5, 1).translate(0, 2.35, 0), additive(0.7), 1);
  const bands = instanced(new THREE.TorusGeometry(0.95, 0.05, 4, 24).rotateX(Math.PI / 2), additive(0.9), 3);
  const rings = instanced(new THREE.RingGeometry(0.96, 1, 64, 2).rotateX(-Math.PI / 2), additive(0.85), 2);
  const meshes = [body, head, bands, rings];
  const hive = createHive(game, kit);
  const color = new THREE.Color();
  let clock = 0;

  const put = (mesh, i, x, y, z, yaw, size, brightness) => {
    place(mesh, i, x, y, z, yaw, size);
    mesh.setColorAt(i, color.setHex(HOLO).multiplyScalar(brightness));
  };
  const clear = () => {
    for (const mesh of meshes) commit(mesh, 0);
    hive.clear();
  };
  const clearDecoy = () => {
    for (const mesh of meshes) commit(mesh, 0);
  };

  return {
    clear,
    draw(sim, dt) {
      clock += dt;
      hive.draw(sim, dt);
      const state = sim.ability.state;
      if (state.id !== level.ability.id || state.active <= 0) {
        clearDecoy();
        return;
      }
      const x = state.data.x - game.player.x;
      const z = state.data.z - game.player.z;
      const spent = 1 - state.active / level.ability.duration;
      // Flickers harder as it is about to blow.
      const flicker = 0.8 + Math.sin(clock * (14 + spent * 40)) * (0.1 + spent * 0.25);
      put(body, 0, x, 0, z, clock * 2, 1, flicker);
      put(head, 0, x, Math.sin(clock * 5) * 0.08, z, -clock, 1, flicker);
      for (let i = 0; i < 3; i++) {
        const rise = (clock * 0.9 + i / 3) % 1;
        put(bands, i, x, 0.2 + rise * 2.6, z, 0, 1 - rise * 0.4, 1 - rise);
      }
      put(rings, 0, x, 0.24, z, 0, TUNING.decoy.blastRadius, 0.25 + spent * 0.75);
      put(rings, 1, x, 0.22, z, 0, 1.2 + (TUNING.decoy.pullRadius - 1.2) * (1 - ((clock * 1.4) % 1)), 0.45);
      commit(body, 1);
      commit(head, 1);
      commit(bands, 3);
      commit(rings, 2);
    },
  };
}

/** Raw flesh: dark blotches, branching veins and a few buried eggs. */
function paintGround(scatter, tone, { disc, crack }) {
  scatter(20, 46, (ctx, size) => disc(ctx, size, tone(-0.08, 0.35)));
  scatter(26, 120, (ctx, size, r) => crack(ctx, size, r, [[8, 'rgba(46, 6, 40, 0.22)'], [3.5, 'rgba(190, 60, 120, 0.24)']]));
  scatter(40, 55, (ctx, size, r) => crack(ctx, size, r, [[1.5, 'rgba(232, 120, 160, 0.45)']]));
  scatter(30, 9, (ctx, size) => {
    disc(ctx, size, 'rgba(90, 30, 20, 0.5)');
    disc(ctx, size * 0.55, 'rgba(255, 178, 46, 0.55)');
  });
}

/** Acid: dark murk, bright skins and rising bubbles. */
function paintLiquid(scatter, css, river, { disc, crack }) {
  scatter(30, 60, (ctx, size) => disc(ctx, size, css(river.bank, 0.45)));
  scatter(26, 80, (ctx, size, r) => crack(ctx, size, r, [[10, css(river.rim, 0.3)], [2.5, css(river.rim, 0.75)]]));
  scatter(48, 16, (ctx, size) => {
    disc(ctx, size, css(river.rim, 0.85));
    disc(ctx, size * 0.65, css(river.surface, 1));
  });
}

export default {
  enemies: {
    'brood-hollow-larva': larva,
    'brood-hollow-carrier': eggCarrier,
    'brood-hollow-spitter': spitter,
  },
  boss: { geometry: broodMother, size: 2.7 },
  hazard,
  effects,
  create,
  paintGround,
  paintLiquid,
};
