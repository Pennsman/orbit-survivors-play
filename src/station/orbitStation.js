// A small model of the current planet's station, hanging in the sky above the horizon.
// It is built from the repair graph and placed relative to the camera, so it is never bent.
// Lighting is baked into vertex colours and everything is merged per layer (about ten draw calls),
// so the sky needs no lights; animation only moves a few whole layers.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOCK_ID, getStation, repairedNodes } from './station.js?v=9b25b7f';
import { MODEL_ASPECT, skyBox } from './layout.js?v=9b25b7f';
import { MODULES, createKit, dockHub, dockedShip, moduleKind, mulberry32, shuttle, truss, wreck } from './stationParts.js?v=9b25b7f';

const DISTANCE = 90; // from the camera: beyond the gameplay area near the top of the view
const ROW = 0.85;    // across spacing, relative to the outward spacing
const MODULE_SCALE = 1.2;
const SHIP_X = -0.97; // the docked ship's centre, outward of the dock

export function createOrbitStation(game) {
  const { THREE, scene, camera } = game;
  const anchor = new THREE.Group(); // faces the camera
  const model = new THREE.Group();  // tilts and drifts inside it
  anchor.add(model);
  scene.add(anchor);

  const light = new THREE.Vector3(-0.35, 0.7, 0.6).normalize();
  const point = new THREE.Vector3();
  const forward = new THREE.Vector3();
  let disposables = [];
  let rig = {};
  let signature = '';
  let time = 0;

  const solid = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const halo = new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  function hashOf(text) {
    let h = 7;
    for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
    return h;
  }

  function build() {
    for (const item of disposables) item.dispose();
    disposables = [];
    rig = {};
    model.clear();

    const planetId = game.planet.id;
    const station = getStation(planetId);
    const done = repairedNodes(planetId, game.save.getPlanet(planetId));
    const accent = new THREE.Color(game.planet.colors.accent);
    const x = {
      glowColor: accent.clone().lerp(new THREE.Color(0xffffff), 0.1),
      coreColor: accent.clone().lerp(new THREE.Color(0xffffff), 0.55),
      haloColor: accent.clone().multiplyScalar(0.8),
      engineHalo: new THREE.Color(0xff8a3a),
      lit: accent.clone().lerp(new THREE.Color(0xffffff), 0.35),
      r: null, index: 0, radar: false,
    };
    const kit = createKit(THREE, light);
    const seed = hashOf(planetId);

    // The station lies on its side: the ship on the left, growing to the right.
    const outs = station.nodes.map((n) => n.at[1]);
    const across = station.nodes.map((n) => n.at[0]);
    const left = SHIP_X - 0.7;
    const right = Math.max(...outs) + 0.4;
    const centerOut = (left + right) / 2;
    const centerAcross = (Math.min(...across) + Math.max(...across)) / 2;
    const position = ([a, out]) => new THREE.Vector3(out - centerOut, (centerAcross - a) * ROW, 0);

    let radarUsed = false;
    station.nodes.forEach((n, index) => {
      const at = position(n.at);
      const online = done.has(n.id);
      x.index = index;
      x.r = mulberry32(seed + index * 7919);
      for (const other of n.links) {
        if (n.id > other) continue;
        const both = online && done.has(other);
        const target = station.node(other);
        const toA = at;
        const toB = position(target.at);
        const r = mulberry32(seed + index * 31 + hashOf(other));
        if (both) truss(THREE, kit, toA, toB, 'full', r, x.glowColor);
        else if (online) truss(THREE, kit, toA, toB, 'half', r, x.glowColor);
        else if (done.has(other)) truss(THREE, kit, toB, toA, 'half', r, x.glowColor);
        else truss(THREE, kit, toA, toB, 'none', r, x.glowColor);
      }
      if (n.id === DOCK_ID) { dockHub(kit, x, at); return; }
      const kind = moduleKind(n, index);
      kit.place(at.x, at.y, at.z, 0, MODULE_SCALE);
      if (online) {
        x.radar = kind === 'comms' && !radarUsed;
        if (x.radar) radarUsed = true;
        MODULES[kind](kit, x);
      } else {
        kit.place(at.x, at.y, at.z, (x.r() - 0.5) * 0.9, MODULE_SCALE);
        wreck(kit, kind, x.r);
      }
    });

    const dockAt = position(station.node(DOCK_ID).at);
    dockedShip(kit, new THREE.Vector3(SHIP_X - centerOut + 0.0, dockAt.y, 0), x);
    shuttle(kit);

    // One mesh per layer.
    const materials = { glow, halo };
    for (const [name, layer] of kit.layers) {
      if (!layer.geos.length) continue;
      const geometry = mergeGeometries(layer.geos, false);
      for (const g of layer.geos) g.dispose();
      disposables.push(geometry);
      const mesh = new THREE.Mesh(geometry, materials[name] ?? solid);
      mesh.frustumCulled = false;
      if (name === 'halo') mesh.renderOrder = 2;
      if (layer.pivot) mesh.position.copy(layer.pivot);
      model.add(mesh);
      rig[name] = mesh;
    }
    rig.path = { rx: (right - left) / 2 - 0.15, rz: 0.75, ry: 0.35 };

    // Normalise so the model fills a box 1 wide and MODEL_ASPECT tall.
    const width = right - left;
    const height = (Math.max(...across) - Math.min(...across)) * ROW + 0.9;
    model.scale.setScalar(Math.min(1 / width, MODEL_ASPECT / height));
  }

  function sync() {
    const state = game.save.getPlanet(game.planet.id);
    const done = repairedNodes(game.planet.id, state);
    const next = `${game.planet.id}:${[...done].join()}`;
    if (next === signature) return;
    signature = next;
    build();
  }

  game.events.on('stats:changed', sync);
  game.events.on('planet:changed', sync);
  game.events.on('run:reset', sync);
  sync();

  return {
    update(dt) {
      time += dt;
      const width = game.domElement.clientWidth || innerWidth;
      const height = game.domElement.clientHeight || innerHeight;
      const box = skyBox(width, height);
      camera.updateMatrixWorld();
      point.set((box.x / width) * 2 - 1, 1 - (box.y / height) * 2, 0.5).unproject(camera)
        .sub(camera.position).normalize();
      anchor.position.copy(camera.position).addScaledVector(point, DISTANCE);
      anchor.quaternion.copy(camera.quaternion);
      // World units covered by one screen pixel at that depth.
      const depth = DISTANCE * point.dot(camera.getWorldDirection(forward));
      const perPixel = (2 * depth * Math.tan((camera.fov * Math.PI) / 360)) / height;
      anchor.scale.setScalar(box.width * perPixel);
      // A gentle rocking keeps the plan recognisable.
      model.rotation.set(0.25 + Math.sin(time * 0.23) * 0.12, Math.sin(time * 0.17) * 0.35, 0.05);
      model.position.y = Math.sin(time * 0.5) * 0.015;

      glow.color.setScalar(0.82 + Math.sin(time * 2.2) * 0.18);
      halo.opacity = 0.34 + Math.sin(time * 2.2 + 1) * 0.1;
      if (rig.ring) rig.ring.rotation.z = time * 0.4;
      if (rig.radar) rig.radar.rotation.y = time * 0.9;
      if (rig.flame) rig.flame.scale.x = 1 + Math.sin(time * 21) * 0.12 + Math.sin(time * 13) * 0.08;
      if (rig.blinkA) rig.blinkA.visible = time % 1.7 < 0.22;
      if (rig.blinkB) rig.blinkB.visible = (time + 0.85) % 1.7 < 0.22;
      if (rig.spark) rig.spark.visible = Math.sin(time * 17) + Math.sin(time * 6.1) > 0.5;
      const ship = rig.shuttle;
      if (ship) {
        const { rx, rz, ry } = rig.path;
        const phase = time * 0.22;
        ship.position.set(Math.cos(phase) * rx, Math.sin(phase * 1.3) * ry, Math.sin(phase) * rz);
        ship.rotation.y = Math.atan2(-Math.cos(phase) * rz, -Math.sin(phase) * rx);
      }
    },
  };
}
