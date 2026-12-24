// What the idle crew get up to in the lounge: two play a board game at the table, one sleeps on the sofa and one
// watches the game while cleaning their blaster. Called after poseCharacter, so each pose only overrides
// the joints it needs.
import * as THREE from 'three';
import { SCALE } from '../player/characters.js?v=65cfb4c';

const { PI, sin, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/** In the order the idle characters are handed out. */
export const ACTIVITIES = ['play', 'play', 'sleep', 'clean'];
export const TABLE_HEIGHT = 0.78;
const PLAYER_GAP = 1.45; // from the table's centre to each player

/**
 * Where each activity happens, in station coordinates. `room` is the lounge's centre; `couch` is
 * {x, z, along: [x, z], out: [x, z]} for the sofa seat (its length and the way it faces), or null.
 * Each place: {activity, x, z, face, ring: {x, z}}. `x, z` is where the person is put; `ring` is where
 * the player walks up to them.
 */
export function loungePlaces(room, couch) {
  const places = [
    { activity: 'play', x: room.x - PLAYER_GAP, z: room.z, face: PI / 2 },
    { activity: 'play', x: room.x + PLAYER_GAP, z: room.z, face: -PI / 2 },
  ];
  if (couch) {
    places.push({
      activity: 'sleep', x: couch.x, z: couch.z, face: 0, couch,
      ring: { x: couch.x + couch.out[0] * 1.35, z: couch.z + couch.out[1] * 1.35 },
    });
  } else {
    // No sofa fitted: a nap on the rug, out of the way.
    places.push({
      activity: 'sleep', x: room.x - 2.4, z: room.z + 2.6, face: 0,
      couch: { x: room.x - 2.4, z: room.z + 2.6, along: [1, 0], out: [0, 1], floor: true },
      ring: { x: room.x - 2.4, z: room.z + 3.6 },
    });
  }
  // The far side of the table faces the camera, so the one watching is seen from the front.
  places.push({ activity: 'clean', x: room.x + 2.5, z: room.z - 1.5, face: -0.85 });
  for (const p of places) p.ring ??= { x: p.x, z: p.z };
  return places;
}

/** A stool sized so `rig` sits with its feet on the floor. Returns the mesh (station coordinates). */
export function stoolFor(rig, x, z) {
  const height = seatHeight(rig) * SCALE - 0.02;
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: 0x3a3148, flatShading: true });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.1, 10), new THREE.MeshLambertMaterial({ color: 0x8a4a5a, flatShading: true }));
  top.position.y = height - 0.05;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, height - 0.1, 6), material);
  leg.position.y = (height - 0.1) / 2;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.05, 10), material);
  foot.position.y = 0.025;
  group.add(top, leg, foot);
  group.position.set(x, 0, z);
  return group;
}

const seatHeight = (rig) => rig.body.shin + 0.1;

/** Lays a sleeper down along the couch, on their back, head at the `along` end. */
export function layDown(rig, couch) {
  const along = new THREE.Vector3(couch.along[0], 0, couch.along[1]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  // Model axes: y (head) along the couch, z (face) up, x completes the frame.
  const x = new THREE.Vector3().crossVectors(along, up);
  rig.model.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, along, up));
  const seat = couch.floor ? 0.05 : 0.56;
  const back = 0.28 * SCALE; // from the spine to the back of the body
  const reach = (rig.body.hips + rig.body.neck * 0.5) * SCALE * 0.5;
  rig.model.position.set(couch.x - along.x * reach, seat + back, couch.z - along.z * reach);
  rig.model.scale.setScalar(SCALE * 0.92);
}

/** Floating Z's over a sleeper. */
export function createSnore() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  g.font = 'bold 52px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(30, 20, 50, 0.9)';
  g.strokeText('Z', 32, 34);
  g.fillStyle = '#dfe8ff';
  g.fillText('Z', 32, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const sprites = [0, 1, 2].map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    group.add(sprite);
    return sprite;
  });
  return {
    group,
    update(time) {
      sprites.forEach((sprite, i) => {
        const k = (time * 0.35 + i / 3) % 1;
        sprite.position.set(sin(k * PI * 2 + i) * 0.18 + k * 0.35, k * 1.3, 0);
        sprite.scale.setScalar(0.22 + k * 0.3);
        sprite.material.opacity = min(1, k * 5) * (1 - k);
      });
    },
    dispose() {
      texture.dispose();
      for (const s of sprites) s.material.dispose();
    },
  };
}

/** Sitting on a stool, legs bent at the knee. */
function sit(rig) {
  const { body } = rig;
  rig.hips.position.y = seatHeight(rig);
  rig.hips.rotation.set(0, 0, 0);
  for (const { hip, knee, foot, side } of rig.legs) {
    hip.rotation.set(-1.5, 0, side * 0.1);
    knee.rotation.x = 1.5;
    foot.rotation.x = 0;
  }
  rig.torso.rotation.set(0.22, 0, 0);
  return body;
}

/**
 * Poses `rig` for its activity at time `t` (each person's own clock). `look` is the heading to turn the
 * head by, toward the player walking up, or 0.
 */
export function poseActivity(rig, activity, t, look = 0) {
  const [gunArm, freeArm] = rig.arms;
  rig.flash.visible = false;
  for (const flame of rig.flames) flame.visible = false;

  if (activity === 'play') {
    sit(rig);
    rig.gun.visible = false;
    // Players take turns: a move every ten seconds, then a long think.
    const cycle = t % 10;
    const reach = cycle < 1.6 ? sin((cycle / 1.6) * PI) : 0;
    const think = smooth(min(1, max(0, (cycle - 2.5) / 0.8))) * smooth(min(1, max(0, (8.5 - cycle) / 0.8)));
    freeArm.shoulder.rotation.set(mix(-0.45, -1.35, reach), mix(0, -0.35, reach), freeArm.side * mix(0.1, 0.02, reach));
    freeArm.elbow.rotation.x = mix(-1.25, -0.35, reach);
    // Chin in hand while thinking, otherwise a hand on the knee.
    gunArm.shoulder.rotation.set(mix(-0.75, -1.05, think), 0, -gunArm.side * mix(-0.05, 0.3, think));
    gunArm.elbow.rotation.x = mix(-0.6, -2.35, think);
    rig.head.rotation.set(mix(0.5, 0.3, think) + reach * 0.15, look || sin(t * 0.4) * 0.12, think * 0.12 * gunArm.side);
    rig.torso.rotation.x = 0.22 + reach * 0.12 + think * 0.08;
    return;
  }

  if (activity === 'sleep') {
    rig.gun.visible = false;
    const breath = sin(t * 1.2);
    rig.hips.position.y = rig.body.hips;
    rig.hips.rotation.set(0, 0, 0);
    rig.legs.forEach(({ hip, knee, foot, side }) => {
      hip.rotation.set(-0.08, 0, side * 0.05);
      knee.rotation.x = side > 0 ? 0.45 : 0.08; // one knee up
      foot.rotation.x = -0.2;
    });
    rig.torso.rotation.set(0, 0, 0);
    rig.torso.scale.setScalar(1 + breath * 0.03);
    // Hands folded on the belly, head lolling to one side.
    for (const { shoulder, elbow, side } of rig.arms) {
      shoulder.rotation.set(-0.55, 0, -side * 0.55);
      elbow.rotation.x = -1.7;
    }
    rig.head.rotation.set(-0.15 + breath * 0.03, look ? 0.2 : 0.55, 0);
    if (!look) rig.eyes.scale.y = 0.08; // peeks when someone walks up
    return;
  }

  if (activity === 'clean') {
    rig.gun.visible = true;
    rig.gun.position.y = 0;
    // The blaster held across the body, the other hand rubbing along it.
    const rub = sin(t * 6.5);
    gunArm.shoulder.rotation.set(-1.0, -gunArm.side * 0.55, -gunArm.side * 0.15);
    gunArm.elbow.rotation.x = -0.9;
    freeArm.shoulder.rotation.set(-0.95 + rub * 0.1, -freeArm.side * (0.45 + rub * 0.18), -freeArm.side * 0.1);
    freeArm.elbow.rotation.x = -1.25 + rub * 0.25;
    // Mostly eyes on the work, with a look at the game every so often.
    const glance = smooth(min(1, max(0, 1 - Math.abs((t % 7) - 5) / 1.2)));
    const watch = look || mix(0, -0.7, glance);
    rig.head.rotation.set(mix(0.45, 0.15, max(glance, look ? 1 : 0)), watch, 0);
    rig.torso.rotation.x = 0.1;
  }
}
