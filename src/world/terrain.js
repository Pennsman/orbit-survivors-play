// The planet surface and its barriers: static chunk meshes, built when first needed, that are moved
// opposite the player and hidden when out of view.
import * as THREE from 'three';
import { CELL_SIZE, VIEW_RADIUS } from '../core/config.js?v=960f7a5';
import { createRng } from '../core/rng.js?v=960f7a5';
import { applyHorizonBend } from '../horizonBend.js?v=960f7a5';
import { themeFor } from './theme.js?v=960f7a5';
import { levelView } from '../levels/views.js?v=960f7a5';
import { createTerrainBuilder, CHUNK_CELLS, MARGIN_CELLS } from './terrainGeometry.js?v=960f7a5';
import { normalTexture, reliefTexture, shadeCanvas, shadeTexture, SHADE_MID, setSurfaceDetail, boxUvs } from '../fx/surface.js?v=960f7a5';
import { groundField, groundProfile, reliefField, reliefProfile, rockField, roughRock } from './groundDetail.js?v=960f7a5';

const ROCK_TILE = 3.2; // world units per repeat of the craggy rock map

const TEXTURE_SIZE = 512;
const NEAR_RADIUS = 60;     // chunks this close are always built at once
const BUILDS_PER_FRAME = 2; // farther ones are spread over frames
const DROP_RADIUS = 220;    // built chunks beyond this are freed
const CHUNK_SIZE = CHUNK_CELLS * CELL_SIZE;

/**
 * Scenery keeps its full height everywhere. Where a wall or mountain on the camera's side of the player
 * would hide the ground around them, its pixels are dithered away instead. Applied on top of the horizon
 * bend. Anything level with the player or beyond is never touched.
 */
function seeThroughNearPlayer(material, viewDir) {
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.uniforms.uViewDir = viewDir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vScenery;`)
      .replace('mvPosition = viewMatrix * bendHorizon(modelMatrix * mvPosition);', /* glsl */ `
        vec4 ground = modelMatrix * mvPosition;
        vScenery = ground.xyz;
        mvPosition = viewMatrix * bendHorizon(ground);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec2 uViewDir;
varying vec3 vScenery;`)
      .replace('#include <clipping_planes_fragment>', /* glsl */ `#include <clipping_planes_fragment>
        float toward = dot(vScenery.xz, uViewDir);
        if (toward > 2.0 && vScenery.y > 0.6 && vScenery.y < cameraPosition.y - 0.5) {
          // Where the line of sight through this pixel reaches the ground.
          float reach = (cameraPosition.y - 0.6) / (cameraPosition.y - vScenery.y);
          vec2 seen = cameraPosition.xz + (vScenery.xz - cameraPosition.xz) * reach;
          vec2 area = vec2(dot(seen, vec2(-uViewDir.y, uViewDir.x)) / 7.0, (dot(seen, uViewDir) - 3.0) / 12.0);
          float hole = (1.0 - smoothstep(0.7, 1.1, length(area))) * smoothstep(2.0, 4.5, toward);
          hole = max(hole, 1.0 - smoothstep(5.0, 9.0, distance(cameraPosition, vScenery)));
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (hole * 0.9 > dither) discard;
        }`);
  };
  material.customProgramCacheKey = () => 'horizon-bend-see-through';
  material.userData.horizonBent = true; // addBent must not replace the combined shader
  return material;
}

/**
 * Gives level ground the look of rises and hollows: the relief texture tilts the normal and darkens the
 * low parts, in planet coordinates. It is read at two sizes, the second turned, so no repeat shows.
 */
function withRelief(material, uniforms) {
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec2 vPlanet;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlanet = position.xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uRelief;
uniform float uReliefTilt;
uniform float uReliefShade;
varying vec2 vPlanet;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
        vec3 broad = texture2D(uRelief, vPlanet / 53.0).rgb;
        vec3 fine = texture2D(uRelief, turn * vPlanet / 19.0 + 0.37).rgb;
        vec2 slope = (broad.rg - 0.502) * 1.3 + ((fine.rg - 0.502) * turn) * 0.9;
        float lie = (broad.b - 0.5) * 0.65 + (fine.b - 0.5) * 0.35;
        diffuseColor.rgb *= 1.0 + lie * uReliefShade * 2.0;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal - mat3(viewMatrix) * vec3(slope.x, 0.0, slope.y) * uReliefTilt);`);
  };
  material.customProgramCacheKey = () => 'horizon-bend-relief';
  material.userData.horizonBent = true;
  return material;
}

/** Draws into a canvas that repeats seamlessly: shapes are repeated across the edges. */
function tilingTexture(seed, background, paint, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  const scatter = (n, reach, draw) => {
    for (let i = 0; i < n; i++) {
      const x = rng() * TEXTURE_SIZE;
      const y = rng() * TEXTURE_SIZE;
      const size = reach * (0.35 + rng() * 0.65);
      const shapeSeed = rng() * 0xffffffff;
      for (const dx of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
        for (const dy of [-TEXTURE_SIZE, 0, TEXTURE_SIZE]) {
          const px = x + dx;
          const py = y + dy;
          const bound = size * 2;
          if (px < -bound || py < -bound || px > TEXTURE_SIZE + bound || py > TEXTURE_SIZE + bound) continue;
          ctx.save();
          ctx.translate(px, py);
          draw(ctx, size, createRng(shapeSeed));
          ctx.restore();
        }
      }
    }
  };
  paint(scatter);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

const disc = (ctx, radius, style) => {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
};

/** A random walk drawn as a crack. */
function crack(ctx, size, rng, strokes) {
  const points = [[0, 0]];
  let heading = rng() * Math.PI * 2;
  for (let i = 0; i < 5; i++) {
    heading += (rng() - 0.5) * 1.6;
    const [x, y] = points[points.length - 1];
    points.push([x + Math.cos(heading) * size * 0.3, y + Math.sin(heading) * size * 0.3]);
  }
  for (const [width, color] of strokes) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

function groundTexture(planet, anisotropy) {
  const hsl = new THREE.Color(planet.colors.ground).getHSL({}, THREE.SRGBColorSpace);
  const tone = (offset, alpha = 1) => {
    const lightness = Math.min(1, Math.max(0, hsl.l + offset));
    const hex = new THREE.Color().setHSL(hsl.h, hsl.s, lightness, THREE.SRGBColorSpace).getHexString();
    return `#${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
  };
  return tilingTexture(planet.seed ^ 0x5eed, tone(0), (scatter) => {
    scatter(24, 90, (ctx, size, r) => {
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      const light = r() < 0.5 ? -0.07 : 0.05;
      gradient.addColorStop(0, tone(light, 0.6));
      gradient.addColorStop(1, tone(light, 0));
      disc(ctx, size, gradient);
    });
    // Fine speckle makes movement easy to read.
    scatter(700, 3.5, (ctx, size, r) => disc(ctx, size, tone(r() < 0.55 ? -0.1 : 0.1, 0.7)));
    const paint = levelView(planet.id)?.paintGround;
    if (paint) {
      paint(scatter, tone, { disc, crack, size: TEXTURE_SIZE });
    } else if (planet.terrain === 'craters') {
      scatter(16, 30, (ctx, size) => {
        disc(ctx, size, tone(-0.07, 0.6));
        ctx.lineWidth = Math.max(1.5, size * 0.12);
        ctx.strokeStyle = tone(0.11, 0.65);
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (planet.terrain === 'industrial') {
      // Riveted deck plates: seams on a regular grid, plus oil stains.
      const step = TEXTURE_SIZE / 4;
      scatter(14, 40, (ctx, size) => disc(ctx, size, tone(-0.13, 0.45)));
      scatter(1, 1, (ctx) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i <= 4; i++) {
          ctx.fillStyle = tone(-0.13, 0.8);
          ctx.fillRect(i * step - 2, 0, 4, TEXTURE_SIZE);
          ctx.fillRect(0, i * step - 2, TEXTURE_SIZE, 4);
          for (let j = 0; j <= 4; j++) {
            for (const [dx, dy] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) {
              ctx.save();
              ctx.translate(i * step + dx, j * step + dy);
              disc(ctx, 2.5, tone(0.16, 0.8));
              ctx.restore();
            }
          }
        }
      });
    } else if (planet.terrain === 'volcanic') {
      // Dark cooled cracks only: bright ones would look like lava, which is impassable.
      scatter(34, 55, (ctx, size, r) => crack(ctx, size, r, [[4, tone(-0.14, 0.75)], [1, tone(0.1, 0.4)]]));
    } else {
      scatter(30, 45, (ctx, size, r) => crack(ctx, size, r, [[2, tone(0.14, 0.45)]]));
      scatter(22, 30, (ctx, size, r) => disc(ctx, size, tone(r() * 0.12 - 0.04, 0.3)));
    }
  }, anisotropy);
}

function liquidTexture(planet, theme, anisotropy) {
  const css = (hex, alpha = 1) => `rgba(${hex >> 16}, ${(hex >> 8) & 255}, ${hex & 255}, ${alpha})`;
  const { surface, bank, rim } = theme.river;
  return tilingTexture(planet.seed ^ 0x11a, css(surface), (scatter) => {
    const paint = levelView(planet.id)?.paintLiquid;
    if (paint) {
      paint(scatter, css, theme.river, { disc, crack, size: TEXTURE_SIZE });
    } else if (planet.terrain === 'ice') {
      scatter(26, 80, (ctx, size, r) => crack(ctx, size, r, [[5, css(bank, 0.55)], [1.5, css(rim, 0.9)]]));
      scatter(18, 40, (ctx, size) => disc(ctx, size, css(rim, 0.25)));
    } else {
      const dark = theme.river.glow ? bank : 0x123d66;
      scatter(34, 55, (ctx, size) => disc(ctx, size, css(dark, 0.4)));
      scatter(44, 70, (ctx, size, r) => crack(ctx, size, r, [[9, css(rim, 0.35)], [3, css(rim, 0.9)]]));
      scatter(16, 22, (ctx, size) => disc(ctx, size, css(dark, 0.85)));
    }
  }, anisotropy);
}

export function createTerrain(game, planet, map) {
  const theme = themeFor(planet);
  const builder = createTerrainBuilder(map, planet, theme);
  const anisotropy = Math.min(8, game.renderer.capabilities.getMaxAnisotropy());
  const ground = groundTexture(planet, anisotropy);
  const liquid = liquidTexture(planet, theme, anisotropy);
  // Rough ground: the same height field shades the colour texture and bumps it, so the two line up.
  const profile = groundProfile(planet);
  const field = groundField(planet, TEXTURE_SIZE);
  let groundBumps = null;
  if (field) {
    shadeCanvas(ground.image, field, profile.shade);
    ground.needsUpdate = true;
    groundBumps = normalTexture(field, profile.strength, anisotropy);
  }
  const crags = roughRock(planet) ? rockField(planet.seed ^ 0x40c) : null;
  const rockBumps = crags && normalTexture(crags, 9, anisotropy);
  const rockShade = crags && shadeTexture(crags, 1.15, anisotropy);
  const viewDir = { value: new THREE.Vector2(0, 1) };
  const lie = reliefProfile(planet);
  const relief = lie && reliefTexture(reliefField(planet), anisotropy);
  const reliefUniforms = { uRelief: { value: relief }, uReliefTilt: { value: 0 }, uReliefShade: { value: 0 } };
  const groundMaterial = new THREE.MeshLambertMaterial({ map: ground, normalMap: groundBumps, vertexColors: true });

  const materials = {
    ground: lie ? withRelief(groundMaterial, reliefUniforms) : groundMaterial,
    rock: seeThroughNearPlayer(new THREE.MeshLambertMaterial({
      vertexColors: true, flatShading: true, map: rockShade, normalMap: rockBumps, normalScale: new THREE.Vector2(1.1, 1.1),
      // The shading is about SHADE_MID, so the colour is lifted to keep the rock as bright as before.
      color: new THREE.Color(1, 1, 1).multiplyScalar(rockShade ? 1 / SHADE_MID : 1),
    }), viewDir),
    liquid: theme.river.glow
      ? new THREE.MeshBasicMaterial({ map: liquid })
      : new THREE.MeshLambertMaterial({ map: liquid, emissive: theme.river.surface, emissiveIntensity: 0.18 }),
    crystal: seeThroughNearPlayer(new THREE.MeshLambertMaterial({
      vertexColors: true, flatShading: true, emissive: theme.wall.mid, emissiveIntensity: 0.28,
    }), viewDir),
  };

  const first = -MARGIN_CELLS;
  const columns = Math.ceil((map.cols + MARGIN_CELLS * 2) / CHUNK_CELLS);
  const rows = Math.ceil((map.rows + MARGIN_CELLS * 2) / CHUNK_CELLS);
  const chunks = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const c = first + col * CHUNK_CELLS;
      const r = first + row * CHUNK_CELLS;
      chunks.push({
        c, r,
        minX: (c - map.cols / 2) * CELL_SIZE,
        minZ: (r - map.rows / 2) * CELL_SIZE,
        group: null,
        distance: 0,
      });
    }
  }

  function buildChunk(chunk) {
    const data = builder.build(chunk.c, chunk.r);
    const group = new THREE.Group();
    for (const [name, layer] of Object.entries(data)) {
      if (!layer.position.length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(layer.position, 3));
      if (name === 'ground' || name === 'liquid') {
        const normals = new Float32Array(layer.position.length);
        for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(layer.uv, 2));
      }
      if (name === 'rock' && rockBumps) {
        geometry.setAttribute('uv', new THREE.BufferAttribute(boxUvs(geometry.attributes.position.array, ROCK_TILE), 2));
      }
      if (name !== 'liquid') geometry.setAttribute('color', new THREE.Float32BufferAttribute(layer.color, 3));
      group.add(new THREE.Mesh(geometry, materials[name]));
    }
    chunk.group = game.addBent(group);
  }

  function freeChunk(chunk) {
    if (!chunk.group) return;
    game.scene.remove(chunk.group);
    for (const mesh of chunk.group.children) mesh.geometry.dispose();
    chunk.group = null;
  }

  const forward = new THREE.Vector3();
  let time = 0;

  return {
    update(player, dt) {
      time += dt;
      setSurfaceDetail([materials.ground, materials.rock], !game.fx?.saver);
      // Battery saver leaves the relief's tilt off but keeps its cheaper shading.
      reliefUniforms.uReliefTilt.value = game.fx?.saver ? 0 : lie?.tilt ?? 0;
      reliefUniforms.uReliefShade.value = lie?.shade ?? 0;
      // Lava creeps; the offset wraps once per texture repeat, so it never jumps.
      liquid.offset.set((time * theme.river.flow) % 1, (time * theme.river.flow * 0.6) % 1);

      const { camera } = game;
      const flat = Math.hypot(camera.position.x, camera.position.z);
      if (flat > 0.01) viewDir.value.set(camera.position.x / flat, camera.position.z / flat);
      camera.getWorldDirection(forward).setY(0).normalize();

      const wanted = [];
      for (const chunk of chunks) {
        const dx = Math.max(chunk.minX - player.x, 0, player.x - chunk.minX - CHUNK_SIZE);
        const dz = Math.max(chunk.minZ - player.z, 0, player.z - chunk.minZ - CHUNK_SIZE);
        chunk.distance = Math.hypot(dx, dz);
        // Distance in front of the camera; chunks well behind it cannot be seen.
        const ahead = (chunk.minX + CHUNK_SIZE / 2 - player.x - camera.position.x) * forward.x
          + (chunk.minZ + CHUNK_SIZE / 2 - player.z - camera.position.z) * forward.z;
        const visible = chunk.distance < VIEW_RADIUS && ahead > -CHUNK_SIZE * 1.2;
        if (visible && !chunk.group) wanted.push(chunk);
        if (chunk.group) {
          if (chunk.distance > DROP_RADIUS) freeChunk(chunk);
          else {
            chunk.group.visible = visible;
            chunk.group.position.set(-player.x, 0, -player.z);
          }
        }
      }
      wanted.sort((a, b) => a.distance - b.distance);
      let budget = BUILDS_PER_FRAME;
      for (const chunk of wanted) {
        if (chunk.distance > NEAR_RADIUS && budget-- <= 0) break;
        buildChunk(chunk);
        chunk.group.position.set(-player.x, 0, -player.z);
      }
    },
    dispose() {
      chunks.forEach(freeChunk);
      Object.values(materials).forEach((material) => material.dispose());
      ground.dispose();
      liquid.dispose();
      groundBumps?.dispose();
      relief?.dispose();
      rockBumps?.dispose();
      rockShade?.dispose();
    },
  };
}
