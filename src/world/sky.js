// Space backdrop and lights. Stars follow the camera and are deliberately not bent.
import * as THREE from 'three';
import { createRng } from '../core/rng.js?v=f47e5cd';
import { bendUniforms } from '../horizonBend.js?v=f47e5cd';

const STAR_DISTANCE = 380;

function createStars(count, size, rng) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // Uniform on the whole sphere: space is also visible below the curved horizon.
    const y = rng() * 2 - 1;
    const angle = rng() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    positions.set(
      [Math.cos(angle) * flat * STAR_DISTANCE, y * STAR_DISTANCE, Math.sin(angle) * flat * STAR_DISTANCE],
      i * 3,
    );
    color.setHSL(rng() < 0.5 ? 0.6 : 0.1, 0.5, 0.55 + rng() * 0.45);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** Slow drifting nebula and a band of atmosphere above the horizon. */
function createNebula() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSky: { value: new THREE.Color() },
      uCloud: { value: new THREE.Color() },
      uGlow: bendUniforms.uHazeColor,
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSky;
      uniform vec3 uCloud;
      uniform vec3 uGlow;
      uniform float uTime;
      varying vec3 vDirection;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
          f.z);
      }
      float clouds(vec3 p) {
        return noise(p) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.15;
      }
      void main() {
        vec3 d = normalize(vDirection);
        float drift = uTime * 0.006;
        float n = clouds(d * 3.2 + vec3(drift, 0.0, drift));
        float wisps = clouds(d * 6.0 - vec3(0.0, drift * 2.0, 0.0) + n * 2.0);
        vec3 color = uSky + uCloud * smoothstep(0.45, 0.85, n) * (0.2 + wisps * 0.55);
        // The planet's air catches the light just above and below the horizon.
        color += uGlow * pow(max(0.0, 1.0 - abs(d.y + 0.22) * 2.6), 3.0) * 0.5;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(STAR_DISTANCE + 10, 32, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -2;
  return dome;
}

export function createSky(game) {
  const rng = createRng(77);
  const stars = new THREE.Group();
  stars.add(createStars(1800, 1.5, rng), createStars(220, 3, rng));
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x222233, 1.15);
  const sun = new THREE.DirectionalLight(0xffe2b4, 2.6);
  sun.position.set(-6, 7, 2.5);
  game.scene.add(stars, hemisphere, sun);
  const background = new THREE.Color();
  const nebula = createNebula();
  game.scene.add(nebula);

  return {
    setPlanet(planet) {
      game.scene.background = background.set(planet.colors.sky);
      hemisphere.color.set(0xffffff).lerp(new THREE.Color(planet.colors.accent), 0.45);
      hemisphere.groundColor.set(planet.colors.ground).multiplyScalar(0.4);
      const { uSky, uCloud } = nebula.material.uniforms;
      uSky.value.set(planet.colors.sky);
      uCloud.value.set(planet.colors.accent).lerp(new THREE.Color(planet.colors.enemy), 0.45).multiplyScalar(0.22);
      bendUniforms.uHazeColor.value.set(planet.colors.accent).lerp(new THREE.Color(planet.colors.ground), 0.45)
        .multiplyScalar(0.6);
    },
    update(dt) {
      stars.position.copy(game.camera.position);
      nebula.position.copy(game.camera.position);
      nebula.material.uniforms.uTime.value += dt;
      stars.rotation.y += dt * 0.002;
    },
  };
}
