import { bendUniforms } from '../horizonBend.js?v=e2234b1';
import { CAMERA_DEFAULTS, TURRET_VIEW, cameraPose, stickToWorld, turretSettings } from './viewSettings.js?v=e2234b1';

/** Third-person camera orbiting the render origin (where the player always is). */
export function createCameraRig(game) {
  const settings = { ...CAMERA_DEFAULTS };

  let trauma = 0; // 0..1; the shake grows with its square
  let time = 0;
  let turret = false;
  let turretAmount = 0; // 0 = the normal view, 1 = fully in the turret view
  game.events.on('shake', (amount) => { trauma = Math.min(1, trauma + amount); });
  game.events.on('run:reset', () => { trauma = 0; turret = false; turretAmount = 0; });

  // Applied directly every frame, so toolbar changes show at once, paused or not.
  function update(dt = 0, inTurret = turret) {
    const { camera } = game;
    turret = inTurret;
    const change = dt / TURRET_VIEW.seconds;
    turretAmount = Math.min(1, Math.max(0, turretAmount + (turret ? change : -change)));
    const { position, target } = cameraPose(turretSettings(settings, turretAmount), {
      down: bendUniforms.uBendDown.value,
      flatRadius: bendUniforms.uBendStart.value,
    });
    camera.position.set(position.x, position.y, position.z);
    camera.lookAt(target.x, target.y, target.z);
    time += dt;
    trauma = Math.max(0, trauma - dt * 1.8);
    const power = trauma * trauma * (game.fx?.shake ?? 1);
    if (power > 0) {
      camera.translateX(power * 1.1 * (Math.sin(time * 53) + Math.sin(time * 31 + 2)) * 0.5);
      camera.translateY(power * 0.9 * (Math.sin(time * 47 + 4) + Math.sin(time * 29)) * 0.5);
      camera.rotateZ(power * 0.035 * Math.sin(time * 39 + 1));
    }
    // The sideways bend follows the camera, so "ahead" stays ahead at any yaw.
    const ahead = stickToWorld({ x: 0, y: 1 }, settings.yaw, {});
    bendUniforms.uBendForward.value.set(ahead.x, ahead.z);
    if (camera.fov !== settings.fov) {
      camera.fov = settings.fov;
      camera.updateProjectionMatrix();
    }
  }

  update();

  return {
    settings,
    update,
    toWorld: (input, outXZ) => stickToWorld(input, settings.yaw, outXZ),
    reset() {
      Object.assign(settings, CAMERA_DEFAULTS);
      update();
    },
  };
}
