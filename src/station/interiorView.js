// Draws the walkable station in its own scene (no horizon bend, no post effects) and walks the
// character about it. The rooms are merged into a handful of meshes per rebuild; only a few small groups
// (hologram cores, crew, the dock ring, sparks, wreckage) move each frame.
import * as THREE from 'three';
import {
  DOCK_ID, getStation, repairedNodes, nodeLevel, nextCost, freeCrew, nodeStatus, isTransmitting,
} from './station.js?v=96c8b47';
import {
  SHIP_ID, LOUNGE_ID, CORRIDOR_HALF, interiorLayout, walkableArea, walk, roomAt,
} from './interior.js?v=96c8b47';
import { buildCharacter, poseCharacter, loadCharacter, SCALE, CHARACTERS, strideRate } from '../player/characters.js?v=96c8b47';
import { currentLook } from '../models/figure.js?v=96c8b47';
import { createPad } from '../world/models.js?v=96c8b47';
import { createRng } from '../core/rng.js?v=96c8b47';
import { createKit, createMaterials, mixHex, scaleHex } from './interiorKit.js?v=96c8b47';
import { setSurfaceDetail } from '../fx/surface.js?v=96c8b47';
import {
  consoleBank, weaponRack, missileRack, tankTower, medBed, cryoPod, crates, fabricator, reactorColumn, plant,
  pedestal, holoTable, wallScreen, vent, pylon,
} from './interiorProps.js?v=96c8b47';
import {
  EDGES, edgeOf, leaveBox, spansBetween, wallRun, doorFrame, corridor, cornerPylons, floorRim, floorPlates,
  hullEdges, wreckRoom, dockHub, shipBay,
} from './interiorRooms.js?v=96c8b47';
import { buildCaptive, poseCaptive, kindOf as kinOf } from '../rescue/captives.js?v=96c8b47';
import { createPaths, keepPassable } from './interiorPaths.js?v=96c8b47';
import { createLife } from './refugeeLife.js?v=96c8b47';
import { POSES, takeThings, createBubbles } from './pastimes.js?v=96c8b47';
import { createGraffiti } from './graffiti.js?v=96c8b47';
import { createSpace } from './interiorSpace.js?v=96c8b47';
import { drawTableGame, pickTableGame } from './tableGames.js?v=96c8b47';
import { loungePlaces, poseActivity, stoolFor, layDown, createSnore, TABLE_HEIGHT } from './interiorLounge.js?v=96c8b47';

const SPEED = 11.55;
const CAMERA = new THREE.Vector3(0, 25, 17);
const CH = CORRIDOR_HALF;
const { PI } = Math;
const TALK_RADIUS = 2.4; // walk this close to someone in the lounge to talk to them
const LOUNGE_WARM = 0xffb070;

/** A point in an edge's wall frame (u along it, w towards the room) in the room's own frame. */
const turned = (name, u, w) => {
  const { ry } = EDGES[name];
  return [u * Math.cos(ry) + w * Math.sin(ry), -u * Math.sin(ry) + w * Math.cos(ry)];
};

/** What a node's console looks like, by what it does. */
function tintOf(node) {
  const keys = [...Object.keys(node.add), ...Object.keys(node.mul)];
  if (keys.includes('ability')) return 0xffffff;
  if (keys.some((k) => k.startsWith('start_') || k.startsWith('power_'))) return 0xff6a3d;
  if (keys.some((k) => k.startsWith('tower'))) return 0xd77bff;
  if (keys.some((k) => ['oxygen', 'airDrop', 'towerAir', 'stillAir'].includes(k))) return 0x7fe8f2;
  if (keys.some((k) => ['maxHp', 'regen', 'maxBarrier', 'barrierRegen', 'armor', 'maxShields', 'dodge'].includes(k))) return 0x6dff8a;
  return 0xffd45e;
}

const kindOf = (tint) => ({
  0xffffff: 'ability', 0xff6a3d: 'weapons', 0xd77bff: 'tower', 0x7fe8f2: 'air', 0x6dff8a: 'health',
}[tint] ?? 'utility');

const hashOf = (text) => [...text].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);

/** The hologram that turns over a room's console, by what the room does. Built around the origin. */
function holoCore(kind, tint) {
  const k = createKit();
  const soft = scaleHex(tint, 0.75);
  if (kind === 'weapons') {
    k.octa('holo', tint, 0.7, 0, 0, 0, 1.5);
    k.ring('holo', soft, 0.88, 0.98, 14, 0, 0, 0);
  } else if (kind === 'air') {
    k.ball('holo', soft, 0.62, 0, 0, 0, 1, 1.25, 1, 7);
    k.add('holo', new THREE.RingGeometry(0.85, 0.95, 14), soft, 0, 0, 0, -PI / 2 + 0.5);
  } else if (kind === 'health') {
    k.box('holo', soft, 0.3, 1.0, 0.3, 0, 0, 0);
    k.box('holo', soft, 1.0, 0.3, 0.3, 0, 0, 0);
    k.ring('holo', soft, 0.8, 0.9, 14, 0, 0, 0);
  } else if (kind === 'tower') {
    k.cone('holo', tint, 0.45, 1.2, 5, 0, 0.1, 0);
    k.cone('holo', soft, 0.7, 0.6, 5, 0, -0.35, 0);
    k.ring('holo', soft, 0.88, 0.98, 14, 0, -0.1, 0);
  } else if (kind === 'ability') {
    k.octa('holo', tint, 0.75, 0, 0, 0, 1.6);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2;
      k.octa('holo', soft, 0.16, Math.cos(a) * 1.1, Math.sin(i) * 0.3, Math.sin(a) * 1.1);
    }
  } else {
    k.box('holo', tint, 0.8, 0.8, 0.8, 0, 0, 0, 0.6, 0.6);
    k.ring('holo', soft, 0.88, 1.0, 6, 0, 0, 0);
  }
  return k;
}

export function createInteriorView(game, labelLayer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050d);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x1a1430, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(6, 14, 8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 600);

  const materials = createMaterials();
  // Board games are too small and fiddly for the metal grain the rest of the station has.
  const gameMaterials = { ...materials, solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }) };
  let space = null;
  let spacePlanet = null;

  const station = new THREE.Group();
  scene.add(station);
  const at = { x: 0, z: 0 };
  let heading = Math.PI;
  let layout = null;
  let area = null;
  let pad = null;
  let rig = null;
  let room = null;
  let labels = [];
  let signature = '';
  let time = 0;
  let stride = 0;
  let run = 0;
  // Things that move: all small groups.
  let cores = [];     // hologram cores turning over consoles
  let crew = [];      // the refugees: {rig, phase, snore, things, doing}, in step with life.crew
  let life = null;    // who is where and doing what: refugeeLife.js
  let murals = new Map(); // what they have painted this visit: wall -> {seed, k}
  let paintings = [];     // {art, wall}
  let markers = [];   // pulsing "open this room" holograms
  let flicker = [];   // [meshA, meshB] sparks
  let drifting = [];  // [groupA, groupB] wreckage
  let ring = null;
  let halo = null;
  let lane = [];
  // The lounge: everyone not being played, each busy with something. {id, rig, activity, x, z, face, phase, ring, tag, props, snore}
  let loungers = [];
  let loungeSpots = [];
  let nearby = null;
  let freed = [];
  let wallSpots = [];
  const bubbles = createBubbles(scene);
  let tableGame = 'chess'; // a different board game on the lounge table each visit

  function dress(id = loadCharacter()) {
    if (rig?.id === id && rig.style === currentLook()) return;
    if (rig) {
      scene.remove(rig.model);
      rig.dispose();
    }
    rig = buildCharacter(id);
    rig.paint();
    scene.add(rig.model);
  }

  function clearLoungers() {
    for (const l of loungers) {
      scene.remove(l.rig.model, l.ring, ...l.props);
      l.rig.dispose();
      l.ring.geometry.dispose();
      l.ring.material.dispose();
      for (const prop of l.props) {
        prop.traverse((o) => {
          o.geometry?.dispose();
          o.material?.dispose();
        });
      }
      l.snore?.dispose();
      l.tag.remove();
    }
    labels = labels.filter((label) => !loungers.some((l) => l.tag === label.tag));
    loungers = [];
    nearby = null;
  }

  /** Puts everyone but the current character into the lounge, each at their own pastime. */
  function seatLoungers() {
    clearLoungers();
    if (!loungeSpots.length) return;
    const chosen = rig?.id ?? loadCharacter();
    const idle = Object.keys(CHARACTERS).filter((id) => id !== chosen);
    idle.forEach((id, i) => {
      const place = loungeSpots[i % loungeSpots.length];
      const lounger = buildCharacter(id);
      lounger.paint();
      const props = [];
      let snore = null;
      lounger.model.scale.setScalar(SCALE);
      lounger.model.position.set(place.x, 0, place.z);
      lounger.model.rotation.y = place.face;
      if (place.activity === 'play') props.push(stoolFor(lounger, place.x, place.z));
      if (place.activity === 'sleep') {
        layDown(lounger, place.couch);
        snore = createSnore();
        snore.group.position.set(place.couch.x + place.couch.along[0] * 0.7, 1.25, place.couch.z + place.couch.along[1] * 0.7);
        props.push(snore.group);
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({
        color: LOUNGE_WARM, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      ring.position.set(place.ring.x, 0.07, place.ring.z);
      scene.add(lounger.model, ring, ...props);
      const tag = document.createElement('div');
      tag.className = 'stn-tag open lounger';
      const title = document.createElement('b');
      title.textContent = CHARACTERS[id].name;
      const small = document.createElement('span');
      small.textContent = place.activity === 'sleep' ? 'Wake me to play' : 'Play as me';
      small.hidden = true;
      tag.append(title, small);
      labelLayer.appendChild(tag);
      labels.push({ tag, point: new THREE.Vector3(place.ring.x, 0.1, place.ring.z + 1.1) });
      loungers.push({
        id, rig: lounger, activity: place.activity, x: place.ring.x, z: place.ring.z, at: place,
        face: place.face, phase: i * 3.7, ring, tag, props, snore,
      });
    });
  }

  game.events.on('character:changed', (id) => {
    dress(id);
    seatLoungers();
  });

  game.events.on('look:changed', () => {
    if (!layout || !space) return; // not aboard: it is all rebuilt on arrival
    dress(rig?.id);
    signature = '';
    build();
  });

  function clear() {
    // Their bodies are shared with the ones in the field, so only what is theirs is freed.
    for (const person of crew) {
      station.remove(person.rig.model);
      person.things?.dispose();
      person.snore?.dispose();
      person.rig.dispose();
    }
    for (const { art } of paintings) {
      station.remove(art.mesh);
      art.dispose();
    }
    paintings = [];
    life = null;
    station.traverse((o) => o.geometry?.dispose());
    station.clear();
    labelLayer.replaceChildren();
    cores = [];
    crew = [];
    markers = [];
    flicker = [];
    drifting = [];
    lane = [];
    ring = null;
    halo = null;
    pad = null;
    loungeSpots = [];
    clearLoungers();
    labels = [];
  }

  /** Holds a built kit's meshes in a group at (x, y, z). */
  function held(kit, x, y, z, using = materials) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    kit.build(group, using);
    station.add(group);
    return group;
  }

  function build(stay = false) {
    const before = stay && life ? life.crew.map(({ x, z }) => ({ x, z })) : [];
    clear();
    const { planet, save } = game;
    const state = save.getPlanet(planet.id);
    const open = repairedNodes(planet.id, state);
    const free = freeCrew(planet.id, state, open);
    layout = interiorLayout(planet.id);
    // What blocks the way, and where people have to be able to get to.
    const solids = [];
    const posts = [{ x: layout.rooms.get(SHIP_ID).x, z: layout.rooms.get(SHIP_ID).z - 1 }];
    const homes = [];
    const wallsOf = new Map();
    const block = (r, name, u, width, near, deep) => {
      const [x, z] = turned(name, u, -r.half + 0.4 + (near + deep) / 2);
      const along = name === 'far' || name === 'near';
      solids.push({ x: r.x + x, z: r.z + z, hw: (along ? width : deep - near) / 2, hd: (along ? deep - near : width) / 2 });
    };
    const blockRound = (r, name, u, out, radius) => {
      const [x, z] = turned(name, u, -r.half + 0.4 + out);
      solids.push({ x: r.x + x, z: r.z + z, r: radius });
    };
    /** The bare stretches of wall left in a room, for painting on and leaning against. */
    const bareWalls = (r, slots) => {
      wallsOf.set(r.id, slots.left().map(({ name, u, width }) => {
        const [x, z] = turned(name, u, -r.half + 0.42);
        return { x: r.x + x, z: r.z + z, face: EDGES[name].ry, width, tall: name === 'far', key: `${r.id}:${name}:${Math.round(u * 4)}` };
      }));
    };
    const data = getStation(planet.id);
    const accent = planet.colors.accent;
    const planetSeed = hashOf(planet.id);
    if (spacePlanet !== planet.id) {
      space?.dispose();
      scene.remove(space?.group);
      space = createSpace(accent, planetSeed % 97);
      scene.add(space.group);
      spacePlanet = planet.id;
    }

    const powered = (id) => id === SHIP_ID || id === LOUNGE_ID || open.has(id);
    const kit = createKit();
    const fx = { sparks: [createKit(), createKit()], debris: [createKit(), createKit()] };
    const everyKit = [kit, ...fx.sparks, ...fx.debris];

    // Corridors, and where each one meets a room's edge.
    const gapsOf = new Map();
    for (const r of layout.rooms.values()) gapsOf.set(r.id, { far: [], left: [], right: [], near: [] });
    const doors = [];
    const links = layout.links.map(([from, to]) => {
      const a = layout.rooms.get(from);
      const b = layout.rooms.get(to);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L = Math.hypot(dx, dz);
      const dir = { x: dx / L, z: dz / L };
      const usable = powered(from) || powered(to);
      const both = powered(from) && powered(to);
      const t0 = Math.max(leaveBox(dir.x, dir.z, CH, a.half), leaveBox(dir.x, dir.z, -CH, a.half));
      const t1 = Math.max(leaveBox(-dir.x, -dir.z, CH, b.half), leaveBox(-dir.x, -dir.z, -CH, b.half));
      for (const [room0, d] of [[a, dir], [b, { x: -dir.x, z: -dir.z }]]) {
        const edge = edgeOf(d.x, d.z);
        const t = leaveBox(d.x, d.z, 0, room0.half);
        const px = d.x * t;
        const pz = d.z * t;
        const normal = edge === 'left' || edge === 'right' ? Math.abs(d.x) : Math.abs(d.z);
        const h = usable ? Math.min(room0.half - 0.6, CH / Math.max(0.4, normal) + 0.3) : 0.45;
        const gap = { u: EDGES[edge].u(px, pz), h, edge };
        gapsOf.get(room0.id)[edge].push(gap);
        if (usable && powered(room0.id)) doors.push({ room: room0, px, pz, angle: Math.atan2(d.x, d.z), both });
      }
      return { a, b, L, dir, usable, both, t0, t1, angle: Math.atan2(dx, dz) };
    });
    const rng = createRng(planetSeed);
    for (const link of links) {
      kit.push((link.a.x + link.b.x) / 2, (link.a.z + link.b.z) / 2, link.angle);
      corridor(kit, link, link.usable, link.both, accent, rng);
      kit.pop();
    }

    // Is open space free out there (no room or corridor close by)?
    const clear2 = (x, z) => {
      for (const r of layout.rooms.values()) if (Math.abs(x - r.x) < r.half + 2 && Math.abs(z - r.z) < r.half + 2) return false;
      for (const l of links) {
        const dx = l.b.x - l.a.x;
        const dz = l.b.z - l.a.z;
        const t = Math.max(0, Math.min(1, ((x - l.a.x) * dx + (z - l.a.z) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - l.a.x - dx * t, z - l.a.z - dz * t) < CH + 2.4) return false;
      }
      return true;
    };

    for (const r of layout.rooms.values()) {
      const node = data.node(r.id);
      const isShip = r.id === SHIP_ID;
      const isDock = r.id === DOCK_ID;
      const isLounge = r.id === LOUNGE_ID;
      const isOpen = powered(r.id);
      const status = isShip || isLounge ? 'ship' : nodeStatus(planet.id, state, r.id, open);
      const gaps = gapsOf.get(r.id);
      const rr = createRng(hashOf(r.id) + planetSeed);
      const level = node ? nodeLevel(planet.id, state, r.id, open) : 0;
      const capped = node ? isTransmitting(game.planet.id, state, r.id) : false;
      const tint = node ? tintOf(node) : accent;
      const half = r.half;
      everyKit.forEach((k) => k.push(r.x, r.z));

      // Walls along the far and side edges, with the doorways left open.
      const walls = (heights) => {
        for (const name of ['far', 'left', 'right']) {
          kit.push(0, 0, EDGES[name].ry);
          wallRun(kit, half, gaps[name], heights[name], accent);
          kit.pop();
        }
      };

      if (isShip) {
        const phases = [createKit(), createKit(), createKit()];
        floorPlates(kit, half, 0x4a5680, rr, 0.08);
        const bayGaps = { ...gaps, near: [{ u: 0, h: half, edge: 'near' }] };
        shipBay(kit, phases, half, bayGaps, accent, rr);
        hullEdges(kit, r, bayGaps, accent, rr, clear2, 'bay');
        const bay = new THREE.Group();
        bay.position.set(r.x, 0, r.z);
        station.add(bay);
        pad = createPad(planet, { ship: true });
        pad.object.rotation.y = Math.PI; // the shuttle parks on the near side
        bay.add(pad.object);
        lane = phases.map((p) => held(p, r.x, 0, r.z));
      } else if (isDock) {
        const spin = { ring: createKit(), halo: createKit() };
        floorPlates(kit, half, 0x56638f, rr, 0.1);
        floorRim(kit, half, gaps, accent, 0.5);
        walls({ far: 2.6, left: 2.6, right: 2.6 });
        dockHub(kit, spin, half, accent);
        solids.push({ x: r.x, z: r.z, r: 0.7 });
        for (const s of [-1, 1]) solids.push({ x: r.x + s * (half - 1.2), z: r.z + half - 1.3, hw: 0.45, hd: 0.35 });
        for (const name of ['far', 'left', 'right']) {
          kit.push(0, 0, EDGES[name].ry);
          for (const [a, b] of spansBetween(gaps[name], -half + 0.45, half - 0.45)) {
            if (b - a > 3.2 && name !== 'far') wallScreen(kit, accent, (a + b) / 2, 1.9, Math.min(2.6, b - a - 1), 0.7, 5);
          }
          kit.pop();
        }
        bareWalls(r, allocate(gaps, half));
        cornerPylons(kit, half, accent, 2.3);
        hullEdges(kit, r, gaps, accent, rr, clear2);
        ring = held(spin.ring, r.x, 0, r.z);
        halo = held(spin.halo, r.x, 0, r.z);
      } else if (isLounge) {
        loungeSpots = lounge(kit, r, gaps, rr, accent);
      } else if (isOpen) {
        const kind = kindOf(tint);
        furnish(kit, r, tint, kind, level, gaps, rr, accent, capped);
        cornerPylons(kit, half, accent);
        hullEdges(kit, r, gaps, accent, rr, clear2);
      } else {
        const alive = status === 'available';
        const readyColor = free ? 0x7dffb0 : 0xc88a3a;
        floorPlates(kit, half, alive ? 0x6c5d6a : 0x2c3350, rr, 0.3);
        floorRim(kit, half, gaps, alive ? readyColor : 0x2d3556);
        const breach = wreckRoom(kit, fx, r, gaps, rr, alive, accent);
        solids.push({ ...breach, x: r.x + breach.x, z: r.z + breach.z, loose: true });
        if (alive) {
          const slot = allocate(gaps, half).take(4.4, ['far', 'left', 'right', 'near']);
          if (slot) {
            kit.push(0, 0, EDGES[slot.name].ry);
            kit.push(slot.u - 0.2, -half + 0.4);
            consoleBank(kit, 0x2f3652, 0);
            kit.pop();
            kit.pop();
            block(r, slot.name, slot.u, 4.1, 0, 1.36);
          }
          const group = held(markerKit(readyColor), r.x, 0, r.z);
          markers.push(group);
        }
        hullEdges(kit, r, gaps, 0x39426a, rr, clear2);
      }
      for (const d of doors) {
        if (d.room !== r) continue;
        kit.push(d.px, d.pz, d.angle);
        doorFrame(kit, d.both ? accent : 0xc88a3a, isShip || isDock);
        kit.pop();
      }
      everyKit.forEach((k) => k.pop());

      // A floating name tag.
      const tag = document.createElement('div');
      tag.className = `stn-tag ${isOpen ? 'open' : status}${status === 'available' && free ? ' ready' : ''}`;
      const cost = node ? nextCost(node, level) : null;
      let note = '';
      if (isShip) note = 'Launch from here';
      else if (isLounge) note = 'Change character';
      else if (!isDock) {
        if (isOpen && cost === null) note = capped ? 'Lv 3 · Transmitting' : 'Lv 3 · Max';
        else if (isOpen) note = `Lv ${level} · ${cost} cr`;
        else if (status === 'available') note = free ? 'Assign a refugee' : 'Needs a refugee';
        else note = 'Sealed';
      }
      const title = document.createElement('b');
      title.textContent = isShip ? 'Your ship' : isLounge ? 'Crew lounge' : node.name;
      const small = document.createElement('span');
      small.textContent = note;
      tag.append(title, small);
      labelLayer.appendChild(tag);
      labels.push({ tag, point: new THREE.Vector3(r.x, 0.2, r.z + (isShip ? 0 : r.half * (isLounge ? 0.85 : 0.55))) });
    }

    kit.build(station, materials);
    for (const l of links) if (l.usable) posts.push({ x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2 });
    const kept = keepPassable((list) => walkableArea(layout, open, list), solids, posts, homes);
    freed = solids.filter((s) => !kept.includes(s));
    area = walkableArea(layout, open, kept);
    settle();
    flicker = fx.sparks.map((k) => held(k, 0, 0, 0));
    drifting = fx.debris.map((k) => held(k, 0, 0, 0));
    seatLoungers();

    /** Gives the refugees their day: the open rooms, the dock and the lounge are theirs to wander. */
    function settle() {
      const theirs = {
        rooms: [...layout.rooms.values()].filter((r) => r.id !== SHIP_ID && powered(r.id)),
        corridors: links.filter((l) => l.both && l.a.id !== SHIP_ID && l.b.id !== SHIP_ID).map((l) => [l.a, l.b]),
        solids: kept,
      };
      if (!crew.length) return;
      const rooms = theirs.rooms.map((r) => ({ id: r.id, x: r.x, z: r.z, half: r.half, walls: wallsOf.get(r.id) ?? [] }));
      wallSpots = rooms.flatMap((r) => r.walls);
      for (const wall of wallSpots) {
        const old = murals.get(wall.key);
        if (!old) continue;
        wall.painted = true;
        hang(wall, old.seed).reveal(1);
      }
      life = createLife({ people: crew.map((c, i) => ({ home: c.home, room: c.room, from: before[i] })), rooms, paths: createPaths(theirs), lively: !before.length });
    }

    /**
     * The crew lounge: warm light, sofas along the walls, a bar, a low holo table, plants and a rug.
     * Returns where the idle characters spend their time (station coordinates): see interiorLounge.js.
     */
    function lounge(k, r0, gaps0, rr0, accent0) {
      const half0 = r0.half;
      floorPlates(k, half0, 0x5a4e62, rr0, 0.08);
      floorRim(k, half0, gaps0, LOUNGE_WARM);
      for (const name of ['far', 'left', 'right']) {
        k.push(0, 0, EDGES[name].ry);
        wallRun(k, half0, gaps0[name], name === 'far' ? 2.1 : 1.4, LOUNGE_WARM);
        k.pop();
      }
      // A round rug and the games table in the middle.
      k.disc('solid', 0x3a2a3e, 3.6, 28, 0, 0.02, 0);
      k.ring('glow', scaleHex(LOUNGE_WARM, 0.55), 3.45, 3.6, 28, 0, 0.03, 0);
      const top = TABLE_HEIGHT;
      k.cyl('solid', 0x2a2236, 0.55, 0.75, 0.08, 10, 0, 0.04, 0);
      k.cyl('solid', 0x2a2236, 0.12, 0.16, top - 0.1, 8, 0, top / 2, 0);
      k.cyl('solid', 0x6a5a7a, 0.85, 0.85, 0.08, 16, 0, top - 0.04, 0);
      // Tonight's game, in its own kit: its pieces are too small for the station's culling.
      const board = createKit({ cull: false });
      drawTableGame(board, tableGame, top);
      held(board, r0.x, 0, r0.z, gameMaterials);
      k.pool(LOUNGE_WARM, 0.55, 5.5, 0, 0);
      const slots = allocate(gaps0, half0);
      solids.push({ x: r0.x, z: r0.z, r: 0.85 });
      const at0 = (slot, fn) => {
        k.push(0, 0, EDGES[slot.name].ry);
        k.push(slot.u, -half0 + 0.4);
        fn(k);
        k.pop();
        k.pop();
      };
      const sofa = (kk, width, color) => {
        kk.box('solid', color, width, 0.42, 0.95, 0, 0.21, 0.5);
        kk.box('solid', scaleHex(color, 0.8), width, 0.8, 0.3, 0, 0.6, 0.12);
        for (const side of [-1, 1]) kk.box('solid', scaleHex(color, 0.85), 0.28, 0.62, 0.95, side * (width / 2 - 0.14), 0.31, 0.5);
        for (let c = 0; c < Math.round(width / 1.1); c++) {
          kk.box('solid', mixHex(color, 0xffffff, 0.12), 0.9, 0.14, 0.7, -width / 2 + 0.55 + c * 1.1 + 0.05, 0.49, 0.58);
        }
      };
      const bar = (kk) => {
        kk.box('solid', 0x2a2236, 3.2, 1.05, 0.7, 0, 0.53, 0.45);
        kk.box('solid', 0x8a6a5a, 3.4, 0.08, 0.86, 0, 1.08, 0.45);
        kk.box('glow', LOUNGE_WARM, 3.1, 0.05, 0.05, 0, 0.92, 0.83);
        for (let b = 0; b < 6; b++) {
          const hue = [0x7dffb0, 0xff7ad8, 0xffd45e, 0x7fd8ff][b % 4];
          kk.cyl('holo', hue, 0.08, 0.1, 0.36, 6, -1.2 + b * 0.48, 1.3, 0.2);
        }
        kk.box('solid', 0x1c1828, 3.4, 1.3, 0.12, 0, 1.8, 0.02);
        kk.quad('glow', scaleHex(LOUNGE_WARM, 0.35), 3.2, 0.06, 0, 2.3, 0.09, 0);
      };
      const far = slots.take(3.6, ['far', 'left', 'right', 'near']);
      if (far) { at0(far, (kk) => sofa(kk, 3.4, 0x8a4a5a)); block(r0, far.name, far.u, 3.4, 0, 1); }
      // Where someone can lie on the long sofa: its seat centre, length and facing, in station coordinates.
      let couch = null;
      if (far) {
        const ry = EDGES[far.name].ry;
        const turn = (x, z) => [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
        const [cx, cz] = turn(far.u, -half0 + 0.4 + 0.55);
        couch = { x: r0.x + cx, z: r0.z + cz, along: turn(1, 0), out: turn(0, 1) };
      }
      const side = slots.take(3.4, ['left', 'right', 'far', 'near']);
      if (side) { at0(side, bar); block(r0, side.name, side.u, 3.4, 0, 0.88); }
      const other = slots.take(2.4, ['right', 'left', 'far', 'near']);
      if (other) { at0(other, (kk) => sofa(kk, 2.2, 0x4a5a8a)); block(r0, other.name, other.u, 2.2, 0, 1); }
      for (let i = 0; i < 2; i++) {
        const spot = slots.take(1.0, ['far', 'left', 'right', 'near']);
        if (spot) { at0(spot, (kk) => plant(kk, rr0)); blockRound(r0, spot.name, spot.u, 0, 0.45); }
      }
      bareWalls(r0, slots);
      const places = loungePlaces(r0, couch);
      for (const p of places) if (p.activity !== 'sleep') solids.push({ x: p.x, z: p.z, r: 0.42, loose: true });
      return places;
    }

    /** An open room: floor, walls, console, hologram, worker and the fittings for what it does. */
    function furnish(k, r0, tint0, kind, level0, gaps0, rr0, accent0, capped0 = false) {
      const half0 = r0.half;
      const slots = allocate(gaps0, half0);
      floorPlates(k, half0, 0x55648f, rr0, 0.1);
      floorRim(k, half0, gaps0, accent0);
      for (const name of ['far', 'left', 'right']) {
        k.push(0, 0, EDGES[name].ry);
        wallRun(k, half0, gaps0[name], name === 'far' ? 2.1 : 1.25, accent0);
        k.pop();
      }
      const place = (slot, lx0, lz0, fn) => {
        const edge = EDGES[slot.name];
        k.push(0, 0, edge.ry);
        k.push(slot.u, -half0 + 0.4);
        fn(k);
        k.pop();
        k.pop();
        const x = slot.u + lx0;
        const z = -half0 + 0.4 + lz0;
        const c = Math.cos(edge.ry);
        const s = Math.sin(edge.ry);
        return { x: r0.x + x * c + z * s, z: r0.z - x * s + z * c, ry: edge.ry };
      };
      let main = slots.take(4.4, ['far', 'left', 'right', 'near']);
      let squeeze = 1;
      if (!main) {
        main = slots.take(3.2, ['far', 'left', 'right', 'near']);
        squeeze = 0.74;
      }
      if (!main) {
        main = slots.take(2.3, ['far', 'left', 'right', 'near']);
        squeeze = 0.52;
      }
      if (main) {
        main.u -= 0.2 * squeeze;
        place(main, 0, 0, (kk) => {
          kk.push(0, 0, 0, 0, squeeze);
          consoleBank(kk, tint0, level0, capped0);
          kk.pool(tint0, 0.35 + level0 * 0.12, 2.8, 0, 2);
          if (level0 >= 3) kk.box('glow', 0xffe27a, 4.0, 0.03, 0.05, -0.2, 0.03, 2.9);
          kk.pop();
        });
        block(r0, main.name, main.u + 0.2 * squeeze, 4.1 * squeeze, 0, 1.36 * squeeze);
        const wide = kind === 'tower' || kind === 'ability';
        const hot = holoCore(kind, tint0);
        let hover;
        if (kind === 'tower') hover = place(main, 0, 3.2, (kk) => holoTable(kk, tint0, 3.2));
        else if (kind === 'ability') hover = place(main, 0, 3.2, (kk) => pedestal(kk, tint0, 3.2));
        else hover = place(main, 0, 1.0, () => {});
        const hy = kind === 'tower' ? 1.7 : kind === 'ability' ? 1.95 : 2.4;
        if (wide) solids.push({ x: hover.x, z: hover.z, r: kind === 'tower' ? 1.15 : 1.5 });
        const group = held(hot, hover.x, hy, hover.z);
        group.userData.y = hy;
        cores.push(group);
        // A worker at the console.
        const spot = place(main, wide ? -1.7 : -0.7, 1.98, () => {});
        const index = crew.length;
        const aboard = Object.keys(state.prisoners).filter((id) => state.prisoners[id] === true);
        const person = buildCaptive(planet.id, kinOf(aboard[index % aboard.length] ?? r0.id));
        person.paint();
        person.model.position.set(spot.x, 0, spot.z);
        person.model.rotation.y = spot.ry + PI;
        station.add(person.model);
        const home = { x: spot.x, z: spot.z, face: person.model.rotation.y };
        homes.push(home);
        crew.push({ rig: person, phase: index * 4.3, home, room: r0.id, snore: null, things: null, doing: 'work' });
      }
      const items = {
        weapons: [[2.1, (kk) => weaponRack(kk, tint0), 0.5], [2.0, (kk) => missileRack(kk, tint0), 1.2], [1.2, (kk) => reactorColumn(kk, tint0), 0.75]],
        air: [[1.5, (kk) => tankTower(kk, tint0, 3.4), 1.65], [1.5, (kk) => tankTower(kk, tint0, 2.7), 1.65], [1.5, (kk) => tankTower(kk, tint0, 3.0), 1.65]],
        health: [[2.3, (kk) => { medBed(kk, tint0, -0.55); medBed(kk, tint0, 0.55); }, 2.45], [1.9, (kk) => { cryoPod(kk, tint0, -0.5); cryoPod(kk, tint0, 0.5); }, 1.6], [1.0, (kk) => plant(kk, rr0), 0.4]],
        tower: [[2.6, (kk) => wallScreen(kk, tint0, 0, 1.6, 2.2, 1.1, 7)], [2.4, (kk) => crates(kk, tint0, rr0), 1.1], [1.0, (kk) => vent(kk, 0, 1.4)]],
        ability: [[1.0, (kk) => pylon(kk, tint0, 2.6), 0.35], [1.0, (kk) => pylon(kk, tint0, 2.6), 0.35], [1.0, (kk) => plant(kk, rr0), 0.4]],
        utility: [[2.4, (kk) => fabricator(kk, tint0), 1.3], [2.6, (kk) => crates(kk, tint0, rr0), 1.1], [1.0, (kk) => vent(kk, 0, 1.4)]],
      }[kind];
      // Each with the width it needs and how far it stands out from the wall (nothing: it hangs on it).
      for (const [width, fn, deep] of items) {
        // The far wall last, as it is the one for painting on; but tall posts at the side would lean out of the room.
        const slot = slots.take(width, kind === 'ability' ? ['far', 'left', 'right', 'near'] : ['left', 'right', 'far', 'near']);
        if (!slot) continue;
        place(slot, 0, 0, fn);
        if (deep) block(r0, slot.name, slot.u, width - 0.1, 0, deep);
      }
      bareWalls(r0, slots);
    }
  }

  /** Hangs a painting on a wall, blank until it is revealed. */
  function hang(wall, seed) {
    const art = createGraffiti(game.planet.id, seed, Math.min(wall.tall ? 2.9 : 1.8, wall.width + 0.1));
    art.mesh.position.set(wall.x + Math.sin(wall.face) * 0.05, wall.tall ? 1.02 : 0.66, wall.z + Math.cos(wall.face) * 0.05);
    art.mesh.rotation.y = wall.face;
    station.add(art.mesh);
    paintings.push({ art, wall });
    return art;
  }

  /** Free stretches along each edge between doorways, handed out as furniture is placed. */
  function allocate(gaps, half) {
    const free = {};
    for (const name of Object.keys(EDGES)) free[name] = spansBetween(gaps[name], -half + 0.9, half - 0.9, 0.5).map((s) => [...s]);
    return {
      take(width, order) {
        for (const name of order) {
          let best = -1;
          free[name].forEach((s, i) => {
            if (s[1] - s[0] >= width && (best < 0 || s[1] - s[0] > free[name][best][1] - free[name][best][0])) best = i;
          });
          if (best < 0) continue;
          const [a, b] = free[name][best];
          const mid = (a + b) / 2;
          const u = b - a > width + 2.2 ? (name === 'far' ? mid : a + width / 2) : mid;
          free[name].splice(best, 1, [a, u - width / 2], [u + width / 2, b]);
          return { name, u };
        }
        return null;
      },
      /** The bare stretches left on the walls (there is none on the near side). */
      left() {
        return ['far', 'left', 'right'].flatMap((name) => free[name].filter(([a, b]) => b - a >= 1.3).map(([a, b]) => ({ name, u: (a + b) / 2, width: b - a })));
      },
    };
  }

  /** The refugees go about their day. */
  function refugees(dt) {
    bubbles.start();
    if (life) {
      life.update(dt, at);
      life.crew.forEach((p, i) => {
        const c = crew[i];
        const t = time + c.phase;
        if (c.doing !== p.mode) {
          c.doing = p.mode;
          c.things?.dispose();
          c.things = null;
          if (c.snore) { station.remove(c.snore.group); c.snore.dispose(); c.snore = null; }
          c.art = null;
          const pose = POSES[p.mode];
          if (pose) c.things = takeThings(p.mode, c.rig, gameMaterials);
          if (p.mode === 'nap') { c.snore = createSnore(); station.add(c.snore.group); }
          if (p.mode === 'paint') {
            const { wall } = p.spot;
            const seed = hashOf(wall.key) + Math.floor(Math.random() * 997);
            murals.set(wall.key, { seed });
            c.art = hang(wall, seed);
          }
        }
        const k = Math.min(1, p.clock / (p.until || 1));
        const { manner } = c.rig.body;
        c.rig.model.position.set(p.x, 0, p.z);
        c.rig.model.rotation.y = p.face;
        poseCaptive(c.rig, {
          mode: p.mode === 'walk' ? 'follow' : 'work', time: t, run: p.run, stride: p.stride,
          pose: POSES[p.mode], clock: p.clock, until: p.until, speaking: p.speaking,
        });
        c.things?.update(t * manner.tempo, k);
        if (c.art) {
          c.art.reveal(p.clock / (p.until - 1.5));
          // Done: whatever it was painted over can go.
          if (p.clock > p.until - 1.5) {
            for (const old of paintings.filter((o) => o.wall === p.spot?.wall && o.art !== c.art)) {
              station.remove(old.art.mesh);
              old.art.dispose();
              paintings.splice(paintings.indexOf(old), 1);
            }
            c.art = null;
          }
        }
        if (c.snore) {
          c.snore.group.position.set(p.x + 0.1, 1.15, p.z + 0.1);
          c.snore.update(time);
        }
        if (p.speaking) bubbles.at(i, p.x, 2.55, p.z, p.clock);
      });
    }
    bubbles.end();
  }

  /** The pulsing hologram over a room that can be opened. */
  function markerKit(color) {
    const k = createKit();
    k.ring('holo', color, 1.35, 1.55, 32, 0, 0.1, 0);
    k.ring('holo', scaleHex(color, 0.6), 0.8, 0.9, 24, 0, 0.1, 0);
    k.cone('holo', color, 0.55, 1.0, 4, 0, 2.6, 0, PI);
    k.cyl('holo', scaleHex(color, 0.4), 1.2, 1.2, 2.2, 16, 0, 1.2, 0, 0, 0, 0, true);
    k.octa('holo', mixHex(color, 0xffffff, 0.5), 0.2, 0, 3.4, 0, 1.4);
    return k;
  }

  const key = () => {
    const state = game.save.getPlanet(game.planet.id);
    return `${game.planet.id}:${JSON.stringify(state.station.repaired)}:${JSON.stringify([state.station.signals, state.rebuilt])}:${freeCrew(game.planet.id, state)}:${game.save.credits}`;
  };

  const projected = new THREE.Vector3();

  return {
    scene,
    camera,
    /** For tests and screenshots: a fixed camera {x, y, z, lx, ly, lz} instead of following the walker. */
    debugCamera: null,
    /** Rebuilds the rooms if anything about the station changed. */
    refresh() {
      const next = key();
      if (next === signature) return;
      const stay = signature !== '';
      signature = next;
      build(stay);
    },
    /** Puts the astronaut back in the ship's bay. */
    arrive() {
      signature = '';
      murals = new Map();
      tableGame = pickTableGame(Math.random, tableGame);
      dress();
      this.refresh();
      const bay = layout.rooms.get(SHIP_ID);
      at.x = bay.x;
      at.z = bay.z - 1;
      heading = Math.PI;
      room = SHIP_ID;
      run = stride = 0;
    },
    leave() {
      clear();
      space?.dispose();
      scene.remove(space?.group);
      space = null;
      spacePlanet = null;
      signature = '';
    },
    get room() {
      return room;
    },
    /** The board game on the lounge table this visit; set it (debug console) to rebuild with another. */
    get tableGame() {
      return tableGame;
    },
    set tableGame(name) {
      tableGame = name;
      signature = '';
      this.refresh();
    },
    /** The idle character close enough to swap with, or null. */
    get nearby() {
      return nearby;
    },
    /** For tests and the debug console. */
    position: at,
    get life() { return life; },
    get walls() { return area ? wallSpots : []; },
    get area() { return area; },
    get layout() { return layout; },
    /** Pieces of furniture that had to stop blocking for every room to stay in reach. */
    get freed() { return freed; },
    goTo(id) {
      const target = layout.rooms.get(id);
      at.x = target.x;
      at.z = target.z;
    },
    /** Draw calls and triangles of the station scene, for checking the budget. */
    stats() {
      let meshes = 0;
      let triangles = 0;
      scene.traverse((o) => {
        if (!o.isMesh && !o.isPoints) return;
        meshes++;
        const g = o.geometry;
        triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      return { meshes, triangles: Math.round(triangles) };
    },
    update(dt, stick) {
      time += dt;
      setSurfaceDetail([materials.floor, materials.solid], !game.fx?.saver);
      const amount = Math.min(1, Math.hypot(stick.x, stick.y));
      const moving = amount > 0.01;
      if (moving) {
        walk(area, at, stick.x * SPEED * dt, -stick.y * SPEED * dt);
        const wanted = Math.atan2(stick.x, -stick.y);
        heading += Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading)) * Math.min(1, dt * 14);
        stride += dt * strideRate(SPEED);
      }
      run += ((moving ? 1 : 0) - run) * (1 - Math.exp(-10 * dt));
      // The last room stood in stays selected while crossing a corridor, until well away from it.
      const here = roomAt(layout, at.x, at.z);
      if (here) room = here;
      else if (room) {
        const last = layout.rooms.get(room);
        if (Math.max(Math.abs(at.x - last.x), Math.abs(at.z - last.z)) > last.half + 1.5) room = null;
      }
      poseCharacter(rig, {
        time, stride, run, bank: 0, aim: 0, aimAngle: 0, recoil: 0, hurt: 0, fallen: 0, alive: true, armed: false,
      });
      rig.model.position.set(at.x, 0, at.z);
      rig.model.rotation.set(0, heading, 0);
      rig.model.scale.setScalar(SCALE);

      // The lounge: idle poses, and whoever is in reach turns to face you.
      let best = TALK_RADIUS;
      nearby = null;
      for (const l of loungers) {
        const d = Math.hypot(at.x - l.x, at.z - l.z);
        if (d < best) {
          best = d;
          nearby = l.id;
        }
      }
      for (const l of loungers) {
        const t = time + l.phase;
        const close = l.id === nearby;
        poseCharacter(l.rig, {
          time: t, stride: 0, run: 0, bank: 0, aim: 0, aimAngle: 0, recoil: 0, hurt: 0, fallen: 0, alive: true, armed: false,
        });
        // Whoever is walked up to looks round at you, without leaving what they are doing.
        let look = 0;
        if (close && l.activity !== 'sleep') {
          const want = Math.atan2(at.x - l.at.x, at.z - l.at.z) - l.rig.model.rotation.y;
          look = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(want), Math.cos(want))));
        } else if (close) look = 1;
        poseActivity(l.rig, l.activity, t, look);
        l.snore?.update(time);
        if (l.snore) l.snore.group.visible = !close;
        l.ring.material.opacity = close ? 0.85 + Math.sin(time * 6) * 0.15 : 0.22;
        l.ring.scale.setScalar(close ? 1.1 : 1);
        l.tag.classList.toggle('ready', close);
        l.tag.lastChild.hidden = !close;
      }

      for (const core of cores) {
        core.rotation.y += dt * 1.2;
        core.position.y = core.userData.y + Math.sin(time * 2 + core.userData.y * 3) * 0.1;
      }
      refugees(dt);
      const pulse = 1 + Math.sin(time * 4) * 0.1;
      for (const marker of markers) {
        marker.scale.set(pulse, 1, pulse);
        marker.position.y = Math.sin(time * 3) * 0.08;
      }
      if (flicker.length) {
        flicker[0].visible = Math.sin(time * 17) + Math.sin(time * 5.3) > -0.3;
        flicker[1].visible = Math.sin(time * 13 + 2) + Math.sin(time * 4.1) > -0.3;
      }
      drifting.forEach((group, i) => {
        group.position.y = Math.sin(time * 0.7 + i * 2.4) * 0.28;
        group.rotation.y = Math.sin(time * 0.2 + i) * 0.03;
      });
      if (ring) ring.rotation.y += dt * 0.35;
      if (halo) halo.rotation.y -= dt * 0.9;
      lane.forEach((group, i) => { group.visible = Math.floor(time * 3) % 3 === i; });
      pad?.update({}, time);
      space?.update(time, at.x, at.z);

      const width = game.domElement.clientWidth || innerWidth;
      const height = game.domElement.clientHeight || innerHeight;
      if (camera.aspect !== width / height) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const d = this.debugCamera;
      if (d) {
        camera.position.set(d.x, d.y, d.z);
        camera.lookAt(d.lx, d.ly, d.lz);
      } else {
        camera.position.set(at.x + CAMERA.x, CAMERA.y, at.z + CAMERA.z);
        camera.lookAt(at.x, 0, at.z - 1);
      }
      camera.updateMatrixWorld();
      for (const { tag, point } of labels) {
        projected.copy(point).project(camera);
        const shown = Math.abs(projected.x) < 1.15 && Math.abs(projected.y) < 1.15;
        tag.hidden = !shown;
        if (shown) tag.style.transform = `translate(-50%, 0) translate(${(((projected.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - projected.y) / 2) * height).toFixed(1)}px)`;
      }
    },
  };
}

