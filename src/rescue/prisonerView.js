// Cages and prisoners. Enough of each are built once and moved around.
import * as THREE from 'three';
import { VIEW_RADIUS, MAX_PRISONERS } from '../core/config.js?v=e6a436d';
import { OPEN_RADIUS } from './prisoners.js?v=e6a436d';

const SUIT = 0x7dffb0;

export function createPrisonerView(game) {
  const solid = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
  });
  const iron = solid(0xaab0c4, { emissive: 0x1a1d28 });
  const suit = solid(0xeafff3, { emissive: 0x24503a });
  const visor = glow(SUIT);
  const ring = glow(SUIT, 0.55);
  const beam = glow(SUIT, 0.22);

  const mesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  };
  const flatRing = (inner, outer) => new THREE.RingGeometry(inner, outer, 48, 2).rotateX(-Math.PI / 2);

  function person() {
    const object = new THREE.Group();
    const body = new THREE.Group();
    mesh(body, new THREE.CylinderGeometry(0.38, 0.5, 1.1, 8), suit, 0, 0.9);
    mesh(body, new THREE.IcosahedronGeometry(0.42, 1), suit, 0, 1.8);
    mesh(body, new THREE.BoxGeometry(0.46, 0.18, 0.2), visor, 0, 1.82, 0.36);
    for (const side of [-1, 1]) mesh(body, new THREE.BoxGeometry(0.24, 0.45, 0.3), suit, side * 0.22, 0.22);
    object.add(body);
    return { object, body };
  }

  function cage() {
    const object = new THREE.Group();
    const bars = new THREE.Group();
    mesh(object, flatRing(OPEN_RADIUS - 0.3, OPEN_RADIUS), ring, 0, 0.1);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      mesh(bars, new THREE.CylinderGeometry(0.09, 0.09, 2.9, 5), iron, Math.cos(a) * 1.3, 1.45, Math.sin(a) * 1.3);
    }
    mesh(bars, new THREE.CylinderGeometry(1.5, 1.5, 0.25, 10), iron, 0, 3);
    mesh(bars, new THREE.CylinderGeometry(1.6, 1.7, 0.2, 10), iron, 0, 0.1);
    object.add(bars);
    // A distress light, tall enough to be seen over the horizon.
    const light = mesh(object, new THREE.CylinderGeometry(0.22, 0.22, 20, 6, 8, true), beam, 0, 13);
    const fill = mesh(object, new THREE.CircleGeometry(OPEN_RADIUS, 40).rotateX(-Math.PI / 2), glow(SUIT, 0.25), 0, 0.08);
    return { object, bars, light, fill };
  }

  const slots = Array.from({ length: MAX_PRISONERS }, () => {
    const slot = { cage: cage(), person: person(), last: null };
    slot.cage.object.visible = slot.person.object.visible = false;
    game.addBent(slot.cage.object);
    game.addBent(slot.person.object);
    return slot;
  });
  let time = 0;

  return {
    update(dt) {
      time += dt;
      const list = game.prisoners.list();
      const { player } = game;
      slots.forEach((slot, i) => {
        const p = list[i];
        const shown = Boolean(p) && p.state !== 'rescued'
          && Math.hypot(p.x - player.x, p.z - player.z) < VIEW_RADIUS - 6;
        slot.cage.object.visible = shown && p.state === 'caged';
        slot.person.object.visible = shown;
        if (!shown) {
          slot.last = null;
          return;
        }
        game.toRender(p.x, p.z, slot.person.object.position);
        const moved = slot.last ? Math.hypot(p.x - slot.last.x, p.z - slot.last.z) : 0;
        if (moved > 0.005) slot.person.object.rotation.y = Math.atan2(p.x - slot.last.x, p.z - slot.last.z);
        slot.last = { x: p.x, z: p.z };
        if (p.state === 'following') {
          slot.person.body.position.y = moved > 0.005 ? Math.abs(Math.sin(time * 11 + i)) * 0.25 : 0;
          return;
        }
        // Waving for help.
        slot.person.object.rotation.y = Math.sin(time * 1.3 + i * 2) * 0.8;
        slot.person.body.position.y = Math.max(0, Math.sin(time * 5 + i)) * 0.2;
        game.toRender(p.x, p.z, slot.cage.object.position);
        slot.cage.fill.visible = p.progress > 0.01;
        slot.cage.fill.scale.setScalar(Math.max(0.01, Math.min(1, p.progress)));
        slot.cage.bars.position.x = p.progress > 0.01 ? Math.sin(time * 50) * 0.08 : 0;
        slot.cage.light.scale.x = slot.cage.light.scale.z = 1 + Math.sin(time * 4 + i) * 0.35;
      });
    },
  };
}
