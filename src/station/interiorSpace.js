// What is outside the station: stars, a nebula, the planet below lit in its accent colour, and a few
// drifting asteroids and a satellite. It all follows the walker at a fraction of their speed, so it
// reads as far away.
import * as THREE from 'three';
import { createRng } from '../core/rng.js?v=9b25b7f';
import { createKit, mixHex, scaleHex } from './interiorKit.js?v=9b25b7f';
import { dish, STEEL_L, STEEL_D, PLATE } from './interiorProps.js?v=9b25b7f';

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const dot = () => canvasTexture(32, (g, s) => {
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});

const cloud = (seed) => canvasTexture(128, (g, s) => {
  const r = createRng(seed);
  g.fillStyle = '#000';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const x = s / 2 + (r() - 0.5) * s * 0.55;
    const y = s / 2 + (r() - 0.5) * s * 0.55;
    const rad = s * (0.12 + r() * 0.22);
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(255,255,255,${0.08 + r() * 0.1})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
});

function starfield(rng, count, size, tints) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    positions.set([(rng() - 0.5) * 360, -22 - rng() * 90, (rng() - 0.55) * 340], i * 3);
    c.set(tints[Math.floor(rng() * tints.length)]).multiplyScalar(0.55 + rng() * 0.45);
    c.toArray(colors, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return { geometry, size };
}

function planetGeometry(accent, seed) {
  const g = new THREE.SphereGeometry(1, 22, 14);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const base = new THREE.Color(accent);
  const deep = base.clone().multiplyScalar(0.28);
  const high = base.clone().lerp(new THREE.Color(0xffffff), 0.45);
  const c = new THREE.Color();
  const phase = seed * 0.37;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = Math.sin(x * 4.1 + phase) * Math.sin(y * 3.3 + z * 2.2) + 0.5 * Math.sin(z * 8.3 + x * 5.1 + phase) + 0.25 * Math.sin(y * 17 + x * 9);
    const band = Math.sin(y * 9 + n * 1.4) * 0.5 + 0.5;
    c.copy(deep).lerp(base, 0.35 + band * 0.5);
    if (n > 0.55) c.lerp(high, 0.3);
    if (Math.abs(y) > 0.93) c.lerp(new THREE.Color(0xf2f6ff), 0.4);
    c.multiplyScalar(0.36).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** `{group, update(time, x, z), dispose()}` for a planet with this accent colour. */
export function createSpace(accent, seed = 1) {
  const rng = createRng(seed * 131 + 7);
  const group = new THREE.Group();
  const sprite = dot();
  const owned = [sprite];

  // Stars: many small ones, a few big and coloured.
  const stars = new THREE.Group();
  for (const [count, size, tints] of [
    [520, 1.6, [0xaab6e8, 0xffffff, 0xffe9c4]],
    [60, 3.4, [0xffffff, accent, 0x9fd8ff, 0xffd9a0]],
  ]) {
    const { geometry } = starfield(rng, count, size, tints);
    const material = new THREE.PointsMaterial({
      size, sizeAttenuation: false, map: sprite, vertexColors: true, transparent: true, alphaTest: 0.05, depthWrite: false,
    });
    stars.add(new THREE.Points(geometry, material));
  }
  group.add(stars);

  // Nebula: big soft additive clouds well below.
  const clouds = new THREE.Group();
  const tints = [mixHex(accent, 0x6a3bff, 0.5), mixHex(accent, 0x17c9d6, 0.5), 0x7b2fa8];
  for (let i = 0; i < 4; i++) {
    const map = cloud(seed * 7 + i);
    owned.push(map);
    const material = new THREE.MeshBasicMaterial({
      map, color: scaleHex(tints[i % 3], 0.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), material);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rng() * 6;
    plane.position.set((rng() - 0.5) * 120, -105 - i * 4, (rng() - 0.6) * 120);
    clouds.add(plane);
  }
  group.add(clouds);

  // The planet, with a glowing atmosphere.
  const planet = new THREE.Group();
  planet.position.set(-64, -96, -62);
  const globe = new THREE.Mesh(planetGeometry(accent, seed), new THREE.MeshLambertMaterial({ vertexColors: true }));
  globe.scale.setScalar(24);
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 10),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.1, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  haze.scale.setScalar(27);
  const moon = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.4, 1),
    new THREE.MeshLambertMaterial({ color: 0x8b8fa3, flatShading: true }),
  );
  moon.position.set(38, 14, 6);
  planet.add(globe, haze, moon);
  group.add(planet);

  // Asteroids and a satellite drifting on a slow orbit about the station.
  const k = createKit();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.5;
    const radius = 34 + rng() * 40;
    const s = 0.8 + rng() * 2.2;
    k.rock('solid', mixHex(0x6a6258, 0x3c3a48, rng()), s, Math.cos(a) * radius, -8 - rng() * 26, Math.sin(a) * radius, 1.2, 0.8, 1, rng() * 3, rng() * 3, rng() * 3);
  }
  const drift = new THREE.Mesh(k.geometry('solid'), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  group.add(drift);

  const sk = createKit();
  sk.box('solid', STEEL_L, 1.1, 0.9, 1.1, 0, 0, 0);
  sk.box('solid', 0x1c3a78, 3.2, 0.05, 1.0, -2.3, 0, 0);
  sk.box('solid', 0x1c3a78, 3.2, 0.05, 1.0, 2.3, 0, 0);
  sk.box('solid', STEEL_D, 0.1, 0.1, 0.1, 0, 0.7, 0);
  sk.push(0, 0, 0, 0.5);
  dish(sk, accent);
  sk.pop();
  sk.box('solid', PLATE, 0.3, 0.3, 0.3, 0, -0.6, 0);
  const satellite = new THREE.Mesh(sk.geometry('solid'), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  satellite.position.set(28, -14, -10);
  group.add(satellite);

  return {
    group,
    update(time, x, z) {
      group.position.set(x * 0.9, 0, z * 0.9);
      stars.rotation.y = time * 0.004;
      globe.rotation.y = time * 0.02;
      drift.rotation.y = time * 0.012;
      const a = time * 0.05;
      satellite.position.set(Math.cos(a) * 30, -14 + Math.sin(a * 2) * 3, Math.sin(a) * 30 - 8);
      satellite.rotation.set(time * 0.2, time * 0.15, 0);
    },
    dispose() {
      group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      owned.forEach((t) => t.dispose());
    },
  };
}
