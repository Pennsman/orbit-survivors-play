// Corona Forge's looks: the giants' mega-forge. Slag crawlers, ember sprites, hammer golems and the Forge
// Colossus; molten channels and slag-crust ground; the heat sink; and (forge.js) the colossal swords,
// anvils, ingots, crucibles and braziers that make it a giant's workshop.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../../core/config.js?v=e6a436d';
import { ENEMY_TYPES } from '../../combat/balance.js?v=e6a436d';
import { createBuilder } from '../../combat/creatures.js?v=e6a436d';
import { MOTH, GOLEM, novaRadius } from './level.js?v=e6a436d';
import { createForge } from './forge.js?v=e6a436d';

const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const still = () => [0, 0, 0];

/** A slag crawler: a heavy lump of cooling metal under iron plates, a molten seam down its back, stubby legs. */
function crawler() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.55, 1).scale(1.1, 0.68, 1.3).translate(0, 0.52, 0.12), 0.55);
  // Glowing underbelly, seen between the legs, and the seam along the back.
  k.add(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.4, 1.15).translate(0, 0.28, 0.1), 2.4);
  k.add(box(0.2, 0.12, 1.45, 0, 0.93, 0.1), 2.8);
  // Iron plates across the back.
  for (const [z, w] of [[0.62, 0.8], [0.14, 0.92], [-0.36, 0.8]]) {
    k.add(box(w, 0.13, 0.4, 0, 0.88, z, 0.1, 0, 0), 0.32);
    for (const side of [-1, 1]) k.add(box(0.28, 0.13, 0.38, side * (w / 2 + 0.05), 0.74, z, 0, 0, side * -0.7), 0.3);
  }
  // The head: a lump with a glowing slot of a mouth.
  k.add(new THREE.IcosahedronGeometry(0.34, 0).scale(1.1, 0.85, 1).translate(0, 0.62, 0.82), 0.7);
  k.add(box(0.4, 0.08, 0.1, 0, 0.5, 1.12), 3.2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.55 - i * 0.5;
      k.leg([side * 0.45, 0.48, z], [side * 0.85, 0.5, z + 0.06], [side * 0.9, 0.02, z + 0.12], 0.14,
        i * 2.1 + (side > 0 ? Math.PI : 0), 0.4);
    }
  }
  // A drip of molten metal trails behind.
  k.bone([0, 0.5, -0.6], [0, 0.14, -1.4], 0.2, 0.02, 2.4, () => [0, 0, 0.9], 5);
  k.add(new THREE.IcosahedronGeometry(0.13, 0).translate(0, 0.1, -1.45), 3, () => [0, 0, 0.9]);
  return k.build();
}

/** An ember sprite: a white-hot core in a burst of spikes, flickering wings of flame, a tail of sparks. */
function sprite() {
  const k = createBuilder();
  const core = [0, 1.5, 0.15];
  k.add(new THREE.IcosahedronGeometry(0.3, 1).translate(...core), 3.2);
  k.add(new THREE.OctahedronGeometry(0.22, 0).scale(0.9, 0.9, 1.5).translate(0, 1.5, 0.62), 2.2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const len = i % 2 ? 0.62 : 0.95;
    k.bone(core, [Math.cos(a) * len, 1.5 + Math.sin(a) * len, 0.1 - (i % 2) * 0.1], 0.1, 0.005, 2, () => [0, 0, 0.6], 4);
  }
  const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.5) * 1.3, 0, 0];
  for (const side of [-1, 1]) {
    k.add(new THREE.ConeGeometry(0.5, 1.4, 3).rotateZ(-side * Math.PI / 2).scale(1, 0.1, 1.1)
      .rotateY(side * 0.35).translate(side * 0.95, 1.55, 0.05), 1.5, flap);
    k.add(new THREE.ConeGeometry(0.32, 0.9, 3).rotateZ(-side * Math.PI / 2).scale(1, 0.1, 1.1)
      .rotateY(-side * 0.6).translate(side * 0.7, 1.4, -0.45), 1.1, flap);
  }
  // Sparks falling behind it.
  for (let i = 0; i < 3; i++) {
    k.bone([0, 1.35 - i * 0.12, -0.1 - i * 0.2], [0.1 * (i - 1), 1.0 - i * 0.28, -0.9 - i * 0.45], 0.13 - i * 0.03, 0.01, 1.8 - i * 0.3, () => [0, 0, 0.7], 4);
  }
  return k.build();
}

/** A hammer golem: slabs of black iron, a furnace in its chest, an anvil for a head and a hammer for an arm. */
function golem() {
  const k = createBuilder();
  k.add(box(1.7, 1.25, 1.5, 0, 1.9, 0), 0.55);
  k.add(box(0.85, 0.5, 0.1, 0, 1.85, 0.78), 2.9);
  for (const y of [1.45, 2.3]) k.add(box(1.78, 0.12, 1.58, 0, y, 0), 0.32);
  // Anvil head: face plate, a horn out front and a chimney behind.
  k.add(box(1.15, 0.3, 0.8, 0, 2.7, 0.15), 0.45);
  k.add(box(0.6, 0.35, 0.5, 0, 2.95, 0.1), 0.4);
  k.add(new THREE.ConeGeometry(0.22, 0.9, 5).rotateX(Math.PI / 2).translate(0, 2.7, 0.95), 0.5);
  k.add(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 6).translate(0, 3.1, -0.3), 0.4);
  for (const side of [-1, 1]) {
    const phase = side > 0 ? Math.PI : 0;
    k.add(box(0.9, 0.6, 0.9, side * 1.2, 2.35, 0), 0.5);
    k.leg([side * 0.5, 1.4, -0.1], [side * 0.7, 0.8, 0.1], [side * 0.75, 0.3, 0.2], 0.34, phase + Math.PI, 0.5);
    k.add(box(0.95, 0.3, 1.15, side * 0.75, 0.15, 0.2), 0.42, () => [0.8, phase + Math.PI, 0]);
  }
  // One arm hangs, ending in a lump of an anvil-base fist...
  k.leg([-1.25, 2.1, 0], [-1.5, 1.4, 0.2], [-1.45, 0.7, 0.55], 0.3, 0, 0.5);
  k.add(box(0.8, 0.6, 0.8, -1.45, 0.45, 0.62), 0.45, () => [0.5, 0, 0]);
  // ...the other holds a hammer high.
  k.bone([1.25, 2.3, 0], [1.55, 2.9, 0.4], 0.3, 0.22, 0.55, () => [0, 0, 0], 5);
  k.bone([1.55, 2.9, 0.4], [1.6, 4.0, 0.15], 0.13, 0.13, 0.35, still, 5);
  k.add(box(1.5, 0.8, 0.8, 1.62, 4.1, 0.15, 0, 0, 0.12), 0.45);
  for (const side of [-1, 1]) k.add(box(0.14, 0.7, 0.7, 1.62 + side * 0.78, 4.1 + side * 0.09, 0.15, 0, 0, 0.12), 3);
  return k.build();
}

/** The Forge Colossus: a giant's hammer-golem. A furnace for a body with chimneys flaring, a door of a mouth, pillar legs, tongs and a hammer. */
function colossus() {
  const k = createBuilder();
  // Furnace body: front face at z = 1.05 where the eyes shine.
  k.add(box(2.1, 1.5, 1.9, 0, 1.6, 0.1), 0.36);
  k.add(box(2.35, 0.3, 2.15, 0, 2.5, 0.1), 0.26);
  k.add(box(2.3, 0.3, 2.1, 0, 0.88, 0.1), 0.26);
  for (const y of [1.25, 1.95]) k.add(box(2.25, 0.12, 1.98, 0, y, 0.1), 0.22);
  // Heat leaking through the seams of the plating.
  for (const side of [-1, 1]) {
    k.add(box(0.08, 1.1, 0.34, side * 1.07, 1.6, 0.55), 2.6);
    k.add(box(0.08, 1.1, 0.34, side * 1.07, 1.6, -0.35), 2.2);
  }
  k.add(box(1.7, 0.07, 0.1, 0, 2.2, 1.07), 2.4);
  // The furnace door: a wide glowing mouth with iron teeth, a glowing vent on the back.
  k.add(box(1.5, 0.22, 0.1, 0, 1.02, 1.07), 3.2);
  for (let i = -2; i <= 2; i++) k.add(box(0.1, 0.3, 0.14, i * 0.3, 1.02, 1.1), 0.3);
  k.add(box(1.2, 0.7, 0.1, 0, 1.7, -0.96), 2.4);
  for (const x of [-0.7, 0.7]) k.add(new THREE.CylinderGeometry(0.3, 0.36, 0.9, 6).translate(x, 3.0, -0.2), 0.4);
  for (const side of [-1, 1]) {
    const phase = side > 0 ? Math.PI : 0;
    k.leg([side * 0.65, 0.95, 0.05], [side * 0.8, 0.55, 0.15], [side * 0.85, 0.15, 0.3], 0.36, phase, 0.45);
    k.add(box(1.0, 0.3, 1.4, side * 0.85, 0.15, 0.32), 0.4, () => [0.9, phase, 0]);
    k.add(box(0.9, 0.75, 1.0, side * 1.5, 2.25, 0.05), 0.46);
  }
  // Left: a long pair of tongs gripping a glowing ingot.
  k.leg([-1.55, 2.05, 0.05], [-1.8, 1.4, 0.4], [-1.75, 0.85, 0.8], 0.3, 0, 0.5);
  for (const dx of [-0.17, 0.17]) k.bone([-1.75, 0.85, 0.8], [-1.75 + dx, 0.45, 1.75], 0.1, 0.06, 0.4, still, 4);
  k.add(box(0.3, 0.26, 0.6, -1.75, 0.45, 1.6), 3);
  // Right: the hammer, held up over the shoulder.
  k.bone([1.55, 2.1, 0.05], [1.85, 2.0, 0.6], 0.3, 0.26, 0.5, still, 5);
  k.bone([1.85, 2.0, 0.6], [2.1, 3.5, 0.1], 0.14, 0.14, 0.33, still, 5);
  k.add(box(1.5, 1.0, 1.0, 2.15, 3.75, 0.1, 0, 0, 0.18), 0.3);
  k.add(box(0.5, 0.4, 0.06, 2.15, 3.75, 0.63, 0, 0, 0.18), 3);
  for (const side of [-1, 1]) k.add(box(0.14, 0.9, 0.9, 2.15 + side * 0.78, 3.75 + side * 0.14, 0.1, 0, 0, 0.18), 3);
  return k.build();
}

/** Molten splash: a ladle's worth of metal flung out, hissing where it lands, then cooling to slag. */
function drawSplash(art, s) {
  const x = s.x;
  const z = s.z;
  const k = s.index;
  if (s.stage === 'active') {
    const swell = Math.sin(Math.min(1, s.progress) * Math.PI);
    const flicker = Math.sin(s.clock * 22 + k * 1.9);
    art.column(0xff5a08, x, z, s.radius * 0.7, 1.2 + swell * 2.2 + flicker * 0.4, 0, s.clock * 3 + k);
    art.column(0xffc850, x, z, s.radius * 0.38, 1.6 + swell * 3.0, 0.1, -s.clock * 4);
    // Droplets thrown up and out.
    for (let i = 0; i < 4; i++) {
      const a = k * 1.3 + i * 1.57 + s.clock * 1.5;
      const out = s.radius * (0.35 + 0.18 * i);
      art.rock(i % 2 ? 0xffd070 : 0xff8a20, x + Math.cos(a) * out, 0.8 + Math.sin((s.clock * 3 + i) * 1.9) * 0.5 + swell * 1.6, z + Math.sin(a) * out,
        0.18 + swell * 0.16, a);
    }
    art.mound(0xff6a10, x, z, s.radius * 0.8, k);
  } else if (s.stage === 'warn') {
    art.mound(0x8a2a10, x, z, s.radius * 0.5, k);
    art.rock(0xffd060, x, 0.3 + s.progress * 1.0, z, 0.28 + s.progress * 0.4 + Math.sin(s.clock * 18 + k) * 0.05, k);
  } else {
    // Cooled slag spattered about.
    art.mound(0x24120e, x, z, s.radius * 0.42, k);
    art.nub(0x7a2610, x, z, 0.7, k);
  }
}

const effects = {
  'corona-forge-ward': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, 0xffe080, 40, 11, 1.2, 1.4);
    blasts.flash(x, z, 3.4, 0xffb020, 1.3, 0.35);
    shake(0.2);
  },
  'corona-forge-soak': ({ burst, blasts }, x, z) => {
    burst(x, z, 0xfff4c0, 8, 8, 0.8, 1.4);
    blasts.flash(x, z, 2.2, 0xff9a10, 1.2, 0.16);
  },
  'corona-forge-nova': ({ burst, blasts, shake }, x, z) => {
    blasts.explode(x, z, 8, 0xffa018);
    blasts.flash(x, z, 10, 0xfff0b0, 2, 0.45);
    burst(x, z, 0xffd860, 100, 34, 2.2, 1.5);
    shake(0.9);
  },
  'corona-forge-poise': ({ blasts }, x, z) => blasts.flash(x, z, 0.9, 0xffe060, 1.5, 0.3),
  'corona-forge-crack': ({ burst }, x, z) => burst(x, z, 0xffc040, 14, 10, 1.3, 1.6),
  'corona-forge-reforge': ({ burst, blasts }, x, z) => {
    blasts.flash(x, z, 1.8, 0xa8c8ff, 1.5, 0.25);
    burst(x, z, 0xffe0a0, 6, 6, 0.7, 1.4); // sparks off the anvil
  },
  'corona-forge-burst': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, 0x30203c, 18, 12, 1.8, 1.5);
    blasts.flash(x, z, 2.8, 0xff7010, 1.2, 0.9);
    shake(0.2);
  },
  'corona-forge-rings': ({ burst, blasts, shake }, x, z) => {
    blasts.flash(x, z, 5, 0xff6010, 2, 0.35);
    burst(x, z, 0xffc050, 24, 18, 1.6, 2);
    shake(0.35);
  },
  'hazard-corona-forge-flare': ({ burst }, x, z) => burst(x, z, 0xffb030, 3, 6, 1, 1),
};

const MAX_PLATES = 90;
const MAX_MOTES = 14;
const WAVE = 0.45; // seconds the nova's front takes to cross its radius

function create(game, kit) {
  const { instanced, place, commit, glow, additive, lambert } = kit;
  const flat = (inner, outer) => new THREE.RingGeometry(inner, outer, 56, 3).rotateX(-Math.PI / 2);
  const dome = instanced(new THREE.IcosahedronGeometry(1, 2), additive(0.2), 2);
  // Little ingots circle the heat sink: more of them the more it has soaked.
  const motes = instanced(new THREE.BoxGeometry(0.8, 0.36, 0.4), glow(), MAX_MOTES);
  const reach = instanced(flat(0.965, 1), additive(0.55), 1);
  const wave = instanced(flat(0.78, 1), additive(0.85), 2);
  // Floating iron plates show how much of a golem's armour is left.
  const plates = instanced(new THREE.BoxGeometry(1, 1.1, 0.22), lambert(), MAX_PLATES);
  const aims = instanced(flat(0.8, 1), additive(0.9), 40);
  const meshes = [dome, motes, reach, wave, plates, aims];
  const forge = createForge(game, kit);
  const color = new THREE.Color();
  const limit = VIEW_RADIUS * VIEW_RADIUS;
  let time = 0;
  let running = false;
  let blast = 0;       // seconds left of the nova's front
  let blastRadius = 0;
  let blastX = 0;
  let blastZ = 0;
  game.coronaForge = forge; // for console debugging

  return {
    clear() {
      running = false;
      blast = 0;
      for (const mesh of meshes) mesh.count = 0;
      forge.clear();
    },
    draw(sim, dt) {
      time += dt;
      forge.draw(dt);
      const { player } = game;
      const state = sim.ability.state;
      const mine = state.id === 'corona-forge-ward';
      const on = mine && state.active > 0;
      if (running && !on && mine && player.alive) {
        blast = WAVE;
        blastRadius = novaRadius(state.data.stored);
        blastX = player.x;
        blastZ = player.z;
      }
      running = on;

      let domes = 0;
      let moteCount = 0;
      let reaches = 0;
      if (on) {
        const stored = state.data.stored ?? 0;
        const full = Math.min(1, stored / 110);
        const pulse = 1 + Math.sin(time * 14) * 0.05;
        for (const [size, bright, turn] of [[2.1, 0.7 + full * 0.6, time * 2], [2.5 + full * 0.8, 0.3 + full * 0.5, -time * 3]]) {
          place(dome, domes, 0, 1, 0, turn, size * pulse);
          dome.setColorAt(domes++, color.setHex(0xff7a18).multiplyScalar(bright));
        }
        const count = Math.min(MAX_MOTES, 3 + Math.floor(stored / 12));
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + time * 4;
          place(motes, moteCount, Math.cos(a) * 2.9, 1.2 + Math.sin(time * 6 + i) * 0.5, Math.sin(a) * 2.9, -a, 0.7 + full * 0.7);
          motes.setColorAt(moteCount++, color.setHex(i % 3 ? 0xffb040 : 0xfff2b0));
        }
        place(reach, reaches, 0, 0.22, 0, 0, novaRadius(stored));
        reach.setColorAt(reaches++, color.setHex(0xffa030).multiplyScalar(0.8));
      }
      commit(dome, domes);
      commit(motes, moteCount);
      commit(reach, reaches);

      let waves = 0;
      if (blast > 0) {
        blast -= dt;
        const t = Math.min(1, 1 - Math.max(0, blast) / WAVE);
        for (const [lag, hex, y] of [[1, 0xfff0b0, 0.5], [0.72, 0xff7010, 0.3]]) {
          place(wave, waves, blastX - player.x, y, blastZ - player.z, 0, Math.max(0.1, blastRadius * t * lag));
          wave.setColorAt(waves++, color.setHex(hex).multiplyScalar(1 - t * 0.8));
        }
      }
      commit(wave, waves);

      let plateCount = 0;
      let aimCount = 0;
      const pool = sim.enemies;
      for (let i = 0; i < pool.count; i++) {
        const e = pool.items[i];
        const x = e.x - player.x;
        const z = e.z - player.z;
        if (x * x + z * z > limit) continue;
        const id = ENEMY_TYPES[e.type].id;
        if (id === 'corona-forge-golem') {
          const left = (1 - e.armor) / (1 - GOLEM.armour);
          if (left <= 0.05) continue;
          for (let j = 0; j < 3 && plateCount < MAX_PLATES; j++) {
            const a = (j / 3) * Math.PI * 2 + time * 1.4 + e.side;
            place(plates, plateCount, x + Math.sin(a) * 2.1, 1.5, z + Math.cos(a) * 2.1, a, 1.2 * left, 1.2 * left, 1);
            plates.setColorAt(plateCount++, color.setHex(0x5a6684));
          }
        } else if (id === 'corona-forge-moth' && e.mode === MOTH.POISE && aimCount < 40) {
          place(aims, aimCount, x, 0.2, z, 0, 0.6 + Math.max(0, e.clock) * 2.4);
          aims.setColorAt(aimCount++, color.setHex(0xffd040));
        }
      }
      commit(plates, plateCount);
      commit(aims, aimCount);
    },
  };
}

const rgba = (hex, a) => `rgba(${hex >> 16}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;

/**
 * Cooled slag crust: hammered iron plates with dark seams, grit, scattered scale, rings where a giant's
 * hammer once fell, and thin ember cracks. Dull and dark, with nothing bright enough to pass for the molten
 * channels, which are impassable.
 */
function paintGround(scatter, tone, { disc, crack, size: sheet }) {
  scatter(260, 14, (ctx, size, r) => disc(ctx, size, tone(r() < 0.5 ? 0.07 : -0.07, 0.45)));
  // Plates of crust.
  scatter(34, sheet * 0.1, (ctx, size, r) => {
    ctx.rotate(r() * Math.PI * 2);
    ctx.beginPath();
    const sides = 5 + Math.floor(r() * 4);
    for (let i = 0; i < sides; i++) {
      const a = ((i + r() * 0.7) / sides) * Math.PI * 2;
      const out = size * (0.55 + r() * 0.65);
      ctx.lineTo(Math.cos(a) * out, Math.sin(a) * out);
    }
    ctx.closePath();
    ctx.fillStyle = tone(r() * 0.12 - 0.07, 0.5);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = tone(-0.24, 0.65);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = tone(0.14, 0.4);
    ctx.stroke();
  });
  // Where a hammer fell: a dented ring.
  scatter(5, 62, (ctx, size) => {
    disc(ctx, size, tone(-0.08, 0.35));
    ctx.lineWidth = 3;
    ctx.strokeStyle = tone(0.1, 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Ember cracks: thin, deep orange, never white.
  scatter(22, 52, (ctx, size, r) => crack(ctx, size, r, [[3.4, rgba(0x2a0c06, 0.6)], [1.5, rgba(0xf0601a, 0.85)]]));
  // Glints of forge-scale.
  scatter(60, 6, (ctx, size, r) => {
    ctx.rotate(r() * Math.PI);
    ctx.fillStyle = rgba(0xffa050, 0.3);
    ctx.fillRect(-size, -0.7, size * 2, 1.4);
  });
}

/** Molten metal: a skin of dark slag drifting on white-gold, orange seams between. */
function paintLiquid(scatter, css, river, { disc, crack }) {
  scatter(34, 56, (ctx, size) => disc(ctx, size, css(0xffc850, 0.5)));
  scatter(60, 30, (ctx, size) => disc(ctx, size, css(0xff8a1a, 0.55)));
  // Slag crust floating on it.
  scatter(46, 26, (ctx, size, r) => {
    ctx.rotate(r() * Math.PI * 2);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const out = size * (0.65 + r() * 0.4);
      ctx.lineTo(Math.cos(a) * out, Math.sin(a) * out * 0.7);
    }
    ctx.closePath();
    ctx.fillStyle = css(river.bank, 0.85);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = css(0xffb030, 0.85);
    ctx.stroke();
  });
  scatter(30, 80, (ctx, size, r) => crack(ctx, size, r, [[6, css(0xffa020, 0.35)], [2, css(river.rim, 0.9)]]));
}

export default {
  enemies: {
    'corona-forge-ember': crawler,
    'corona-forge-moth': sprite,
    'corona-forge-golem': golem,
  },
  boss: { geometry: colossus, size: 2.8 },
  hazard: { color: 0xff8a20, draw: drawSplash },
  effects,
  create,
  paintGround,
  paintLiquid,
};
