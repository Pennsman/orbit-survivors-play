// Shadok's motes: a blob of living shadow for every point of health he is missing, circling him, with a violet
// pulse inside now and then. One draw call of flat squares; the graphics chip moves them, so they cost next to nothing.
import * as THREE from 'three';

const MOST = 240;

const vertex = /* glsl */ `
  attribute vec4 seed;
  attribute float index;
  uniform float uTime, uCount;
  varying vec2 vAt;
  varying float vPulse, vSeed;
  void main() {
    float grown = clamp(uCount - index, 0.0, 1.0);
    grown *= grown * (3.0 - 2.0 * grown);
    // Three loose shells, turning both ways, each mote bobbing on its own.
    float way = seed.w < 0.4 ? -1.0 : 1.0;
    float turn = seed.x * 6.2832 + uTime * way * (0.35 + seed.y * 0.55);
    float reach = 1.25 + seed.z * 2.1 + sin(uTime * 0.9 + seed.x * 40.0) * 0.16;
    float high = 0.35 + seed.y * 2.9 + sin(uTime * (0.8 + seed.z) + seed.w * 30.0) * 0.28;
    vec3 at = vec3(cos(turn) * reach, high, sin(turn) * reach);
    at = mix(vec3(0.0, 1.5, 0.0), at, grown); // torn out of his body, and drawn back in as he heals
    float size = (0.1 + seed.w * 0.14) * grown;
    vAt = position.xy;
    vSeed = seed.x * 50.0;
    vPulse = pow(max(0.0, sin(uTime * (0.7 + seed.z * 0.6) + seed.y * 60.0)), 14.0);
    vec4 view = modelViewMatrix * vec4(at, 1.0);
    view.xy += position.xy * size * (1.35 + vPulse * 0.25);
    gl_Position = projectionMatrix * view;
  }`;

const fragment = /* glsl */ `
  uniform float uTime, uFade;
  varying vec2 vAt;
  varying float vPulse, vSeed;
  void main() {
    float a = atan(vAt.y, vAt.x), d = length(vAt);
    float edge = 0.72 + sin(a * 2.0 + uTime * 2.3 + vSeed) * 0.07 + sin(a * 3.0 - uTime * 1.7 + vSeed) * 0.045;
    float body = 1.0 - smoothstep(edge - 0.1, edge + 0.06, d);
    float rim = smoothstep(edge - 0.34, edge - 0.04, d) * 0.3;
    float core = (1.0 - smoothstep(0.0, 0.5, d)) * vPulse;
    vec3 colour = vec3(0.012, 0.006, 0.03) + vec3(0.34, 0.1, 0.75) * rim + vec3(0.8, 0.25, 1.0) * core * 1.5;
    gl_FragColor = vec4(colour, body * 0.94 * uFade);
    if (gl_FragColor.a < 0.01) discard;
    #include <colorspace_fragment>
  }`;

export function createMotes() {
  const geometry = new THREE.InstancedBufferGeometry();
  const square = new THREE.PlaneGeometry(2, 2);
  geometry.index = square.index;
  geometry.setAttribute('position', square.attributes.position);
  const seeds = new Float32Array(MOST * 4), order = new Float32Array(MOST);
  for (let i = 0; i < MOST; i++) {
    order[i] = i;
    // Spread evenly, so that a few motes already surround him.
    [0.618034, 0.754878, 0.56984, 0.438579].forEach((step, k) => { seeds[i * 4 + k] = (0.37 + i * step) % 1; });
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('index', new THREE.InstancedBufferAttribute(order, 1));
  geometry.instanceCount = 0;
  const uniforms = { uTime: { value: 0 }, uCount: { value: 0 }, uFade: { value: 1 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  let count = 0;

  return {
    mesh,
    /** `missing`: points of health lost, one mote each. `fade` 0..1 hides them. */
    update(dt, missing, fade = 1) {
      const wanted = Math.min(MOST, Math.max(0, Math.ceil(missing)));
      count += (wanted - count) * (1 - Math.exp(-5 * dt));
      if (Math.abs(wanted - count) < 0.02) count = wanted;
      uniforms.uTime.value += dt;
      uniforms.uCount.value = count;
      uniforms.uFade.value = fade;
      geometry.instanceCount = Math.ceil(count);
      mesh.visible = count > 0 && fade > 0.01;
    },
    clear() { count = 0; mesh.visible = false; },
  };
}
