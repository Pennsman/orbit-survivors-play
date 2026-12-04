// Neon Circuit looks: creatures, boss, laser grid, time stop and the circuit-board ground.
import * as THREE from 'three';
import { createBuilder } from '../../combat/creatures.js?v=e6a436d';
import { CAPS, ENEMY_TYPES } from '../../combat/balance.js?v=e6a436d';
import { createCity } from './city.js?v=e6a436d';

const CYAN = 0x28f0ff;
const MAGENTA = 0xff2fd0;
const WHITE = 0xffffff;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** A hovering saucer: no legs, four rotor pods on struts and a hanging sensor spike. */
function drone() {
  const k = createBuilder();
  const bob = () => [0, 0, 0.08];
  k.add(new THREE.CylinderGeometry(0.34, 0.52, 0.28, 8).translate(0, 1.3, 0), 0.95, bob);
  k.add(new THREE.SphereGeometry(0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.43, 0), 1.35, bob);
  k.add(box(0.5, 0.18, 0.2, 0, 1.32, 0.46), 0.2, bob);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      k.bone([x * 0.25, 1.3, z * 0.25], [x * 0.72, 1.45, z * 0.62], 0.07, 0.05, 0.5, bob, 4);
      k.add(new THREE.TorusGeometry(0.27, 0.055, 4, 10).rotateX(Math.PI / 2).translate(x * 0.72, 1.48, z * 0.62), 1.9, bob);
      k.add(box(0.42, 0.03, 0.06, x * 0.72, 1.5, z * 0.62), 0.35, () => [0, 0, 0.5 * x]);
    }
  }
  k.add(new THREE.ConeGeometry(0.16, 0.6, 5).rotateX(Math.PI).translate(0, 0.86, 0), 1.6, bob);
  return k.build();
}

/** A broken sprinter: slabs knocked out of line, blade legs. */
function glitch() {
  const k = createBuilder();
  k.add(box(0.46, 0.2, 0.52, 0.12, 0.98, 0.42), 1.25, () => [0, 0, 0.5]);
  k.add(box(0.56, 0.18, 0.4, -0.16, 0.8, 0.02), 0.9, () => [0, 0, -0.6]);
  k.add(box(0.34, 0.24, 0.42, 0.18, 0.66, -0.38), 0.55, () => [0, 0, 0.9]);
  k.add(box(0.22, 0.1, 0.34, -0.22, 0.9, -0.72), 1.8, () => [0, 0, -1.2]);
  k.add(box(0.12, 0.08, 0.22, 0.26, 1.14, -0.92), 1.8, () => [0, 0, 1.4]);
  for (const side of [-1, 1]) {
    k.leg([side * 0.2, 0.8, 0.25], [side * 0.62, 1.12, -0.05], [side * 0.5, 0.02, 0.55], 0.09, side > 0 ? Math.PI : 0, 0.75);
    k.leg([side * 0.18, 0.66, -0.35], [side * 0.55, 0.95, -0.75], [side * 0.45, 0.02, -0.4], 0.09, side > 0 ? 0 : Math.PI, 0.75);
    k.bone([side * 0.18, 0.96, 0.62], [side * 0.34, 0.6, 1.12], 0.07, 0.005, 2, undefined, 4);
  }
  return k.build();
}

/** A squat armoured pillar on three feet, with a plate on each flank and a slit visor. */
function sentinel() {
  const k = createBuilder();
  k.add(new THREE.CylinderGeometry(0.62, 0.85, 1.25, 6).translate(0, 1.15, 0), 0.7);
  k.add(new THREE.CylinderGeometry(0.72, 0.6, 0.55, 6).translate(0, 2.12, 0), 1.05);
  k.add(box(0.8, 0.2, 0.2, 0, 2.15, 0.65), 0.1);
  k.add(new THREE.OctahedronGeometry(0.28, 0).translate(0, 1.25, 0.78), 2);
  k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 4).translate(0, 2.65, -0.1), 0.6);
  k.add(new THREE.TorusGeometry(0.34, 0.06, 4, 8).rotateX(Math.PI / 2).translate(0, 2.88, -0.1), 1.9);
  for (const side of [-1, 1]) {
    k.add(box(0.2, 1.5, 0.95, side * 1.08, 1.3, 0.12), 1.3);
    k.add(box(0.08, 1.2, 0.12, side * 1.2, 1.3, 0.4), 2);
    k.bone([side * 0.55, 1.5, 0.05], [side * 1.05, 1.4, 0.1], 0.18, 0.14, 0.45);
    k.leg([side * 0.5, 0.75, 0.2], [side * 0.9, 0.55, 0.5], [side * 0.85, 0.02, 0.65], 0.25, side > 0 ? Math.PI : 0, 0.55);
  }
  k.leg([0, 0.75, -0.45], [0, 0.55, -0.95], [0, 0.02, -1], 0.25, Math.PI / 2, 0.55);
  return k.build();
}

/** The rogue core: a faceted heart caged in two rings, hung above trailing cables. */
function core() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.98, 0).translate(0, 1.6, 0), 0.8);
  k.add(new THREE.OctahedronGeometry(0.42, 0).translate(0, 1.55, 0.88), 2);
  k.add(new THREE.TorusGeometry(1.38, 0.09, 4, 20).rotateX(Math.PI / 2).translate(0, 1.55, 0), 1.7);
  k.add(new THREE.TorusGeometry(1.25, 0.08, 4, 18).rotateZ(0.5).translate(0, 1.6, -0.15), 0.4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.add(box(0.34, 0.34, 0.34, x * 1.4, 1.55, z * 1.4), 1.2);
    k.leg([x * 0.55, 0.95, z * 0.55], [x * 1.3, 0.75, z * 1.3], [x * 1.15, 0.03, z * 1.15], 0.16, i * 1.6, 0.5);
    k.bone([x * 0.5, 2.3, z * 0.5], [x * 1.05, 3, z * 1.05], 0.14, 0.01, 1.5, undefined, 4);
  }
  return k.build();
}

/** One of the ten nodes of a field: even ones lie on a row (along X), odd ones on a column. */
function drawGrid(art, s) {
  const column = s.index % 2 === 1;
  const hex = column ? MAGENTA : CYAN;
  const px = column ? 0 : 1;
  const pz = column ? 1 : 0;
  art.mound(0x1c2840, s.x, s.z, 0.55);
  art.nub(hex, s.x, s.z, 1.1);
  if (s.stage === 'warn') {
    // Charge builds: the node rises and a dotted guide runs along the line.
    art.column(hex, s.x, s.z, 0.35, 0.4 + s.progress * 3, 0, s.clock * 5);
    for (const at of [-1.5, 1.5]) art.disc(hex, s.x + px * at, 0.24, s.z + pz * at, 0.2 + s.progress * 0.35);
  } else if (s.stage === 'active') {
    const flicker = 0.85 + Math.sin(s.clock * 40 + s.index) * 0.15;
    art.column(hex, s.x, s.z, 0.55, 4.5 * flicker, 0, -s.clock * 6);
    // Overlapping beads make a beam at chest height (few: the rock shape is limited).
    for (const at of [-1.5, 0, 1.5]) art.rock(hex, s.x + px * at, 1.25, s.z + pz * at, 0.42 * flicker);
    for (const at of [-1.1, 0, 1.1]) art.bolt(WHITE, s.x + px * at, s.z + pz * at, 2.4 * flicker, 0.1, 0, 1.4);
  }
}

const effects = {
  'neon-circuit-stop': ({ burst, blasts, shake }, x, z) => {
    blasts.flash(x, z, 9, 0x2050ff, 1.5, 0.5);
    burst(x, z, CYAN, 50, 24, 1.2, 1.5);
    shake(0.4);
  },
  'neon-circuit-resume': ({ burst, blasts, shake }, x, z) => {
    blasts.flash(x, z, 5, 0x801870, 1.2, 0.3);
    burst(x, z, MAGENTA, 30, 18, 1, 1);
    shake(0.25);
  },
  'neon-circuit-volley': ({ burst, blasts }, x, z) => {
    blasts.flash(x, z, 1.6, 0x9060ff, 1.5, 0.2);
    burst(x, z, 0xb090ff, 8, 8, 0.8, 1.5);
  },
  'neon-circuit-core': ({ burst, blasts, shake }, x, z) => {
    blasts.explode(x, z, 5, MAGENTA);
    burst(x, z, CYAN, 60, 22, 1.8, 3);
    shake(0.7);
  },
  'hazard-neon-circuit-grid': ({ burst }, x, z) => burst(x, z, CYAN, 4, 7, 0.7, 1.2),
};

function create(game, kit) {
  const { instanced, place, commit, additive } = kit;
  const shields = instanced(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), additive(0.3), 60);
  const rims = instanced(new THREE.RingGeometry(0.86, 1, 6, 1).rotateX(-Math.PI / 2), additive(0.8), 60);
  const held = instanced(new THREE.OctahedronGeometry(0.55, 0), additive(0.7), CAPS.towerShots);
  // Segmented finely enough to follow the horizon.
  const dial = instanced(new THREE.RingGeometry(0.955, 1, 60, 1).rotateX(-Math.PI / 2), additive(0.8), 3);
  const hands = instanced(new THREE.BoxGeometry(0.25, 0.04, 1, 1, 1, 12).translate(0, 0, 0.5), additive(0.7), 2);
  const color = new THREE.Color();
  const city = createCity(game, kit);
  // Where the shots were when time last ran: they hang there, harmless, while it is stopped.
  const ghosts = new Float32Array(CAPS.towerShots * 2);
  let ghostCount = 0;
  let clock = 0;

  return {
    clear() {
      ghostCount = 0;
      for (const mesh of [shields, rims, held, dial, hands]) mesh.count = 0;
      city.clear();
    },
    draw(sim, dt) {
      clock += dt;
      city.draw(sim, dt);
      const { player } = game;
      const state = sim.ability.state;
      const stopped = state.id === 'neon-circuit-stop' && state.active > 0;

      let n = 0;
      const pool = sim.enemies;
      for (let i = 0; i < pool.count && n < 60; i++) {
        const e = pool.items[i];
        if (e.armor >= 1 || ENEMY_TYPES[e.type].id !== 'neon-circuit-sentinel') continue;
        const x = e.x - player.x;
        const z = e.z - player.z;
        if (x * x + z * z > 3600) continue;
        const size = e.radius * 1.35;
        place(shields, n, x, 0.1, z, clock * 1.4 + e.phase, size, 2.9, size);
        shields.setColorAt(n, color.setHex(CYAN).multiplyScalar(e.flash > 0 ? 1.3 : 0.6));
        place(rims, n, x, 3.05, z, clock * 1.4 + e.phase, size);
        rims.setColorAt(n++, color.setHex(CYAN));
      }
      commit(shields, n);
      commit(rims, n);

      if (!stopped) {
        ghostCount = Math.min(CAPS.towerShots, sim.towerShots.count);
        for (let i = 0; i < ghostCount; i++) {
          ghosts[i * 2] = sim.towerShots.items[i].x;
          ghosts[i * 2 + 1] = sim.towerShots.items[i].z;
        }
        commit(held, 0);
        commit(dial, 0);
        commit(hands, 0);
        return;
      }
      // Ghost shots shrink as the stop runs out.
      const left = Math.min(1, state.active / 4.5);
      for (let i = 0; i < ghostCount; i++) {
        place(held, i, ghosts[i * 2] - player.x, 1.2, ghosts[i * 2 + 1] - player.z, i, 0.4 + left * 0.6);
        held.setColorAt(i, color.setHex(0x7090ff));
      }
      commit(held, ghostCount);
      // A clock face round the player, its hand sweeping off the time left.
      for (let i = 0; i < 3; i++) {
        place(dial, i, 0, 0.2 + i * 0.01, 0, 0, [4, 9, 17][i]);
        dial.setColorAt(i, color.setHex(i === 1 ? MAGENTA : CYAN).multiplyScalar(0.8 - i * 0.22));
      }
      commit(dial, 3);
      place(hands, 0, 0, 0.24, 0, Math.PI - left * Math.PI * 2, 1, 1, 8.5);
      hands.setColorAt(0, color.setHex(WHITE));
      place(hands, 1, 0, 0.23, 0, Math.PI, 1, 1, 5);
      hands.setColorAt(1, color.setHex(CYAN).multiplyScalar(0.6));
      commit(hands, 2);
    },
  };
}

/** Circuit traces: right-angled runs with solder pads, in glowing cyan and magenta. */
function paintGround(scatter, tone, { disc, size: texture }) {
  const step = texture / 16;
  // Faint board panels.
  scatter(18, 70, (ctx, size) => {
    ctx.strokeStyle = tone(0.07, 0.5);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-size / 2, -size / 3, size, size / 1.5);
  });
  scatter(26, 70, (ctx, size, r) => {
    const rgb = r() < 0.6 ? '40, 240, 255' : '255, 47, 208';
    const points = [[0, 0]];
    let x = 0;
    let y = 0;
    const flat = r() < 0.5;
    for (let i = 0; i < 3; i++) {
      const reach = Math.max(step / 2, size * (0.25 + r() * 0.35)) * (r() < 0.5 ? -1 : 1);
      if ((i % 2 === 0) === flat) x += reach;
      else y += reach;
      points.push([x, y]);
    }
    ctx.lineCap = 'square';
    for (const [width, alpha] of [[7, 0.1], [2, 0.65]]) {
      ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    for (const [px, py] of [points[0], points[points.length - 1]]) {
      ctx.save();
      ctx.translate(px, py);
      disc(ctx, 4.5, `rgba(${rgb}, 0.7)`);
      disc(ctx, 2, tone(-0.05));
      ctx.restore();
    }
  });
}

export default {
  enemies: {
    'neon-circuit-drone': drone,
    'neon-circuit-glitch': glitch,
    'neon-circuit-sentinel': sentinel,
  },
  boss: { geometry: core, size: 2.7 },
  hazard: { color: CYAN, draw: drawGrid },
  effects,
  create,
  paintGround,
};
