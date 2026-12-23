import * as THREE from 'three';

// Shared by every patched material, so changing a value updates the whole scene.
export const bendUniforms = {
  uBendDown: { value: 0.004 },   // vertical curvature (positive = horizon drops away)
  uBendSide: { value: 0.0 },    // sideways curvature ahead of the camera (positive = curves right)
  // Radius around the bend centre that stays flat. Keep it 0: the curve is then the same everywhere, so the ground
  // rolls steadily underfoot. Any flat patch shows as a seam that travels with the player.
  uBendStart: { value: 0.0 },
  uBendCenter: { value: new THREE.Vector2(0, 0) }, // world XZ the curve is centred on (the player)
  uBendForward: { value: new THREE.Vector2(0, -1) }, // unit world XZ direction treated as "ahead"
  uBendWrap: { value: 0.8 },    // how much the sides (and behind) curve too: 0 = only ahead, 1 = all round
  uHazeColor: { value: new THREE.Color(0x6a7cff) }, // atmosphere that gathers toward the horizon
  uHaze: { value: 0.55 },
};

/** Ground distance that counts toward the drop, for a point relative to the bend centre. */
export function bendDistance(x, z) {
  const forward = bendUniforms.uBendForward.value;
  const wrap = bendUniforms.uBendWrap.value;
  const ahead = x * forward.x + z * forward.y;
  const lateral = z * forward.x - x * forward.y;
  const along = ahead > 0 ? ahead : ahead * wrap;
  return Math.max(Math.hypot(along, lateral * wrap) - bendUniforms.uBendStart.value, 0);
}

const pars = /* glsl */ `
uniform float uBendDown;
uniform float uBendSide;
uniform float uBendStart;
uniform vec2 uBendCenter;
uniform vec2 uBendForward;
uniform float uBendWrap;
varying float vHaze;
#ifdef BEND_SEE_THROUGH
varying vec3 vSeeThrough;
#endif

// Where the drop is measured. Rigid props (BEND_RIGID) use their own origin (the instance's, for instanced
// meshes), so every vertex moves by the same amount: the prop drops with the curve without leaning or
// stretching, the way a vertical wall does. Everything else bends per vertex.
vec2 bendAnchor(vec4 worldPos) {
#ifdef BEND_RIGID
  vec4 origin = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    origin = instanceMatrix * origin;
  #endif
  return (modelMatrix * origin).xz;
#else
  return worldPos.xz;
#endif
}

vec4 bendHorizon(vec4 worldPos) {
#ifdef BEND_SEE_THROUGH
  vSeeThrough = worldPos.xyz;
#endif
  vec2 right = vec2(-uBendForward.y, uBendForward.x);
  vHaze = smoothstep(20.0, 62.0, dot(worldPos.xz - uBendCenter, uBendForward));

  vec2 offset = bendAnchor(worldPos) - uBendCenter;
  float forward = dot(offset, uBendForward);
  float lateral = dot(offset, right);

  // Drop vertices by the square of their distance ahead. The sides stay level unless wrap is raised,
  // so walls and mountains beside the player stand straight.
  float along = forward > 0.0 ? forward : forward * uBendWrap;
  float dist = max(length(vec2(along, lateral * uBendWrap)) - uBendStart, 0.0);
  worldPos.y -= uBendDown * dist * dist;

  // Swing the far field left or right.
  float ahead = max(forward - uBendStart, 0.0);
  worldPos.xz += right * uBendSide * ahead * ahead;

  return worldPos;
}
`;

// The see-through dither the walls use (src/world/terrain.js), for BEND_SEE_THROUGH props: where a prop on the
// camera's side of the player would hide the ground around them, or is right by the camera, its pixels are
// dithered away (instead of the prop shrinking). The camera always looks at the render origin (the player).
const seeThroughPars = /* glsl */ `
#ifdef BEND_SEE_THROUGH
varying vec3 vSeeThrough;
#endif
`;
const seeThrough = /* glsl */ `
#ifdef BEND_SEE_THROUGH
{
  vec2 seeDir = cameraPosition.xz / max(length(cameraPosition.xz), 0.01);
  float toward = dot(vSeeThrough.xz, seeDir);
  if (toward > 2.0 && vSeeThrough.y > 0.6 && vSeeThrough.y < cameraPosition.y - 0.5) {
    float reach = (cameraPosition.y - 0.6) / (cameraPosition.y - vSeeThrough.y);
    vec2 seen = cameraPosition.xz + (vSeeThrough.xz - cameraPosition.xz) * reach;
    vec2 area = vec2(dot(seen, vec2(-seeDir.y, seeDir.x)) / 7.0, (dot(seen, seeDir) - 3.0) / 12.0);
    float hole = (1.0 - smoothstep(0.7, 1.1, length(area))) * smoothstep(2.0, 4.5, toward);
    hole = max(hole, 1.0 - smoothstep(5.0, 9.0, distance(cameraPosition, vSeeThrough)));
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (hole * 0.9 > dither) discard;
  }
}
#endif
`;

// Replaces three's <project_vertex> chunk: model -> world -> BEND -> view -> clip.
const project = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = viewMatrix * bendHorizon(modelMatrix * mvPosition);
gl_Position = projectionMatrix * mvPosition;
`;

/**
 * Adds the bend to a built-in mesh, line or points material, keeping its
 * lighting, textures, fog and shadows. Sprites and custom ShaderMaterials
 * are not covered.
 */
export function applyHorizonBend(material) {
  // Additive glows would brighten in the haze instead of fading into it.
  const hazy = material.blending !== THREE.AdditiveBlending;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bendUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${pars}`)
      .replace('#include <project_vertex>', project);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${seeThroughPars}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${seeThrough}`);
    if (!hazy) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHazeColor;\nuniform float uHaze;\nvarying float vHaze;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, vHaze * vHaze * uHaze);`);
  };
  material.customProgramCacheKey = () => (hazy ? 'horizon-bend' : 'horizon-bend-glow');
  material.needsUpdate = true;
  return material;
}

/**
 * Makes `material` bend rigidly: each instance (or each mesh, when not instanced) drops and swings by the bend at
 * its origin instead of per vertex, so standing props keep their shape. Use it on props whose footprint is small;
 * long or wide things that lie on the ground keep the per-vertex bend so they follow the curve.
 * Works with the custom bent materials too (the define is read inside bendHorizon).
 */
export function rigidBend(material) {
  material.defines = { ...material.defines, BEND_RIGID: '' };
  material.needsUpdate = true;
  return material;
}

/**
 * For tall props: rather than shrinking them near the player or on the camera's line of sight, keep their full
 * height and dither them away there, exactly as the walls do. Also bends them rigidly (see `rigidBend`).
 */
export function standingProp(material) {
  material.defines = { ...material.defines, BEND_SEE_THROUGH: '' };
  return rigidBend(material);
}

/** Patches every material under `root`. */
export function bendScene(root) {
  const done = new Set();
  root.traverse((object) => {
    if (!object.material) return;
    // Culling tests the unbent bounds, so it would hide objects that are visible.
    object.frustumCulled = false;
    for (const material of [object.material].flat()) {
      if (done.has(material) || material instanceof THREE.ShaderMaterial) continue;
      if (material.userData.horizonBent) continue; // avoid needless recompiles
      material.userData.horizonBent = true;
      done.add(material);
      applyHorizonBend(material);
    }
  });
}
