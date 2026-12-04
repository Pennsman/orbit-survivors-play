// The look of Dune Sea's dust storm: a full-screen veil that thickens with the distance from the player (so far
// terrain, enemies, structures and the sky all sink into the dust), and a layer of streaks blowing across the
// scene. Two draw calls in all, no lights, no textures, nothing allocated per frame.
import * as THREE from 'three';
import { stormAt, hazeRange } from './storm.js?v=e2234b1';

const STREAKS = 360;     // blowing dust streaks (one instanced draw call)
const BOX = 46;          // the streaks live in a square of this size round the player
const PLANE = 0.6;       // height the veil measures ground distance at, about chest height

const veilVertex = /* glsl */ `
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
varying vec3 vRay;
varying vec2 vUv;
void main() {
  vec4 far = uProjInv * vec4(position.xy, 1.0, 1.0);
  vRay = (uCamWorld * vec4(far.xyz / far.w, 0.0)).xyz;
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const veilFragment = /* glsl */ `
uniform float uI;          // storm intensity 0..1
uniform vec4 uRange;       // clear inside x, blind beyond y, at most z, a veil of w over everything
uniform vec2 uDrift;       // how far the wind has carried the dust
uniform vec2 uOrigin;      // the player's map position, so the billows stay put in the world
uniform vec2 uWindScreen;  // the wind as it runs across the screen
uniform float uScroll;     // streaks scroll along the wind
uniform float uAspect;
uniform float uPlane;
uniform float uTick;
uniform vec3 uDust;
uniform vec3 uDeep;
uniform vec3 uLight;
varying vec3 vRay;
varying vec2 vUv;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec3 ray = normalize(vRay);
  // Ground distance from the player, along this pixel's ray (the sky is infinitely far).
  float r = 1000.0;
  vec2 g = vec2(0.0);
  if (ray.y < -0.001) {
    float t = (cameraPosition.y - uPlane) / -ray.y;
    g = cameraPosition.xz + ray.xz * t;
    r = length(g);
  }
  // Billows of thicker and thinner dust drift downwind, so the edge of sight breathes.
  vec2 world = g + uOrigin - uDrift * 0.8;
  float cloud = vnoise(world * 0.05) * 0.6 + vnoise(world * 0.13 - uDrift * 0.5) * 0.4;
  float reach = r * (1.0 + (0.04 + 0.1 * uI) * (cloud * 2.0 - 1.0));
  float haze = smoothstep(uRange.x, uRange.y, reach) * uRange.z;
  haze = max(haze, uRange.w);

  float streaks = 0.0;
  if (uI > 0.04) {
    vec2 p = vUv * vec2(uAspect, 1.0);
    vec2 q = vec2(dot(p, uWindScreen), dot(p, vec2(-uWindScreen.y, uWindScreen.x)));
    float a = smoothstep(0.72, 0.96, vnoise(vec2(q.x * 2.2 - uScroll, q.y * 38.0)));
    float b = smoothstep(0.8, 0.97, vnoise(vec2(q.x * 3.4 - uScroll * 1.7, q.y * 85.0 + 7.0)));
    streaks = (a * 0.65 + b * 0.45) * uI * (0.35 + 0.65 * cloud);
  }

  vec3 color = mix(uDust, uDeep, smoothstep(0.2, 1.0, uI));
  color = mix(color, uLight, clamp(streaks, 0.0, 0.8));
  // Fine grit.
  float grain = hash21(gl_FragCoord.xy + uTick) - 0.5;
  color += grain * (0.03 + 0.07 * uI);
  float alpha = clamp(haze + streaks * 0.3, 0.0, 0.97);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

const streakVertex = /* glsl */ `
attribute vec2 aCorner;   // x: 0 head, 1 tail; y: -1 or +1 across the streak
attribute vec4 aSeed;     // where it starts in the box, and its rank for how stormy it must be to show
uniform vec2 uDrift;
uniform vec2 uOrigin;
uniform vec2 uWind;
uniform float uI;
uniform float uSpeed;
uniform float uBox;
uniform float uAspect;
uniform float uThick;
varying float vAlpha;
void main() {
  float live = smoothstep(0.0, 0.07, uI * 1.04 + 0.03 - aSeed.w);
  float k = 0.75 + 0.5 * fract(aSeed.w * 13.7);
  vec2 w = aSeed.xz * uBox + uDrift * k - uOrigin;
  w = w - uBox * floor(w / uBox) - uBox * 0.5;
  float y = 0.4 + pow(aSeed.y, 1.6) * 11.0;
  vec3 head = vec3(w.x, y, w.y);
  vec3 tail = head - vec3(uWind.x, 0.0, uWind.y) * (1.4 + uSpeed * 0.14) * k;
  float edge = max(abs(w.x), abs(w.y)) / (uBox * 0.5);
  vAlpha = live * (1.0 - smoothstep(0.62, 1.0, edge)) * (1.0 - 0.75 * aCorner.x);
  vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.0);
  vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  vAlpha *= smoothstep(2.0, 8.0, min(ch.w, ct.w));
  vec2 dir = ct.xy / ct.w - ch.xy / ch.w;
  dir.x *= uAspect;
  float len = length(dir);
  dir = len > 1e-5 ? dir / len : vec2(1.0, 0.0);
  vec2 side = vec2(-dir.y / uAspect, dir.x);
  vec4 c = mix(ch, ct, aCorner.x);
  c.xy += side * aCorner.y * uThick * c.w;
  gl_Position = c;
}`;

const streakFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uI;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(uColor, vAlpha * (0.28 + 0.3 * uI));
  #include <colorspace_fragment>
}`;

/** Makes the dust storm's picture. `draw(time, dt)` follows the storm clock; `clear()` hides it all. */
export function createDust(game) {
  const { camera, renderer, scene } = game;
  const uniforms = {
    uProjInv: { value: camera.projectionMatrixInverse },
    uCamWorld: { value: camera.matrixWorld },
    uI: { value: 0 },
    uRange: { value: new THREE.Vector4() },
    uDrift: { value: new THREE.Vector2() },
    uOrigin: { value: new THREE.Vector2() },
    uWindScreen: { value: new THREE.Vector2(1, 0) },
    uScroll: { value: 0 },
    uAspect: { value: 1 },
    uPlane: { value: PLANE },
    uTick: { value: 0 },
    uDust: { value: new THREE.Color(0xdcae6c) },
    uDeep: { value: new THREE.Color(0xb98040) },
    uLight: { value: new THREE.Color(0xf6dca0) },
  };
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms, vertexShader: veilVertex, fragmentShader: veilFragment,
      transparent: true, depthTest: false, depthWrite: false,
    }),
  );
  veil.frustumCulled = false;
  veil.renderOrder = 100; // after everything, so the dust lies over the whole picture
  veil.visible = false;

  // Streaks: one quad each, stretched along the wind and always facing the screen.
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  geometry.setAttribute('aCorner', new THREE.Float32BufferAttribute([0, -1, 0, 1, 1, -1, 1, 1], 2));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const seeds = new Float32Array(STREAKS * 4);
  for (let i = 0; i < STREAKS; i++) {
    // Evenly spread ranks, scrambled positions (a golden-ratio walk).
    seeds.set([(i * 0.7548776662) % 1, (i * 0.5698402909) % 1, (i * 0.3247179572 + 0.37) % 1, (i + 0.5) / STREAKS], i * 4);
  }
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = STREAKS;
  const streakUniforms = {
    uDrift: uniforms.uDrift, uOrigin: uniforms.uOrigin, uI: uniforms.uI, uAspect: uniforms.uAspect,
    uWind: { value: new THREE.Vector2(1, 0) }, uSpeed: { value: 10 }, uBox: { value: BOX },
    uThick: { value: 0.003 }, uColor: { value: new THREE.Color(0xf0d49a) },
  };
  const streaks = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: streakUniforms, vertexShader: streakVertex, fragmentShader: streakFragment,
      transparent: true, depthWrite: false,
    }),
  );
  streaks.frustumCulled = false;
  streaks.renderOrder = 90;
  streaks.visible = false;
  scene.add(streaks, veil);

  const weather = {};
  const range = {};
  const m = camera.matrixWorld.elements;
  let driftX = 0;
  let driftZ = 0;
  let scroll = 0;
  let tick = 0;

  return {
    /** The storm now, as the same numbers the rules use. */
    weather,
    draw(time, dt) {
      stormAt(time, undefined, weather);
      hazeRange(weather.intensity, range);
      const { player } = game;
      const { windX, windZ, speed, intensity } = weather;
      if (dt > 0) {
        driftX += windX * speed * dt;
        driftZ += windZ * speed * dt;
        scroll += speed * dt * 0.05;
        tick = (tick + 7.31) % 311;
      }
      uniforms.uI.value = intensity;
      uniforms.uRange.value.set(range.near, range.far, range.alpha, range.veil);
      uniforms.uDrift.value.set(driftX, driftZ);
      uniforms.uOrigin.value.set(player.x, player.z);
      uniforms.uScroll.value = scroll;
      uniforms.uTick.value = tick;
      uniforms.uAspect.value = camera.aspect;
      // The wind seen from the camera: along its right (x) and up (y) axes.
      let sx = windX * m[0] + windZ * m[2];
      let sy = windX * m[4] + windZ * m[6];
      const length = Math.hypot(sx, sy);
      if (length < 0.05) { sx = 1; sy = 0; } else { sx /= length; sy /= length; }
      uniforms.uWindScreen.value.set(sx, sy);
      streakUniforms.uWind.value.set(windX, windZ);
      streakUniforms.uSpeed.value = speed;
      streakUniforms.uThick.value = 2 / Math.max(1, renderer.domElement.height);
      veil.visible = streaks.visible = true;
    },
    clear() {
      veil.visible = streaks.visible = false;
      driftX = driftZ = scroll = 0;
    },
  };
}
