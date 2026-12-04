// The gun emplacement the astronaut climbs into, with its remaining health shown on the ground.
import * as THREE from 'three';

export function createTurretView(game, combat) {
  const solid = (color, glow) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow, flatShading: true });
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const steel = solid(0x7a8494, 0.2);
  const dark = solid(0x2c3242, 0.2);
  const paint = solid(0xffb020, 0.4);
  const hot = solid(0xaef4ff, 0.9);
  const flame = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });

  const mesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  };

  const root = new THREE.Group();
  const base = new THREE.Group();
  mesh(base, new THREE.CylinderGeometry(1.5, 2.1, 0.5, 8), dark, 0, 0.25);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = mesh(base, new THREE.BoxGeometry(0.5, 0.3, 1.5), paint, Math.sin(a) * 1.9, 0.2, Math.cos(a) * 1.9);
    foot.rotation.y = a;
  }
  root.add(base);
  // The part that turns: a shield, two gun pods and spinning barrels, all facing +Z.
  const head = new THREE.Group();
  mesh(head, new THREE.CylinderGeometry(1.15, 1.3, 0.6, 10), steel, 0, 0.75);
  mesh(head, new THREE.BoxGeometry(2.2, 0.9, 0.25), paint, 0, 1.25, 1.05).rotation.x = -0.25;
  const guns = [-1, 1].map((side) => {
    mesh(head, new THREE.BoxGeometry(0.75, 0.75, 1.3), steel, side * 1.35, 1.35, 0.2);
    const barrels = new THREE.Group();
    barrels.position.set(side * 1.35, 1.35, 1.5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      mesh(barrels, new THREE.CylinderGeometry(0.09, 0.09, 1.7, 6).rotateX(Math.PI / 2), dark, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.3);
    }
    mesh(barrels, new THREE.TorusGeometry(0.28, 0.06, 5, 12), hot, 0, 0, 1.05);
    const muzzle = mesh(barrels, new THREE.OctahedronGeometry(0.45).scale(1, 1, 2.4), flame, 0, 0, 1.9);
    head.add(barrels);
    return { barrels, muzzle };
  });
  root.add(head);

  const sectors = 32;
  const track = mesh(root, new THREE.RingGeometry(2.5, 2.85, 64).rotateX(-Math.PI / 2), flat(0x05060c, 0.7), 0, 0.12);
  const gauge = mesh(root, new THREE.BufferGeometry(), flat(0x6dff8a, 0.95), 0, 0.14);
  root.visible = false;
  game.addBent(root);

  let shown = -1;
  let time = 0;

  return {
    update(dt) {
      const ability = combat.ability();
      const inside = ability.id === 'turret' && ability.active > 0 && game.player.alive;
      root.visible = inside;
      if (!inside) return;
      if (!game.isPaused()) time += dt;
      head.rotation.y = Math.atan2(ability.dirX, ability.dirZ);
      guns.forEach(({ barrels, muzzle }, i) => {
        barrels.rotation.z = time * (i ? -26 : 26);
        muzzle.visible = Math.sin(time * 70 + i * Math.PI) > 0;
        muzzle.rotation.z = -barrels.rotation.z;
      });
      const left = Math.max(0, ability.hp / ability.maxHp);
      const steps = Math.ceil(left * sectors);
      if (steps !== shown) {
        shown = steps;
        gauge.geometry.dispose();
        gauge.geometry = new THREE.RingGeometry(2.5, 2.85, Math.max(1, steps), 1, Math.PI / 2, (steps / sectors) * Math.PI * 2).rotateX(-Math.PI / 2);
        gauge.material.color.set(left > 0.5 ? 0x6dff8a : left > 0.25 ? 0xffc23d : 0xff3355);
      }
      track.visible = true;
    },
  };
}
