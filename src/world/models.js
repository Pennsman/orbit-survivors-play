// Landing pad, lair, tower and cache models. Each factory returns {object, update(view, time)};
// every child and material exists up front so game.addBent can patch them all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAD_RADIUS, STRUCTURE_RADIUS, TOWER_AURA_RADIUS } from '../core/config.js?v=dab3088';
import { createRng } from '../core/rng.js?v=dab3088';
import { buildShip, between } from './ship.js?v=dab3088';

const FRIENDLY = 0x4fe3ff;

const solid = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const glow = (color, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const result = new THREE.Mesh(geometry, material);
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

/** Collects static parts and merges them into one mesh per material, to save draw calls. */
function createKit() {
  const parts = new Map();
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  return {
    /** Adds `geometry` (consumed) at a position, optionally rotated (XYZ order, or the given one). */
    add(material, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = 'XYZ') {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      flat.applyMatrix4(matrix.compose(
        new THREE.Vector3(x, y, z), rotation.setFromEuler(euler.set(rx, ry, rz, order)), new THREE.Vector3(1, 1, 1),
      ));
      if (!parts.has(material)) parts.set(material, []);
      parts.get(material).push(flat);
    },
    build(parent) {
      for (const [material, geometries] of parts) {
        mesh(parent, mergeGeometries(geometries), material);
        geometries.forEach((geometry) => geometry.dispose());
      }
      parts.clear();
    },
  };
}

// Ground markings need radial segments too, or they sink into the curved surface.
function groundRing(inner, outer) {
  const radial = Math.max(1, Math.ceil((outer - inner) / 1.5));
  return new THREE.RingGeometry(inner, outer, 56, radial).rotateX(-Math.PI / 2);
}

/** Additive glow whose vertex colours are its brightness: black edges fade to nothing, so nothing looks cut out. */
const softGlow = (opacity = 1) => new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
});

/** Paints every vertex `hex` times `shade(x, y, z)`. */
function shadeVertices(geometry, hex, shade) {
  const base = new THREE.Color(hex);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const k = Math.max(0, shade(position.getX(i), position.getY(i), position.getZ(i)));
    colors.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A flat band that is brightest at `peak` (0 = inner edge, 1 = outer) and feathers to nothing at both edges. */
function softRing(inner, outer, hex, peak = 0.5, strength = 1) {
  const geometry = new THREE.RingGeometry(inner, outer, 64, 6).rotateX(-Math.PI / 2);
  return shadeVertices(geometry, hex, (x, y, z) => {
    const t = (Math.hypot(x, z) - inner) / (outer - inner);
    const k = 1 - Math.abs(t - peak) / Math.max(1e-6, t < peak ? peak : 1 - peak);
    return strength * k * k;
  });
}

/** A pool of light on the ground, bright in the middle and fading out to its rim. */
function softPool(radius, hex, strength = 1) {
  const geometry = new THREE.RingGeometry(0, radius, 24, 3).rotateX(-Math.PI / 2);
  return shadeVertices(geometry, hex, (x, y, z) => strength * (1 - Math.hypot(x, z) / radius) ** 2);
}

/** A ball of light. */
const softBall = (radius, hex, strength) => shadeVertices(new THREE.IcosahedronGeometry(radius, 1), hex, () => strength);

/** A floating health bar that faces the camera and draws over the scenery. */
function createHealthBar(width, color) {
  const object = new THREE.Group();
  const flat = (value, opacity) => new THREE.MeshBasicMaterial({
    color: value, opacity, transparent: true, depthTest: false, depthWrite: false,
  });
  const layer = (w, h, material, order) => {
    const part = mesh(object, new THREE.PlaneGeometry(w, h, 4, 1), material);
    part.renderOrder = order;
    return part;
  };
  layer(width + 0.36, 0.96, flat(0xffffff, 0.85), 20);
  layer(width + 0.16, 0.76, flat(0x05060c, 1), 21);
  const fill = layer(width, 0.56, flat(color, 1), 22);
  return {
    object,
    set(fraction, yaw) {
      const value = Math.max(0.001, Math.min(1, fraction));
      fill.scale.x = value;
      fill.position.x = (-width * (1 - value)) / 2;
      object.rotation.y = yaw;
    },
  };
}

/**
 * The landing pad. On a planet it stands empty: the player beams down onto it and back up from it. In the
 * station's ship bay (`ship: true`) the shuttle is parked on it, fuelled from the tower beside it.
 */
export function createPad(planet, { ship: withShip = false } = {}) {
  const object = new THREE.Group();
  const kit = createKit();
  const deck = solid(0x39456b);
  const trim = solid(0x626f9c);
  const light = glow(planet.colors.accent);
  const beacon = glow(planet.colors.accent);
  const accent = planet.colors.accent;
  const soft = softGlow();       // feathered rings and light pools: static
  const halo = softGlow(0.8);    // lamp halos: pulse with the beacons
  const rising = softGlow(0.4);  // the ring that rises from the pad
  const hull = solid(0xe4e9f6, { emissive: 0x242833 });
  const stripe = solid(0xff8a1f, { emissive: 0x4a2100 });
  const dark = solid(0x1b2138, { emissive: 0x080b16 });

  kit.add(deck, groundRing(0, PAD_RADIUS), 0, 0.05, 0);
  // Thin bright lines with a soft glow either side, instead of hard painted bands.
  kit.add(light, groundRing(PAD_RADIUS - 0.24, PAD_RADIUS - 0.1), 0, 0.09, 0);
  // The soft rings float just above the slats and trim (tops at 0.095 to 0.11), never level with them.
  kit.add(soft, softRing(PAD_RADIUS - 1.3, PAD_RADIUS + 0.7, accent, 0.62, 0.75), 0, 0.125, 0);
  kit.add(soft, softRing(PAD_RADIUS - 2.4, PAD_RADIUS - 0.2, accent, 1, 0.16), 0, 0.12, 0); // a faint wash inside the rim
  kit.add(light, groundRing(1.68, 1.82), 0, 0.09, 0);
  kit.add(soft, softRing(1.1, 2.5, accent, 0.45, 0.6), 0, 0.125, 0);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    kit.add(trim, new THREE.BoxGeometry(2.2, 0.04, 0.5), Math.cos(angle) * 3.1, 0.08, Math.sin(angle) * 3.1, 0, -angle, 0);
    kit.add(stripe, new THREE.BoxGeometry(0.3, 0.05, 0.5), Math.cos(angle) * 4.05, 0.085, Math.sin(angle) * 4.05, 0, -angle, 0);
  }
  // Hazard slats: diagonal orange and dark blocks around the apron.
  for (let i = 0; i < 28; i++) {
    const angle = ((i + 0.5) / 28) * Math.PI * 2;
    kit.add(i % 2 ? dark : stripe, new THREE.BoxGeometry(0.62, 0.04, 0.26),
      Math.cos(angle) * 4.25, 0.075, Math.sin(angle) * 4.25, 0, -angle + 0.7, 0);
  }
  // Beacon posts: collar, lamp housing and a glowing gem that pulses.
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    const x = Math.cos(angle) * (PAD_RADIUS + 0.7);
    const z = Math.sin(angle) * (PAD_RADIUS + 0.7);
    kit.add(dark, new THREE.CylinderGeometry(0.2, 0.3, 0.9, 6), x, 0.45, z);
    kit.add(trim, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 6), x, 0.6, z);
    kit.add(stripe, new THREE.CylinderGeometry(0.22, 0.22, 0.1, 6), x, 0.95, z);
    kit.add(beacon, new THREE.OctahedronGeometry(0.28), x, 1.28, z);
    kit.add(halo, softBall(0.5, accent, 0.35), x, 1.28, z);
    kit.add(halo, softBall(0.85, accent, 0.12), x, 1.28, z);
    kit.add(soft, softPool(1.5, accent, 0.45), x, 0.11, z); // light spilling onto the ground
  }

  let ship = null;
  if (withShip) {
    // Fuel tower beside the pad, with a hose running to the ship's refuel port.
    const tower = { x: 6.9, z: -4.6 };
    kit.add(dark, new THREE.BoxGeometry(1.5, 0.3, 1.5), tower.x, 0.15, tower.z);
    kit.add(hull, new THREE.CylinderGeometry(0.62, 0.62, 2.1, 10, 2), tower.x, 1.35, tower.z);
    kit.add(hull, new THREE.SphereGeometry(0.62, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), tower.x, 2.4, tower.z);
    for (const y of [0.75, 1.95]) kit.add(stripe, new THREE.CylinderGeometry(0.65, 0.65, 0.22, 10), tower.x, y, tower.z);
    kit.add(trim, new THREE.CylinderGeometry(0.06, 0.06, 0.7, 5), tower.x, 3.0, tower.z);
    kit.add(beacon, new THREE.OctahedronGeometry(0.2), tower.x, 3.45, tower.z);
    kit.add(halo, softBall(0.42, accent, 0.35), tower.x, 3.45, tower.z);
    kit.add(halo, softBall(0.75, accent, 0.12), tower.x, 3.45, tower.z);
    for (const side of [-1, 1]) kit.add(trim, new THREE.BoxGeometry(0.08, 2.4, 0.08), tower.x + side * 0.7, 1.5, tower.z + 0.5);
    const hose = [[6.4, 0.5, -4.6], [5.6, 0.2, -5.3], [5.0, 0.2, -6.4], [4.4, 0.35, -7.1], [3.6, 1.0, -7.45], [3.0, 1.35, -7.65]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, z));
    for (let i = 1; i < hose.length; i++) {
      kit.add(dark, between(hose[i - 1], hose[i], 0.13, 6));
      kit.add(trim, new THREE.SphereGeometry(0.17, 6, 4), hose[i].x, hose[i].y, hose[i].z);
    }

    // The shuttle is parked on the far side, nose pointing west, clear of the pad's centre.
    ship = buildShip(kit, { hull, deck, trim, dark, stripe }, { x: 1, z: -8.6 });
  }
  kit.build(object);

  // Taller than before, but feathered top and bottom so it reads as a soft band of light.
  const band = new THREE.CylinderGeometry(PAD_RADIUS * 0.8, PAD_RADIUS * 0.8, 0.7, 48, 4, true);
  const beam = mesh(object, shadeVertices(band, accent, (x, y) => 1 - Math.abs(y) / 0.35), rising);
  beam.material.side = THREE.DoubleSide;
  const gemLow = new THREE.Color(planet.colors.accent);
  const gemHigh = new THREE.Color(0xffffff).lerp(gemLow, 0.35);
  return {
    object,
    update(view, time) {
      // A ring rising from the pad invites the player to step on.
      const t = (time * 0.5) % 1;
      beam.position.y = 0.1 + t * 2.5;
      beam.scale.set(1 - t * 0.3, 1, 1 - t * 0.3);
      // Fades in as it leaves the pad and out as it reaches the top.
      rising.opacity = (0.55 + 0.15 * Math.sin(time * 3)) * Math.min(1, t * 6) * (1 - t);
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      beacon.color.copy(gemLow).lerp(gemHigh, pulse);
      halo.opacity = 0.55 + 0.45 * pulse;
      ship?.update(time);
    },
  };
}

function createLair(planet, site) {
  const rng = createRng(planet.seed ^ Math.round(site.x * 31 + site.z * 131));
  const object = new THREE.Group();
  const alive = new THREE.Group();
  const ruin = new THREE.Group();
  object.add(alive, ruin);
  const R = STRUCTURE_RADIUS.lair;

  const soil = solid(0x1d1020);
  const hide = solid(0x4a2340, { emissive: 0x16060f });
  const bone = solid(0xd9cdb4, { emissive: 0x1d1a14 });
  const sac = glow(planet.colors.enemy);
  const stain = glow(planet.colors.enemy, 0.4);
  const ash = solid(0x4c4a52);
  const char = solid(0x17151a);

  const kit = createKit();
  kit.add(soil, groundRing(0, R + 2.2), 0, 0.06, 0);
  kit.add(stain, groundRing(R + 1.7, R + 2.3), 0, 0.1, 0);
  // A ring of lumpy mounds around a pit, studded with ribs and horns curving over it.
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + rng() * 0.2;
    const size = 0.9 + rng() * 0.7;
    const x = Math.cos(angle) * R * 0.86;
    const z = Math.sin(angle) * R * 0.86;
    kit.add(hide, new THREE.DodecahedronGeometry(size, 0).scale(1, 0.75, 1), x, size * 0.35, z, rng(), rng() * 6, rng());
    if (i % 3 === 2) continue;
    const length = 2.4 + rng() * 2;
    const horn = new THREE.ConeGeometry(0.34, length, 5).translate(0, length / 2, 0);
    // Turn to face the centre, then lean in.
    kit.add(bone, horn, x * 1.14, 0.3, z * 1.14, -0.5 - rng() * 0.25, Math.atan2(x, z), 0, 'YXZ');
  }
  for (let i = 0; i < 9; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = R + 0.7 + rng() * 1.1;
    kit.add(sac, new THREE.IcosahedronGeometry(0.22 + rng() * 0.28, 0).scale(1, 1.4, 1),
      Math.cos(angle) * radius, 0.35, Math.sin(angle) * radius);
  }
  kit.build(alive);
  const pit = mesh(alive, groundRing(0, R * 0.55), stain, 0, 0.14, 0);
  const heart = mesh(alive, new THREE.IcosahedronGeometry(1.15, 1).scale(1, 1.35, 1), sac, 0, 1.7, 0);

  const rubble = createKit();
  rubble.add(char, groundRing(0, R + 1.8), 0, 0.06, 0);
  rubble.add(ash, groundRing(R - 0.4, R + 0.2), 0, 0.09, 0);
  for (let i = 0; i < 13; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = rng() * (R + 0.8);
    const size = 0.3 + rng() * 0.55;
    rubble.add(ash, new THREE.DodecahedronGeometry(size, 0).scale(1, 0.55, 1),
      Math.cos(angle) * radius, size * 0.25, Math.sin(angle) * radius, rng(), rng() * 6, rng());
    if (i % 3 === 0) {
      rubble.add(bone, new THREE.ConeGeometry(0.24, 2.2, 5).rotateZ(Math.PI / 2),
        Math.sin(angle) * radius, 0.24, Math.cos(angle) * radius, 0, rng() * 6, 0);
    }
  }
  rubble.build(ruin);

  const bar = createHealthBar(6, planet.colors.enemy);
  bar.object.position.y = 6.4;
  object.add(bar.object);

  let lastHp = null;
  let flash = 0;
  let lastTime = 0;
  return {
    object,
    update({ destroyed, engaged, hp, maxHp, near, yaw }, time) {
      if (lastHp !== null && hp < lastHp) flash = 1;
      flash = Math.max(0, flash - Math.max(0, time - lastTime) * 6);
      lastHp = hp;
      lastTime = time;
      alive.visible = !destroyed;
      ruin.visible = destroyed;
      bar.object.visible = !destroyed && (engaged || near || hp < maxHp);
      bar.set(hp / maxHp, yaw);
      hide.emissive.setHex(0x16060f).lerp(sac.color, flash * 0.55);
      const beat = Math.sin(time * (engaged ? 9 : 2.2));
      heart.scale.setScalar(1 + beat * (engaged ? 0.2 : 0.1));
      heart.rotation.y = time * (engaged ? 2 : 0.5);
      stain.opacity = engaged ? 0.55 + beat * 0.25 : 0.4;
      pit.scale.setScalar(1 + beat * 0.05);
    },
  };
}

function createTower(planet) {
  const object = new THREE.Group();
  const standing = new THREE.Group();
  const ruin = new THREE.Group();
  object.add(standing, ruin);
  const R = STRUCTURE_RADIUS.tower;

  const armour = solid(0x666d88, { emissive: 0x0d0f18 });
  const plate = solid(0x2b2f42);
  const trim = solid(0xaab2cc, { emissive: 0x14161f });
  const eye = glow(planet.colors.enemy);
  const warning = glow(planet.colors.enemy, 0.45);
  const scorched = solid(0x3d3a40);
  const soot = solid(0x141216);

  const base = createKit();
  base.add(warning, groundRing(R + 2.1, R + 2.5), 0, 0.09, 0);
  base.add(plate, new THREE.CylinderGeometry(R + 1.2, R + 1.7, 0.8, 6), 0, 0.4, 0);
  base.add(armour, new THREE.CylinderGeometry(R + 0.4, R + 0.9, 1.2, 6), 0, 1.4, 0);
  base.build(object);

  const body = createKit();
  body.add(armour, new THREE.CylinderGeometry(1.25, 2.1, 10, 6), 0, 7, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    body.add(plate, new THREE.BoxGeometry(0.8, 7, 1.1), x * 2.5, 4.8, z * 2.5, -0.2, angle, 0, 'YXZ');
    body.add(trim, new THREE.ConeGeometry(0.5, 2, 4), x * 3.1, 9, z * 3.1);
  }
  for (const y of [5.5, 9]) body.add(trim, new THREE.CylinderGeometry(2.2 - y * 0.06, 2.2 - y * 0.06, 0.35, 6), 0, y, 0);
  for (const y of [4, 7.2, 10.4]) body.add(eye, new THREE.CylinderGeometry(1.95 - y * 0.065, 1.95 - y * 0.065, 0.18, 6), 0, y, 0);
  body.add(plate, new THREE.CylinderGeometry(2.4, 1.3, 1.1, 8), 0, 12.4, 0);
  body.build(standing);

  // The turret turns to face the player.
  const turret = new THREE.Group();
  turret.position.y = 14.2;
  const head = createKit();
  head.add(armour, new THREE.DodecahedronGeometry(1.9, 0).scale(1.15, 0.85, 1), 0, 0, 0);
  head.add(eye, new THREE.SphereGeometry(0.75, 10, 8), 0, 0, 1.6);
  for (const side of [-1, 1]) {
    head.add(plate, new THREE.CylinderGeometry(0.32, 0.42, 3, 8), side * 1.9, -0.2, 1.1, Math.PI / 2, 0, 0);
    head.add(eye, new THREE.CylinderGeometry(0.24, 0.24, 0.2, 8), side * 1.9, -0.2, 2.65, Math.PI / 2, 0, 0);
    head.add(trim, new THREE.ConeGeometry(0.35, 2.4, 4), side * 1.3, 2, -0.4, 0, 0, -side * 0.35);
  }
  head.build(turret);
  const halo = mesh(standing, new THREE.TorusGeometry(3.1, 0.18, 6, 32).rotateX(Math.PI / 2), trim, 0, 12.2, 0);
  standing.add(turret);
  // Squashed so the turret stays near the top of the default view.
  standing.scale.set(0.9, 0.72, 0.9);

  const wreck = createKit();
  wreck.add(soot, groundRing(0, R + 3.5), 0, 0.07, 0);
  wreck.add(scorched, new THREE.CylinderGeometry(1.7, 2.1, 2.4, 6), 0, 3.1, 0);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    wreck.add(scorched, new THREE.ConeGeometry(0.6, 1.4 + (i % 3) * 0.7, 3),
      Math.sin(angle) * 1.1, 4.8, Math.cos(angle) * 1.1, Math.cos(angle) * 0.25, 0, -Math.sin(angle) * 0.25);
  }
  // The toppled upper half and its head.
  wreck.add(scorched, new THREE.CylinderGeometry(1.2, 1.6, 6.5, 6), 4.6, 1.2, 2, 0, -0.4, Math.PI / 2 - 0.12);
  wreck.add(scorched, new THREE.DodecahedronGeometry(1.7, 0).scale(1.1, 0.75, 1), -3.6, 1, 3.1, 0.5, 0.8, 0.3);
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.4;
    const radius = 2.5 + (i % 4);
    wreck.add(i % 2 ? scorched : soot, new THREE.DodecahedronGeometry(0.35 + (i % 3) * 0.2, 0),
      Math.cos(angle) * radius, 0.3, Math.sin(angle) * radius, i, i * 2, 0);
  }
  wreck.build(ruin);

  const bar = createHealthBar(7, planet.colors.enemy);
  object.add(bar.object);

  // Marks the reach of a rebuilt tower's support.
  const reach = mesh(object, groundRing(TOWER_AURA_RADIUS - 0.4, TOWER_AURA_RADIUS), glow(FRIENDLY, 0.35), 0, 0.12, 0);
  const beacon = mesh(object, new THREE.CylinderGeometry(0.35, 0.35, 24, 8, 8, true), glow(FRIENDLY, 0.3), 0, 22, 0);

  // A rebuilt tower is a signal tower: a dish sweeping the sky, and pulses climbing the beam to the other planets.
  const antenna = new THREE.Group();
  antenna.position.y = 9.9; // on top of the squashed tower
  const dish = createKit();
  dish.add(trim, new THREE.CylinderGeometry(0.22, 0.3, 1.4, 6), 0, -0.6, 0);
  dish.add(armour, new THREE.SphereGeometry(2.6, 14, 5, 0, Math.PI * 2, 0, 1.05).scale(1, 0.75, 1).rotateX(Math.PI).translate(0, 1.95, 0), 0, 0, 0, 0.6, 0, 0);
  dish.add(plate, new THREE.SphereGeometry(2.5, 14, 5, 0, Math.PI * 2, 0, 1.05).scale(1, -0.75, 1).rotateX(Math.PI).scale(1, -1, 1).translate(0, 2.05, 0), 0, 0, 0, 0.6, 0, 0);
  dish.add(trim, new THREE.CylinderGeometry(0.07, 0.07, 2.2, 5), 0, 1.0, 0.7, 0.6, 0, 0);
  dish.add(eye, new THREE.SphereGeometry(0.34, 8, 6), 0, 1.95, 1.35);
  dish.build(antenna);
  object.add(antenna);
  const pulses = Array.from({ length: 3 }, () => mesh(object, new THREE.TorusGeometry(1.6, 0.13, 5, 24).rotateX(Math.PI / 2), glow(FRIENDLY, 0.8), 0, 11, 0));

  const faded = [armour, plate, trim, eye];
  let fade = 1;
  let lastHp = null;
  let flash = 0;
  let lastTime = 0;
  return {
    object,
    update({ destroyed, friendly, engaged, hp, maxHp, near, yaw, aim, hiding }, time) {
      const dt = Math.max(0, Math.min(0.1, time - lastTime));
      lastTime = time;
      if (lastHp !== null && hp < lastHp) flash = 1;
      flash = Math.max(0, flash - dt * 6);
      lastHp = hp;
      standing.visible = !destroyed || friendly;
      ruin.visible = destroyed && !friendly;
      warning.visible = !destroyed || friendly;
      warning.color.setHex(friendly ? FRIENDLY : planet.colors.enemy);
      reach.visible = beacon.visible = antenna.visible = friendly;
      turret.visible = !friendly;
      antenna.rotation.y = time * 0.5;
      pulses.forEach((pulse, i) => {
        const t = (time * 0.35 + i / pulses.length) % 1;
        pulse.visible = friendly;
        pulse.position.y = 11 + t * 20;
        pulse.scale.setScalar(0.7 + t * 1.7);
        pulse.material.opacity = 0.8 * (1 - t);
      });
      reach.material.opacity = 0.25 + Math.sin(time * 2) * 0.1;
      bar.object.visible = !destroyed && (engaged || near || hp < maxHp);
      bar.set(hp / maxHp, yaw);
      // At the foot of the tower, on the camera's side: its top is often off screen or behind the HUD.
      bar.object.position.set(Math.sin(yaw) * (R + 2.4), 2.2, Math.cos(yaw) * (R + 2.4));
      // See-through while it stands between the camera and the player.
      const goal = hiding ? 0.28 : 1;
      fade += (goal - fade) * Math.min(1, dt * 10);
      if (Math.abs(goal - fade) < 0.02) fade = goal;
      for (const material of faded) {
        const transparent = fade < 1;
        if (material.transparent !== transparent) {
          material.transparent = transparent;
          material.depthWrite = !transparent;
          material.needsUpdate = true;
        }
        material.opacity = fade;
      }
      armour.emissive.setHex(0x0d0f18).lerp(eye.color, flash * 0.5);
      turret.rotation.y = engaged ? aim : time * 0.4;
      halo.rotation.y = -time * (engaged ? 2.5 : 0.6);
      halo.position.y = 12.2 + Math.sin(time * 1.7) * 0.25;
      warning.opacity = engaged ? 0.6 + Math.sin(time * 8) * 0.35 : friendly ? 0.9 : 0.35;
      eye.color.setHex(friendly ? FRIENDLY : planet.colors.enemy)
        .multiplyScalar(engaged ? 1.1 + Math.sin(time * 8) * 0.3 : friendly ? 1 : 0.75);
    },
  };
}

function createTreasure(planet) {
  const object = new THREE.Group();
  const gold = solid(0xffc83d, { emissive: 0x553800 });
  const wood = solid(0x7a4f2e);
  const marking = glow(0xffd45e, 0.45);
  mesh(object, groundRing(2.4, 2.75), marking, 0, 0.07, 0);
  mesh(object, new THREE.BoxGeometry(2.2, 1.1, 1.5), wood, 0, 0.55, 0);
  mesh(object, new THREE.BoxGeometry(2.32, 0.22, 1.62), gold, 0, 0.98, 0);
  const lid = new THREE.Group(); // hinged along the back edge
  lid.position.set(0, 1.1, -0.75);
  mesh(lid, new THREE.BoxGeometry(2.25, 0.5, 1.55), wood, 0, 0.25, 0.75);
  mesh(lid, new THREE.BoxGeometry(0.36, 0.58, 1.64), gold, 0, 0.25, 0.75);
  object.add(lid);
  const gem = mesh(object, new THREE.OctahedronGeometry(0.6), glow(0xffe27a), 0, 3.2, 0);

  return {
    object,
    update({ destroyed }, time) {
      lid.rotation.x = destroyed ? -1.9 : 0;
      gem.visible = !destroyed;
      marking.visible = !destroyed;
      gold.color.setHex(destroyed ? 0x77715e : 0xffc83d);
      gold.emissive.setHex(destroyed ? 0x000000 : 0x553800);
      wood.color.setHex(destroyed ? 0x3f3a37 : 0x7a4f2e);
      gem.rotation.y = time * 2;
      gem.position.y = 3.2 + Math.sin(time * 3) * 0.35;
    },
  };
}

const FACTORIES = { lair: createLair, tower: createTower, treasure: createTreasure };
export const createSiteModel = (site, planet) => FACTORIES[site.type](planet, site);

export function disposeModel(scene, object) {
  scene.remove(object);
  object.traverse((child) => {
    child.geometry?.dispose();
    child.material?.dispose();
  });
}
