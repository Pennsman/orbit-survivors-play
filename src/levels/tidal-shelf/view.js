// Tidal Shelf looks: reef creatures, the leviathan, geysers, the travelling wave and the whirlpool.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../../core/config.js?v=e2234b1';
import { ENEMY_TYPES } from '../../combat/balance.js?v=e2234b1';
import { createBuilder } from '../../combat/creatures.js?v=e2234b1';
import level, { WAVE, BLOAT } from './level.js?v=e2234b1';
import { createWater } from './water.js?v=e2234b1';

const ball = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);

/** A wide flat crab: domed carapace, two heavy pincers held forward, legs splayed to the sides. */
function crab() {
  const k = createBuilder();
  k.add(ball(0.6, 1).scale(1.35, 0.55, 0.9).translate(0, 0.66, -0.05), 1);
  k.add(ball(0.4).scale(1.2, 0.5, 0.8).translate(0, 0.9, -0.15), 1.35);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.22 - i * 0.34;
      k.leg([side * 0.6, 0.6, z], [side * 1.15, 0.9, z - i * 0.1], [side * 1.35, 0.02, z - i * 0.22],
        0.09, i * 2.1 + (side > 0 ? Math.PI : 0));
    }
    // Arm, claw and the two halves of the pincer.
    k.bone([side * 0.55, 0.62, 0.3], [side * 0.95, 0.75, 0.72], 0.13, 0.12, 0.8);
    const sway = () => [0, 0, side * 0.18];
    k.add(ball(0.3).scale(0.85, 0.75, 1.15).translate(side * 0.92, 0.76, 0.92), 1.25, sway);
    k.bone([side * 1.04, 0.8, 1.08], [side * 0.78, 0.86, 1.55], 0.14, 0.01, 1.7, sway);
    k.bone([side * 0.76, 0.68, 1.08], [side * 0.62, 0.64, 1.42], 0.09, 0.01, 1.5, sway);
    // Eye stalks.
    k.bone([side * 0.17, 0.75, 0.42], [side * 0.2, 0.96, 0.6], 0.06, 0.05, 0.7);
  }
  return k.build();
}

/** A slim fish held clear of the ground, with broad skimming fins and a forked tail. */
function skimmer() {
  const k = createBuilder();
  const wag = (p) => [0, 0, Math.max(0, -p.z) * 0.55];
  k.add(ball(0.36, 1).scale(0.75, 0.85, 1.9).translate(0, 0.95, 0.12), 1, wag);
  k.bone([0, 0.95, -0.35], [0, 0.95, -0.95], 0.2, 0.05, 0.85, wag);
  for (const up of [-1, 1]) k.bone([0, 0.95, -0.88], [0, 0.95 + up * 0.48, -1.5], 0.12, 0.005, 1.5, wag);
  k.bone([0, 1.18, 0.2], [0, 1.62, -0.4], 0.14, 0.005, 1.4, wag);
  k.bone([0, 0.93, 0.74], [0, 0.88, 1.05], 0.13, 0.02, 0.7);
  for (const side of [-1, 1]) {
    // Wing fins flap: the tips are weighted like legs.
    const flap = (p) => [Math.min(1, Math.max(0, Math.abs(p.x) - 0.2) * 0.85), side > 0 ? 0 : 0.4, 0];
    k.add(new THREE.ConeGeometry(0.34, 1.3, 4, 3).scale(1, 1, 0.16).rotateX(Math.PI / 2)
      .rotateY(side * 2.05).translate(side * 0.72, 0.92, -0.08), 1.35, flap);
  }
  return k.build();
}

/** A bulbous water sack on stubby feet, with a puckered spout. */
function bloat() {
  const k = createBuilder();
  k.add(ball(1.15, 1).scale(1.05, 1, 1.05).translate(0, 1.55, -0.1), 1, () => [0, 0, 0.05]);
  k.bone([0, 1.4, 0.8], [0, 1.4, 1.62], 0.45, 0.26, 0.75);
  k.add(new THREE.TorusGeometry(0.3, 0.12, 4, 8).translate(0, 1.4, 1.62), 1.6);
  k.add(new THREE.CircleGeometry(0.24, 8).translate(0, 1.4, 1.64), 0.1);
  for (const [x, y, z, r] of [[0, 2.7, -0.2, 0.34], [-0.7, 2.35, -0.55, 0.28], [0.72, 2.3, -0.4, 0.26], [0.1, 2.05, -1.1, 0.32],
    [-1.12, 1.55, -0.15, 0.24], [1.12, 1.5, -0.5, 0.24]]) {
    k.add(ball(r).translate(x, y, z), 1.55, () => [0, 0, 0.1]);
  }
  for (const side of [-1, 1]) {
    k.bone([side * 0.38, 1.75, 0.75], [side * 0.42, 1.95, 0.9], 0.16, 0.12, 0.6);
    for (const [z, phase] of [[0.55, 0], [-0.65, Math.PI]]) {
      k.leg([side * 0.7, 0.8, z], [side * 1.15, 0.55, z], [side * 1.1, 0.02, z + 0.2], 0.24,
        phase + (side > 0 ? Math.PI : 0), 0.6);
    }
  }
  return k.build();
}

/** The leviathan: a reared head with gaping jaws on a coiling, finned body. */
function leviathan() {
  const k = createBuilder();
  const coil = (p) => [0, 0, Math.min(1.2, Math.max(0, -p.z) * 0.45)];
  // Head: the glowing eyes the game adds sit at about (0.42, 1.78, 1.05).
  k.add(ball(0.72, 1).scale(1.05, 0.7, 1.05).translate(0, 1.72, 0.45), 1);
  k.add(ball(0.5, 1).scale(1.1, 0.35, 1.35).translate(0, 1.02, 0.8), 0.8);
  k.add(new THREE.SphereGeometry(0.42, 8, 5).scale(1, 0.55, 0.9).translate(0, 1.32, 0.72), 0.1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 0.75 + i * 0.2;
      const x = side * (0.46 - i * 0.08);
      k.bone([x, 1.52, z], [x, 1.22, z + 0.04], 0.07, 0.005, 2.2);
      k.bone([x, 1.1, z + 0.1], [x, 1.38, z + 0.12], 0.06, 0.005, 2.2);
    }
    // Frills and feelers.
    k.bone([side * 0.6, 1.8, 0.2], [side * 1.55, 2.35, -0.35], 0.2, 0.005, 1.45, () => [0, 0, 0.2]);
    k.bone([side * 0.6, 1.55, 0.15], [side * 1.7, 1.55, -0.45], 0.18, 0.005, 1.3, () => [0, 0, 0.25]);
    k.bone([side * 0.3, 0.98, 1.3], [side * 0.8, 0.45, 1.75], 0.07, 0.005, 1.6, () => [0, 0, 0.4]);
    // Flippers.
    k.leg([side * 0.55, 0.85, -0.15], [side * 1.35, 0.55, 0.1], [side * 1.75, 0.05, 0.55], 0.26, side > 0 ? Math.PI : 0, 0.7);
  }
  // Neck and tail, sweeping back in an S.
  const spine = [[0, 1.5, 0.1], [0.05, 0.85, -0.45], [0.45, 0.6, -1.0], [0.25, 0.5, -1.6], [-0.4, 0.45, -2.0], [-0.55, 0.4, -2.55]];
  const girth = [0.58, 0.6, 0.48, 0.36, 0.24, 0.08];
  for (let i = 0; i < spine.length - 1; i++) {
    k.bone(spine[i], spine[i + 1], girth[i], girth[i + 1], i % 2 ? 0.75 : 0.95, coil);
    const [x, y, z] = spine[i + 1];
    k.bone([x, y + girth[i + 1] * 0.7, z], [x, y + girth[i + 1] + 0.65, z - 0.25], 0.14, 0.005, 1.6, coil);
  }
  for (const side of [-1, 1]) k.bone([-0.55, 0.4, -2.5], [-0.55 + side * 0.6, 0.75, -3.0], 0.16, 0.005, 1.4, coil);
  return k.build();
}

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
  boss: { geometry: leviathan, size: 2.8 },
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
