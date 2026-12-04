// Post-processing: glow, a tilt-shift depth blur around the player, vignette and a hit distortion.
// Everything but the scene itself is drawn at reduced resolution, to stay cheap on phones.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { samples } from './pace.js?v=e6a436d';

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const shader = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
});

/** Copies the picture, keeping only what is brighter than `uThreshold`. */
const bright = () => shader({ uMap: { value: null }, uThreshold: { value: 0 } }, /* glsl */ `
uniform sampler2D uMap;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 color = texture2D(uMap, vUv).rgb;
  float peak = max(color.r, max(color.g, color.b));
  gl_FragColor = vec4(color * smoothstep(uThreshold, uThreshold + 0.35, peak + step(uThreshold, 0.0)), 1.0);
}`);

const blur = () => shader({ uMap: { value: null }, uStep: { value: new THREE.Vector2() } }, /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(uMap, vUv).rgb * 0.227;
  sum += (texture2D(uMap, vUv + uStep * 1.385).rgb + texture2D(uMap, vUv - uStep * 1.385).rgb) * 0.316;
  sum += (texture2D(uMap, vUv + uStep * 3.231).rgb + texture2D(uMap, vUv - uStep * 3.231).rgb) * 0.070;
  gl_FragColor = vec4(sum, 1.0);
}`);

const composite = () => shader({
  uScene: { value: null }, uSoft: { value: null }, uGlow: { value: null },
  uFocus: { value: 0.4 }, uBlur: { value: 0 }, uBloom: { value: 0 }, uHurt: { value: 0 },
}, /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uSoft;
uniform sampler2D uGlow;
uniform float uFocus;
uniform float uBlur;
uniform float uBloom;
uniform float uHurt;
varying vec2 vUv;
void main() {
  vec2 centred = vUv - 0.5;
  // A hit splits the colour channels outward for a moment.
  vec2 split = centred * uHurt * 0.025;
  vec3 color = vec3(
    texture2D(uScene, vUv - split).r,
    texture2D(uScene, vUv).g,
    texture2D(uScene, vUv + split).b
  );
  // Sharp band around the player; the far field and the very front soften.
  float far = smoothstep(uFocus + 0.16, uFocus + 0.5, vUv.y);
  float near = smoothstep(uFocus - 0.2, uFocus - 0.45, vUv.y) * 0.7;
  float amount = clamp((far + near) * uBlur, 0.0, 1.0);
  color = mix(color, texture2D(uSoft, vUv).rgb, amount);
  color += texture2D(uGlow, vUv).rgb * uBloom;
  float edge = dot(centred, centred);
  color *= 1.0 - edge * 0.55;
  color = mix(color, vec3(0.5, 0.01, 0.04), clamp(uHurt * edge * 1.6, 0.0, 0.8));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`);

export function createPost(game) {
  const { renderer, scene, camera } = game;
  const options = { type: THREE.HalfFloatType, depthBuffer: false };
  const full = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: samples() });
  const target = () => new THREE.WebGLRenderTarget(1, 1, options);
  const soft = [target(), target()]; // half size
  const glow = [target(), target()]; // quarter size
  const materials = { bright: bright(), blur: blur(), composite: composite() };
  const quad = new FullScreenQuad();
  const size = new THREE.Vector2();
  const focus = new THREE.Vector3();
  let width = 0;
  let height = 0;
  let hurt = 0;
  let flare = 0; // big explosions briefly push the glow up
  let lastHealth = null;

  game.events.on('flare', (amount) => { flare = Math.min(1.2, flare + amount); });
  game.events.on('run:reset', () => {
    hurt = 0;
    flare = 0;
    lastHealth = null;
  });

  function draw(material, into) {
    quad.material = material;
    renderer.setRenderTarget(into);
    quad.render(renderer);
  }

  function resize() {
    renderer.getDrawingBufferSize(size);
    if (size.x === width && size.y === height) return;
    width = size.x;
    height = size.y;
    full.setSize(width, height);
    for (const t of soft) t.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
    for (const t of glow) t.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
  }

  /** Filters `source` into `pair[0]` and blurs it, `passes` times over. */
  function soften(source, pair, threshold, passes) {
    materials.bright.uniforms.uMap.value = source;
    materials.bright.uniforms.uThreshold.value = threshold;
    draw(materials.bright, pair[0]);
    const { uMap, uStep } = materials.blur.uniforms;
    for (let i = 0; i < passes; i++) {
      uMap.value = pair[0].texture;
      uStep.value.set((1 + i) / pair[0].width, 0);
      draw(materials.blur, pair[1]);
      uMap.value = pair[1].texture;
      uStep.value.set(0, (1 + i) / pair[0].height);
      draw(materials.blur, pair[0]);
    }
  }

  return {
    render(dt) {
      const settings = game.fx;
      if (!settings.post) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      resize();
      const health = game.player.hp + (game.player.barrier || 0);
      if (lastHealth !== null && health < lastHealth - 0.5) hurt = 1;
      lastHealth = health;
      hurt = Math.max(0, hurt - dt * 3.5);
      flare = Math.max(0, flare - dt * 4);

      renderer.setRenderTarget(full);
      renderer.render(scene, camera);
      soften(full.texture, soft, 0, 1);
      soften(full.texture, glow, 0.9, 3);

      const u = materials.composite.uniforms;
      u.uScene.value = full.texture;
      u.uSoft.value = soft[0].texture;
      u.uGlow.value = glow[0].texture;
      u.uFocus.value = (focus.set(0, 1.2, 0).project(camera).y + 1) / 2;
      u.uBlur.value = settings.blur;
      u.uBloom.value = settings.bloom * (1 + flare);
      u.uHurt.value = hurt;
      draw(materials.composite, null);
    },
  };
}
