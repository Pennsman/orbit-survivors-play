// The hero spacecraft, parked in the station's ship bay (on planets the player beams down instead).
// Everything static is added to the caller's kit (merged per material, so it shares the pad's draw
// calls); only a handful of glow materials animate, by colour, so nothing is allocated per frame.
import * as THREE from 'three';

const glowMaterial = (color) => new THREE.MeshBasicMaterial({ color });

const HALF_PI = Math.PI / 2;
const BODY_Y = 1.85;   // fuselage centre line
const SQUASH = 0.78;   // the fuselage is a little flatter than it is wide

/** A long thin cylinder from point a to point b (world offsets), for struts and hoses. */
export function between(a, b, radius, segments = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const geometry = new THREE.CylinderGeometry(radius, radius, dir.length(), segments, 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A flat plate from [x, z] corner points, lying at height y with the given thickness. */
function plate(points, y, thickness, side) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => (i ? shape.lineTo(x, -z * side) : shape.moveTo(x, -z * side)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
    .rotateX(-HALF_PI).translate(0, y, 0);
}

/** An upright fin from [x, y] corner points, centred on z = 0. */
function fin(points, thickness) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).translate(0, 0, -thickness / 2);
}

/** A cylinder lying along x whose nose end (-x) has radius rNose. */
function along(rNose, rTail, length, segments = 10, rings = 1, squash = 1) {
  return new THREE.CylinderGeometry(rNose, rTail, length, segments, rings).rotateZ(HALF_PI).scale(1, squash, 1);
}

/**
 * Adds the ship to `kit`. `palette` holds the pad's solid materials {hull, deck, trim, dark, stripe};
 * `at` is where the ship parks. Returns {update(time)} that drives engine glow and blinking lights.
 */
export function buildShip(kit, palette, at) {
  const { hull, deck, trim, dark, stripe } = palette;
  const canopy = glowMaterial(0x6fe9ff);
  const engine = glowMaterial(0xff8a1f);
  const lampPort = glowMaterial(0xff3a3a);
  const lampStarboard = glowMaterial(0x3aff7a);
  const ox = at.x - 0.6; // local x = 0 sits a little aft of the parking spot so the nose stays put
  const oz = at.z;
  const put = (material, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
    kit.add(material, geometry, ox + x, y, oz + z, rx, ry, rz);
  const putWorld = (material, geometry) => kit.add(material, geometry.translate(ox, 0, oz));
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- Fuselage: a tapering cream body, a long nose, and a squared-off tail ---------------------
  put(hull, along(1.0, 0.86, 4.2, 10, 6, SQUASH), 0.5, BODY_Y);
  put(hull, along(0.1, 1.0, 3.1, 10, 5, SQUASH), -3.15, BODY_Y - 0.1);
  put(hull, along(0.86, 0.62, 0.7, 10, 1, SQUASH), 3.0, BODY_Y);
  put(dark, along(0.62, 0.5, 0.4, 10, 1, SQUASH), 3.5, BODY_Y);
  put(trim, new THREE.CylinderGeometry(0.03, 0.04, 1.0, 5), -4.95, BODY_Y - 0.15, 0, 0, 0, HALF_PI); // pitot probe

  // Panel lines and colour bands.
  for (const x of [-2.4, -1.0, 1.9]) {
    const r = x < -1.6 ? 0.66 : x < 0 ? 0.97 : 0.88;
    put(dark, along(r + 0.03, r + 0.03, 0.07, 10, 1, SQUASH), x, BODY_Y);
  }
  put(stripe, along(0.97, 0.95, 0.5, 10, 1, SQUASH).scale(1.0, 1.04, 1.04), -0.3, BODY_Y);
  put(stripe, along(0.89, 0.87, 0.42, 10, 1, SQUASH).scale(1.0, 1.04, 1.04), 2.3, BODY_Y);
  put(stripe, along(0.5, 0.42, 0.28, 10, 1, SQUASH), -3.55, BODY_Y - 0.1);

  // Layered armour: belly skid, dorsal spine, flank plates with piping.
  put(deck, new THREE.BoxGeometry(3.6, 0.2, 1.1), 0.6, BODY_Y - SQUASH * 0.97 + 0.02);
  put(trim, new THREE.BoxGeometry(2.0, 0.1, 0.5), 0.9, BODY_Y - SQUASH * 0.97 - 0.07);
  put(deck, new THREE.BoxGeometry(2.8, 0.16, 0.8), 1.2, BODY_Y + SQUASH * 0.98);
  put(trim, new THREE.BoxGeometry(1.6, 0.07, 0.5), 1.4, BODY_Y + SQUASH * 0.98 + 0.11);
  for (const side of [-1, 1]) {
    put(deck, new THREE.BoxGeometry(2.1, 0.6, 0.1), 1.0, BODY_Y - 0.1, side * 0.96, 0, 0, 0);
    put(trim, new THREE.BoxGeometry(1.5, 0.28, 0.12), 1.1, BODY_Y - 0.14, side * 0.97);
    put(stripe, new THREE.BoxGeometry(2.1, 0.07, 0.12), 1.0, BODY_Y + 0.25, side * 0.96);
    put(dark, new THREE.BoxGeometry(2.1, 0.05, 0.12), 1.0, BODY_Y - 0.45, side * 0.95);
    // Portholes
    for (const x of [0.3, 1.0, 1.7]) {
      put(canopy, new THREE.CircleGeometry(0.1, 8).rotateY(side > 0 ? 0 : Math.PI), x, BODY_Y + 0.05, side * 1.025);
    }
  }

  // --- Canopy: glowing glass under a dark frame -------------------------------------------------
  put(dark, new THREE.SphereGeometry(0.8, 10, 6).scale(1.75, 0.5, 0.95), -1.9, 2.33);
  put(canopy, new THREE.SphereGeometry(0.74, 10, 7).scale(1.7, 0.78, 0.86), -1.9, 2.4);
  put(dark, new THREE.BoxGeometry(2.4, 0.05, 0.06), -1.9, 2.97);
  put(dark, new THREE.BoxGeometry(0.06, 0.85, 1.3), -2.2, 2.55);
  put(hull, new THREE.BoxGeometry(0.9, 0.05, 0.1), -2.5, 2.8, 0.3, 0, 0.25, 0.3); // glint

  // --- Swept wings with armour plates, orange leading edges, winglets and canards -----------------
  const wingY = 1.2;
  const wing = [[-0.7, 0.8], [1.6, 2.9], [2.8, 2.9], [2.8, 0.8]];
  const armour = [[-0.1, 1.0], [1.7, 2.45], [2.4, 2.45], [2.4, 1.0]];
  const canard = [[-2.6, 0.7], [-1.9, 1.85], [-1.3, 1.85], [-1.3, 0.7]];
  for (const side of [-1, 1]) {
    putWorld(hull, plate(wing, wingY, 0.16, side));
    putWorld(deck, plate(armour, wingY + 0.16, 0.05, side));
    putWorld(trim, plate(canard, 1.75, 0.07, side));
    // Orange leading edge strip and trailing dark strip.
    const lead = Math.atan2(2.1, 2.3);
    put(stripe, new THREE.BoxGeometry(3.12, 0.1, 0.17), 0.45, wingY + 0.06, side * 1.85, 0, -side * lead, 0);
    put(dark, new THREE.BoxGeometry(0.1, 0.08, 2.1), 2.78, wingY + 0.08, side * 1.85);
    // Winglet: canted outward, swept back, with a coloured tip lamp.
    const winglet = fin([[1.9, 0], [2.9, 0], [3.0, 1.1], [2.5, 1.1]], 0.1).rotateX(side * -0.22);
    putWorld(hull, winglet.translate(0, wingY + 0.05, side * 2.85));
    put(stripe, new THREE.BoxGeometry(0.55, 0.09, 0.16), 2.75, wingY + 1.15, side * 3.12, 0, 0, 0);
    put(side > 0 ? lampPort : lampStarboard, new THREE.SphereGeometry(0.13, 6, 4), 2.1, wingY + 1.0, side * 3.18);
  }

  // --- Engine nacelles: intake, armoured barrel, nozzle, glowing exhaust ------------------------
  const exhaust = (x, y, z, radius) => {
    put(dark, along(radius, radius * 0.82, 0.45, 8), x, y, z);
    put(engine, new THREE.CircleGeometry(radius * 0.78, 10).rotateY(HALF_PI), x + 0.23, y, z);
    put(engine, new THREE.CylinderGeometry(radius * 0.55, 0.05, 0.75, 8).rotateZ(-HALF_PI), x + 0.62, y, z);
  };
  for (const side of [-1, 1]) {
    const z = side * 1.75;
    put(deck, along(0.46, 0.5, 3.0, 8, 3), 1.9, 1.45, z);
    put(hull, along(0.55, 0.55, 0.32, 8), 0.5, 1.45, z);
    put(dark, new THREE.CircleGeometry(0.42, 8).rotateY(-HALF_PI), 0.33, 1.45, z);
    put(stripe, along(0.53, 0.53, 0.3, 8), 1.7, 1.45, z);
    put(trim, new THREE.BoxGeometry(1.0, 0.12, 0.28), 2.4, 1.98, z);
    exhaust(3.6, 1.45, z, 0.5);
  }
  exhaust(3.7, BODY_Y, 0, 0.5);

  // --- Tail fin with emblem, tailplanes -------------------------------------------------------
  put(hull, fin([[0.6, 0], [3.1, 0], [3.1, 1.95], [2.3, 1.95]], 0.14), 0, 2.45, 0);
  put(stripe, fin([[2.62, 1.55], [3.1, 1.55], [3.1, 1.95], [2.3, 1.95], [2.36, 1.85]], 0.16), 0, 2.45, 0);
  put(deck, fin([[0.6, 0], [1.0, 0], [2.3, 1.95], [2.0, 1.95]], 0.17), 0, 2.45, 0);
  for (const side of [-1, 1]) {
    const zFace = side * 0.085;
    const flip = side > 0 ? 0 : Math.PI;
    put(stripe, new THREE.RingGeometry(0.2, 0.36, 14).rotateY(flip), 2.55, 3.3, zFace);
    put(dark, new THREE.CircleGeometry(0.2, 14).rotateY(flip), 2.55, 3.3, zFace * 1.02);
    put(stripe, new THREE.CircleGeometry(0.08, 8).rotateY(flip), 2.55, 3.3, zFace * 1.5);
    putWorld(trim, plate([[2.2, 0.5], [3.2, 1.7], [3.3, 1.7], [3.3, 0.5]], 2.3, 0.07, side));
  }
  put(lampPort, new THREE.SphereGeometry(0.1, 6, 4), 3.0, 4.42, 0);

  // --- Sensors: mast with strobe, radar dome, dish ----------------------------------------------
  put(trim, new THREE.CylinderGeometry(0.03, 0.05, 1.3, 5), -0.3, 3.3, 0.3);
  put(lampStarboard, new THREE.SphereGeometry(0.1, 6, 4), -0.3, 3.98, 0.3);
  put(trim, new THREE.SphereGeometry(0.34, 8, 4, 0, Math.PI * 2, 0, HALF_PI), 0.5, 2.72, -0.2);
  put(dark, new THREE.CylinderGeometry(0.36, 0.38, 0.1, 8), 0.5, 2.7, -0.2);
  put(stripe, new THREE.ConeGeometry(0.28, 0.18, 8, 1, true).rotateX(Math.PI), 1.2, 2.7, 0.35, 0.5, 0, 0.3);

  // --- Landing gear: nose strut, two angled main struts, round feet with orange rings -------------
  const foot = (x, z) => {
    put(trim, new THREE.CylinderGeometry(0.36, 0.44, 0.12, 8), x, 0.17, z);
    put(stripe, new THREE.CylinderGeometry(0.28, 0.28, 0.16, 8), x, 0.2, z);
  };
  put(dark, new THREE.BoxGeometry(0.5, 0.16, 0.4), -2.6, 1.25, 0);
  putWorld(trim, between(v(-2.6, 1.2, 0), v(-2.6, 0.2, 0), 0.07));
  foot(-2.6, 0);
  for (const side of [-1, 1]) {
    const top = v(1.3, 1.25, side * 0.7);
    const bottom = v(1.3, 0.2, side * 1.4);
    putWorld(dark, between(top, bottom, 0.1));
    putWorld(trim, between(v(1.3, 0.95, side * 0.9), bottom, 0.065));
    putWorld(dark, between(v(0.7, 1.2, side * 0.62), v(1.3, 0.75, side * 1.17), 0.045)); // brace
    foot(1.3, side * 1.4);
  }

  // --- Boarding hatch: open ramp on the +z flank, a sealed hatch on the other ------------------
  put(dark, new THREE.BoxGeometry(1.0, 1.05, 0.08), -1.45, 1.8, 0.98);
  put(canopy, new THREE.BoxGeometry(0.7, 0.75, 0.02), -1.45, 1.8, 1.03);
  for (const [w, h, x, y] of [[1.12, 0.06, 0, 1.31], [1.12, 0.06, 0, 2.31], [0.06, 1.05, -0.53, 1.8], [0.06, 1.05, 0.53, 1.8]]) {
    put(stripe, new THREE.BoxGeometry(w, h, 0.1), -1.45 + x, y, 1.0);
  }
  put(deck, new THREE.BoxGeometry(0.95, 0.07, 1.8), -1.45, 0.72, 1.62, 0.72, 0, 0);
  for (const z of [1.1, 1.45, 1.8, 2.15]) {
    put(stripe, new THREE.BoxGeometry(0.95, 0.04, 0.09), -1.45, 1.02 - (z - 1.1) * 0.87 + 0.05, z, 0.72, 0, 0);
  }
  for (const x of [-1.95, -0.95]) put(trim, new THREE.BoxGeometry(0.05, 0.12, 1.85), x, 0.75, 1.62, 0.72, 0, 0);
  put(dark, new THREE.BoxGeometry(1.0, 1.05, 0.08), -1.45, 1.8, -0.98);
  put(stripe, new THREE.BoxGeometry(0.9, 0.08, 0.1), -1.45, 1.8, -1.0);
  put(trim, new THREE.BoxGeometry(0.1, 0.9, 0.1), -1.45, 1.8, -1.0);

  // --- Animation --------------------------------------------------------------------------------
  const hot = new THREE.Color(0xffd27a);
  const cool = new THREE.Color(0xff6a10);
  const portOn = new THREE.Color(0xff3a3a);
  const portOff = new THREE.Color(0x4a0e0e);
  const starOn = new THREE.Color(0x3aff7a);
  const starOff = new THREE.Color(0x0e4a22);
  return {
    update(time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2) * (0.6 + 0.4 * Math.sin(time * 1.3));
      engine.color.copy(cool).lerp(hot, pulse);
      const phase = time % 1.6;
      lampPort.color.copy(phase < 0.18 || (phase > 0.3 && phase < 0.42) ? portOn : portOff);
      lampStarboard.color.copy((time + 0.8) % 1.6 < 0.2 ? starOn : starOff);
      canopy.color.setRGB(0.36 + 0.06 * Math.sin(time * 1.7), 0.88, 1.0);
    },
  };
}
