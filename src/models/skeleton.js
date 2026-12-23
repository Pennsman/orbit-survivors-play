// The skeleton every person in the game shares, heroes and prisoners alike. Pure: also used by tools/models/bake.mjs,
// which sculpts each body in the pose given here (arms and legs a little apart) and records which bones move it.
export const BONES = ['hips', 'torso', 'pack', 'head', 'eyes', 'jaw', 'ear-', 'ear+', 'hip-', 'hip+', 'knee-', 'knee+',
  'foot-', 'foot+', 'shoulder-', 'shoulder+', 'elbow-', 'elbow+', 'hand-', 'hand+', 'gun', 'tail'];

/** How far the arms and legs are held out from the body in the sculpted pose, in radians. */
export const BIND = { arm: 0.6, leg: 0.07 };

const step = ([x, y, z], angle, length) => [x + Math.sin(angle) * length, y - Math.cos(angle) * length, z];

/** Where each joint is in the sculpted pose, on the +X side. `body` holds the proportions (see characters.js). */
export function joints(body) {
  const { arm = BIND.arm, leg = BIND.leg } = body.bind ?? {};
  const chest = body.hips + 0.08;
  const hip = [body.hipX, body.hips - 0.04, 0];
  const knee = step(hip, leg, body.thigh);
  const shoulder = [body.shoulderX, chest + body.shoulderY, 0];
  const elbow = step(shoulder, arm, body.upper);
  return {
    hips: [0, body.hips, 0], torso: [0, chest, 0], neck: [0, chest + body.neck, 0],
    hip, knee, ankle: step(knee, leg, body.shin), shoulder, elbow, wrist: step(elbow, arm, body.fore),
  };
}
