// Corona Forge's landmarks, drawn: colossal weapons stuck in the ground, anvils and ingot stacks on the
// walls, crucibles on their hoists, forge-fires with their bellows, drifting embers, and the star's corona
// in the sky. Everything is deterministic from the map (see layout.js) and decoration only.
//
// Ten draw calls: sword, axe, hammer, anvil, ingots, crucible, hearth, flames, embers, corona.
// Instances are picked around the player every few units of travel, nearest first, and written in MAP
// coordinates (the meshes are moved by -player), so matrices are rare writes and nothing is allocated
// per frame. The material dithers away whatever stands between the camera and the player, like the terrain.
import * as THREE from 'three';
import { applyHorizonBend, bendUniforms, rigidBend } from '../../horizonBend.js?v=9b25b7f';
import { createRng } from '../../core/rng.js?v=9b25b7f';
import * as M from './models.js?v=9b25b7f';
import { planLandmarks, WEAPON } from './layout.js?v=9b25b7f';

const TAU = Math.PI * 2;
const REFRESH = 3;           // units of travel between instance refreshes
const EMBERS = 150;
const EMBER_SPAN = 40;       // embers live in a square this far round the player, wrapping

// ---- Materials: horizon bend, see-through dither, hot-metal glow, flame flicker, bellows puff. ----

function forgeMaterial(shared, kind) {
  const solid = kind === 'solid';
  const material = solid
    ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: 0x1c0d08 })
    : new THREE.MeshBasicMaterial({
      vertexColors: kind === 'flame', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
  applyHorizonBend(material);
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    shader.uniforms.uTime = shared.time;
    shader.uniforms.uViewDir = shared.viewDir;
    shader.uniforms.uHeat = shared.heat;
    shader.uniforms.uPlayer = shared.player;
    const motion = kind === 'ember' ? /* glsl */ `
        vec3 org = vec3(0.0);
        #ifdef USE_INSTANCING
          org = instanceMatrix[3].xyz;
        #endif
        float span = ${(EMBER_SPAN * 2).toFixed(1)};
        float speed = 0.5 + fract(org.x * 3.7) * 0.9;
        vec2 drift = vec2(1.3, 0.6) * uTime * speed + vec2(sin(uTime * 0.9 + org.y * 7.0), cos(uTime * 1.1 + org.z * 5.0)) * 1.6;
        vec2 rel = mod(org.xz + drift - uPlayer + ${EMBER_SPAN.toFixed(1)}, span) - ${EMBER_SPAN.toFixed(1)};
        float rise = mod(org.y + uTime * (1.4 + fract(org.z * 5.0) * 2.2), 16.0);
        vFade = (1.0 - smoothstep(${(EMBER_SPAN * 0.6).toFixed(1)}, ${EMBER_SPAN.toFixed(1)}, length(rel)))
          * smoothstep(0.0, 1.5, rise) * (1.0 - smoothstep(9.0, 16.0, rise))
          * (0.65 + 0.35 * sin(uTime * 9.0 + org.x * 13.0));
        transformed = transformed * (0.6 + fract(org.z * 11.0) * 1.3) + vec3(rel.x - org.x, rise - org.y, rel.y - org.z);` : /* glsl */ `
        vec2 org = vec2(0.0);
        #ifdef USE_INSTANCING
          org = instanceMatrix[3].xz;
        #endif
        float ph = org.x * 0.173 + org.y * 0.211;
        float w = aSway;
        ${kind === 'flame' ? `
        float puff = 1.0 + 0.3 * max(0.0, sin(uTime * 2.2 + ph));
        transformed.y *= puff * (0.85 + 0.25 * sin(uTime * 11.0 + ph * 3.0 + position.x * 4.0));
        transformed.x += sin(uTime * 7.0 + ph + position.y * 2.4) * 0.45 * w;
        transformed.z += cos(uTime * 6.0 + ph * 1.7 + position.y * 2.1) * 0.45 * w;` : `
        transformed.x += sin(uTime * 1.2 + ph + position.y * 0.5) * 0.3 * w;
        transformed.z += cos(uTime * 0.9 + ph * 1.3 + position.y * 0.4) * 0.3 * w;
        transformed.y += aPuff * sin(uTime * 2.2 + ph) * 0.45;
        vGlow = aGlow;`}`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aSway;
attribute float aGlow;
attribute float aPuff;
uniform float uTime;
uniform vec2 uPlayer;
varying float vGlow;
varying float vFade;
varying vec3 vScenery;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {${motion}
        }`)
      .replace('mvPosition = viewMatrix * bendHorizon(modelMatrix * mvPosition);', /* glsl */ `
        vec4 ground = modelMatrix * mvPosition;
        vScenery = ground.xyz;
        mvPosition = viewMatrix * bendHorizon(ground);`);
    let fs = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform vec2 uViewDir;
uniform float uHeat;
varying float vGlow;
varying float vFade;
varying vec3 vScenery;`);
    if (solid) {
      fs = fs.replace('#include <clipping_planes_fragment>', /* glsl */ `#include <clipping_planes_fragment>
        float toward = dot(vScenery.xz, uViewDir);
        if (toward > 2.0 && vScenery.y > 0.6 && vScenery.y < cameraPosition.y - 0.5) {
          float reach = (cameraPosition.y - 0.6) / (cameraPosition.y - vScenery.y);
          vec2 seen = cameraPosition.xz + (vScenery.xz - cameraPosition.xz) * reach;
          vec2 area = vec2(dot(seen, vec2(-uViewDir.y, uViewDir.x)) / 7.0, (dot(seen, uViewDir) - 3.0) / 12.0);
          float hole = (1.0 - smoothstep(0.7, 1.1, length(area))) * smoothstep(2.0, 4.5, toward);
          hole = max(hole, 1.0 - smoothstep(6.0, 12.0, distance(cameraPosition, vScenery)));
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (hole * 0.9 > dither) discard;
        }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vGlow * uHeat * 1.15;');
    } else if (kind === 'ember') {
      fs = fs.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb *= vFade;');
    } else {
      fs = fs.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb *= uHeat;');
    }
    shader.fragmentShader = fs;
  };
  material.customProgramCacheKey = () => `corona-forge-${kind}`;
  material.userData.horizonBent = true;
  return material;
}

// ---- The star's corona: a bright disc with rays, hanging low over the far horizon. ----

function createCorona(game) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uHeat: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHeat;
      varying vec2 vUv;
      void main() {
        float d = length(vUv);
        float a = atan(vUv.y, vUv.x);
        // A white-gold core, an orange halo, and slowly turning rays.
        float core = smoothstep(0.2, 0.0, d);
        float halo = pow(max(0.0, 1.0 - d), 2.2);
        float rays = pow(abs(sin(a * 7.0 + uTime * 0.05)), 14.0) * pow(max(0.0, 1.0 - d), 1.6)
          + pow(abs(sin(a * 13.0 - uTime * 0.08)), 24.0) * pow(max(0.0, 1.0 - d), 2.4) * 0.7;
        vec3 c = vec3(1.0, 0.55, 0.14) * halo * 0.75 + vec3(1.0, 0.82, 0.45) * rays * 0.55 + vec3(1.0, 0.97, 0.8) * core * 1.4;
        gl_FragColor = vec4(c * uHeat, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  game.scene.add(mesh);
  return mesh;
}

// ---- Placement. ----

const tint = new THREE.Color();
const TINTS = [[1, 0.93, 0.85], [0.95, 0.8, 0.7], [0.62, 0.72, 1], [0.8, 0.86, 1.05], [0.5, 0.56, 0.8]];
const CAND = 2600;
const cand = { index: new Uint16Array(CAND), dist: new Float32Array(CAND), order: new Uint16Array(CAND) };
const byDistance = (a, b) => cand.dist[a] - cand.dist[b];

const mat = new THREE.Matrix4();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();

export function createForge(game, kit) {
  const { commit } = kit;
  const shared = {
    time: { value: 0 }, viewDir: { value: new THREE.Vector2(0, 1) }, heat: { value: 1 }, player: { value: new THREE.Vector2() },
  };
  // Swords, axes, anvils, hearths and their flames bend rigidly (each by its base), so the giant leaning blades
  // keep their angle instead of tipping as the player nears. Embers drift away from their instance origin: per vertex.
  const solid = rigidBend(forgeMaterial(shared, 'solid'));
  const flame = rigidBend(forgeMaterial(shared, 'flame'));
  const ember = forgeMaterial(shared, 'ember');

  const make = (geometry, material, capacity) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, tint.setRGB(1, 1, 1));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    return game.addBent(mesh);
  };
  const CAPS = { sword: 44, axe: 24, hammer: 24, anvil: 52, ingot: 52, crucible: 8, hearth: 16 };
  const meshes = {
    sword: make(M.swordGeometry(), solid, CAPS.sword),
    axe: make(M.axeGeometry(), solid, CAPS.axe),
    hammer: make(M.hammerGeometry(), solid, CAPS.hammer),
    anvil: make(M.anvilGeometry(), solid, CAPS.anvil),
    ingot: make(M.ingotGeometry(), solid, CAPS.ingot),
    crucible: make(M.crucibleGeometry(), solid, CAPS.crucible),
    hearth: make(M.hearthGeometry(), solid, CAPS.hearth),
    flame: make(M.flameGeometry(), flame, CAPS.hearth),
  };
  const embers = make(M.emberGeometry(), ember, EMBERS);
  {
    const rng = createRng(0xe3b3);
    const palette = [[1, 0.85, 0.5], [1, 0.55, 0.18], [1, 0.35, 0.1], [1, 0.95, 0.75]];
    for (let i = 0; i < EMBERS; i++) {
      pos.set(rng() * EMBER_SPAN * 2, rng() * 16, rng() * EMBER_SPAN * 2);
      embers.setMatrixAt(i, mat.makeTranslation(pos.x, pos.y, pos.z));
      const c = palette[Math.floor(rng() * palette.length)];
      embers.setColorAt(i, tint.setRGB(c[0], c[1], c[2]));
    }
    embers.instanceMatrix.needsUpdate = true;
    embers.instanceColor.needsUpdate = true;
  }
  const corona = createCorona(game);
  const all = [...Object.values(meshes), embers];

  let map = null;
  let land = null;
  let lastX = 1e9;
  let lastZ = 1e9;
  let lastYaw = 0;
  let time = 0;
  const haze = { base: new THREE.Color(), last: new THREE.Color(), set: false };

  function put(mesh, i, x, y, z, yaw, scale, lean = 0, leanYaw = 0, sy = scale) {
    pos.set(x, y, z);
    qa.setFromAxisAngle(up, yaw);
    if (lean) {
      axis.set(Math.cos(leanYaw), 0, Math.sin(leanYaw));
      qb.setFromAxisAngle(axis, lean);
      qa.premultiply(qb);
    }
    scl.set(scale, sy, scale);
    mesh.setMatrixAt(i, mat.compose(pos, qa, scl));
  }
  const toTint = (mesh, i, tone) => {
    const t = TINTS[Math.min(TINTS.length - 1, Math.floor(tone * TINTS.length))];
    mesh.setColorAt(i, tint.setRGB(t[0], t[1], t[2]));
  };

  function prepare() {
    map = game.map;
    land = planLandmarks(map, game.planet);
    lastX = 1e9;
  }

  /** Fills `cand` with the entries of `list` near the player and in front of the camera; nearest first. */
  function gather(list, px, pz, range, margin, seen) {
    let found = 0;
    const r2 = range * range;
    for (let i = 0; i < list.length && found < CAND; i++) {
      const it = list[i];
      const dx = it.x - px;
      const dz = it.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2 || !seen(it.x, it.z, margin)) continue;
      cand.index[found] = i;
      cand.dist[found] = d2;
      cand.order[found] = found++;
    }
    cand.order.subarray(0, found).sort(byDistance);
    return found;
  }

  function refresh(px, pz) {
    lastX = px;
    lastZ = pz;
    const cam = game.camera.position;
    const cl = Math.hypot(cam.x, cam.z) || 1;
    const fx = -cam.x / cl;
    const fz = -cam.z / cl;
    const seen = (x, z, margin) => {
      const rx = x - px - cam.x;
      const rz = z - pz - cam.z;
      const ahead = rx * fx + rz * fz;
      return ahead > -margin && Math.abs(rz * fx - rx * fz) < (ahead + margin) * 1.5 + margin;
    };
    lastYaw = Math.atan2(cam.x, cam.z);

    // Weapons.
    const counts = { [WEAPON.SWORD]: 0, [WEAPON.AXE]: 0, [WEAPON.HAMMER]: 0 };
    const byKind = [meshes.sword, meshes.axe, meshes.hammer];
    const caps = [CAPS.sword, CAPS.axe, CAPS.hammer];
    let n = gather(land.weapons, px, pz, 92, 12, seen);
    for (let k = 0; k < n; k++) {
      const w = land.weapons[cand.index[cand.order[k]]];
      const i = counts[w.kind];
      if (i >= caps[w.kind]) continue;
      counts[w.kind]++;
      // Shrink into the ground at the edge of the range, so nothing pops.
      const d = Math.sqrt(cand.dist[cand.order[k]]);
      const grow = Math.min(1, Math.max(0.001, (92 - d) / 14));
      put(byKind[w.kind], i, w.x, -(1 - grow) * 14, w.z, w.yaw, w.scale * (0.9 + grow * 0.1), w.lean, w.leanYaw, w.scale * grow);
      toTint(byKind[w.kind], i, w.tone);
    }
    for (let k = 0; k < 3; k++) commit(byKind[k], counts[k]);

    // Anvils and ingot stacks sit on the walls.
    for (const [list, mesh, cap, range, hh] of [[land.anvils, meshes.anvil, CAPS.anvil, 78, 0], [land.ingots, meshes.ingot, CAPS.ingot, 78, 0]]) {
      n = gather(list, px, pz, range, 8, seen);
      let count = 0;
      for (let k = 0; k < n && count < cap; k++) {
        const a = list[cand.index[cand.order[k]]];
        const d = Math.sqrt(cand.dist[cand.order[k]]);
        const grow = Math.min(1, Math.max(0.001, (range - d) / 10));
        put(mesh, count, a.x, a.y + hh, a.z, a.yaw, a.scale, 0, 0, a.scale * grow);
        toTint(mesh, count, a.heat);
        count++;
      }
      commit(mesh, count);
    }

    n = gather(land.crucibles, px, pz, 80, 10, seen);
    let count = 0;
    for (let k = 0; k < n && count < CAPS.crucible; k++) {
      const c = land.crucibles[cand.index[cand.order[k]]];
      put(meshes.crucible, count, c.x, 0, c.z, c.yaw, c.scale);
      tint.setRGB(1, 1, 1);
      meshes.crucible.setColorAt(count, tint);
      count++;
    }
    commit(meshes.crucible, count);

    n = gather(land.braziers, px, pz, 70, 8, seen);
    count = 0;
    for (let k = 0; k < n && count < CAPS.hearth; k++) {
      const h = land.braziers[cand.index[cand.order[k]]];
      put(meshes.hearth, count, h.x, 0, h.z, h.yaw, h.scale);
      put(meshes.flame, count, h.x, 2.4 * h.scale, h.z, h.yaw, h.scale);
      tint.setRGB(1, 1, 1);
      meshes.hearth.setColorAt(count, tint);
      meshes.flame.setColorAt(count, tint);
      count++;
    }
    commit(meshes.hearth, count);
    commit(meshes.flame, count);
  }

  return {
    draw(dt) {
      if (map !== game.map) prepare();
      const { x, z } = game.player;
      time += dt;
      shared.time.value = time;
      shared.player.value.set(x, z);
      // Forge-light: a slow breathing with quicker flutters.
      const flick = 1 + 0.1 * Math.sin(time * 1.3) + 0.07 * Math.sin(time * 5.1 + 1.2) + 0.05 * Math.sin(time * 13.7) * Math.sin(time * 0.7);
      shared.heat.value = flick;
      // The haze gathering at the horizon glows with it. Whoever sets it afresh (a new planet) wins.
      const uHaze = bendUniforms.uHazeColor.value;
      if (!haze.set || !uHaze.equals(haze.last)) {
        haze.base.copy(uHaze);
        haze.set = true;
      }
      uHaze.copy(haze.base).multiplyScalar(0.9 + 0.1 * flick);
      haze.last.copy(uHaze);

      const cam = game.camera.position;
      const flat = Math.hypot(cam.x, cam.z);
      if (flat > 0.01) shared.viewDir.value.set(cam.x / flat, cam.z / flat);
      const yaw = Math.atan2(cam.x, cam.z);
      if (Math.hypot(x - lastX, z - lastZ) > REFRESH || Math.abs(Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw))) > 0.12) refresh(x, z);
      for (const mesh of Object.values(meshes)) mesh.position.set(-x, 0, -z);
      embers.visible = true;
      embers.count = EMBERS;

      // The corona hangs in the sky ahead of the camera, whichever way it turns, above the far horizon.
      corona.visible = true;
      corona.material.uniforms.uTime.value = time;
      corona.material.uniforms.uHeat.value = flick;
      const dist = 330;
      corona.position.set(cam.x - Math.sin(yaw) * dist * 0.97 + Math.cos(yaw) * dist * 0.22, cam.y - dist * 0.06, cam.z - Math.cos(yaw) * dist * 0.97 - Math.sin(yaw) * dist * 0.22);
      corona.quaternion.copy(game.camera.quaternion);
      corona.scale.setScalar(120 + 6 * Math.sin(time * 0.4));
    },
    clear() {
      lastX = 1e9;
      for (const mesh of all) {
        mesh.count = 0;
        mesh.visible = false;
      }
      corona.visible = false;
    },
    land: () => land,
    /** Triangles and draw calls the landmarks cost right now (for tuning). */
    cost: () => all.reduce((sum, m) => (m.visible && m.count ? { tris: sum.tris + m.count * m.geometry.attributes.position.count / 3, calls: sum.calls + 1 } : sum), { tris: 0, calls: corona.visible ? 1 : 0 }),
    stats: () => ({ ...Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, m.count])), land: land && Object.fromEntries(Object.entries(land).map(([k, v]) => [k, v.length])) }),
  };
}
