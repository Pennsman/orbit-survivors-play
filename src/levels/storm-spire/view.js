// Storm Spire looks: creatures, the roc, lightning, and painted stone.
import * as THREE from 'three';
import { createBuilder } from '../../combat/creatures.js?v=76dae3f';
import { globalFields, strikeAt } from '../../combat/hazards.js?v=76dae3f';
import { THUNDER, TEMPEST, LIGHTNING } from './level.js?v=76dae3f';
import { createRain } from './rain.js?v=76dae3f';

const BOLT = 0x9fd8ff;
const CORE = 0xeaf6ff;
const VIOLET = 0x9a7aff;

const still = () => [0, 0, 0];

/** A drifting spark: a faceted core, two jagged wings and a trailing streamer. */
function wisp() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.42, 1).scale(0.95, 1, 1.05).translate(0, 1.45, 0.12), 1.2);
  k.add(new THREE.OctahedronGeometry(0.2).scale(0.7, 2.2, 0.7).translate(0, 2.05, 0.05), 1.6);
  for (const side of [-1, 1]) {
    const flap = (p) => [Math.min(1, Math.abs(p.x) / 1.2) * 0.7, side > 0 ? 0 : 0.3, 0];
    k.bone([side * 0.3, 1.5, 0.05], [side * 0.95, 1.95, -0.15], 0.14, 0.07, 0.8, flap, 4);
    k.bone([side * 0.95, 1.95, -0.15], [side * 1.45, 1.35, -0.55], 0.09, 0.005, 1.5, flap, 4);
    k.bone([side * 0.65, 1.75, -0.08], [side * 0.9, 1.1, -0.35], 0.08, 0.005, 1, flap, 4);
  }
  const points = [[0, 1.3, -0.25], [0.18, 1.05, -0.6], [-0.15, 0.9, -0.95], [0.12, 0.65, -1.35]];
  for (let i = 0; i < points.length - 1; i++) {
    k.bone(points[i], points[i + 1], 0.16 - i * 0.045, 0.115 - i * 0.045, 0.9 - i * 0.12,
      () => [0, 0, 0.5 + i * 0.5], 4);
  }
  return k.build();
}

/** A lean hound bristling with static: wedge head, upright quills and a zigzag tail. */
function hound() {
  const k = createBuilder();
  k.add(new THREE.BoxGeometry(0.55, 0.48, 1.25).translate(0, 0.78, 0), 0.9);
  k.add(new THREE.OctahedronGeometry(0.45).scale(0.85, 0.75, 1.15).translate(0, 0.95, 0.85), 1.05);
  k.bone([0, 0.85, 1.15], [0, 0.72, 1.55], 0.17, 0.04, 0.7, still, 4);
  for (const side of [-1, 1]) {
    k.bone([side * 0.2, 1.15, 0.75], [side * 0.45, 1.7, 0.5], 0.12, 0.005, 1.5, still, 4);
    for (const [z, phase] of [[0.5, 0], [-0.5, Math.PI]]) {
      k.leg([side * 0.28, 0.7, z], [side * 0.5, 0.42, z - 0.28], [side * 0.5, 0.02, z + 0.06],
        0.13, phase + (side > 0 ? Math.PI : 0));
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = 0.4 - i * 0.24;
    const side = i % 2 ? 1 : -1;
    k.bone([side * 0.08, 0.98, z], [side * 0.3, 1.65 - i * 0.07, z - 0.3], 0.13, 0.005, 1.7,
      () => [0, 0, 0.15], 4);
  }
  const tail = [[0, 0.85, -0.6], [0, 1.25, -0.9], [0, 1, -1.15], [0, 1.5, -1.55]];
  for (let i = 0; i < tail.length - 1; i++) {
    k.bone(tail[i], tail[i + 1], 0.1 - i * 0.025, 0.075 - i * 0.025, 1.4, () => [0, 0, 0.4 + i * 0.4], 4);
  }
  return k.build();
}

/** A walking storm cell: a squat armoured trunk between two tall conductor rods. */
function brute() {
  const k = createBuilder();
  k.add(new THREE.CylinderGeometry(0.95, 0.7, 1.15, 7).translate(0, 1.15, 0), 0.8);
  k.add(new THREE.IcosahedronGeometry(0.58, 1).scale(1, 0.85, 0.9).translate(0, 1.85, 0.35), 1);
  k.add(new THREE.TorusGeometry(0.98, 0.12, 4, 12).rotateX(Math.PI / 2).translate(0, 1.55, 0), 1.6);
  k.add(new THREE.BoxGeometry(0.55, 0.22, 0.3).translate(0, 1.5, 0.82), 0.2);
  for (const side of [-1, 1]) {
    k.bone([side * 0.8, 1.6, -0.2], [side * 1.15, 3.05, -0.35], 0.18, 0.09, 0.55, still);
    k.add(new THREE.IcosahedronGeometry(0.3, 0).translate(side * 1.15, 3.2, -0.35), 2);
    k.add(new THREE.TorusGeometry(0.26, 0.06, 4, 8).rotateX(Math.PI / 2).translate(side * 1.01, 2.5, -0.28), 1.4);
    k.leg([side * 0.9, 1.35, 0.15], [side * 1.55, 0.95, 0.45], [side * 1.4, 0.1, 0.75],
      0.34, side > 0 ? Math.PI : 0, 0.65);
    k.leg([side * 0.45, 0.75, -0.35], [side * 0.7, 0.45, -0.6], [side * 0.7, 0.02, -0.35],
      0.3, side > 0 ? 0 : Math.PI, 0.5);
  }
  return k.build();
}

/** The tempest roc: broad swept wings, a hooked beak and a fan of tail blades. */
function roc() {
  const k = createBuilder();
  k.add(new THREE.IcosahedronGeometry(0.75, 1).scale(0.85, 0.95, 1.2).translate(0, 1.15, -0.15), 0.85);
  k.add(new THREE.IcosahedronGeometry(0.48, 1).scale(1.05, 0.95, 0.95).translate(0, 1.75, 0.74), 1.05);
  k.bone([0, 1.4, 0.3], [0, 1.7, 0.65], 0.4, 0.32, 0.9, still);
  k.bone([0, 1.68, 1], [0, 1.55, 1.5], 0.22, 0.09, 1.8, still);
  k.bone([0, 1.57, 1.46], [0, 1.25, 1.55], 0.09, 0.005, 1.8, still, 4);
  for (let i = -1; i <= 1; i++) {
    k.bone([i * 0.18, 2.05, 0.5], [i * 0.5, 2.55 - Math.abs(i) * 0.15, -0.05], 0.11, 0.005, 1.6, still, 4);
  }
  for (const side of [-1, 1]) {
    const flap = (p) => [Math.min(1, Math.max(0, Math.abs(p.x) - 0.5) / 1.8), 0, 0];
    k.bone([side * 0.5, 1.45, 0.1], [side * 1.45, 2.15, -0.05], 0.28, 0.18, 0.75, flap);
    k.bone([side * 1.45, 2.15, -0.05], [side * 2.45, 1.75, -0.55], 0.18, 0.03, 0.9, flap);
    // Long flight feathers hang from the wing, longest at the tip.
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const x = side * (0.75 + t * 1.55);
      const y = 1.7 + Math.sin(t * 2.4 + 0.4) * 0.38;
      k.bone([x, y, -0.15 - t * 0.35], [x + side * (0.15 + t * 0.45), y - 0.7 - t * 0.15, -0.85 - t * 0.45],
        0.17, 0.005, i % 2 ? 1.35 : 0.6, flap, 4);
    }
    k.leg([side * 0.35, 0.85, 0], [side * 0.6, 0.5, 0.25], [side * 0.55, 0.08, 0.3], 0.19, side > 0 ? Math.PI : 0, 0.7);
    for (let claw = -1; claw <= 1; claw++) {
      k.bone([side * 0.55, 0.12, 0.3], [side * 0.55 + claw * 0.22, 0.03, 0.72], 0.08, 0.005, 1.7, still, 4);
    }
  }
  for (let i = -2; i <= 2; i++) {
    k.bone([i * 0.12, 1.1, -0.9], [i * 0.45, 0.9 + Math.abs(i) * 0.08, -2.05 + Math.abs(i) * 0.18], 0.17, 0.005,
      i % 2 ? 1.3 : 0.7, () => [0, 0, 0.6], 4);
  }
  return k.build();
}

const hazard = {
  color: 0xb48cff,
  // The warning: sparks circle the mark, it crackles with pre-glow and a leader flickers down. The strike
  // itself (the bolt from the sky) is drawn in `create`, where its pieces can lean.
  draw(art, s) {
    if (s.stage !== 'warn') return;
    for (let i = 0; i < 3; i++) {
      const a = s.clock * 5 + i * 2.1 + s.index;
      art.rock(BOLT, s.x + Math.cos(a) * s.radius * 0.85, 0.35, s.z + Math.sin(a) * s.radius * 0.85, 0.2, a);
    }
    if (Math.sin(s.clock * 40 + s.index) > -0.2) {
      art.column(VIOLET, s.x, s.z, s.radius * 0.1 * (0.5 + s.progress), 2 + s.progress * 9, 0, s.clock * 3);
      art.bolt(VIOLET, s.x, s.z, 4 + s.progress * 8, 16 * (1 - s.progress) + 0.2, s.index, 0.4 + s.progress * 0.6);
    }
  },
};

const effects = {
  'storm-spire-bolt': ({ burst, blasts }, x, z) => {
    burst(x, z, BOLT, 7, 9, 0.9, 1);
    blasts.flash(x, z, 1.4, 0x6a8cff, 1.1, 0.22);
  },
  'storm-spire-arrive': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, CORE, 46, 24, 1.4, 1);
    blasts.flash(x, z, 4.5, 0x7a8cff, 1.2, 0.35);
    blasts.stain(x, z, 2.2, 0x1c1830);
    shake(0.55);
  },
  'storm-spire-spark': ({ burst, blasts }, x, z) => {
    burst(x, z, 0xffe870, 6, 4, 0.7, 0.4);
    blasts.flash(x, z, 0.9, 0xa08a20, 0.6, 0.45);
  },
  'storm-spire-zap': ({ burst, blasts }, x, z) => {
    burst(x, z, 0xffe870, 9, 9, 0.8, 0.9);
    blasts.flash(x, z, 1.5, 0xc0a830, 1, 0.18);
  },
  'storm-spire-charge': ({ burst }, x, z) => burst(x, z, VIOLET, 8, 3, 0.9, 2.8),
  'storm-spire-discharge': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, BOLT, 30, THUNDER.radius * 3, 1.3, 1.2);
    blasts.flash(x, z, THUNDER.radius * 0.7, 0x5a58d0, 1, 0.28);
    shake(0.25);
  },
  'storm-spire-tempest': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, VIOLET, 50, 20, 1.8, 3);
    blasts.flash(x, z, 5, 0x6a50d0, 3, 0.4);
    shake(0.5);
  },
  'hazard-storm-spire-lightning': ({ burst, blasts, shake }, x, z) => {
    burst(x, z, CORE, 22, 16, 1.2, 0.8);
    burst(x, z, BOLT, 10, 5, 1.6, 2.4);
    blasts.flash(x, z, 3.4, 0x8a70ff, 1, 0.26);
    blasts.flash(x, z, 1.4, 0xffffff, 3, 0.12);
    blasts.stain(x, z, 2.2, 0x14101e); // a scorch mark
    shake(0.3);
  },
};

const BRUTES = 24;      // charging brutes drawn at once
const SEGMENTS = 24;    // pieces in the blink's bolt, per strand
const STRIKES = 12;     // boss marks showing a falling bolt at once

function create(game, kit) {
  const { instanced, place, commit, additive } = kit;
  const color = new THREE.Color();
  const flat = (inner, outer, segments, rings) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);
  const rings = instanced(flat(0.9, 1, 40, 2), additive(0.95), BRUTES);
  const discs = instanced(flat(0, 1, 32, 4), additive(0.32), BRUTES);
  const trail = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.9), SEGMENTS * 2);
  const falls = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), additive(0.95), STRIKES * 4);
  const meshes = [rings, discs, trail, falls];
  const rain = createRain(game, kit);

  // ---- Lightning from the sky: jagged, branching, drawn as leaning rods. ----
  const BOLT_PIECES = 300;
  const bolts = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.95), BOLT_PIECES);
  const shocks = instanced(flat(0.78, 1, 40, 1), additive(0.9), 8);
  meshes.push(bolts, shocks);
  const SKY = 70;     // how high a bolt starts
  const POINTS = 14;  // kinks in the main bolt
  const spec = { global: { cell: LIGHTNING.cell } };
  const strike = {};
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const line = new Float32Array((POINTS + 1) * 3);
  const rnd = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  let fields = [];
  let cell = [NaN, NaN];
  let pieces = 0;
  let glowing = 0; // the lightning's light on the world, easing out after each flash
  let clock = 0;

  /** One rod from a to b, `width` thick. */
  function rod(ax, ay, az, bx, by, bz, width, hex, scale) {
    if (pieces >= BOLT_PIECES) return;
    dir.set(bx - ax, by - ay, bz - az);
    const length = dir.length() || 1;
    dir.divideScalar(length);
    mid.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    size.set(width, length + 0.08, width);
    turn.setFromUnitVectors(up, dir);
    bolts.setMatrixAt(pieces, matrix.compose(mid, turn, size));
    bolts.setColorAt(pieces++, color.setHex(hex).multiplyScalar(scale));
  }

  /** A bolt from the sky to the ground at (x, z): a glowing sheath, a white core and a few forks. */
  function drawBolt(x, z, seed, fade) {
    const lean = (rnd(seed + 1.7) - 0.5) * 18;
    const lean2 = (rnd(seed + 8.3) - 0.5) * 18;
    let walk = 0;
    let walk2 = 0;
    for (let i = 0; i <= POINTS; i++) {
      walk += (rnd(seed * 3.1 + i * 2.17) - 0.5) * 6;
      walk2 += (rnd(seed * 5.3 + i * 1.31) - 0.5) * 6;
      line[i * 3] = walk;
      line[i * 3 + 2] = walk2;
    }
    for (let i = 0; i <= POINTS; i++) {
      const t = i / POINTS;
      line[i * 3] = x + line[i * 3] - walk * t + lean * (1 - t);
      line[i * 3 + 1] = SKY * (1 - t);
      line[i * 3 + 2] = z + line[i * 3 + 2] - walk2 * t + lean2 * (1 - t);
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < POINTS; i++) {
        const t = i / POINTS;
        const a = i * 3;
        const b = a + 3;
        if (pass === 0) rod(line[a], line[a + 1], line[a + 2], line[b], line[b + 1], line[b + 2], 0.75 - t * 0.25, VIOLET, 0.5 * fade);
        else rod(line[a], line[a + 1], line[a + 2], line[b], line[b + 1], line[b + 2], 0.17 - t * 0.05, CORE, fade);
      }
    }
    // Forks leave the main bolt and wander off downward.
    for (let f = 0; f < 3; f++) {
      const from = 2 + Math.floor(rnd(seed + f * 4.4) * (POINTS - 6));
      let px = line[from * 3];
      let py = line[from * 3 + 1];
      let pz = line[from * 3 + 2];
      const angle = rnd(seed * 2 + f * 7.1) * Math.PI * 2;
      for (let i = 0; i < 5; i++) {
        const nx = px + Math.cos(angle + i * 0.8) * 4.5;
        const ny = Math.max(0.3, py - 5.5);
        const nz = pz + Math.sin(angle + i * 0.8) * 4.5;
        rod(px, py, pz, nx, ny, nz, 0.1 * (1 - i * 0.15), BOLT, 0.8 * fade);
        px = nx;
        py = ny;
        pz = nz;
      }
    }
  }

  /** Draws every strike that is landing, and returns how brightly the sky lights up. */
  function drawStrikes(sim, dt) {
    const { player } = game;
    const cx = Math.floor(player.x / LIGHTNING.cell);
    const cz = Math.floor(player.z / LIGHTNING.cell);
    if (cx !== cell[0] || cz !== cell[1]) {
      cell = [cx, cz];
      fields = globalFields(spec, player.x, player.z, 80);
    }
    pieces = 0;
    let shock = 0;
    let flash = 0;
    const frame = Math.floor(clock * 26);
    for (const field of fields) {
      for (let k = 0; k < LIGHTNING.count; k++) {
        strikeAt(field, 'storm-spire-lightning', k, sim.hazards.time, strike);
        if (strike.stage !== 'active') continue;
        const x = strike.x - player.x;
        const z = strike.z - player.z;
        const near = Math.hypot(x, z);
        if (near > 95) continue;
        const p = Math.min(1, strike.progress);
        // The bolt stutters: it re-strikes a few times in its brief life.
        const flicker = frame % 3 === 2 ? 0.45 : 1;
        drawBolt(x, z, field.x * 0.37 + field.z * 0.91 + k * 13 + strike.cycle * 3.7 + (frame % 3), (1 - p * 0.55) * flicker);
        if (shock < 8) {
          place(shocks, shock, x, 0.25, z, 0, strike.radius * (0.5 + p * 1.6));
          shocks.setColorAt(shock++, color.setHex(CORE).multiplyScalar((1 - p) * 0.9));
        }
        flash = Math.max(flash, Math.max(0.15, 1 - near / 90) * (1 - p * 0.5) * flicker);
      }
    }
    commit(bolts, pieces);
    commit(shocks, shock);
    return flash;
  }

  /** Sheet lightning: distant flickers inside the clouds, only when it is raining hard. */
  function sheet(t, level) {
    const bucket = Math.floor(t / 5);
    const start = bucket * 5 + rnd(bucket * 3.1) * 3.6;
    const s = t - start;
    if (level < 0.3 || rnd(bucket * 7.7) < 0.3 || s < 0 || s > 0.9) return 0;
    const v = s < 0.09 ? 1 : s < 0.16 ? 0.15 : s < 0.27 ? 0.8 : Math.exp(-(s - 0.27) * 6);
    return v * 0.5 * level;
  }
  let time = 0;

  /** The jagged line left along the path of a blink. */
  function drawTrail(state, spec) {
    let n = 0;
    const { data } = state;
    if (state.id === spec && state.active > 0 && data.toX !== undefined) {
      const dx = data.toX - data.fromX;
      const dz = data.toZ - data.fromZ;
      const length = Math.hypot(dx, dz);
      if (length > 0.5) {
        const ux = dx / length;
        const uz = dz / length;
        const fade = Math.min(1, state.active / 0.25);
        const flicker = Math.floor(time * 30);
        for (let strand = 0; strand < 2; strand++) {
          let ax = data.fromX - game.player.x;
          let az = data.fromZ - game.player.z;
          for (let i = 1; i <= SEGMENTS; i++) {
            const t = i / SEGMENTS;
            const off = i === SEGMENTS ? 0 : Math.sin(i * 7.3 + strand * 3.7 + flicker * 2.1) * (strand ? 1.5 : 0.7);
            const bx = data.fromX + dx * t - uz * off - game.player.x;
            const bz = data.fromZ + dz * t + ux * off - game.player.z;
            const thick = (strand ? 0.14 : 0.34) * fade;
            place(trail, n, (ax + bx) / 2, 1.1 + strand * 0.5, (az + bz) / 2, Math.atan2(bx - ax, bz - az),
              thick, thick, Math.hypot(bx - ax, bz - az) + 0.1);
            trail.setColorAt(n++, color.setHex(strand ? VIOLET : CORE).multiplyScalar(fade));
            ax = bx;
            az = bz;
          }
        }
      }
    }
    commit(trail, n);
  }

  return {
    draw(sim, dt) {
      time += dt;
      clock += dt;
      const bright = Math.max(drawStrikes(sim, dt), sheet(sim.hazards.time, rain.level));
      glowing = Math.max(bright, glowing - dt * 3.5);
      rain.draw(sim, dt, Math.min(1, glowing));
      const { player, planet } = game;
      // Every charging brute shows exactly how far its discharge reaches.
      const type = planet.roster?.[2];
      const pool = sim.enemies;
      let n = 0;
      for (let i = 0; i < pool.count && n < BRUTES; i++) {
        const e = pool.items[i];
        if (e.type !== type || e.mode !== 1) continue;
        const x = e.x - player.x;
        const z = e.z - player.z;
        if (x * x + z * z > 4900) continue;
        const progress = Math.max(0, Math.min(1, 1 - e.clock / THUNDER.warn));
        place(rings, n, x, 0.24, z, 0, THUNDER.radius);
        rings.setColorAt(n, color.setHex(0xff3868).multiplyScalar(0.75 + 0.25 * Math.sin(time * 28)));
        place(discs, n, x, 0.18, z, 0, THUNDER.radius * progress);
        discs.setColorAt(n++, color.setHex(0x8a50ff).multiplyScalar(0.5 + progress * 0.5));
      }
      commit(rings, n);
      commit(discs, n);

      drawTrail(sim.ability.state, 'storm-spire-blink');

      // The tempest's marks are struck from above. They are told apart from tower shells by radius.
      let bolts = 0;
      let struck = 0;
      for (let i = 0; i < sim.mortars.count && struck < STRIKES; i++) {
        const m = sim.mortars.items[i];
        if (m.radius !== TEMPEST.radius || m.time > 0.18) continue;
        struck++;
        const x = m.x - player.x;
        const z = m.z - player.z;
        for (let k = 0; k < 4; k++) {
          const off = Math.sin(i * 5.1 + k * 3.3 + Math.floor(time * 26)) * 0.8;
          const wide = 0.45 - k * 0.07;
          place(falls, bolts, x + off, k * 4.5, z - off * 0.5, off, wide, 5, wide);
          falls.setColorAt(bolts++, color.setHex(k ? BOLT : CORE));
        }
      }
      commit(falls, bolts);
    },
    clear() {
      for (const mesh of meshes) mesh.count = 0;
      rain.clear();
      glowing = 0;
      cell = [NaN, NaN];
    },
  };
}

/** Wind-scoured stone: pale streaks all running one way, worn slabs and fine fractures. */
function paintGround(scatter, tone, { disc, crack }) {
  // Streaks all lie along the prevailing wind.
  scatter(70, 80, (ctx, size, r) => {
    const light = r() < 0.55 ? 0.1 : -0.08;
    ctx.rotate(0.45);
    ctx.scale(1, 0.05 + r() * 0.06);
    disc(ctx, size, tone(light, 0.4));
  });
  scatter(22, 38, (ctx, size, r) => {
    ctx.rotate(r() * Math.PI);
    ctx.scale(1, 0.7);
    disc(ctx, size, tone(r() < 0.5 ? -0.05 : 0.05, 0.4));
  });
  scatter(22, 48, (ctx, size, r) => crack(ctx, size, r, [[2.5, tone(-0.13, 0.65)], [1, tone(0.13, 0.4)]]));
}

export default {
  enemies: {
    'storm-spire-wisp': wisp,
    'storm-spire-hound': hound,
    'storm-spire-thunder': brute,
  },
  boss: { geometry: roc, size: 2.8 },
  hazard,
  effects,
  create,
  paintGround,
  wetSteps: true, // the ground is running with water: boots leave prints and splashes, not dust
};
