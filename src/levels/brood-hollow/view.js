// Brood Hollow: looks only. Creatures face +Z and stand on y = 0.
import * as THREE from 'three';
import level, { TUNING } from './level.js?v=96c8b47';
import { createHive } from './hive.js?v=96c8b47';
import { larva, eggCarrier, spitter, broodMother } from './creatures.js?v=96c8b47';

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
  boss: { geometry: broodMother, size: 2.7, crown: false, eyes: false },
  hazard,
  effects,
  create,
  paintGround,
  paintLiquid,
};
