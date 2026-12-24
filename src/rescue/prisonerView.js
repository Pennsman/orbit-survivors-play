// Prisons and prisoners. Each prison level has its own model, built the first time it is needed and reused:
// 1 a barred cage; 2 the cage with a blaster turret on the roof; 3 a heavier cage with two turrets;
// 4 a square bunker with a turret on each corner tower and a mortar on the roof; 5 a star fort with five
// turret towers, the mortar and three glowing blades sweeping around it. Health bars show once it is hit.
import * as THREE from 'three';
import { VIEW_RADIUS, MAX_PRISONERS } from '../core/config.js?v=65cfb4c';
import { bendScene } from '../horizonBend.js?v=65cfb4c';
import { currentLook } from '../models/figure.js?v=65cfb4c';
import { buildCaptive, poseCaptive, kindOf } from './captives.js?v=65cfb4c';
import { PRISON, PICKUP_RADIUS, hasMortar, hasBlades, gunSpots } from './prisons.js?v=65cfb4c';

const SUIT = 0x7dffb0;
const HOSTILE = 0xff4a3a;

export function createPrisonerView(game) {
  const solid = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
  });
  const additive = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const iron = solid(0xaab0c4, { emissive: 0x1a1d28 });
  const steel = solid(0x59607a, { emissive: 0x10121a });
  const concrete = solid(0x6b6f80, { emissive: 0x121420 });
  const dark = solid(0x262a38, { emissive: 0x0a0b12 });
  const warn = solid(0xff8a1f, { emissive: 0x4a2100 });
  const ring = glow(SUIT, 0.55);
  const beam = glow(SUIT, 0.22);
  const hostileGlow = glow(HOSTILE);
  const bladeGlow = additive(0xff6a4a, 0.85);
  const bladeCore = glow(0xffe0d0);
  const barBack = glow(0x14161f, 0.85);
  const barFill = glow(0xff5a4a);

  const mesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  };
  const flatRing = (inner, outer, segments = 48) => new THREE.RingGeometry(inner, outer, segments, 2).rotateX(-Math.PI / 2);

  function person() {
    const object = new THREE.Group();
    // Freed and waiting: a pulsing ring shows where to stand to pick them up, and a beacon above.
    const pickup = mesh(object, flatRing(PICKUP_RADIUS - 0.18, PICKUP_RADIUS), ring, 0, 0.1);
    const halo = mesh(object, new THREE.CylinderGeometry(0.16, 0.16, 14, 6, 4, true), beam, 0, 8);
    return { object, pickup, halo, rig: null, wears: '' };
  }

  /** Gives a place in the pool the body of `p`: one of this planet's people. */
  function dress(who, p) {
    const kind = kindOf(p.id);
    const wears = `${game.planet.id} ${kind} ${currentLook()}`;
    if (who.wears === wears) return;
    if (who.rig) {
      who.object.remove(who.rig.model);
      who.rig.dispose();
    }
    who.rig = buildCaptive(game.planet.id, kind);
    bendScene(who.rig.model);
    who.rig.paint();
    who.object.add(who.rig.model);
    who.wears = wears;
  }

  /** A blaster turret: a squat base and a head with twin barrels, turned to face the player. */
  function turret(parent, x, y, z) {
    const base = new THREE.Group();
    base.position.set(x, y, z);
    mesh(base, new THREE.CylinderGeometry(0.62, 0.75, 0.35, 8), steel, 0, 0.17);
    const head = new THREE.Group();
    head.position.y = 0.55;
    mesh(head, new THREE.BoxGeometry(0.85, 0.42, 0.95), dark);
    for (const side of [-1, 1]) mesh(head, new THREE.CylinderGeometry(0.09, 0.11, 1.05, 6).rotateX(Math.PI / 2), steel, side * 0.2, 0.02, 0.85);
    mesh(head, new THREE.BoxGeometry(0.5, 0.1, 0.06), hostileGlow, 0, 0.08, 0.49);
    base.add(head);
    parent.add(base);
    return head;
  }

  /** The barred cell every prison is built around; `r` is its radius. */
  function cell(parent, r, height) {
    const bars = new THREE.Group();
    const count = Math.round(r * 8);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      mesh(bars, new THREE.CylinderGeometry(0.09, 0.09, height, 5), iron, Math.cos(a) * r, height / 2, Math.sin(a) * r);
    }
    mesh(bars, new THREE.CylinderGeometry(r + 0.2, r + 0.2, 0.25, 12), iron, 0, height);
    mesh(bars, new THREE.CylinderGeometry(r + 0.3, r + 0.4, 0.2, 12), iron, 0, 0.1);
    parent.add(bars);
    return bars;
  }

  function mortarTube(parent, y) {
    const group = new THREE.Group();
    group.position.y = y;
    mesh(group, new THREE.CylinderGeometry(0.9, 1.05, 0.5, 10), dark, 0, 0.25);
    mesh(group, new THREE.CylinderGeometry(0.34, 0.42, 1.5, 10, 1, true), steel, 0, 1.1);
    mesh(group, new THREE.TorusGeometry(0.38, 0.08, 6, 12).rotateX(Math.PI / 2), warn, 0, 1.82);
    mesh(group, new THREE.CircleGeometry(0.3, 10).rotateX(-Math.PI / 2), hostileGlow, 0, 1.7);
    parent.add(group);
    return group;
  }

  /** A star outline: `points` tips at `outer`, notches at `inner`, as a wall of `height`. */
  function starWall(parent, points, outer, inner, height, thick) {
    const corners = [];
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? inner : outer;
      corners.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      const length = a.distanceTo(b);
      const wall = mesh(parent, new THREE.BoxGeometry(length, height, thick), concrete, (a.x + b.x) / 2, height / 2, (a.z + b.z) / 2);
      wall.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      const cap = mesh(parent, new THREE.BoxGeometry(length, 0.12, thick + 0.1), warn, (a.x + b.x) / 2, height + 0.06, (a.z + b.z) / 2);
      cap.rotation.y = wall.rotation.y;
    });
  }

  /** One prison model of `level`, with handles for what moves. */
  function prison(level) {
    const object = new THREE.Group();
    const parts = { object, level, heads: [], blades: null, light: null, fill: null, bars: null, bar: null };
    // Distress light, tall enough to be seen over the horizon, and a ring marking the spot.
    parts.light = mesh(object, new THREE.CylinderGeometry(0.22, 0.22, 20, 6, 8, true), beam, 0, 13);
    mesh(object, flatRing(2.6, 2.9), ring, 0, 0.1);
    const cellR = level >= 3 ? 1.55 : 1.3;
    const cellH = level >= 3 ? 3.2 : 2.9;
    parts.bars = cell(object, cellR, cellH);
    if (level >= 4) {
      // Thick walls around the cell, with a gap at the front.
      if (level === 4) {
        for (const [x, z, w, d] of [[0, -3.4, 7.4, 0.7], [-3.4, 0, 0.7, 7.4], [3.4, 0, 0.7, 7.4], [-2.4, 3.4, 2.6, 0.7], [2.4, 3.4, 2.6, 0.7]]) {
          mesh(object, new THREE.BoxGeometry(w, 1.7, d), concrete, x, 0.85, z);
          mesh(object, new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), warn, x, 1.76, z);
        }
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          mesh(object, new THREE.BoxGeometry(1.5, 2.6, 1.5), concrete, x * 3.4, 1.3, z * 3.4);
        }
      } else {
        starWall(object, 5, 6.4, 3.4, 1.6, 0.6);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          mesh(object, new THREE.CylinderGeometry(0.85, 1.05, 2.5, 8), concrete, Math.cos(a) * 5.2, 1.25, Math.sin(a) * 5.2);
        }
      }
    }
    for (const gun of gunSpots(level)) parts.heads.push(turret(object, gun.x, gun.y - 0.4, gun.z));
    if (level === 2 || level === 3) {
      // A plate on the roof for the guns to sit on.
      mesh(object, new THREE.CylinderGeometry(cellR + 0.6, cellR + 0.4, 0.3, 10), steel, 0, cellH + 0.2);
    }
    if (hasMortar(level)) mortarTube(object, cellH + 0.12);
    if (hasBlades(level)) {
      const blades = new THREE.Group();
      for (let i = 0; i < PRISON.blades; i++) {
        const a = (i / PRISON.blades) * Math.PI * 2;
        const arm = new THREE.Group();
        arm.position.set(Math.cos(a) * PRISON.bladeRadius, 1.0, Math.sin(a) * PRISON.bladeRadius);
        arm.rotation.y = -a;
        // A curved scythe: glowing edge, white-hot core, and a faint trail behind.
        mesh(arm, new THREE.BoxGeometry(PRISON.bladeLength, 0.12, 0.5), bladeGlow);
        mesh(arm, new THREE.BoxGeometry(PRISON.bladeLength * 0.92, 0.16, 0.14), bladeCore);
        const trail = mesh(arm, new THREE.BoxGeometry(PRISON.bladeLength, 0.06, 1.6), additive(0xff3a2a, 0.25), 0, 0, -0.9);
        trail.renderOrder = 1;
        blades.add(arm);
      }
      // Spokes back to the hub, so it reads as one machine.
      for (let i = 0; i < PRISON.blades; i++) {
        const a = (i / PRISON.blades) * Math.PI * 2;
        const spoke = mesh(blades, new THREE.BoxGeometry(PRISON.bladeRadius - PRISON.bladeLength / 2, 0.06, 0.08), additive(0xff6a4a, 0.3),
          Math.cos(a) * (PRISON.bladeRadius - PRISON.bladeLength / 2) / 2, 1.0, Math.sin(a) * (PRISON.bladeRadius - PRISON.bladeLength / 2) / 2);
        spoke.rotation.y = -a;
      }
      mesh(blades, flatRing(PRISON.bladeRadius - PRISON.bladeLength / 2, PRISON.bladeRadius + PRISON.bladeLength / 2, 64), additive(0xff4a3a, 0.08), 0, 0.12);
      object.add(blades);
      parts.blades = blades;
    }
    // The health bar floats above it all.
    const bar = new THREE.Group();
    bar.position.y = (level >= 4 ? 5.6 : level >= 2 ? 5.0 : 4.0);
    mesh(bar, new THREE.BoxGeometry(3.2, 0.32, 0.12), barBack);
    parts.fill = mesh(bar, new THREE.BoxGeometry(3.0, 0.22, 0.14).translate(1.5, 0, 0), barFill, -1.5, 0, 0.02);
    object.add(bar);
    parts.bar = bar;
    object.visible = false;
    return parts;
  }

  const people = Array.from({ length: MAX_PRISONERS }, () => {
    const slot = { person: person(), last: null, run: 0, stride: 0 };
    slot.person.object.visible = false;
    game.addBent(slot.person.object);
    return slot;
  });
  // Built prison models by level, handed out to the prisons in view each frame.
  const models = new Map();
  function modelsFor(level) {
    if (!models.has(level)) models.set(level, []);
    return models.get(level);
  }
  let time = 0;

  return {
    update(dt) {
      time += dt;
      const { player } = game;
      const near = (x, z, margin = 6) => Math.hypot(x - player.x, z - player.z) < VIEW_RADIUS - margin;

      // Prisons.
      const used = new Map();
      for (const s of game.prisoners.prisons()) {
        if (s.destroyed || !near(s.x, s.z, 0)) continue;
        const pool = modelsFor(s.level);
        const index = used.get(s.level) ?? 0;
        used.set(s.level, index + 1);
        if (!pool[index]) {
          pool[index] = prison(s.level);
          game.addBent(pool[index].object);
        }
        const m = pool[index];
        m.object.visible = true;
        game.toRender(s.x, s.z, m.object.position);
        m.light.scale.x = m.light.scale.z = 1 + Math.sin(time * 4 + s.x) * 0.35;
        m.bars.position.x = s.flash > 0 ? Math.sin(time * 60) * 0.06 : 0;
        // Turret heads track the player.
        m.heads.forEach((head, i) => {
          const gun = s.guns[i];
          const want = Math.atan2(player.x - (s.x + gun.x), player.z - (s.z + gun.z));
          const turn = Math.atan2(Math.sin(want - head.rotation.y), Math.cos(want - head.rotation.y));
          head.rotation.y += turn * Math.min(1, dt * 5);
          // Recoil just after a shot.
          head.position.y = 0.55 - Math.max(0, gun.timer > PRISON.gunInterval * 0.75 ? 0.12 : 0);
        });
        if (m.blades) m.blades.rotation.y = -s.blades;
        const hurt = s.hp < s.maxHp;
        m.bar.visible = hurt || s.engaged;
        if (m.bar.visible) {
          m.fill.scale.x = Math.max(0.001, s.hp / s.maxHp);
          // Face the camera's yaw so the bar reads flat on screen.
          m.bar.rotation.y = Math.atan2(game.camera.position.x, game.camera.position.z);
        }
      }
      for (const [level, pool] of models) pool.forEach((m, i) => { if (i >= (used.get(level) ?? 0)) m.object.visible = false; });

      // Prisoners.
      const list = game.prisoners.list();
      people.forEach((slot, i) => {
        const p = list[i];
        const shown = Boolean(p) && p.state !== 'rescued' && near(p.x, p.z);
        const { person: who } = slot;
        who.object.visible = shown;
        if (!shown) {
          slot.last = null;
          return;
        }
        dress(who, p);
        game.toRender(p.x, p.z, who.object.position);
        const dx = slot.last ? p.x - slot.last.x : 0;
        const dz = slot.last ? p.z - slot.last.z : 0;
        slot.last = { x: p.x, z: p.z };
        const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
        slot.run += (Math.min(1, speed / 5) - slot.run) * Math.min(1, dt * 10);
        slot.stride += dt * (4 + Math.min(speed, 12) * 0.9);
        const free = p.state === 'free';
        const following = p.state === 'following';
        who.pickup.visible = free;
        who.halo.visible = free;
        if (free) {
          who.pickup.scale.setScalar(1 + Math.sin(time * 5) * 0.06);
          who.halo.scale.x = who.halo.scale.z = 1 + Math.sin(time * 6 + i) * 0.4;
        }
        // Runners face where they run; everyone else turns to the hero, or looks about if nobody is near.
        const toHero = Math.atan2(player.x - p.x, player.z - p.z);
        const far = Math.hypot(player.x - p.x, player.z - p.z) > 26;
        let want = following && speed > 0.5 ? Math.atan2(dx, dz) : toHero;
        if (p.state === 'caged' && far) want = Math.sin(time * 0.5 + i * 2) * 1.4;
        const turn = Math.atan2(Math.sin(want - who.rig.model.rotation.y), Math.cos(want - who.rig.model.rotation.y));
        who.rig.model.rotation.y += turn * Math.min(1, dt * (following ? 12 : 5));
        poseCaptive(who.rig, {
          mode: following ? 'follow' : free ? 'free' : 'caged', time: time + i * 2.7, run: slot.run, stride: slot.stride,
        });
      });
    },
  };
}
