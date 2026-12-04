// Weapon, tower attack and particle visuals.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../core/config.js?v=e2234b1';
import { CAPS } from './balance.js?v=e2234b1';
import { SHOT, RING, BEAM } from './kinds.js?v=e2234b1';
import { createBlasts } from './blasts.js?v=e2234b1';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS } from './weaponModels.js?v=e2234b1';

const SPARK_CAP = 700;

/** Missiles climb as they leave and dive onto their target. */
export const missileHeight = (m) => 1.2 + Math.sin(Math.min(1, m.age / m.eta) * Math.PI) * 5;
const rgb = (hex) => new THREE.Color(hex);
const SHOT_COLORS = [rgb(0xffe066), rgb(0x7dff8e), rgb(0xbdf6ff), rgb(0xffffff), rgb(0xffa83a)];
const HIGH_ROLL = rgb(0xff5a3a);
const RING_COLORS = {
  [RING.BLAST]: rgb(0xff8a2a),
  [RING.FIELD]: rgb(0x5a7cff),
  [RING.BURST]: rgb(0xff4f7a),
  [RING.HOSTILE]: rgb(0xff2040),
  [RING.FROST]: rgb(0x7fe4ff),
};
const LASER = rgb(0xff4fd8);
const LASER_CORE = rgb(0xffffff);
// Outer and inner colour of each kind of beam.
const BEAM_COLORS = {
  [BEAM.LASER]: [LASER, LASER_CORE],
  [BEAM.SPARK]: [rgb(0x3a8cff), rgb(0xeef8ff)],
  [BEAM.VINE]: [rgb(0x2ab830), rgb(0xa8ff7a)],
  [BEAM.RAIL]: [rgb(0x2ad8ff), rgb(0xffffff)],
  [BEAM.CRIT]: [rgb(0xff2ab8), rgb(0xffffff)],
  [BEAM.WAVE]: [rgb(0x1a78c8), rgb(0x7ad8ff)],
};
const ORB = rgb(0xffa23d);
const STRIKE = rgb(0xffa02a);
const MISSILE_CORE = rgb(0xfff0c8);
const HOSTILE = rgb(0xff2040);
const HOSTILE_CORE = rgb(0xffd0d8);
const FIELD = rgb(0x4a6cff);
const WHITE = rgb(0xffffff);

export function createEffects(game, kit) {
  const { instanced, place, commit, lambert, glow, additive } = kit;
  const blasts = createBlasts(game, kit);
  const color = new THREE.Color();
  const limit = VIEW_RADIUS * VIEW_RADIUS;

  // Player shots: each weapon has its own shape.
  const along = (g) => g.rotateX(Math.PI / 2); // cylinders and cones point down +Z
  // Blaster: a sharp energy dart with a bright collar.
  const dart = mergeGeometries([
    new THREE.OctahedronGeometry(0.22, 0).scale(1, 1, 4.2),
    new THREE.TorusGeometry(0.2, 0.04, 4, 10).toNonIndexed().translate(0, 0, 0.25), // the octahedron is non-indexed
  ]);
  // Rivet: a shank with a head and a point.
  const rivet = mergeGeometries([
    along(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 8)),
    along(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10)).translate(0, 0, -0.45),
    along(new THREE.ConeGeometry(0.09, 0.22, 8)).translate(0, 0, 0.55),
  ]);
  const shotMeshes = [
    // Slightly see-through, so a stream of bolts reads as light rather than solid pellets.
    instanced(dart, glow({ transparent: true, opacity: 0.8, depthWrite: false }), CAPS.projectiles),
    instanced(new THREE.SphereGeometry(0.28, 6, 4), glow(), CAPS.projectiles),
    instanced(new THREE.OctahedronGeometry(0.4).scale(0.8, 0.8, 2.4), glow({ transparent: true, opacity: 0.9 }), CAPS.projectiles),
  ];
  shotMeshes.push(
    instanced(new THREE.BoxGeometry(0.7, 0.7, 0.7), glow(), CAPS.projectiles), // dice
    instanced(rivet, glow(), CAPS.projectiles), // rivets
  );
  const shotCounts = [0, 0, 0, 0, 0];
  // A fading streak behind every shot, so volleys read as motion and not dots: a comet tail, full at the shot
  // and tapering to nothing behind it.
  const tail = new THREE.ConeGeometry(0.2, 1, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const shotTrails = instanced(tail, additive(0.55), CAPS.projectiles * 2);
  const TRAIL_LENGTH = [2.6, 1.6, 3, 0, 2.2]; // dice leave no streak: they tumble, shedding pips instead
  const BLASTER_SIZE = 0.5; // blaster bolts fly small; their impact does the talking
  const CRYO_SIZE = 0.5;    // ice shards are small and many
  const MUZZLE_BLEND = 0.12; // seconds over which a new shot slides from the gun's muzzle onto its true path
  const MUZZLE_DROP = 0.3;   // and over which it sinks from the gun's height to its flight height
  let pips = 0;             // time until dice next shed a pip
  let frost = 0; // time until cryo shots next shed frost

  // Long shapes are segmented so they follow the bend.
  const beamGeo = () => new THREE.BoxGeometry(1, 1, 1, 1, 1, 24);
  const beamGlow = instanced(beamGeo(), additive(0.65), CAPS.beams);
  const beamCore = instanced(beamGeo(), additive(1), CAPS.beams);
  // Lightning is drawn as a crackling chain of short segments, with a fork, re-jagged many times a second.
  const BOLT_PIECES = CAPS.beams * 14;
  const boltGlow = instanced(new THREE.BoxGeometry(1, 1, 1), additive(0.7), BOLT_PIECES);
  const boltCore = instanced(new THREE.BoxGeometry(1, 1, 1), additive(1), BOLT_PIECES);
  const boltMatrix = new THREE.Matrix4();
  const boltTurn = new THREE.Quaternion();
  const boltAt = new THREE.Vector3();
  const boltSize = new THREE.Vector3();
  const boltDir = new THREE.Vector3();
  const boltAxis = new THREE.Vector3(0, 0, 1);
  const jag = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  let pieces = 0;
  /** One straight piece of a bolt from (ax, ay, az) to (bx, by, bz). */
  function boltPiece(ax, ay, az, bx, by, bz, width, fade) {
    if (pieces >= BOLT_PIECES) return;
    boltDir.set(bx - ax, by - ay, bz - az);
    const length = boltDir.length();
    if (length < 1e-3) return;
    boltTurn.setFromUnitVectors(boltAxis, boltDir.divideScalar(length));
    boltAt.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    boltGlow.setMatrixAt(pieces, boltMatrix.compose(boltAt, boltTurn, boltSize.set(width * 3, width * 3, length + width)));
    boltGlow.setColorAt(pieces, color.copy(BEAM_COLORS[BEAM.SPARK][0]).multiplyScalar(fade));
    boltCore.setMatrixAt(pieces, boltMatrix.compose(boltAt, boltTurn, boltSize.set(width * 0.6, width * 0.6, length + width * 0.3)));
    boltCore.setColorAt(pieces++, color.copy(BEAM_COLORS[BEAM.SPARK][1]).multiplyScalar(Math.min(1, fade * 1.3)));
  }
  const path = [];
  /** A jagged bolt between two points (render space); `seed` changes its shape. */
  function lightning(x1, z1, x2, z2, width, fade, seed) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz) || 1;
    const nx = -dz / length;
    const nz = dx / length;
    const steps = Math.max(3, Math.min(10, Math.round(length / 1.1)));
    const sway = Math.min(1.1, 0.25 + length * 0.07);
    path.length = 0;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const edge = k === 0 || k === steps ? 0 : 1;
      const side = jag(seed, k) * sway * edge;
      path.push([x1 + dx * t + nx * side, 1.15 - t * 0.15 + jag(seed + 9, k) * 0.45 * edge, z1 + dz * t + nz * side]);
    }
    for (let k = 1; k < path.length; k++) boltPiece(...path[k - 1], ...path[k], width, fade);
    // A fork off a middle kink, crackling out and fading.
    const from = path[1 + Math.floor(((jag(seed, 99) + 1) / 2) * (steps - 1))];
    let [fx, fy, fz] = from;
    const angle = Math.atan2(dz, dx) + (jag(seed, 7) > 0 ? 0.8 : -0.8);
    for (let k = 0; k < 2; k++) {
      const reach = 0.9 + jag(seed, 20 + k) * 0.3;
      const tx = fx + Math.cos(angle + jag(seed, 30 + k) * 0.5) * reach;
      const tz = fz + Math.sin(angle + jag(seed, 30 + k) * 0.5) * reach;
      const ty = fy - 0.2 - k * 0.15;
      boltPiece(fx, fy, fz, tx, ty, tz, width * (0.6 - k * 0.2), fade * 0.8);
      [fx, fy, fz] = [tx, ty, tz];
    }
  }

  const orbCore = instanced(new THREE.IcosahedronGeometry(0.75, 1), glow(), CAPS.orbs);
  const orbHalo = instanced(new THREE.IcosahedronGeometry(1.25, 1), additive(0.35), CAPS.orbs);


  const flat = (inner, outer, segments = 48, rings = 1) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);
  const ringCap = CAPS.rings + CAPS.strikes * 2 + CAPS.mortars * 2 + 16;
  const thinRings = instanced(flat(0.9, 1), additive(1), ringCap);
  // Filled discs glow softly: faint in the middle, brightest just inside the rim, feathered at the edge.
  const softDisc = flat(0, 1, 36, 8);
  {
    const position = softDisc.getAttribute('position');
    const shade = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(position.getX(i), position.getZ(i));
      const rim = Math.max(0, 1 - Math.abs(r - 0.86) / 0.22);
      const v = r >= 0.999 ? 0 : 0.3 + 0.7 * rim * rim;
      shade.set([v, v, v], i * 3);
    }
    softDisc.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  }
  const discMaterial = additive(0.45);
  discMaterial.vertexColors = true;
  const discs = instanced(softDisc, discMaterial, ringCap);

  // Falling shells for both friendly strikes and tower mortars.
  // An artillery shell, nose down, with tail fins.
  const shellGeometry = mergeGeometries([
    new THREE.CylinderGeometry(0.5, 0.5, 1.4, 10),
    new THREE.ConeGeometry(0.5, 1, 10).rotateX(Math.PI).translate(0, -1.2, 0),
    new THREE.BoxGeometry(1.3, 0.5, 0.08).translate(0, 0.75, 0),
    new THREE.BoxGeometry(0.08, 0.5, 1.3).translate(0, 0.75, 0),
  ]).translate(0, 0.5, 0);
  const shells = instanced(shellGeometry, glow(), CAPS.strikes + CAPS.mortars);

  const enemyShots = instanced(new THREE.IcosahedronGeometry(0.5, 1), glow(), CAPS.towerShots);
  const enemyHalos = instanced(new THREE.IcosahedronGeometry(0.95, 1), additive(0.5), CAPS.towerShots);
  const shotShadows = instanced(flat(0, 0.8, 16), additive(0.55), CAPS.towerShots);
  const charges = instanced(new THREE.IcosahedronGeometry(1, 1), additive(0.8), 16);

  // The force field: a rim on the ground and a faint dome.
  const field = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 72).rotateX(Math.PI / 2), additive(0.9));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), additive(0.09));
  rim.material.color.copy(FIELD);
  dome.material.color.copy(FIELD);
  rim.position.y = 0.25;
  field.add(rim, dome);
  field.visible = false;
  game.addBent(field);

  const missileModel = MODELS.missile();
  const missileSkin = lambert();
  missileSkin.vertexColors = true;
  const missileBody = instanced(missileModel.body.scale(1.5, 1.5, 1.5), missileSkin, CAPS.missiles);
  // The exhaust: a flickering plume streaming back from the nozzle, round a hot white core.
  const missileFlame = instanced(new THREE.ConeGeometry(0.42, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), additive(0.85), CAPS.missiles);
  const missileCore = instanced(new THREE.IcosahedronGeometry(0.32, 1), additive(1), CAPS.missiles);

  // Sparks are streaks stretched along their flight, so bursts read as fast.
  const sparkMesh = instanced(new THREE.BoxGeometry(0.2, 0.2, 0.62), glow(), SPARK_CAP);
  const sparks = Array.from({ length: SPARK_CAP }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, color: new THREE.Color(),
  }));
  let nextSpark = 0;

  const meshes = [
    ...shotMeshes, beamGlow, beamCore, boltGlow, boltCore, orbCore, orbHalo,
    shotTrails, thinRings, discs, shells, enemyShots, enemyHalos, shotShadows, charges, sparkMesh, missileBody, missileFlame, missileCore,
  ];

  /** Sparks flung out from a point; with a direction (dirX, dirZ) they spray in a cone that way. */
  function burst(x, z, hex, amount, speed = 8, size = 1, height = 0.9, dirX = 0, dirZ = 0) {
    const aimed = dirX !== 0 || dirZ !== 0;
    const aim = Math.atan2(dirZ, dirX);
    for (let n = 0; n < amount; n++) {
      const s = sparks[nextSpark];
      nextSpark = (nextSpark + 1) % SPARK_CAP;
      const a = aimed ? aim + (Math.random() - 0.5) * 1.7 : Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      s.x = x;
      s.y = height;
      s.z = z;
      s.vx = Math.cos(a) * v;
      s.vz = Math.sin(a) * v;
      s.vy = 2 + Math.random() * (3 + speed * 0.4);
      s.max = s.life = 0.25 + Math.random() * 0.35;
      s.size = size;
      s.color.set(hex);
    }
  }

  let rings = 0;
  let filled = 0;
  function addRing(x, z, radius, base, brightness, y = 0.2) {
    if (rings >= ringCap) return;
    place(thinRings, rings, x, y, z, 0, radius);
    thinRings.setColorAt(rings++, color.copy(base).multiplyScalar(brightness));
  }
  function addDisc(x, z, radius, base, brightness, y = 0.15) {
    if (filled >= ringCap) return;
    place(discs, filled, x, y, z, 0, radius);
    discs.setColorAt(filled++, color.copy(base).multiplyScalar(brightness));
  }

  /** A warning on the ground: full outline, filling disc, closing ring and a falling shell. */
  function marker(m, x, z, base, time, shell) {
    const progress = 1 - Math.max(0, m.time) / m.delay;
    const blink = 0.75 + 0.25 * Math.sin(time * 30 * progress);
    addRing(x, z, m.radius, base, blink);
    addDisc(x, z, m.radius * progress, base, 0.5 + progress * 0.5);
    addRing(x, z, m.radius * (1.7 - 0.7 * progress), base, 0.5 * progress, 0.3);
    if (m.time > 0.45) return shell;
    place(shells, shell, x, 0.8 + (m.time / 0.45) * 22, z, time * 8, m.radius * 0.28);
    shells.setColorAt(shell, base);
    return shell + 1;
  }

  return {
    burst,
    blasts,

    clear() {
      blasts.clear();
      for (const s of sparks) s.life = 0;
      for (const mesh of meshes) mesh.count = 0;
      field.visible = false;
    },

    draw(sim, dt, time, tower) {
      const muzzle = game.muzzle ?? { ready: false };
      const px = game.player.x;
      const pz = game.player.z;
      rings = 0;
      filled = 0;

      shotCounts.fill(0);
      let trails = 0;
      for (let i = 0; i < sim.projectiles.count; i++) {
        const p = sim.projectiles.items[i];
        const n = shotCounts[p.kind]++;
        const mesh = shotMeshes[p.kind];
        const dice = p.kind === SHOT.DICE;
        const size = dice ? p.size
          : p.kind === SHOT.BLASTER ? BLASTER_SIZE * (p.pierce > 0 ? 1.25 : 1)
            : p.kind === SHOT.CRYO ? CRYO_SIZE : 1;
        // Fresh from the gun: start at the muzzle and slide onto the true path.
        let x = p.x - px;
        let y = 1;
        let z = p.z - pz;
        let grown = 1;
        if (p.gun && p.age < MUZZLE_DROP && muzzle.ready) {
          const k = Math.min(1, p.age / MUZZLE_BLEND);
          grown = k * k * (3 - 2 * k);
          x = muzzle.x + (x - muzzle.x) * grown;
          z = muzzle.z + (z - muzzle.z) * grown;
          const d = p.age / MUZZLE_DROP;
          y = muzzle.y + (y - muzzle.y) * d * (2 - d); // eases down onto the flight height
        }
        // Dice tumble as they fly; the biggest rolls burn red.
        place(mesh, n, x, y, z, dice ? time * 14 + i : Math.atan2(p.vx, p.vz), size);
        const hue = dice && p.size > 1.35 ? HIGH_ROLL : SHOT_COLORS[p.kind];
        mesh.setColorAt(n, hue);
        if ((p.vx !== 0 || p.vz !== 0) && TRAIL_LENGTH[p.kind] > 0) {
          const reach = TRAIL_LENGTH[p.kind] * size * grown;
          place(shotTrails, trails, x, y, z, Math.atan2(p.vx, p.vz), size * 1.2, size * 1.2, Math.max(0.01, reach));
          shotTrails.setColorAt(trails++, color.copy(hue).multiplyScalar(0.75));
        }
      }
      commit(shotTrails, trails);
      for (let k = 0; k < shotMeshes.length; k++) commit(shotMeshes[k], shotCounts[k]);

      // Dice shed a few glinting pips as they tumble, in place of a streak.
      pips -= dt;
      if (pips <= 0 && dt > 0) {
        pips = 0.045;
        for (let i = 0; i < sim.projectiles.count; i++) {
          const p = sim.projectiles.items[i];
          if (p.kind !== SHOT.DICE || (p.gun && p.age < MUZZLE_BLEND)) continue;
          burst(p.x, p.z, p.size > 1.35 ? 0xff8a6a : 0xffffff, 1, 2, 0.32 * p.size, 1);
        }
      }

      // Cryo shots shed a wake of frost that hangs in the air for a moment, sinking and glittering as it fades.
      frost -= dt;
      if (frost <= 0 && dt > 0) {
        frost = 0.035;
        for (let i = 0; i < sim.projectiles.count; i++) {
          const p = sim.projectiles.items[i];
          if (p.kind !== SHOT.CRYO) continue;
          if (p.gun && p.age < MUZZLE_BLEND) continue;
          const x = p.x + (Math.random() - 0.5) * 0.3;
          const z = p.z + (Math.random() - 0.5) * 0.3;
          blasts.puff(x, z, 0.12 + Math.random() * 0.1, { y: 1 + (Math.random() - 0.5) * 0.3, life: 0.55, hex: 0xbfefff, spread: 0.6, rise: -0.5 });
          if (Math.random() < 0.6) burst(x, z, 0xe8fcff, 1, 1.5, 0.35, 1);
        }
      }

      let n = 0;
      pieces = 0;
      const crackle = Math.floor(time * 24); // the bolt re-forms this often
      for (let i = 0; i < sim.beams.count; i++) {
        const b = sim.beams.items[i];
        // Beams from the gun start at its muzzle, pinned in the world where the muzzle was on their first frame,
        // so turning or moving afterwards does not drag a lingering beam around.
        if (b.gun) {
          if (muzzle.ready) {
            b.x = muzzle.x + px;
            b.z = muzzle.z + pz;
          }
          b.gun = false;
        }
        const sx = b.x - px;
        const sz = b.z - pz;
        if (b.kind === BEAM.SPARK) {
          // Bright, then flickering as it dies away.
          const fade = b.life / b.max;
          const flicker = fade > 0.6 ? 1 : 0.55 + 0.45 * ((crackle + i) % 2);
          lightning(sx, sz, b.x2 - px, b.z2 - pz, b.width * (0.55 + 0.45 * fade), fade * flicker, crackle * 7.13 + i * 3.7 + b.x * 0.1);
          continue;
        }
        const dx = b.x2 - px - sx;
        const dz = b.z2 - pz - sz;
        const length = Math.hypot(dx, dz);
        const fade = b.life / b.max;
        const x = sx + dx / 2;
        const z = sz + dz / 2;
        const yaw = Math.atan2(dx, dz);
        const w = b.width * (0.4 + 0.6 * fade);
        place(beamGlow, n, x, 1.1, z, yaw, w * 2.2, w * 1.2, length);
        const [outer, inner] = BEAM_COLORS[b.kind];
        beamGlow.setColorAt(n, color.copy(outer).multiplyScalar(fade));
        place(beamCore, n, x, 1.1, z, yaw, w * 0.55, w * 0.55, length);
        beamCore.setColorAt(n++, color.copy(inner).multiplyScalar(fade));
      }
      commit(beamGlow, n);
      commit(beamCore, n);
      commit(boltGlow, pieces);
      commit(boltCore, pieces);

      for (let i = 0; i < sim.orbs.count; i++) {
        const o = sim.orbs.items[i];
        const x = o.x - px;
        const z = o.z - pz;
        place(orbCore, i, x, 1.2, z, time * 5 + i, o.size);
        orbCore.setColorAt(i, ORB);
        place(orbHalo, i, x, 1.2, z, -time * 3, o.size * (1 + 0.12 * Math.sin(time * 12 + i)));
        orbHalo.setColorAt(i, ORB);
      }
      commit(orbCore, sim.orbs.count);
      commit(orbHalo, sim.orbs.count);

      for (let i = 0; i < sim.missiles.count; i++) {
        const m = sim.missiles.items[i];
        const x = m.x - px;
        const z = m.z - pz;
        const y = missileHeight(m);
        place(missileBody, i, x, y, z, Math.atan2(m.vx, m.vz), 1);
        missileBody.setColorAt(i, WHITE);
        const flicker = 0.85 + 0.15 * Math.sin(time * 47 + i * 3) + 0.1 * Math.sin(time * 83 + i);
        const plume = (1.6 + Math.min(1.6, m.speed * 0.06)) * flicker;
        place(missileFlame, i, x - m.vx * 1.05, y, z - m.vz * 1.05, Math.atan2(m.vx, m.vz), flicker, flicker, plume);
        missileFlame.setColorAt(i, STRIKE);
        place(missileCore, i, x - m.vx * 1.0, y, z - m.vz * 1.0, time * 20, 0.9 + 0.2 * flicker);
        missileCore.setColorAt(i, MISSILE_CORE);
      }
      commit(missileBody, sim.missiles.count);
      commit(missileFlame, sim.missiles.count);
      commit(missileCore, sim.missiles.count);

      field.visible = sim.field.active;
      if (field.visible) {
        const r = sim.field.radius * (1 + sim.field.pulse * 0.04);
        rim.scale.set(r, r, r);
        dome.scale.set(r, r * 0.45, r);
        rim.material.opacity = 0.55 + sim.field.pulse * 0.45;
        dome.material.opacity = 0.06 + sim.field.pulse * 0.1;
      }

      let shell = 0;
      for (let i = 0; i < sim.strikes.count; i++) {
        const m = sim.strikes.items[i];
        shell = marker(m, m.x - px, m.z - pz, STRIKE, time, shell);
      }
      for (let i = 0; i < sim.mortars.count; i++) {
        const m = sim.mortars.items[i];
        shell = marker(m, m.x - px, m.z - pz, HOSTILE, time, shell);
      }
      commit(shells, shell);

      for (let i = 0; i < sim.rings.count; i++) {
        const r = sim.rings.items[i];
        const left = Math.max(0, r.life / r.max);
        const x = r.x - px;
        const z = r.z - pz;
        if (x * x + z * z > limit) continue;
        const grow = 0.25 + 0.75 * (1 - left * left);
        addRing(x, z, r.radius * grow, RING_COLORS[r.kind], left, 0.35);
        if (r.kind === RING.BLAST || r.kind === RING.HOSTILE) addDisc(x, z, r.radius, RING_COLORS[r.kind], left * 1.6);
      }

      for (let i = 0; i < sim.towerShots.count; i++) {
        const p = sim.towerShots.items[i];
        const x = p.x - px;
        const z = p.z - pz;
        const pulse = 1 + 0.15 * Math.sin(time * 18 + i);
        place(enemyShots, i, x, 1.2, z, time * 6, 1);
        enemyShots.setColorAt(i, HOSTILE_CORE);
        place(enemyHalos, i, x, 1.2, z, 0, pulse);
        enemyHalos.setColorAt(i, HOSTILE);
        place(shotShadows, i, x, 0.12, z, 0, 1);
        shotShadows.setColorAt(i, HOSTILE);
      }
      commit(enemyShots, sim.towerShots.count);
      commit(enemyHalos, sim.towerShots.count);
      commit(shotShadows, sim.towerShots.count);

      // Tower wind-up: a swelling orb above it and a ring closing on its base.
      n = 0;
      for (const s of sim.structures()) {
        if (s.destroyed || s.charge <= 0 || n >= 16) continue;
        const progress = 1 - s.charge / tower.charge;
        const x = s.x - px;
        const z = s.z - pz;
        place(charges, n, x, 9, z, time * 5, 0.4 + progress * 1.8);
        charges.setColorAt(n++, HOSTILE);
        addRing(x, z, 3 + (1 - progress) * 8, HOSTILE, 0.4 + progress * 0.6, 0.4);
      }
      commit(charges, n);
      commit(thinRings, rings);
      commit(discs, filled);

      // Sparks live in map space so they stay put while the player moves.
      n = 0;
      for (const s of sparks) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.vy -= 20 * dt;
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.y = Math.max(0.1, s.y + s.vy * dt);
        const x = s.x - px;
        const z = s.z - pz;
        if (s.life <= 0 || x * x + z * z > limit) continue;
        const left = s.life / s.max;
        const stretch = 0.6 + Math.min(1.6, Math.hypot(s.vx, s.vz) * 0.09);
        s.vx *= 1 - dt * 2.5; // air drag, so the streaks slow and shorten as they fade
        s.vz *= 1 - dt * 2.5;
        place(sparkMesh, n, x, s.y, z, Math.atan2(s.vx, s.vz), s.size * left, s.size * left, s.size * (0.4 + left) * stretch);
        sparkMesh.setColorAt(n++, s.color);
      }
      commit(sparkMesh, n);
      blasts.draw(dt);
    },
  };
}
