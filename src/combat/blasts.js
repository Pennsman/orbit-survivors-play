// Explosions, smoke and the stains left behind. Positions are in map space.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../core/config.js?v=960f7a5';

const CAPS = { flashes: 120, smoke: 260, stains: 140, shocks: 48, lights: 24 };
const LIGHT_SIZE = 1.3; // flashes smaller than this cast no light

/** A fixed ring of reusable records: the oldest is overwritten. */
function ringBuffer(size, make) {
  const items = Array.from({ length: size }, make);
  let next = 0;
  return {
    items,
    take() {
      const item = items[next];
      next = (next + 1) % size;
      return item;
    },
    clear() {
      for (const item of items) item.life = 0;
    },
  };
}

/** An irregular flat blot, so stains do not look like perfect circles. */
function blot() {
  const geometry = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  for (let i = 1; i < position.count - 1; i++) {
    const reach = 0.55 + Math.abs(Math.sin(i * 12.9898) * 0.75);
    position.setXYZ(i, position.getX(i) * reach, 0, position.getZ(i) * reach);
  }
  // The last rim vertex repeats the first.
  position.setXYZ(position.count - 1, position.getX(1), 0, position.getZ(1));
  return geometry;
}

/** A soft round falloff: bright in the middle, nothing at the rim. */
function glowTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const d = Math.min(1, Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 31.5);
    data.set([255, 255, 255, Math.round(255 * (1 - d) ** 2)], i * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createBlasts(game, { instanced, place, commit, glow, additive }) {
  const limit = VIEW_RADIUS * VIEW_RADIUS;
  const color = new THREE.Color();
  const record = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, life: 0, max: 1, color: new THREE.Color() });
  const flashes = ringBuffer(CAPS.flashes, record);
  const smoke = ringBuffer(CAPS.smoke, record);
  const stains = ringBuffer(CAPS.stains, record);
  const shocks = ringBuffer(CAPS.shocks, record);

  const stainMesh = instanced(blot(), glow({ transparent: true, opacity: 0.55, depthWrite: false }), CAPS.stains);
  const smokeMesh = instanced(new THREE.DodecahedronGeometry(1, 0), glow({ transparent: true, opacity: 0.5, depthWrite: false }), CAPS.smoke);
  const coreMesh = instanced(new THREE.IcosahedronGeometry(1, 1), additive(0.85), CAPS.flashes);
  const shellMesh = instanced(new THREE.IcosahedronGeometry(1, 2), additive(0.3), CAPS.flashes);
  // Shockwaves: a thin bright ring racing outward over the ground, with a soft inner band.
  const shockMesh = instanced(new THREE.RingGeometry(0.86, 1, 40, 1).rotateX(-Math.PI / 2), additive(1), CAPS.shocks);
  const shockBand = instanced(new THREE.RingGeometry(0.55, 1, 40, 1).rotateX(-Math.PI / 2), additive(0.35), CAPS.shocks);

  // Bigger flashes light up the ground around them.
  const lightMaterial = additive(0.55);
  lightMaterial.map = glowTexture();
  const lightMesh = instanced(new THREE.PlaneGeometry(2, 2, 4, 4).rotateX(-Math.PI / 2), lightMaterial, CAPS.lights);

  function emit(buffer, x, y, z, size, life, hex) {
    const p = buffer.take();
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = p.vy = p.vz = 0;
    p.size = size;
    p.life = p.max = life;
    p.color.set(hex);
    return p;
  }

  function puff(x, z, size, { y = 0.6, life = 0.7, hex = 0x2a2530, spread = 0, rise = 2 } = {}) {
    const p = emit(smoke, x, y, z, size, life * (0.7 + Math.random() * 0.6), hex);
    const angle = Math.random() * Math.PI * 2;
    p.vx = Math.cos(angle) * spread * Math.random();
    p.vz = Math.sin(angle) * spread * Math.random();
    p.vy = rise * (0.4 + Math.random());
  }

  /** Moves a buffer on and writes the live records into a mesh. */
  function drawBuffer(buffer, mesh, dt, shape) {
    let n = 0;
    for (const p of buffer.items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const drag = Math.exp(-2.5 * dt);
      p.vx *= drag;
      p.vz *= drag;
      const x = p.x - game.player.x;
      const z = p.z - game.player.z;
      if (p.life <= 0 || x * x + z * z > limit) continue;
      shape(p, n++, x, z, p.life / p.max);
    }
    commit(mesh, n);
    return n;
  }

  return {
    puff,
    flash(x, z, size, hex, y = 1, life = 0.28) {
      emit(flashes, x, y, z, size, life, hex);
    },
    /** An expanding ring on the ground, out to `radius`. */
    shock(x, z, radius, hex, life = 0.32, y = 0.3) {
      emit(shocks, x, y, z, radius, life, hex);
    },
    stain(x, z, size, hex, life = 9) {
      emit(stains, x, 0.1 + Math.random() * 0.04, z, size, life, hex).vx = 0;
    },
    /** A fireball with smoke and a scorch mark. */
    explode(x, z, size, hex) {
      emit(flashes, x, 1, z, size, 0.34, hex);
      emit(flashes, x, 1.2, z, size * 0.5, 0.22, 0xffffff);
      for (let i = 0; i < Math.min(14, 4 + size * 2); i++) {
        puff(x, z, size * (0.22 + Math.random() * 0.25), { life: 0.9, spread: size * 3, rise: size });
      }
      emit(stains, x, 0.08, z, size * 0.85, 7, 0x0b080c);
      emit(shocks, x, 0.3, z, size * 2.2, 0.38, hex);
    },
    clear() {
      for (const buffer of [flashes, smoke, stains, shocks]) buffer.clear();
      for (const mesh of [stainMesh, smokeMesh, coreMesh, shellMesh, shockMesh, shockBand, lightMesh]) mesh.count = 0;
    },
    draw(dt) {
      drawBuffer(stains, stainMesh, dt, (p, n, x, z, left) => {
        // Stains shrink away at the end of their life.
        place(stainMesh, n, x, p.y, z, p.size * 7, p.size * Math.min(1, left * 3));
        stainMesh.setColorAt(n, p.color);
      });
      drawBuffer(smoke, smokeMesh, dt, (p, n, x, z, left) => {
        const scale = p.size * (0.5 + (1 - left)) * Math.min(1, left * 2.5);
        place(smokeMesh, n, x, p.y, z, p.life * 3, scale);
        smokeMesh.setColorAt(n, p.color);
      });
      let shells = 0;
      let lights = 0;
      shells = drawBuffer(flashes, coreMesh, dt, (p, n, x, z, left) => {
        const grow = 1 - left * left;
        place(coreMesh, n, x, p.y, z, grow * 4, p.size * (0.35 + grow * 0.6));
        coreMesh.setColorAt(n, color.copy(p.color).multiplyScalar(left * 1.2));
        place(shellMesh, n, x, p.y, z, 0, p.size * (0.6 + grow * 1.1));
        shellMesh.setColorAt(n, color.copy(p.color).multiplyScalar(left * 0.7));
        if (p.size < LIGHT_SIZE || lights >= CAPS.lights) return;
        place(lightMesh, lights, x, 0.13, z, 0, p.size * 3.4);
        lightMesh.setColorAt(lights++, color.copy(p.color).multiplyScalar(left));
      });
      commit(lightMesh, lights);
      commit(shellMesh, shells);
      const waves = drawBuffer(shocks, shockMesh, dt, (p, n, x, z, left) => {
        // Fast out, easing to a stop as it fades.
        const out = 1 - left * left * left;
        const r = p.size * (0.15 + 0.85 * out);
        place(shockMesh, n, x, p.y, z, 0, r);
        shockMesh.setColorAt(n, color.copy(p.color).multiplyScalar(left * 1.6));
        place(shockBand, n, x, p.y - 0.05, z, 0, r * 0.97);
        shockBand.setColorAt(n, color.copy(p.color).multiplyScalar(left * left));
      });
      commit(shockBand, waves);
    },
  };
}
