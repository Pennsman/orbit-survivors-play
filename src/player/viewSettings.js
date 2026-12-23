/** Pure camera/bend settings: ranges, validation and camera maths. No imports, so node can test it. */

export const STORAGE_KEY = 'orbit.view.v1';

export const CAMERA_DEFAULTS = Object.freeze({
  distance: 41,   // from the camera to the look-at point
  pitch: 47,      // degrees looking down
  yaw: 0,         // degrees around the player; 0 looks towards -Z
  fov: 44,        // vertical field of view, degrees
  lookHeight: 1,  // height of the look-at point
  lookAhead: -5.5,   // look-at point pushed away from the camera; moves the player down the screen
});

// [min, max, step, label]. The minimum pitch and look height keep the camera above the ground.
export const CAMERA_RANGES = Object.freeze({
  distance: [8, 90, 0.5, 'Distance'],
  pitch: [8, 89, 0.5, 'Pitch (deg)'],
  yaw: [-180, 180, 1, 'Yaw (deg)'],
  fov: [30, 100, 1, 'Field of view'],
  lookHeight: [0, 15, 0.1, 'Look-at height'],
  lookAhead: [-10, 30, 0.5, 'Look ahead'],
});

export const BEND_RANGES = Object.freeze({
  down: [-0.006, 0.02, 0.0001, 'Down'],
  side: [-0.01, 0.01, 0.0001, 'Sideways'],
  flatRadius: [0, 40, 0.5, 'Flat radius'],
  sideCurve: [0, 1, 0.05, 'Side curve'],
});

/** Copies into `target` only the keys of `source` that are finite numbers inside their range. */
export function applyValid(target, source, ranges) {
  if (!source || typeof source !== 'object') return target;
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) target[key] = value;
  }
  return target;
}

/** Applies a stored JSON string on top of `camera` and `bend`. Anything bad is ignored. */
export function loadView(text, camera, bend) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return;
  }
  applyValid(camera, data?.camera, CAMERA_RANGES);
  // Saves hold every slider, so the old default bend (flat round the player) would otherwise stick for good.
  const outdated = data?.bend?.down === 0.0071 && data.bend.flatRadius === 13;
  applyValid(bend, outdated ? { side: data.bend.side, sideCurve: data.bend.sideCurve } : data?.bend, BEND_RANGES);
}

export function serializeView(camera, bend, indent) {
  const pick = (source, ranges) => Object.fromEntries(Object.keys(ranges).map((k) => [k, source[k]]));
  return JSON.stringify({ bend: pick(bend, BEND_RANGES), camera: pick(camera, CAMERA_RANGES) }, null, indent);
}

const RAD = Math.PI / 180;

/** Camera position and look-at point around the render origin. */
export function cameraPose(s, bend = { down: 0, flatRadius: 0 }) {
  const yaw = s.yaw * RAD;
  const pitch = s.pitch * RAD;
  // Ground direction pointing away from the camera.
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const target = { x: fx * s.lookAhead, y: s.lookHeight, z: fz * s.lookAhead };
  const back = s.distance * Math.cos(pitch);
  const position = {
    x: target.x - fx * back,
    y: target.y + s.distance * Math.sin(pitch),
    z: target.z - fz * back,
  };
  // A negative bend raises the far ground, including behind the player: stay above it.
  const out = Math.max(Math.hypot(position.x, position.z) - bend.flatRadius, 0);
  position.y = Math.max(position.y, -bend.down * out * out + 1);
  return { position, target };
}

// In the turret the camera climbs and centres on the gunner, to show the ground all around.
export const TURRET_VIEW = Object.freeze({ pitch: 62, zoom: 1.75, lookAhead: 0, lookHeight: 1, seconds: 0.45 });

/** The user's camera settings eased towards the turret view; `amount` runs from 0 to 1. */
export function turretSettings(s, amount) {
  if (amount <= 0) return s;
  const t = Math.min(1, amount);
  const k = t * t * (3 - 2 * t);
  const mix = (from, to) => from + (to - from) * k;
  return {
    ...s,
    distance: mix(s.distance, s.distance * TURRET_VIEW.zoom),
    pitch: mix(s.pitch, Math.max(s.pitch, TURRET_VIEW.pitch)),
    lookAhead: mix(s.lookAhead, TURRET_VIEW.lookAhead),
    lookHeight: mix(s.lookHeight, TURRET_VIEW.lookHeight),
  };
}

/** Rotates stick input (x right, y up) by camera yaw into planet x/z, with length at most 1. */
export function stickToWorld(input, yawDegrees, out) {
  const yaw = yawDegrees * RAD;
  const length = Math.hypot(input.x, input.y);
  const scale = length > 1 ? 1 / length : 1;
  const x = input.x * scale;
  const y = input.y * scale;
  out.x = x * Math.cos(yaw) - y * Math.sin(yaw);
  out.z = -x * Math.sin(yaw) - y * Math.cos(yaw);
  return out;
}
