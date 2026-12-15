// Small helpers for the combat InstancedMeshes.
import * as THREE from 'three';

export function createInstancer(game) {
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scaling = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const white = new THREE.Color(0xffffff);

  return {
    lambert: () => new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x161616 }),
    glow: (options) => new THREE.MeshBasicMaterial(options),
    /** Additive: instance colour doubles as brightness, so fading is a colour multiply. */
    additive: (opacity = 1) => new THREE.MeshBasicMaterial({
      transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),

    instanced(geometry, material, capacity) {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      // Create the colour attribute before the first compile.
      for (let i = 0; i < capacity; i++) mesh.setColorAt(i, white);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      return game.addBent(mesh);
    },

    place(mesh, i, x, y, z, yaw, sx, sy = sx, sz = sx) {
      position.set(x, y, z);
      rotation.setFromAxisAngle(up, yaw);
      scaling.set(sx, sy, sz);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scaling));
    },

    /** `place`, tipped nose-down by `pitch` after turning to `yaw`. */
    pose(mesh, i, x, y, z, yaw, pitch, sx, sy = sx, sz = sx) {
      position.set(x, y, z);
      rotation.setFromEuler(euler.set(pitch, yaw, 0));
      scaling.set(sx, sy, sz);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scaling));
    },

    commit(mesh, count) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}
