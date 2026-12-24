// Neon Circuit looks: creatures, boss, laser grid, time stop and the circuit-board ground.
import * as THREE from 'three';
import { CAPS, ENEMY_TYPES } from '../../combat/balance.js?v=65cfb4c';
import { createCity } from './city.js?v=65cfb4c';
import { drone, glitch, sentinel, core } from './creatures.js?v=65cfb4c';

const CYAN = 0x28f0ff;
const MAGENTA = 0xff2fd0;
const WHITE = 0xffffff;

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
  boss: { geometry: core, size: 2.7, crown: false, eyes: false },
  hazard: { color: CYAN, draw: drawGrid },
  effects,
  create,
  paintGround,
};
