// Tidal Shelf looks: reef creatures, the leviathan, geysers, the travelling wave and the whirlpool.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../../core/config.js?v=960f7a5';
import { ENEMY_TYPES } from '../../combat/balance.js?v=960f7a5';
import level, { WAVE, BLOAT } from './level.js?v=960f7a5';
import { createWater } from './water.js?v=960f7a5';
import { crab, skimmer, bloat, leviathan } from './creatures.js?v=960f7a5';

const ball = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
const FOAM = 0xd8fbff;
const SEA = 0x2f9fd0;
const DEEP = 0x14608c;

/** A reef spout: a crusted mouth that bubbles, then throws a column of water. */
function drawGeyser(art, s) {
  const { x, z, radius: r, index: k } = s;
  art.mound(0x7a4a5c, x, z, r * 0.55, k);
  // The game draws its own disc while warning and erupting; adding another would use up the shared supply.
  if (s.stage === 'idle') art.disc(DEEP, x, 0.42, z, r * 0.36);
  if (s.stage === 'warn') {
    // Bubbles rise faster and bigger as it builds.
    for (let i = 0; i < 4; i++) {
      const rise = (s.clock * (1.6 + s.progress * 2.4) + i * 0.27 + k * 0.13) % 1;
      const a = i * 1.7 + k + Math.floor(s.clock * 3);
      const out = r * 0.45 * ((i % 3) / 3 + 0.2);
      art.spike(FOAM, x + Math.cos(a) * out, z + Math.sin(a) * out, 0.5 + s.progress * 0.5, 0.25 + rise * 0.4,
        0.35 + rise * (0.6 + s.progress * 1.4), a);
    }
    art.column(SEA, x, z, r * 0.35, 0.4 + s.progress * 1.2, 0.2, s.clock * 2);
  } else if (s.stage === 'active') {
    const swell = Math.sin(Math.min(1, s.progress) * Math.PI);
    const height = 3 + swell * 6 + Math.sin(s.clock * 24 + k) * 0.4;
    art.column(SEA, x, z, r * 0.7, height, 0, s.clock * 3);
    art.column(FOAM, x, z, r * 0.34, height * 1.2, 0, -s.clock * 5);
    art.ring(FOAM, x, 0.3, z, r * (0.7 + s.progress * 0.9));
    art.rock(FOAM, x, height * 1.15, z, r * 0.3 * (0.5 + swell), s.clock * 5);
  }
}

const effects = {
  'tidal-shelf-wave': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, FOAM, 40, 16, 1.4, 1);
    blasts.flash(x, z, 4, SEA, 1.2, 0.3);
    shake(0.6);
  },
  'tidal-shelf-break': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, FOAM, 50, 18, 1.6, 1.5);
    for (let i = 0; i < 6; i++) blasts.puff(x, z, 1.1, { y: 0.6, life: 0.7, hex: 0x9fd8e4, spread: 12, rise: 2 });
    shake(0.35);
  },
  'tidal-shelf-spit': ({ burst, blasts }, x, z) => {
    burst(x, z, 0x7fe0ff, 8, 7, 0.9, 1.4);
    blasts.flash(x, z, 1, SEA, 1.4, 0.16);
  },
  'tidal-shelf-whirl': ({ burst, shake }, x, z) => {
    burst(x, z, FOAM, 30, 12, 1.2, 0.6);
    shake(0.3);
  },
  'tidal-shelf-crash': ({ burst, blasts, shake }, x, z) => {
    blasts.explode(x, z, 5.5, SEA);
    burst(x, z, FOAM, 70, 24, 2, 2);
    shake(0.8);
  },
  'hazard-tidal-shelf-geyser': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, FOAM, 16, 8, 1.1, 3);
    blasts.puff(x, z, 1, { y: 3, life: 0.6, hex: 0xa8dce8, spread: 2, rise: 4 });
    shake(0.15);
  },
};

const SEGMENTS = 15;   // pieces across the wave
const SHELLS = 60;
const ORBS = 30;
const ARMS = 5;
const BEADS = 14;      // per whirlpool arm

function create(game, kit) {
  const { instanced, place, commit, glow, additive } = kit;
  const wall = instanced(
    // A curling slab of water: tall at the back, leaning forward.
    new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2),
    glow({ transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }), SEGMENTS,
  );
  const crest = instanced(ball(1), glow({ transparent: true, opacity: 0.9 }), SEGMENTS * 2);
  const wake = instanced(new THREE.PlaneGeometry(1, 1, 1, 4).rotateX(-Math.PI / 2), additive(0.4), SEGMENTS);
  const shells = instanced(
    new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x2a1410 }), SHELLS,
  );
  const ridges = instanced(new THREE.TorusGeometry(0.62, 0.1, 4, 10).rotateX(Math.PI / 2), glow(), SHELLS);
  const orbs = instanced(ball(1, 1), additive(0.85), ORBS);
  const beads = instanced(ball(1), additive(0.75), ARMS * BEADS);
  const eddies = instanced(new THREE.RingGeometry(0.88, 1, 48, 1).rotateX(-Math.PI / 2), additive(0.7), 3);
  const water = createWater(game, kit);
  const meshes = [wall, crest, wake, shells, ridges, orbs, beads, eddies];
  const color = new THREE.Color();
  const limit = VIEW_RADIUS * VIEW_RADIUS;
  let time = 0;

  const paint = (mesh, i, hex, brightness = 1) => mesh.setColorAt(i, color.setHex(hex).multiplyScalar(brightness));

  function drawWave(sim) {
    const state = sim.ability.state;
    const d = state.data;
    if (state.id !== level.ability.id || state.active <= 0 || d.front === undefined) {
      commit(wall, 0);
      commit(crest, 0);
      commit(wake, 0);
      return;
    }
    const { dirX, dirZ } = state;
    const yaw = Math.atan2(dirX, dirZ);
    const width = (WAVE.halfWidth * 2) / SEGMENTS;
    const rise = Math.min(1, d.t * 6) * Math.min(1, 0.35 + state.active * 3);
    let foam = 0;
    for (let i = 0; i < SEGMENTS; i++) {
      const off = (i - (SEGMENTS - 1) / 2) * width;
      const edge = 1 - (off / (WAVE.halfWidth * 1.15)) ** 2;
      // The middle runs a touch ahead of the flanks.
      const front = d.front + edge * 1.2 - 1.2;
      const x = d.x + dirX * front - dirZ * off - game.player.x;
      const z = d.z + dirZ * front + dirX * off - game.player.z;
      const height = (1.4 + edge * 2.4 + Math.sin(time * 14 + i * 1.7) * 0.35) * rise;
      place(wall, i, x, 0, z, yaw, width * 1.15, height, 1.3);
      paint(wall, i, i % 2 ? SEA : 0x3cb4dc);
      for (let j = 0; j < 2; j++) {
        const lift = height * (j ? 0.8 : 1);
        const ahead = j ? 0.9 : 0.15;
        const size = (0.35 + 0.18 * Math.sin(time * 18 + i * 2.3 + j * 2)) * rise;
        place(crest, foam, x + dirX * ahead, lift, z + dirZ * ahead, time * 5 + i, width * 0.65, size, size);
        paint(crest, foam++, FOAM);
      }
      const trail = Math.min(front, 7);
      place(wake, i, x - dirX * trail * 0.5, 0.2, z - dirZ * trail * 0.5, yaw, width, 1, Math.max(0.1, trail));
      paint(wake, i, SEA, rise * 0.8);
    }
    commit(wall, SEGMENTS);
    commit(crest, foam);
    commit(wake, SEGMENTS);
  }

  /** Shells over tucked crabs, and the gathering water at a swelling spitter's mouth. */
  function drawTells(sim) {
    let n = 0;
    let m = 0;
    const pool = sim.enemies;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const id = ENEMY_TYPES[e.type].id;
      const tucked = id === 'tidal-shelf-crab' && e.armor < 1;
      const swelling = id === 'tidal-shelf-bloat' && e.mode === 1;
      if (!tucked && !swelling) continue;
      const x = e.x - game.player.x;
      const z = e.z - game.player.z;
      if (x * x + z * z > limit) continue;
      const yaw = Math.atan2(e.faceX, e.faceZ);
      if (tucked && n < SHELLS) {
        place(shells, n, x, 0.15, z, yaw, e.radius * 1.55, e.radius * 1.5, e.radius * 1.35);
        paint(shells, n, e.flash > 0 ? 0xffffff : 0xc4707c);
        place(ridges, n, x, 0.15 + e.radius * 1.15, z, yaw, e.radius * 1.35);
        paint(ridges, n++, 0xffd8c8);
      } else if (swelling && m < ORBS) {
        const grown = 1 - Math.max(0, e.clock) / BLOAT.swell;
        place(orbs, m, x + e.faceX * 1.9, 1.4, z + e.faceZ * 1.9, time * 4, 0.2 + grown * 0.65);
        paint(orbs, m++, 0x66d8ff);
      }
    }
    commit(shells, n);
    commit(ridges, n);
    commit(orbs, m);
  }

  function drawWhirlpool(sim) {
    const boss = sim.structures().find((s) => s.type === 'boss');
    if (!boss || boss.destroyed || (boss.mode !== 'special' && boss.mode !== 'unleash')) {
      commit(beads, 0);
      commit(eddies, 0);
      return;
    }
    const { radius } = level.boss.special;
    const x = boss.targetX - game.player.x;
    const z = boss.targetZ - game.player.z;
    const strength = boss.mode === 'unleash' ? 1 : 0.4;
    let n = 0;
    for (let arm = 0; arm < ARMS; arm++) {
      for (let i = 0; i < BEADS; i++) {
        // Beads stream inwards along each spiral arm.
        const along = (i / BEADS + 1 - ((time * 0.7) % (1 / BEADS)) - 1 / BEADS + 1) % 1;
        const a = (arm / ARMS) * Math.PI * 2 + (1 - along) * 3.6 + time * 4;
        const reach = radius * (0.08 + along * 0.92);
        place(beads, n, x + Math.cos(a) * reach, 0.35, z + Math.sin(a) * reach, -a, 0.2 + along * 0.4, 0.22, 0.35 + along * 0.7);
        paint(beads, n++, i % 3 ? SEA : FOAM, strength);
      }
    }
    commit(beads, n);
    for (let i = 0; i < 3; i++) {
      const shrink = 1 - ((time * 0.9 + i / 3) % 1);
      place(eddies, i, x, 0.26 + i * 0.01, z, 0, radius * Math.max(0.05, shrink));
      paint(eddies, i, FOAM, strength * 0.8);
    }
    commit(eddies, 3);
  }

  return {
    draw(sim, dt) {
      time += dt;
      water.draw(sim, dt);
      drawWave(sim);
      drawTells(sim);
      drawWhirlpool(sim);
    },
    /** Rings and spray for what happens in the world (kills, blasts, slams). */
    fx: water.fx,
    clear() {
      water.clear();
      for (const mesh of meshes) mesh.count = 0;
    },
  };
}

export default {
  enemies: {
    'tidal-shelf-crab': crab,
    'tidal-shelf-skimmer': skimmer,
    'tidal-shelf-bloat': bloat,
  },
  boss: { geometry: leviathan, size: 2.8, crown: false, eyes: false },
  hazard: { color: 0x58d8f0, draw: drawGeyser },
  effects,
  create,
  paintGround(scatter, tone, { disc, crack, size }) {
    // Wet slate: standing pools with a bright lip, sand ripples and crumbs of coral.
    scatter(18, 46, (ctx, s) => {
      disc(ctx, s, 'rgba(24, 78, 108, 0.4)');
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(170, 230, 236, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.86, 0.4, 2.8);
      ctx.stroke();
    });
    scatter(26, 40, (ctx, s) => {
      ctx.lineWidth = 2;
      ctx.strokeStyle = tone(0.1, 0.35);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, i * s * 0.28, s, 1.1, 2.05);
        ctx.stroke();
      }
    });
    scatter(14, 26, (ctx, s, r) => crack(ctx, s, r, [[2, tone(-0.13, 0.6)]]));
    scatter(90, 5, (ctx, s, r) => disc(ctx, s, r() < 0.7 ? 'rgba(244, 138, 146, 0.65)' : 'rgba(255, 214, 196, 0.6)'));
    scatter(6, size / 90, (ctx, s) => {
      for (let i = 0; i < 5; i++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.fillStyle = 'rgba(232, 112, 132, 0.6)';
        ctx.fillRect(0, -s * 0.18, s * 1.3, s * 0.36);
      }
    });
  },
  paintLiquid(scatter, css, river, { disc }) {
    // Deep channels: dark troughs under curved foam lines.
    scatter(30, 70, (ctx, s) => disc(ctx, s, css(0x062e4a, 0.4)));
    scatter(42, 48, (ctx, s) => {
      ctx.lineWidth = 3;
      ctx.strokeStyle = css(river.rim, 0.5);
      ctx.beginPath();
      ctx.arc(0, -s * 0.6, s, 0.9, 2.25);
      ctx.stroke();
    });
    scatter(50, 4, (ctx, s) => disc(ctx, s, css(river.rim, 0.55)));
  },
};
