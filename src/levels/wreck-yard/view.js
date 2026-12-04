// Looks for the Wreck Yard.
import * as THREE from 'three';
import { createSalvage } from './salvage.js?v=9b25b7f';
import { createBuilder } from '../../combat/creatures.js?v=9b25b7f';
import { ENEMY_TYPES } from '../../combat/balance.js?v=9b25b7f';
import level, { WELL, MAGNET, PURGE } from './level.js?v=9b25b7f';

const [SCRAP, GHOST, HULK] = level.enemies.map((e) => e.id);
const GREEN = 0x7dff4a;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** A lopsided little robot of mismatched crates on four thin pistons. */
function scrapbot() {
  const k = createBuilder();
  k.add(box(0.62, 0.36, 0.72, 0, 0.62, -0.05).rotateZ(0.08), 0.9);
  k.add(box(0.46, 0.3, 0.34, 0.04, 0.84, 0.36), 1.15);
  k.add(box(0.34, 0.24, 0.3, -0.14, 0.9, -0.3).rotateY(0.5), 0.6);
  k.add(box(0.3, 0.07, 0.05, 0.04, 0.82, 0.56), 0.15);
  k.bone([-0.15, 0.9, -0.25], [-0.3, 1.55, -0.55], 0.035, 0.02, 0.5, () => [0, 0, 0.5], 4);
  k.add(new THREE.OctahedronGeometry(0.1, 0).translate(-0.3, 1.58, -0.55), 1.8, () => [0, 0, 0.5]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 0.25 - i * 0.55;
      k.leg([side * 0.28, 0.55, z], [side * 0.72, 0.9, z + (0.5 - i) * 0.4], [side * 0.8, 0.02, z + (0.5 - i) * 0.75],
        0.08, i * Math.PI + (side > 0 ? Math.PI : 0), 0.5);
    }
  }
  return k.build();
}

/** A tall hooded shroud with no legs, trailing ragged strips. */
function phantom() {
  const k = createBuilder();
  const sway = (amount) => () => [0, 0, amount];
  k.add(new THREE.ConeGeometry(0.52, 1.15, 7, 2, true).translate(0, 0.98, 0), 0.8, sway(0.25));
  k.add(new THREE.IcosahedronGeometry(0.34, 1).scale(1, 1.1, 1).translate(0, 1.62, 0.05), 1.2, sway(0.12));
  k.add(new THREE.SphereGeometry(0.23, 7, 5).scale(1, 1, 0.45).translate(0, 1.55, 0.31), 0.08, sway(0.12));
  k.add(new THREE.ConeGeometry(0.2, 0.55, 5).rotateX(-0.9).translate(0, 1.93, -0.2), 1.05, sway(0.3));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.4;
    const z = Math.sin(a) * 0.4;
    k.bone([x, 0.55, z], [x * 1.25, 0.05 + (i % 2) * 0.15, z * 1.25 - 0.35], 0.13, 0.005, 0.65, sway(0.9), 4);
  }
  for (const side of [-1, 1]) {
    k.bone([side * 0.28, 1.3, 0.1], [side * 0.72, 1.05, 0.45], 0.1, 0.05, 0.9, sway(0.2), 4);
    k.bone([side * 0.72, 1.05, 0.45], [side * 0.55, 0.7, 0.9], 0.05, 0.005, 1.5, sway(0.4), 4);
  }
  return k.build();
}

/** A squat reactor block on stumpy legs, carrying a great horseshoe magnet over its head. */
function maghulk() {
  const k = createBuilder();
  k.add(box(1.7, 1.15, 1.35, 0, 1.3, -0.05), 0.9);
  k.add(box(1.0, 0.55, 0.5, 0, 1.75, 0.7), 0.65);
  k.add(box(0.8, 0.14, 0.08, 0, 1.75, 0.96), 0.12);
  k.add(new THREE.IcosahedronGeometry(0.32, 0).translate(0, 1.05, 0.68), 1.9);
  k.add(new THREE.TorusGeometry(0.85, 0.23, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, 2.95, -0.15), 1.1);
  for (const side of [-1, 1]) {
    k.add(box(0.46, 0.45, 0.46, side * 0.85, 3.15, -0.15), 1.1);
    k.add(box(0.48, 0.24, 0.48, side * 0.85, 3.49, -0.15), 1.9);
    k.leg([side * 0.85, 1.4, 0.15], [side * 1.5, 1.05, 0.45], [side * 1.4, 0.14, 0.9],
      0.3, side > 0 ? Math.PI : 0, 0.55);
    k.add(box(0.46, 0.3, 0.5, side * 1.4, 0.2, 0.95), 0.75, () => [0.9, side > 0 ? Math.PI : 0, 0]);
    k.leg([side * 0.55, 0.85, -0.45], [side * 0.9, 0.7, -0.7], [side * 0.85, 0.02, -0.55],
      0.27, side > 0 ? 0 : Math.PI, 0.45);
  }
  return k.build();
}

/** A broken warship dragging itself about on torn struts; its bridge faces forward. */
function dreadnought() {
  const k = createBuilder();
  const sway = (amount) => () => [0, 0, amount];
  k.add(box(1.25, 0.65, 1.7, 0, 1.15, -0.15), 0.85);
  k.add(new THREE.CylinderGeometry(0.02, 0.65, 0.85, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2)
    .scale(1.35, 0.72, 1).translate(0, 1.1, 1.08), 0.7);
  k.add(box(0.95, 0.5, 0.6, 0, 1.72, 0.68), 1.05);
  k.add(box(0.8, 0.14, 0.06, 0, 1.78, 0.99), 0.1);
  k.add(box(0.5, 0.45, 0.45, -0.1, 2.15, 0.15).rotateZ(0.06), 0.7);
  k.bone([-0.15, 2.3, 0.1], [-0.4, 2.85, -0.15], 0.05, 0.01, 0.5, sway(0.2), 4);
  // The stern is torn away: bare ribs and a glowing core.
  k.add(new THREE.IcosahedronGeometry(0.4, 1).translate(0, 1.2, -1.15), 2.1);
  for (let i = 0; i < 4; i++) {
    const z = -0.85 - i * 0.22;
    for (const side of [-1, 1]) {
      k.bone([side * 0.55, 0.9, z], [side * (0.75 - i * 0.07), 1.75 - i * 0.08, z - 0.12], 0.07, 0.03, 0.5, sway(0), 4);
      k.bone([side * (0.75 - i * 0.07), 1.75 - i * 0.08, z - 0.12], [side * 0.18, 2.0 - i * 0.12, z - 0.2], 0.03, 0.005, 0.5, sway(0), 4);
    }
  }
  for (const side of [-1, 1]) {
    k.add(new THREE.CylinderGeometry(0.28, 0.34, 1.0, 7).rotateX(Math.PI / 2).translate(side * 1.0, 1.4, -0.55), 0.6);
    k.add(new THREE.CircleGeometry(0.22, 7).rotateY(Math.PI).translate(side * 1.0, 1.4, -1.06), 2);
    k.add(box(0.5, 0.12, 0.55, side * 0.75, 1.35, -0.35), 0.5);
    k.add(box(0.28, 0.22, 0.4, side * 0.5, 1.58, -0.05), 0.55);
    k.bone([side * 0.5, 1.62, 0.1], [side * 0.55, 1.68, 0.75], 0.07, 0.05, 0.4, sway(0), 4);
    for (let i = 0; i < 2; i++) {
      const z = 0.45 - i * 0.9;
      k.leg([side * 0.6, 1.0, z], [side * 1.45, 1.25, z + 0.15], [side * 1.55, 0.03, z + 0.4 - i * 0.3],
        0.17, i * Math.PI + (side > 0 ? Math.PI : 0), 0.5);
    }
  }
  return k.build();
}

export default {
  enemies: { [SCRAP]: scrapbot, [GHOST]: phantom, [HULK]: maghulk },
  boss: { geometry: dreadnought, size: 2.7 },
  hazard: {
    color: GREEN,
    draw(art, s) {
      const { x, z, radius: r, clock, index, progress } = s;
      // The cell itself: a squat casing with a glowing rod.
      art.mound(0x4a342a, x, z, r * 0.45, index);
      const hot = s.stage === 'warn' ? 0.5 + 0.5 * Math.sin(clock * (14 + progress * 22)) : 0;
      art.nub(hot > 0.5 ? 0xeaffc8 : s.stage === 'idle' ? 0x2f8a22 : GREEN, x, z, 1 + hot * 0.35, index);
      if (s.stage === 'warn') {
        // Wreckage falls on to it.
        const fall = (1 - progress) * 22;
        art.rock(0x8a5a3c, x + fall * 0.25, 1 + fall, z - fall * 0.15, 0.75, clock * 5 + index);
      } else if (s.stage === 'active') {
        const swell = Math.sin(Math.min(1, progress) * Math.PI);
        art.column(GREEN, x, z, r * (0.4 + swell * 0.45), 2 + swell * 5, 0, clock * 4);
        art.column(0xeaffc8, x, z, r * 0.25, 3 + swell * 6, 0, -clock * 5);
        for (let i = 0; i < 4; i++) {
          const a = index + i * 1.57;
          const out = r * (0.3 + progress * 0.65);
          art.spike(0xc27a46, x + Math.cos(a) * out, z + Math.sin(a) * out, 0.8, 1 + swell * 1.6, 0, a);
        }
        for (let i = 0; i < 2; i++) {
          const a = clock * 17 + i * 3.1 + index;
          art.bolt(0xbaff8a, x + Math.cos(a) * r * 0.55, z + Math.sin(a) * r * 0.55, 1.5 + swell * 2.5, 0, a);
        }
      }
    },
  },
  effects: {
    'wreck-yard-well': ({ burst, blasts, shake }, x, z) => {
      blasts.flash(x, z, 4, 0x6a3cff, 1.6, 0.4);
      burst(x, z, 0xb08cff, 30, 12, 1.2, 1.5);
      shake(0.3);
    },
    'wreck-yard-collapse': ({ burst, blasts, shake }, x, z) => {
      blasts.explode(x, z, 6, 0x8a5cff);
      burst(x, z, 0xd8c8ff, 70, 26, 2, 1.5);
      burst(x, z, 0xc27a46, 30, 18, 1.6, 1);
      shake(0.8);
    },
    'wreck-yard-reassemble': ({ burst, blasts }, x, z) => {
      burst(x, z, 0xc27a46, 8, 6, 0.9);
      blasts.flash(x, z, 1.2, 0x3a9a20, 0.6, 0.3);
    },
    'wreck-yard-tug': ({ blasts }, x, z) => {
      blasts.flash(x, z, 2.4, 0x2f7aff, 2, 0.3);
    },
    'wreck-yard-purge': ({ burst, blasts, shake }, x, z) => {
      blasts.explode(x, z, 8, 0x58d62a);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        blasts.explode(x + Math.cos(a) * 8, z + Math.sin(a) * 8, 2.6, 0x7dff4a);
      }
      burst(x, z, 0xd8ff9a, 60, 28, 2.2, 2);
      shake(1);
    },
    'hazard-wreck-yard-cells': ({ burst, blasts, shake }, x, z) => {
      blasts.explode(x, z, 2.2, 0x58d62a);
      burst(x, z, 0xc27a46, 10, 11, 1.2);
      shake(0.22);
    },
  },
  create(game, kit) {
    const { instanced, place, commit, glow, additive } = kit;
    const flat = new THREE.RingGeometry(0.88, 1, 48, 2).rotateX(-Math.PI / 2);
    const core = instanced(new THREE.IcosahedronGeometry(1, 1), glow(), 1);
    const halo = instanced(new THREE.IcosahedronGeometry(1, 2), additive(0.35), 1);
    const rings = instanced(flat, additive(0.8), 8);
    const debris = instanced(new THREE.BoxGeometry(0.5, 0.3, 0.7), glow(), 18);
    const shells = instanced(new THREE.IcosahedronGeometry(1, 1), additive(0.3), 60);
    const links = instanced(new THREE.OctahedronGeometry(0.22, 0), additive(0.9), 120);
    const meshes = [core, halo, rings, debris, shells, links];
    const salvage = createSalvage(game, kit);
    const color = new THREE.Color();
    let time = 0;

    return {
      clear() {
        for (const mesh of meshes) mesh.count = 0;
        salvage.clear();
      },
      draw(sim, dt) {
        time += dt;
        salvage.draw(sim, dt);
        const { player } = game;
        let cores = 0;
        let ringCount = 0;
        let chunks = 0;
        let shellCount = 0;
        let linkCount = 0;
        const ring = (x, z, radius, hex, brightness) => {
          if (ringCount >= 8) return;
          place(rings, ringCount, x, 0.28, z, 0, radius);
          rings.setColorAt(ringCount++, color.setHex(hex).multiplyScalar(brightness));
        };

        const { state } = sim.ability;
        if (state.id === level.ability.id && state.active > 0) {
          const well = state.data;
          const flight = Math.min(1, well.age / WELL.flight);
          const x = well.fromX + (well.x - well.fromX) * flight - player.x;
          const z = well.fromZ + (well.z - well.fromZ) * flight - player.z;
          const y = 1.6 + Math.sin(flight * Math.PI) * 3;
          const pinch = Math.min(1, state.active / 0.3); // shrinks just before the collapse
          const size = (flight < 1 ? 0.6 : 1.3 + Math.sin(time * 18) * 0.12) * (0.3 + 0.7 * pinch);
          place(core, 0, x, y, z, time * 5, size);
          core.setColorAt(0, color.setHex(0x12061f));
          place(halo, 0, x, y, z, -time * 3, size * 1.7);
          halo.setColorAt(0, color.setHex(0x8a5cff));
          cores = 1;
          if (flight >= 1) {
            for (let i = 0; i < 3; i++) {
              const t = (time * 1.3 + i / 3) % 1;
              ring(x, z, WELL.radius * (1 - t) + 0.5, 0x9a70ff, t);
            }
            for (let i = 0; i < 18; i++) {
              const t = (time * 0.9 + i * 0.137) % 1;
              const a = i * 2.4 + time * 4 + t * 5;
              const reach = (1 - t) * 9 + 1;
              place(debris, chunks, x + Math.cos(a) * reach, 0.3 + t * 1.6, z + Math.sin(a) * reach, a * 2, 1 - t * 0.6);
              debris.setColorAt(chunks++, color.setHex(i % 3 ? 0x9a5c38 : 0xb89cff));
            }
          }
        }

        const pool = sim.enemies;
        for (let i = 0; i < pool.count; i++) {
          const e = pool.items[i];
          const id = ENEMY_TYPES[e.type].id;
          const x = e.x - player.x;
          const z = e.z - player.z;
          if (x * x + z * z > 3600) continue;
          if (id === GHOST && e.mode === 1 && e.armor < 1 && shellCount < 60) {
            // A shimmering veil marks a faded phantom.
            const pulse = 0.85 + Math.sin(time * 10 + e.phase) * 0.15;
            place(shells, shellCount, x, 1.1, z, time * 2 + i, 0.9 * pulse, 1.35 * pulse, 0.9 * pulse);
            shells.setColorAt(shellCount++, color.setHex(0x2a8a9a));
          } else if (id === SCRAP && e.mode === 1 && e.stun > 0) {
            // Loose parts circle in as it pulls itself together.
            for (let n = 0; n < 3 && linkCount < 120; n++) {
              const a = time * 9 + n * 2.1 + i;
              const reach = 0.3 + e.stun * 1.4;
              place(links, linkCount, x + Math.cos(a) * reach, 0.4 + n * 0.25, z + Math.sin(a) * reach, a, 1);
              links.setColorAt(linkCount++, color.setHex(GREEN));
            }
          } else if (id === HULK && e.mode === 1 && e.stun <= 0 && e.frozen <= 0) {
            const d = Math.hypot(x, z);
            if (d > MAGNET.hold) continue;
            // Beads running from the player into the magnet.
            for (let n = 0; n < 8 && linkCount < 120; n++) {
              const t = (n / 8 + time * 1.6) % 1;
              place(links, linkCount, x * t, 1 + t * 1.4 + Math.sin(t * 20 + time * 14) * 0.2, z * t, time * 6, 0.7 + t * 0.6);
              links.setColorAt(linkCount++, color.setHex(0x5aa8ff));
            }
          }
        }

        for (const s of sim.structures()) {
          if (s.type !== 'boss' || s.destroyed || s.mode !== 'unleash') continue;
          const x = s.x - player.x;
          const z = s.z - player.z;
          for (let i = 0; i < 4; i++) {
            const t = (time * 1.4 + i / 4) % 1;
            ring(x, z, PURGE.reach - (PURGE.reach - PURGE.near) * t, GREEN, 0.3 + t * 0.7);
          }
        }

        commit(core, cores);
        commit(halo, cores);
        commit(rings, ringCount);
        commit(debris, chunks);
        commit(shells, shellCount);
        commit(links, linkCount);
      },
    };
  },
  paintGround(scatter, tone, { disc, crack }) {
    // Ash drifts, scorch marks and torn gouges.
    scatter(18, 34, (ctx, size) => disc(ctx, size, tone(-0.12, 0.5)));
    scatter(26, 70, (ctx, size, r) => crack(ctx, size, r, [[6, tone(-0.16, 0.7)], [1.5, tone(0.14, 0.45)]]));
    // Rusted plates half buried in the regolith, with rivets.
    scatter(14, 26, (ctx, size, r) => {
      ctx.rotate(r() * Math.PI * 2);
      ctx.fillStyle = r() < 0.6 ? 'rgba(120, 72, 46, 0.65)' : 'rgba(58, 62, 66, 0.75)';
      ctx.fillRect(-size, -size * 0.45, size * 2, size * 0.9);
      ctx.fillStyle = 'rgba(190, 170, 150, 0.6)';
      for (const dx of [-0.8, 0, 0.8]) ctx.fillRect(dx * size - 1.5, -size * 0.32, 3, 3);
    });
    // Reactor seepage.
    scatter(9, 18, (ctx, size) => disc(ctx, size, 'rgba(110, 220, 70, 0.16)'));
  },
  paintLiquid(scatter, css, river, { disc, crack }) {
    scatter(30, 55, (ctx, size) => disc(ctx, size, css(river.bank, 0.45)));
    scatter(36, 60, (ctx, size, r) => crack(ctx, size, r, [[8, css(river.rim, 0.3)], [2, css(river.rim, 0.85)]]));
    scatter(40, 8, (ctx, size) => disc(ctx, size, css(river.rim, 0.6)));
  },
};
