// Footfalls on wet ground: a print of water that dries, a ripple that opens from it and a few flung drops.
import * as THREE from 'three';

const STEPS = 16;        // prints alive at once
const DRY = 2.6;         // seconds a print lasts
const RIPPLE = 0.45;     // seconds a ripple and its drops last
const DROPS = 5;

export function createWetSteps() {
  const water = (color) => new THREE.MeshBasicMaterial({ color, opacity: 0, transparent: true, depthWrite: false });
  const flat = (geometry) => geometry.rotateX(-Math.PI / 2);
  // A boot sole and heel, pointing +Z.
  const sole = flat(new THREE.CircleGeometry(1, 14)).scale(0.27, 1, 0.4).translate(0, 0, 0.16);
  const heel = flat(new THREE.CircleGeometry(1, 12)).scale(0.22, 1, 0.19).translate(0, 0, -0.43);
  const ring = flat(new THREE.RingGeometry(0.82, 1, 24));
  const drop = new THREE.OctahedronGeometry(0.07, 0);
  const group = new THREE.Group();

  const steps = Array.from({ length: STEPS }, () => {
    const print = new THREE.Group();
    const wet = water(0x8fe4ff);
    print.add(new THREE.Mesh(sole, wet), new THREE.Mesh(heel, wet));
    const ripple = new THREE.Mesh(ring, water(0xdcf2ff));
    const drops = new THREE.Group();
    const spray = water(0xdcf2ff);
    for (let i = 0; i < DROPS; i++) drops.add(new THREE.Mesh(drop, spray));
    print.visible = ripple.visible = drops.visible = false;
    group.add(print, ripple, drops);
    return { print, ripple, drops, wet, spray, x: 0, z: 0, age: DRY };
  });
  let next = 0;

  return {
    group,
    /** A boot lands at (x, z) facing `heading`; `side` is -1 or 1. */
    step(x, z, heading, side) {
      const s = steps[next = (next + 1) % STEPS];
      s.x = x + Math.cos(heading) * side * 0.3;
      s.z = z - Math.sin(heading) * side * 0.3;
      s.age = 0;
      s.print.rotation.y = heading;
      s.drops.children.forEach((d, i) => { d.userData.angle = heading + (i / DROPS) * Math.PI * 2 + Math.random(); });
    },
    update(dt) {
      for (const s of steps) s.age = Math.min(DRY, s.age + dt);
    },
    /** Places everything relative to the player, who is at the render origin. */
    draw(px, pz) {
      for (const s of steps) {
        const live = s.age < DRY;
        const splashing = s.age < RIPPLE;
        s.print.visible = live;
        s.ripple.visible = s.drops.visible = splashing;
        if (!live) continue;
        const x = s.x - px;
        const z = s.z - pz;
        s.print.position.set(x, 0.07, z);
        s.wet.opacity = 0.85 * (1 - (s.age / DRY) ** 2);
        if (!splashing) continue;
        const t = s.age / RIPPLE;
        s.ripple.position.set(x, 0.09, z);
        s.ripple.scale.setScalar(0.25 + t * 0.75);
        s.ripple.material.opacity = 0.7 * (1 - t);
        s.drops.position.set(x, 0.1, z);
        s.spray.opacity = 0.9 * (1 - t);
        for (const d of s.drops.children) {
          const out = 0.2 + t * 0.7;
          d.position.set(Math.sin(d.userData.angle) * out, Math.sin(t * Math.PI) * 0.45, Math.cos(d.userData.angle) * out);
        }
      }
    },
    clear() {
      for (const s of steps) {
        s.age = DRY;
        s.print.visible = s.ripple.visible = s.drops.visible = false;
      }
    },
  };
}
