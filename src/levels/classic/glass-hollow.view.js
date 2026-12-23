// Glass Hollow: a cathedral of ice. Towering crystal spires on the cliffs, geodes along the foot of every wall,
// frozen machines trapped in ice, aurora curtains across the sky, snow and diamond dust, frost fog
// rising from the crevasses, cracked ice with light beneath. Everything is instanced, placed from the map and the
// planet seed, drawn near the player and bent by the horizon like the rest. 8 draw calls, about 12k triangles.
import * as THREE from 'three';
import { TILE, tileAt } from '../../core/map.js?v=6c0fac6';
import { themeFor } from '../../world/theme.js?v=6c0fac6';
import { createTerrainBuilder } from '../../world/terrainGeometry.js?v=6c0fac6';
import { createScatter, openward, standHeight, heightRules, smooth, behindCamera } from './scatter.js?v=6c0fac6';
import { rigidBend, standingProp } from '../../horizonBend.js?v=6c0fac6';
import { solidify } from '../../world/solids.js?v=6c0fac6';
import { bentWithWorld, skyRing, softDisc, writeYaw, writeColor, flagUpdate } from './glassIronKit.js?v=6c0fac6';
import { spireGeometry, geodeGeometry, iceBlockGeometry, relicGeometry } from './glassProps.js?v=6c0fac6';
import { glassColossus } from './bosses.js?v=6c0fac6';

const { GROUND, MOUNTAIN, RAVINE, RIVER, WALL } = TILE;
const SPIRES = 110;
const GEODES = 50;
const RELICS = 14;
const FOG = 50;
const FLAKES = 230;
const DRAW_RADIUS = 82;

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const srgb = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linear = (h) => hex(h).map(srgb);
const TEAL = linear(0xa8ffff);
const VIOLET = linear(0xe0b8ff);
const WHITE = [1, 1, 1];
const FOG_TEAL = linear(0xc8fbff);
const FOG_VIOLET = linear(0xe2d2ff);

const SKY = /* glsl */ `
  // Aurora curtains: a lower edge that sways, rays that run upwards, teal into violet into pink.
  float base = -0.16 + 0.05 * sin(az * 2.0 + uTime * 0.07) + 0.03 * sin(az * 5.0 - uTime * 0.11);
  float tall = 0.34 + 0.14 * noise1(az * 3.0 + uTime * 0.05);
  float u = (el - base) / tall;
  float body = smoothstep(-0.04, 0.07, u) * pow(max(0.0, 1.0 - u), 1.5);
  float rays = 0.4 + 0.6 * noise1(az * 55.0 + uTime * 0.35 + sin(az * 7.0 + uTime * 0.2) * 3.0);
  rays *= 0.55 + 0.45 * noise1(az * 15.0 - uTime * 0.2);
  float shine = body * rays;
  vec3 teal = vec3(0.1, 0.95, 0.8);
  vec3 violet = vec3(0.6, 0.3, 1.0);
  vec3 rose = vec3(1.0, 0.42, 0.85);
  vec3 aurora = mix(teal, violet, smoothstep(0.1, 0.9, u + 0.25 * sin(az * 2.0 + uTime * 0.1)));
  aurora = mix(aurora, rose, smoothstep(0.65, 1.0, u) * 0.55);
  // A second, thinner curtain far above sways the other way.
  float u2 = (el - base - 0.28) / 0.22;
  float body2 = smoothstep(0.0, 0.2, u2) * pow(max(0.0, 1.0 - u2), 2.0) * (0.3 + 0.7 * noise1(az * 40.0 - uTime * 0.3));
  vec3 light = aurora * shine * 1.25 + vec3(0.45, 0.85, 1.0) * body2 * 0.5;
  sky = vec4(light, 0.0);
`;

/** Cracked ice with light beneath: pale plates, glowing fault lines, frost ferns and snow drifts. */
function paintGround(scatter, tone, { disc, crack, size }) {
  // Snow drifts, soft and pale.
  scatter(26, 60, (ctx, s) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
    gradient.addColorStop(0, tone(0.2, 0.34));
    gradient.addColorStop(1, tone(0.2, 0));
    disc(ctx, s, gradient);
  });
  // Faceted plates of ice.
  scatter(90, 30, (ctx, s, r) => {
    ctx.rotate(r() * Math.PI);
    ctx.beginPath();
    const sides = 5 + Math.floor(r() * 3);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const k = 0.75 + r() * 0.3;
      ctx.lineTo(Math.cos(a) * s * k, Math.sin(a) * s * k);
    }
    ctx.closePath();
    ctx.fillStyle = tone(r() * 0.12 - 0.03, 0.3);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tone(0.26, 0.5);
    ctx.stroke();
  });
  // Deep faults: a broad cold glow, a bright core.
  scatter(16, 85, (ctx, s, r) => crack(ctx, s, r, [[9, 'rgba(120, 235, 255, 0.10)'], [3.5, 'rgba(150, 240, 255, 0.30)'], [1.2, 'rgba(235, 255, 255, 0.85)']]));
  // Frost ferns: a stem with paired side branches.
  scatter(34, 34, (ctx, s, r) => {
    ctx.rotate(r() * Math.PI * 2);
    ctx.strokeStyle = 'rgba(225, 250, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    for (let i = 1; i < 6; i++) {
      const x = (i / 6) * s;
      const len = s * 0.3 * (1 - i / 7);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + len * 0.6, -len);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + len * 0.6, len);
    }
    ctx.stroke();
  });
  // A scatter of glitter.
  scatter(150, 4, (ctx, s, r) => disc(ctx, s * 0.5, r() < 0.5 ? 'rgba(255,255,255,0.85)' : 'rgba(190,150,255,0.8)'));
  void size;
}

/** Rivers of blue-black ice: pale veins, trapped bubbles, long glassy streaks. */
function paintLiquid(scatter, css, river, { disc, crack }) {
  scatter(14, 90, (ctx, s) => {
    ctx.rotate(-0.5);
    const gradient = ctx.createLinearGradient(-s, 0, s, 0);
    gradient.addColorStop(0, css(0x2a6ec8, 0));
    gradient.addColorStop(0.5, css(0x2a6ec8, 0.4));
    gradient.addColorStop(1, css(0x2a6ec8, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(-s, -s * 0.16, s * 2, s * 0.32);
  });
  scatter(30, 80, (ctx, s, r) => crack(ctx, s, r, [[6, css(river.bank, 0.5)], [1.6, css(river.rim, 0.95)]]));
  scatter(20, 28, (ctx, s) => {
    disc(ctx, s, css(0xffffff, 0.16));
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = css(0xffffff, 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.stroke();
  });
  scatter(50, 3.5, (ctx, s) => disc(ctx, s, css(0xffffff, 0.85)));
}

function create(game, kit) {
  const { instanced } = kit;
  const glint = { time: { value: 0 }, origin: { value: new THREE.Vector2() } };

  // Crystals, relics and ice bend rigidly (by their base) so they never lean or warp; the fog discs follow the ground.
  // Crystals keep their full height near the player and dither away where they would hide the fight, like the walls.
  const crystal = (emissive) => standingProp(bentWithWorld(new THREE.MeshLambertMaterial({
    vertexColors: true, flatShading: true, emissive, emissiveIntensity: 1,
  }), 'glass-crystal', (shader) => {
    shader.uniforms.uGlintTime = glint.time;
    shader.uniforms.uGlintOrigin = glint.origin;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlintTime;\nuniform vec2 uGlintOrigin;')
      .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
        vec3 gn = normalize(cross(dFdx(vWorldProp), dFdy(vWorldProp)));
        float face = fract(sin(dot(floor(gn * 7.0 + 0.5), vec3(12.9898, 78.233, 45.164))) * 43758.5453);
        vec2 mp = vWorldProp.xz + uGlintOrigin;
        // Each facet twinkles on its own beat; now and then a bright band sweeps across the whole range.
        float beat = sin(dot(mp, vec2(0.05, 0.037)) * 6.2831 - uGlintTime * 0.6 + face * 6.2831);
        float band = mod(dot(mp, vec2(0.7071, 0.7071)) - uGlintTime * 15.0, 190.0) - 95.0;
        float sweep = exp(-band * band / 110.0) * step(0.35, face);
        float shine = smoothstep(0.94, 1.0, beat) * 0.8 + sweep * 0.85;
        gl_FragColor.rgb += vec3(0.8, 0.95, 1.0) * shine * (0.5 + 0.5 * gn.y + 0.3);`);
  }));

  const spires = instanced(spireGeometry(), crystal(0x2a1c6a), SPIRES);
  const geodes = instanced(geodeGeometry(), crystal(0x24307a), GEODES);
  const relics = instanced(relicGeometry(), rigidBend(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1a1048 })), RELICS);
  const ice = instanced(iceBlockGeometry(), rigidBend(new THREE.MeshLambertMaterial({
    flatShading: true, vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, emissive: 0x3a78b8,
  })), RELICS);
  for (const mesh of [spires, geodes, ice]) solidify(mesh);
  const fog = instanced(softDisc(12, 3, 0.8), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }), FOG);
  const flakes = instanced(new THREE.OctahedronGeometry(1, 0), kit.additive(1), FLAKES);
  spires.renderOrder = 1;
  const sky = skyRing(game, { uTime: { value: 0 } }, SKY);

  // Snow and dust: fixed random boxes that wrap round the player.
  const flake = {
    x: new Float32Array(FLAKES), y: new Float32Array(FLAKES), z: new Float32Array(FLAKES),
    phase: new Float32Array(FLAKES), size: new Float32Array(FLAKES), dust: new Uint8Array(FLAKES),
  };
  for (let i = 0; i < FLAKES; i++) {
    const h = (n) => { const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    flake.x[i] = h(1) * 84;
    flake.y[i] = h(2) * 14;
    flake.z[i] = h(3) * 84;
    flake.phase[i] = h(4) * 6.283;
    flake.dust[i] = h(5) < 0.4 ? 1 : 0;
    flake.size[i] = flake.dust[i] ? 0.12 + h(6) * 0.1 : 0.06 + h(6) * 0.06;
  }

  let map = null;
  let scatter = null;
  let mist = null;
  let rules = null;
  let clock = 0;
  const open = { x: 0, z: 0 };
  let nSpire = 0;
  let nGeode = 0;
  let nRelic = 0;
  let nFog = 0;
  let px = 0;
  let pz = 0;
  let camX = 0;
  let camZ = 0;

  const wrap = (v, span) => ((v % span) + span) % span;

  const place = {
    spire(s, y, height) {
      if (height < 1.2) return;
      const width = (1.3 + height * 0.17) * (0.85 + s.c * 0.3);
      const i = nSpire++;
      writeYaw(spires.instanceMatrix.array, i, s.x - px, y - 0.15, s.z - pz, s.c * 6.283, width, height, width);
      const pick = s.a * 7 % 1;
      const to = pick < 0.5 ? TEAL : VIOLET;
      const mix = 0.25 + 0.5 * ((s.a * 13) % 1);
      writeColor(spires.instanceColor.array, i, 1 + (to[0] - 1) * mix, 1 + (to[1] - 1) * mix, 1 + (to[2] - 1) * mix);
    },
    glow(s) {
      // Light from the depths: a cold bright disc on the floor of a crevasse.
      const i = nFog++;
      const size = 7 + s.b * 4;
      writeYaw(fog.instanceMatrix.array, i, s.x - px, -3.4, s.z - pz, 0, size, 1, size);
      writeColor(fog.instanceColor.array, i, 0.35, 1, 1);
    },
    geode(s) {
      const i = nGeode++;
      const size = 1.3 + s.b * 1.3;
      writeYaw(geodes.instanceMatrix.array, i, s.x - px, 0, s.z - pz, s.c * 6.283, size, size * (0.9 + s.a * 0.5), size);
      const to = s.c < 0.5 ? TEAL : VIOLET;
      writeColor(geodes.instanceColor.array, i, to[0], to[1], to[2]);
    },
    relic(s, dx, dz) {
      const i = nRelic++;
      // Leans out of the cliff it is embedded in.
      const yaw = Math.atan2(dx, dz) + (s.c - 0.5) * 1.2;
      writeYaw(relics.instanceMatrix.array, i, s.x - px, 0, s.z - pz, yaw, 0.9, 0.9, 0.9);
      writeYaw(ice.instanceMatrix.array, i, s.x - px, 0, s.z - pz, yaw, 1, 1, 1);
      writeColor(relics.instanceColor.array, i, 1, 1, 1);
      writeColor(ice.instanceColor.array, i, 0.75, 0.95, 1);
    },
  };

  function visit(s) {
    if (behindCamera(s.x - px, s.z - pz, camX, camZ)) return;
    const tile = s.tile;
    if (tile === WALL || tile === MOUNTAIN) {
      if (nSpire >= SPIRES || s.a >= (tile === WALL ? 0.85 : 0.3)) return;
      const y = standHeight(tile, s.x, s.z, rules.walls, rules.mountains);
      place.spire(s, y, tile === WALL ? 4.5 + s.b * 7 : 3 + s.b * 5.5);
    } else if (tile === RAVINE) {
      // Pillars of ice rising out of the dark, and a cold light on the floor.
      if (s.a < 0.3 && nSpire < SPIRES) {
        place.spire(s, -9.8, 10.5 + s.b * 6);
      } else if (s.a > 0.88 && nFog < FOG) place.glow(s);
    } else if (tile === RIVER) {
      if (s.a < 0.14 && nSpire < SPIRES) place.spire(s, -1.2, 1.6 + s.b * 2.4);
    } else if (tile === GROUND) {
      const free = openward(map, s.x, s.z, 3.4, open);
      const edge = free < 8;
      const rim = edge && free > 2 && open.z > 0.25 && tileAt(map, s.x - open.x * 3.6, s.z - open.z * 3.6) !== MOUNTAIN;
      if (rim && s.a > 0.9 && nRelic < RELICS) {
        // Seen from the front, so it stands out of the cliff.
        place.relic(s, open.x, open.z);
      } else if (nGeode < GEODES && s.b < (edge ? 0.34 : 0.05)) {
        place.geode(s);
      }
    }
  }

  function visitFog(s) {
    if (nFog >= FOG) return;
    const pit = s.tile === RAVINE || s.tile === RIVER;
    if (s.a > (pit ? 0.92 : 0.34)) return;
    const d = Math.hypot(s.x - px, s.z - pz);
    const near = smooth((d - 12) / 18);
    if (near < 0.05) return;
    const drift = clock * 0.35 + s.c * 40;
    const x = s.x - px + Math.sin(drift * 0.4) * 4;
    const z = s.z - pz + Math.cos(drift * 0.33) * 4;
    const size = (11 + s.b * 14) * (1 + 0.07 * Math.sin(clock * 0.3 + s.c * 9)) * near;
    const i = nFog++;
    writeYaw(fog.instanceMatrix.array, i, x, pit ? 0.5 + s.b * 0.8 : 0.35 + s.b * 0.9, z, s.c * 6.283, size, 1, size);
    const to = s.c < 0.5 ? FOG_TEAL : FOG_VIOLET;
    writeColor(fog.instanceColor.array, i, to[0], to[1], to[2]);
  }

  function snow(player) {
    const te = flakes.instanceMatrix.array;
    const tc = flakes.instanceColor.array;
    for (let i = 0; i < FLAKES; i++) {
      const dust = flake.dust[i] === 1;
      const ph = flake.phase[i];
      const fall = dust ? 0.18 : 1.1 + (ph % 1) * 0.5;
      const x = wrap(flake.x[i] + clock * (dust ? 0.5 : 1.6) - player.x, 84) - 42 + Math.sin(clock * 0.8 + ph) * 0.9;
      const z = wrap(flake.z[i] - clock * (dust ? 0.2 : 0.5) - player.z, 84) - 54;
      const y = dust ? 0.8 + flake.y[i] * 0.6 + Math.sin(clock * 0.6 + ph) * 0.6 : 14 - wrap(flake.y[i] * 1.2 + clock * fall, 14);
      const s = flake.size[i];
      writeYaw(te, i, x, y, z, clock * 0.8 + ph, s, s * 1.3, s);
      if (dust) {
        const tw = 0.1 + 0.9 * Math.max(0, Math.sin(clock * (1.4 + (ph % 1)) + ph * 3)) ** 5;
        const mix = (ph * 7) % 1;
        writeColor(tc, i, (0.55 + 0.45 * mix) * tw, (0.85 - 0.3 * mix) * tw, tw);
      } else {
        writeColor(tc, i, 0.4, 0.5, 0.58);
      }
    }
  }

  return {
    clear() {
      sky.visible = false;
      for (const mesh of [spires, geodes, relics, ice, fog, flakes]) mesh.count = 0;
    },
    draw(sim, dt) {
      if (map !== game.map) {
        map = game.map;
        const planet = game.planet;
        const theme = themeFor(planet);
        scatter = createScatter(map, planet.seed, 5);
        mist = createScatter(map, planet.seed + 5000, 24, []);
        rules = heightRules(map, planet, theme, createTerrainBuilder(map, planet, theme));
      }
      clock += dt;
      const { player } = game;
      px = player.x;
      pz = player.z;
      camX = game.camera.position.x;
      camZ = game.camera.position.z;
      glint.time.value = clock;
      glint.origin.value.set(px, pz);

      nSpire = nGeode = nRelic = nFog = 0;
      scatter.each(px, pz, DRAW_RADIUS, visit);
      mist.each(px, pz, 90, visitFog);
      flagUpdate(spires, nSpire);
      flagUpdate(geodes, nGeode);
      flagUpdate(relics, nRelic);
      flagUpdate(ice, nRelic);
      flagUpdate(fog, nFog);
      snow(player);
      flagUpdate(flakes, FLAKES);

      sky.visible = true;
      sky.position.copy(game.camera.position);
      sky.material.uniforms.uTime.value = clock;
    },
  };
}

export default { boss: { geometry: glassColossus, size: 2.7, crown: false, eyes: false }, create, paintGround, paintLiquid };
