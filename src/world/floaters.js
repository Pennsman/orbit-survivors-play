// Loose rocks hovering over some planets. Pure decoration: the player and weapons fire shove them
// about, and nothing in the simulation ever notices them.
import * as THREE from 'three';
import { PLAYER_RADIUS } from '../core/config.js?v=e2234b1';
import { blocksShots, isWalkable } from '../core/map.js?v=e2234b1';
import { createRng } from '../core/rng.js?v=e2234b1';
import { createInstancer } from '../combat/instancer.js?v=e2234b1';

const SPACING = 11;      // one chance of a rock per square this wide
const CHANCE = 0.45;
const ACTIVE_RADIUS = 70;
const CAP = 220;
const MAX_SPEED = 16;
const DRAG = 1.3;
const SPRING = 0.12;     // a faint pull back to where the rock started

export function createFloaters(game, combat) {
  const kit = createInstancer(game);
  const meshes = [new THREE.DodecahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0)]
    .map((geometry) => kit.instanced(geometry, kit.lambert(), CAP));
  const shadows = kit.instanced(
    new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
    kit.glow({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), CAP,
  );
  const color = new THREE.Color();
  let rocks = [];
  let map = null;
  let time = 0;
  const near = [];

  function scatter() {
    map = game.map;
    rocks = [];
    if (!game.planet.floaters) return;
    const rng = createRng(game.planet.seed ^ 0xf10a7);
    const half = (map.cols * 4) / 2;
    for (let z = -half; z < half; z += SPACING) {
      for (let x = -half; x < half; x += SPACING) {
        if (rng() > CHANCE) continue;
        const at = { x: x + rng() * SPACING, z: z + rng() * SPACING };
        const size = 0.5 + rng() * rng() * 1.1;
        const shade = 0.75 + rng() * 0.5;
        if (!isWalkable(map, at.x, at.z) || Math.hypot(at.x - map.start.x, at.z - map.start.z) < 9) continue;
        rocks.push({
          x: at.x, z: at.z, homeX: at.x, homeZ: at.z, vx: 0, vz: 0, size, shade,
          height: 1.1 + rng() * 0.9, phase: rng() * 6.28, turn: (rng() - 0.5) * 1.2, angle: rng() * 6.28,
          shape: rng() < 0.5 ? 0 : 1, squash: 0.65 + rng() * 0.35,
        });
      }
    }
  }

  /** Throws a rock along (dx, dz); heavier rocks move less. */
  function shove(rock, dx, dz, speed) {
    const length = Math.hypot(dx, dz) || 1;
    const kick = speed / (0.6 + rock.size);
    const along = (rock.vx * dx + rock.vz * dz) / length;
    // Top the speed up rather than adding forever while something overlaps.
    if (along < kick) {
      rock.vx += (dx / length) * (kick - along);
      rock.vz += (dz / length) * (kick - along);
    }
    rock.turn = Math.max(-7, Math.min(7, rock.turn + (dx - dz > 0 ? 1.5 : -1.5)));
  }

  /** Shoves every nearby rock within `reach` of a point. */
  function hit(x, z, reach, dx, dz, speed) {
    for (const rock of near) {
      const ox = rock.x - x;
      const oz = rock.z - z;
      const range = reach + rock.size;
      if (ox * ox + oz * oz > range * range) continue;
      // With no direction given, push straight outward.
      shove(rock, dx ?? ox, dz ?? oz, speed);
    }
  }

  function impacts() {
    const { player, stats } = game;
    hit(player.x, player.z, PLAYER_RADIUS, undefined, undefined, player.moving ? stats.moveSpeed * 1.3 : 3);
    const sim = combat.sim;
    const each = (pool, fn) => {
      for (let i = 0; i < (pool?.count ?? 0); i++) fn(pool.items[i]);
    };
    each(sim.projectiles, (p) => hit(p.x, p.z, 0.5, p.vx, p.vz, 11));
    each(sim.towerShots, (p) => hit(p.x, p.z, 0.7, p.vx, p.vz, 9));
    each(sim.missiles, (m) => hit(m.x, m.z, 1, m.vx, m.vz, 13));
    each(sim.orbs, (o) => hit(o.x, o.z, 0.8, undefined, undefined, 9));
    // Blast and shockwave rings push outward as they appear.
    each(sim.rings, (r) => {
      if (r.life > r.max - 0.08) hit(r.x, r.z, r.radius, undefined, undefined, 12);
    });
    each(sim.beams, (b) => {
      if (b.life < b.max - 0.08) return;
      const dx = b.x2 - b.x;
      const dz = b.z2 - b.z;
      const lengthSq = dx * dx + dz * dz || 1;
      for (const rock of near) {
        const t = Math.max(0, Math.min(1, ((rock.x - b.x) * dx + (rock.z - b.z) * dz) / lengthSq));
        const ox = rock.x - (b.x + dx * t);
        const oz = rock.z - (b.z + dz * t);
        const range = b.width / 2 + rock.size;
        if (ox * ox + oz * oz < range * range) shove(rock, dx * 0.04 + ox, dz * 0.04 + oz, 10);
      }
    });
  }

  function move(rock, dt) {
    rock.vx += (rock.homeX - rock.x) * SPRING * dt;
    rock.vz += (rock.homeZ - rock.z) * SPRING * dt;
    const drag = Math.exp(-DRAG * dt);
    rock.vx *= drag;
    rock.vz *= drag;
    const speed = Math.hypot(rock.vx, rock.vz);
    if (speed > MAX_SPEED) {
      rock.vx *= MAX_SPEED / speed;
      rock.vz *= MAX_SPEED / speed;
    }
    // Rocks bounce off cliffs and walls, but drift happily over drops.
    if (blocksShots(map, rock.x + rock.vx * dt, rock.z)) rock.vx *= -0.7;
    else rock.x += rock.vx * dt;
    if (blocksShots(map, rock.x, rock.z + rock.vz * dt)) rock.vz *= -0.7;
    else rock.z += rock.vz * dt;
    // Spin settles back to a lazy turn.
    rock.turn += (Math.sign(rock.turn || 1) * 0.35 - rock.turn) * Math.min(1, dt);
    rock.angle += rock.turn * dt;
  }

  return {
    nearby: () => near, // for console debugging
    update(dt) {
      if (map !== game.map) scatter();
      const { player } = game;
      const step = game.isPaused() ? 0 : dt;
      time += step;
      near.length = 0;
      for (const rock of rocks) {
        if (Math.abs(rock.x - player.x) < ACTIVE_RADIUS && Math.abs(rock.z - player.z) < ACTIVE_RADIUS) near.push(rock);
      }
      if (step && player.alive) {
        impacts();
        for (const rock of near) move(rock, step);
      }
      const counts = [0, 0];
      let shade = 0;
      for (const rock of near) {
        if (shade >= CAP) break;
        const x = rock.x - player.x;
        const z = rock.z - player.z;
        const n = counts[rock.shape]++;
        const y = rock.height + Math.sin(time * 1.1 + rock.phase) * 0.3;
        const mesh = meshes[rock.shape];
        kit.place(mesh, n, x, y, z, rock.angle, rock.size, rock.size * rock.squash, rock.size * 0.85);
        mesh.setColorAt(n, color.setHex(game.planet.colors.ground).offsetHSL(0, -0.05, 0.26).multiplyScalar(rock.shade));
        kit.place(shadows, shade++, x, 0.07, z, 0, rock.size * (1.15 - y * 0.15));
      }
      meshes.forEach((mesh, i) => kit.commit(mesh, counts[i]));
      kit.commit(shadows, shade);
    },
  };
}
