// The boss: a huge crowned creature, with warnings on the ground for each of its attacks.
import * as THREE from 'three';
import { STRUCTURE_RADIUS, VIEW_RADIUS } from '../core/config.js?v=96c8b47';
import * as B from './balance.js?v=96c8b47';
import { maw, creatureMaterial } from './creatures.js?v=96c8b47';
import { paintedMaterial } from './painted.js?v=96c8b47';
import { levelView } from '../levels/views.js?v=96c8b47';

const SIZE = 2.7;

export function createBossView(game, kit) {
  const { instanced, place, commit, glow, additive } = kit;
  // One body per planet that has its own, plus the ordinary one.
  const bodies = new Map();
  function bodyFor(planetId) {
    const own = levelView(planetId)?.boss;
    const key = own ? planetId : '';
    if (!bodies.has(key)) {
      const geometry = own ? own.geometry() : maw();
      const phase = new THREE.InstancedBufferAttribute(new Float32Array(1), 1);
      phase.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aPhase', phase);
      // A painted body brings its own colours and eyes, and is only washed with the status colours.
      const tint = geometry.userData.painted ? new THREE.InstancedBufferAttribute(new Float32Array(4), 4) : null;
      if (tint) geometry.setAttribute('aTint', tint);
      const material = tint ? paintedMaterial() : creatureMaterial();
      bodies.set(key, { mesh: instanced(geometry, material, 1), phase, tint, size: own?.size ?? SIZE,
        crown: own?.crown !== false, eyes: own?.eyes !== false });
    }
    return bodies.get(key);
  }

  const crown = instanced(new THREE.ConeGeometry(0.5, 2.8, 5).translate(0, 1.4, 0), glow(), 9);
  const eyes = instanced(new THREE.IcosahedronGeometry(0.55, 1), glow(), 4);
  const flat = (inner, outer, segments = 56, rings = 3) =>
    new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);
  const shadow = instanced(flat(0, 1, 28), glow({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), 1);
  const rings = instanced(flat(0.93, 1), additive(0.95), 3);
  const discs = instanced(flat(0, 1, 40, 8), additive(0.35), 2);
  // The path of a charge: segmented so it follows the ground.
  const lane = instanced(new THREE.PlaneGeometry(1, 1, 2, 24).rotateX(-Math.PI / 2).translate(0, 0, 0.5), additive(0.35), 2);
  const meshes = [crown, eyes, shadow, rings, discs, lane];

  const color = new THREE.Color();
  const HOSTILE = new THREE.Color(0xff2040);
  const WHITE = new THREE.Color(0xffffff);
  let time = 0;
  let stride = 0;
  let last = null;
  let yaw = 0;

  return {
    clear() {
      last = null;
      for (const mesh of [...meshes, ...[...bodies.values()].map((b) => b.mesh)]) mesh.count = 0;
    },
    draw(sim, dt) {
      time += dt;
      const boss = sim.structures().find((s) => s.type === 'boss');
      const { player } = game;
      const x = boss ? boss.x - player.x : 0;
      const z = boss ? boss.z - player.z : 0;
      if (!boss || boss.destroyed || Math.hypot(x, z) > VIEW_RADIUS) {
        for (const mesh of [...meshes, ...[...bodies.values()].map((b) => b.mesh)]) commit(mesh, 0);
        return;
      }
      const { mesh: body, phase, tint, size, crown: crowned, eyes: eyed } = bodyFor(game.planet.id);
      for (const other of bodies.values()) if (other.mesh !== body) commit(other.mesh, 0);
      const asleep = boss.mode === 'sleep';
      const moved = last ? Math.hypot(boss.x - last.x, boss.z - last.z) : 0;
      last = { x: boss.x, z: boss.z };
      stride += dt * (asleep ? 0.8 : 2) + moved * 0.9;
      const wanted = asleep ? Math.atan2(-x, -z) : Math.atan2(boss.dirX, boss.dirZ);
      yaw += Math.atan2(Math.sin(wanted - yaw), Math.cos(wanted - yaw)) * Math.min(1, dt * 10);

      const progress = (windup) => 1 - Math.max(0, boss.clock) / windup;
      const winding = boss.mode === 'slam' ? progress(B.BOSS.slamWindup)
        : boss.mode === 'charge' ? progress(B.BOSS.chargeWindup)
          : boss.mode === 'barrage' ? progress(B.BOSS.barrageWindup) : 0;
      // Rears up before a slam, crouches before a charge, swells before a barrage.
      const lift = boss.mode === 'slam' ? winding * 2.4 : asleep ? -0.5 : Math.abs(Math.sin(stride * 0.8)) * 0.35;
      const squash = boss.mode === 'charge' ? winding * 0.28 : 0;
      const swell = boss.mode === 'barrage' ? Math.sin(winding * Math.PI) * 0.22 : 0;
      const shake = boss.stun > 0 ? Math.sin(time * 60) * 0.35 : 0;

      const enemy = game.planet.colors.enemy;
      color.setHex(enemy).offsetHSL(-0.03, 0, -0.12);
      if (boss.hp < boss.maxHp * 0.5 && !asleep) color.lerp(HOSTILE, 0.35 + Math.sin(time * 9) * 0.2);
      if (boss.flash > 0) color.lerp(WHITE, Math.min(0.35, boss.flash * 2.5)); // steady fire must not bleach it
      if (tint) {
        const rage = boss.hp < boss.maxHp * 0.5 && !asleep ? 0.3 + Math.sin(time * 9) * 0.2 : 0;
        const hit = boss.flash > 0 ? Math.min(0.35, boss.flash * 2.5) : 0;
        const paint = color.setRGB(0, 0, 0).lerp(HOSTILE, rage).lerp(WHITE, hit);
        tint.array.set([paint.r, paint.g, paint.b, 1 - (1 - rage) * (1 - hit)]);
        tint.needsUpdate = true;
        color.setRGB(1, 1, 1);
      }
      const wide = size * (1 + swell + squash * 0.6);
      place(body, 0, x + shake, lift, z, yaw, wide, size * (1 + swell - squash), wide);
      body.setColorAt(0, color);
      phase.array[0] = stride;
      phase.needsUpdate = true;
      commit(body, 1);

      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + (asleep ? 0 : time * 0.5);
        const reach = SIZE * 0.72;
        place(crown, i, x + Math.cos(a) * reach + shake, lift + SIZE * 2.15 * (1 - squash) + Math.sin(time * 3 + i) * 0.2,
          z + Math.sin(a) * reach, a, i % 3 === 0 ? 1.35 : 0.9);
        crown.setColorAt(i, color.setHex(game.planet.colors.accent).multiplyScalar(asleep ? 0.45 : 1.2));
      }
      commit(crown, crowned ? 9 : 0);

      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      let n = 0;
      for (const [aside, up, size] of [[0.42, 1.78, 0.9], [-0.42, 1.78, 0.9], [0.68, 1.36, 0.55], [-0.68, 1.36, 0.55]]) {
        place(eyes, n, x + (fx * 1.05 + fz * aside) * SIZE + shake, lift + up * SIZE * (1 - squash),
          z + (fz * 1.05 - fx * aside) * SIZE, yaw, asleep ? size * 0.4 : size);
        eyes.setColorAt(n++, color.set(asleep ? 0x772030 : 0xffe070));
      }
      commit(eyes, eyed ? n : 0);
      place(shadow, 0, x, 0.1, z, 0, STRUCTURE_RADIUS.boss * 1.5);
      shadow.setColorAt(0, color.set(0x000000));
      commit(shadow, 1);

      let ringCount = 0;
      let discCount = 0;
      let lanes = 0;
      const ring = (radius, brightness, y = 0.25) => {
        place(rings, ringCount, x, y, z, 0, radius);
        rings.setColorAt(ringCount++, color.copy(HOSTILE).multiplyScalar(brightness));
      };
      const disc = (radius, brightness) => {
        place(discs, discCount, x, 0.18, z, 0, radius);
        discs.setColorAt(discCount++, color.copy(HOSTILE).multiplyScalar(brightness));
      };
      ring(STRUCTURE_RADIUS.boss * 1.35, asleep ? 0.35 : 0.8);
      const special = game.planet.bossSpecial;
      if (special && (boss.mode === 'special' || boss.mode === 'unleash')) {
        const charge = boss.mode === 'special' ? 1 - Math.max(0, boss.clock) / special.windup : 1;
        const radius = special.radius ?? 8;
        const tx = boss.targetX - player.x;
        const tz = boss.targetZ - player.z;
        place(rings, ringCount, tx, 0.32, tz, 0, radius);
        rings.setColorAt(ringCount++, color.copy(HOSTILE).multiplyScalar(0.7 + 0.3 * Math.sin(time * 30)));
        place(discs, discCount, tx, 0.2, tz, 0, radius * charge);
        discs.setColorAt(discCount++, color.copy(HOSTILE).multiplyScalar(0.4 + charge * 0.6));
      } else if (boss.mode === 'slam') {
        ring(B.BOSS.slamRadius, 0.7 + 0.3 * Math.sin(time * 30), 0.3);
        disc(B.BOSS.slamRadius * winding, 0.5 + winding);
      } else if (boss.mode === 'barrage') {
        ring(STRUCTURE_RADIUS.boss + (1 - winding) * 9, 0.5 + winding);
      } else if (boss.mode === 'charge') {
        const heading = Math.atan2(boss.dirX, boss.dirZ);
        const length = B.BOSS.dashSpeed * B.BOSS.dashTime + STRUCTURE_RADIUS.boss;
        const width = STRUCTURE_RADIUS.boss * 2;
        place(lane, lanes, x, 0.14, z, heading, width, 1, length);
        lane.setColorAt(lanes++, color.copy(HOSTILE).multiplyScalar(0.45));
        place(lane, lanes, x, 0.2, z, heading, width, 1, length * winding);
        lane.setColorAt(lanes++, color.copy(HOSTILE));
      }
      commit(rings, ringCount);
      commit(discs, discCount);
      commit(lane, lanes);
    },
  };
}
