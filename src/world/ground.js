// The planet surface: a disc that follows the player, a tiling texture pinned to planet coordinates,
// and instanced scenery (rocks, craters, spires, crystals).
import * as THREE from 'three';
import { WORLD_SIZE, VIEW_RADIUS, STATION_SAFE_RADIUS } from '../core/config.js?v=e6a436d';
import { createRng } from '../core/rng.js?v=e6a436d';
import { wrap, wrapDelta, wrapDistance } from '../core/wrap.js?v=e6a436d';

const RING_SPACING = 2;
const SEGMENTS = 128;
const TEXTURE_SIZE = 1024;

/** Flat polar grid with enough vertices to bend smoothly. `shade(r)` returns an [r, g, b] vertex colour. */
function createDisc(inner, outer, spacing, shade) {
  const rings = Math.ceil((outer - inner) / spacing);
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i <= rings; i++) {
    const radius = inner + ((outer - inner) * i) / rings;
    for (let j = 0; j <= SEGMENTS; j++) {
      const angle = (j / SEGMENTS) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(x / WORLD_SIZE, z / WORLD_SIZE);
      colors.push(...shade(radius));
    }
  }
  const row = SEGMENTS + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** A texture covering exactly one planet. Everything is drawn wrapped, so it tiles without seams. */
function createTexture(planet, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  const rng = createRng(planet.seed ^ 0x5eed);
  const base = new THREE.Color(planet.colors.ground);
  // Lightness is adjusted in sRGB so the same offsets suit dark and bright planets.
  const hsl = base.getHSL({}, THREE.SRGBColorSpace);
  const tone = (offset, alpha = 1) => {
    const lightness = Math.min(1, Math.max(0, hsl.l + offset));
    const hex = new THREE.Color().setHSL(hsl.h, hsl.s, lightness, THREE.SRGBColorSpace).getHexString();
    return `#${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
  };
  ctx.fillStyle = tone(0);
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  // Draws a shape at a random spot, repeated across the edges it overlaps.
  const scatter = (n, reach, draw) => {
    for (let i = 0; i < n; i++) {
      const x = rng() * TEXTURE_SIZE;
      const y = rng() * TEXTURE_SIZE;
      const size = reach * (0.35 + rng() * 0.65);
      const seed = rng() * 0xffffffff;
      for (const dx of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
        for (const dy of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
          ctx.save();
          ctx.translate(x + dx, y + dy);
          draw(size, createRng(seed));
          ctx.restore();
        }
      }
    }
  };
  const disc = (radius, style) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  // Broad patches, then fine speckle that makes movement easy to read.
  scatter(90, 130, (size, r) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    const light = r() < 0.5 ? -0.09 : 0.07;
    gradient.addColorStop(0, tone(light, 0.7));
    gradient.addColorStop(1, tone(light, 0));
    disc(size, gradient);
  });
  scatter(2600, 4, (size, r) => disc(size, tone(r() < 0.55 ? -0.12 : 0.13, 0.75)));

  if (planet.style === 'craters') {
    scatter(110, 34, (size) => {
      disc(size, tone(-0.1, 0.65));
      ctx.lineWidth = Math.max(1.5, size * 0.12);
      ctx.strokeStyle = tone(0.17, 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.stroke();
    });
  } else if (planet.style === 'spires') {
    // Glowing cracks.
    const accent = new THREE.Color(planet.colors.accent).getHexString();
    scatter(120, 60, (size, r) => {
      const points = [[0, 0]];
      let heading = r() * Math.PI * 2;
      for (let i = 0; i < 5; i++) {
        heading += (r() - 0.5) * 1.6;
        const [x, y] = points[points.length - 1];
        points.push([x + Math.cos(heading) * size * 0.35, y + Math.sin(heading) * size * 0.35]);
      }
      for (const [width, color] of [[6, tone(-0.17, 0.8)], [1.5, `#${accent}99`]]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    });
  } else {
    // Faceted ice plates.
    scatter(170, 42, (size, r) => {
      ctx.rotate(r() * Math.PI);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size);
      }
      ctx.closePath();
      ctx.fillStyle = tone(r() * 0.16 - 0.06, 0.45);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = tone(0.22, 0.55);
      ctx.stroke();
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.flipY = false; // canvas (x, y) maps straight to planet (x, z)
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/** Scenery kinds per planet style. `radius` is the footprint used to keep clear of sites. */
function sceneryFor(planet) {
  const ground = new THREE.Color(planet.colors.ground);
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const rocks = {
    count: 260, min: 0.25, max: 1.1,
    geometry: new THREE.DodecahedronGeometry(0.8, 0).translate(0, 0.25, 0),
    material: lambert(ground.clone().multiplyScalar(0.65)),
  };
  if (planet.style === 'craters') {
    const rim = new THREE.TorusGeometry(1, 0.17, 6, 28).rotateX(Math.PI / 2).scale(1, 0.8, 1);
    return [rocks, { count: 46, min: 1.6, max: 4.5, flat: true, geometry: rim, material: lambert(ground.clone().multiplyScalar(1.5)) }];
  }
  if (planet.style === 'spires') {
    return [rocks, {
      count: 120, min: 0.5, max: 1.5,
      geometry: new THREE.ConeGeometry(0.55, 3.2, 5).translate(0, 1.5, 0),
      material: lambert(ground.clone().multiplyScalar(0.4)),
    }];
  }
  return [rocks, {
    count: 130, min: 0.4, max: 1.5,
    geometry: new THREE.OctahedronGeometry(0.55, 0).scale(1, 2.6, 1).translate(0, 1, 0),
    material: lambert(planet.colors.accent, { emissive: planet.colors.accent, emissiveIntensity: 0.25 }),
  }];
}

/** Builds the surface for a planet. `keepClear` lists `{x, z, radius}` areas without scenery. */
export function createGround(game, planet, keepClear = []) {
  const objects = [];
  const add = (object) => {
    objects.push(game.addBent(object));
    return object;
  };

  const texture = createTexture(planet, game.renderer.capabilities.getMaxAnisotropy());
  // Darken towards the edge so the horizon reads as the limb of a small world.
  const limb = (r) => {
    const t = Math.min(1, Math.max(0, (r - VIEW_RADIUS * 0.45) / (VIEW_RADIUS * 0.55)));
    const v = 1 - 0.7 * t;
    return [v, v, v];
  };
  add(new THREE.Mesh(
    createDisc(0, VIEW_RADIUS, RING_SPACING, limb),
    new THREE.MeshLambertMaterial({ map: texture, vertexColors: true }),
  ));

  // A faint atmosphere glow along the rim (additive, so black is invisible).
  const accent = new THREE.Color(planet.colors.accent);
  const glow = (r) => {
    const t = ((r - VIEW_RADIUS * 0.6) / (VIEW_RADIUS * 0.4)) ** 2;
    return [accent.r * t * 0.45, accent.g * t * 0.45, accent.b * t * 0.45];
  };
  const rim = new THREE.Mesh(
    createDisc(VIEW_RADIUS * 0.6, VIEW_RADIUS, RING_SPACING, glow),
    new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  rim.position.y = 0.08;
  add(rim);

  const rng = createRng(planet.seed ^ 0x0dd);
  const scenery = sceneryFor(planet).map((kind) => {
    const items = [];
    for (let tries = 0; items.length < kind.count && tries < kind.count * 6; tries++) {
      const item = {
        x: wrap(rng() * WORLD_SIZE),
        z: wrap(rng() * WORLD_SIZE),
        scale: kind.min + rng() ** 2 * (kind.max - kind.min),
        turn: rng() * Math.PI * 2,
        stretch: 0.7 + rng() * 0.7,
      };
      const clear = (area) => wrapDistance(area, item) > area.radius + item.scale;
      if (clear({ x: 0, z: 0, radius: STATION_SAFE_RADIUS }) && keepClear.every(clear)) items.push(item);
    }
    const mesh = new THREE.InstancedMesh(kind.geometry, kind.material, items.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    add(mesh);
    return { mesh, items, flat: kind.flat };
  });

  const dummy = new THREE.Object3D();
  let lastX = NaN;
  let lastZ = NaN;

  return {
    update(player) {
      if (player.x === lastX && player.z === lastZ) return;
      lastX = player.x;
      lastZ = player.z;
      // uv is render position / WORLD_SIZE, so this samples the planet position. A wrap shifts by one tile.
      texture.offset.set(player.x / WORLD_SIZE, player.z / WORLD_SIZE);
      for (const { mesh, items, flat } of scenery) {
        let visible = 0;
        for (const item of items) {
          const x = wrapDelta(item.x, player.x);
          const z = wrapDelta(item.z, player.z);
          if (Math.hypot(x, z) > VIEW_RADIUS - item.scale * 1.2) continue;
          dummy.position.set(x, 0, z);
          dummy.rotation.set(0, item.turn, 0);
          dummy.scale.set(item.scale, item.scale * (flat ? 0.6 : item.stretch), item.scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(visible++, dummy.matrix);
        }
        mesh.count = visible;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const object of objects) {
        game.scene.remove(object);
        object.geometry.dispose();
        object.material.dispose();
        object.dispose?.(); // InstancedMesh buffers
      }
      texture.dispose();
    },
  };
}
