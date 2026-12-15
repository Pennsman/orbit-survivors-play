import * as THREE from 'three';
import './levels/index.js?v=f47e5cd'; // first: adds the extra planets before anything reads the list
import { bendUniforms, bendScene } from './horizonBend.js?v=f47e5cd';
import { PAD_RADIUS, PLAYER_RADIUS, MAP_LAYOUT } from './core/config.js?v=f47e5cd';
import { PLANETS, planetById } from './core/planets.js?v=f47e5cd';
import { moveCircle, beltVector } from './core/map.js?v=f47e5cd';
import { createEvents } from './core/events.js?v=f47e5cd';
import { computeStats } from './core/stats.js?v=f47e5cd';
import { createJoystick } from './player/joystick.js?v=f47e5cd';
import { createCameraRig } from './player/cameraRig.js?v=f47e5cd';
import { createAvatar } from './player/avatar.js?v=f47e5cd';
import { createToolbar } from './ui/toolbar.js?v=f47e5cd';
import { createCombat } from './combat/combat.js?v=f47e5cd';
import { createHud } from './combat/hud.js?v=f47e5cd';
import { generateMap } from './world/mapgen.js?v=f47e5cd';
import { createWorld } from './world/world.js?v=f47e5cd';
import { createSaveStore } from './station/save.js?v=f47e5cd';
import { getStationMods, getCapstoneMods } from './station/station.js?v=f47e5cd';
import { createStationMenu } from './station/stationMenu.js?v=f47e5cd';
import { createOrbitStation } from './station/orbitStation.js?v=f47e5cd';
import { createPost } from './fx/post.js?v=f47e5cd';
import { loadFx } from './fx/settings.js?v=f47e5cd';
import { createPrisoners, isUnlocked } from './rescue/prisoners.js?v=f47e5cd';
import { createPrisonerView } from './rescue/prisonerView.js?v=f47e5cd';
import { createFloaters } from './world/floaters.js?v=f47e5cd';
import { createBelts } from './world/belts.js?v=f47e5cd';
import { createTurretView } from './player/turretView.js?v=f47e5cd';
import { createAbilityButton } from './ui/abilityButton.js?v=f47e5cd';
import { createOrientationGuard } from './ui/orientation.js?v=f47e5cd';
import { createDebugMenu } from './ui/debugMenu.js?v=f47e5cd';
import { createWeaponDemo } from './ui/weaponDemo.js?v=f47e5cd';
import { createPace, pixelRatio } from './fx/pace.js?v=f47e5cd';
import { createAudio } from './audio/audio.js?v=f47e5cd';
import { loadCharacter } from './player/characters.js?v=f47e5cd';
import { traitOf } from './player/traits.js?v=f47e5cd';
import { createExtraction } from './world/extraction.js?v=f47e5cd';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
const save = createSaveStore();
// Add ?unlock to the address to travel anywhere while play testing.
const unlockAll = new URLSearchParams(location.search).has('unlock');
const pauses = new Set();
const newRun = () => ({ level: 1, xp: 0, time: 0, kills: 0, airUsed: 0, earned: 0, mods: [], weapons: {}, evos: {}, evoPending: [] });
const startPlanet = planetById(save.currentPlanetId);

// Shared context handed to every module. See CONTRACT.md.
const game = {
  THREE,
  scene,
  camera,
  renderer,
  domElement: renderer.domElement,
  uiRoot: document.getElementById('ui'),
  events: createEvents(),
  fx: loadFx(),
  save,
  planet: startPlanet,
  map: generateMap(startPlanet),
  run: newRun(),
  player: { x: 0, z: 0, hp: 0, barrier: 0, shields: 0, alive: true, moving: false, dirX: 0, dirZ: -1 },
  stats: null,
  character: loadCharacter(),

  pause: (reason) => pauses.add(reason),
  resume: (reason) => pauses.delete(reason),
  isPaused: () => pauses.size > 0,
  /** Whether the stick should be ignored: anything but walking the station pauses it. */
  inputBlocked: () => pauses.size > 0 && !(pauses.size === 1 && pauses.has('station')),

  /** Adds an object to the scene with the horizon bend applied to its materials. */
  addBent(object) {
    bendScene(object);
    scene.add(object);
    return object;
  },

  /** Map position -> render position (the player is always at the render origin). */
  toRender(x, z, target = new THREE.Vector3()) {
    return target.set(x - game.player.x, target.y, z - game.player.z);
  },

  refreshStats() {
    const stationMods = getStationMods(game.planet.id, save.getPlanet(game.planet.id));
    const previousMax = game.stats?.maxHp;
    // Capstones bought on any planet's station work everywhere.
    game.stats = computeStats(stationMods, getCapstoneMods(save.planetStates()), traitOf(game.character).mods, ...game.run.mods);
    const { player, stats } = game;
    // Gaining max hp also grants that hp.
    if (previousMax !== undefined && stats.maxHp > previousMax) player.hp += stats.maxHp - previousMax;
    player.hp = Math.min(player.hp, stats.maxHp);
    player.barrier = Math.min(player.barrier, stats.maxBarrier);
    game.events.emit('stats:changed', stats);
  },

  /** Ends the current run and puts the player back beside the landing pad. */
  resetRun() {
    pauses.clear();
    game.run = newRun();
    game.stats = null;
    const { start } = game.map;
    Object.assign(game.player, { x: start.x, z: start.z + PAD_RADIUS + 4, alive: true, moving: false, dirX: 0, dirZ: -1, chill: 0 });
    game.refreshStats();
    game.player.hp = game.stats.maxHp;
    game.player.barrier = game.stats.maxBarrier;
    game.player.shields = Math.floor(game.stats.maxShields);
    joystick.reset();
    game.events.emit('run:reset');
  },

  canTravel: (planetId) => unlockAll || save.allUnlocked || isUnlocked(save, planetId),

  travel(planetId) {
    game.planet = planetById(planetId);
    save.currentPlanetId = game.planet.id;
    game.map = generateMap(game.planet);
    save.useLayout(game.planet.id, MAP_LAYOUT);
    world.loadPlanet();
    game.resetRun();
    game.events.emit('planet:changed', game.planet);
    game.events.emit('toast', { text: `Arrived at ${game.planet.name}` });
  },
};

game.refreshStats();
game.events.on('character:changed', (id) => {
  game.character = id;
  game.refreshStats();
  game.player.hp = game.stats.maxHp;
});

const joystick = createJoystick(game);
const rig = createCameraRig(game);
const hud = createHud(game);
const combat = createCombat(game);
const avatar = createAvatar(game, combat);
const world = createWorld(game, combat);
const stationMenu = createStationMenu(game, { joystick: () => joystick });
const orbit = createOrbitStation(game);
createToolbar(game, { rig, bendUniforms });
const post = createPost(game);
game.prisoners = createPrisoners(game);
const prisonerView = createPrisonerView(game);
const floaters = createFloaters(game, combat);
const belts = createBelts(game);
game.events.on('run:reset', () => game.prisoners.reset());
const turretView = createTurretView(game, combat);
const abilityButton = createAbilityButton(game, combat);
const orientation = createOrientationGuard(game);
const weaponDemo = createWeaponDemo(game, { combat });
createDebugMenu(game, { combat, stationMenu, weaponDemo });
game.sound = createAudio(game, { combat, stationMenu });
const extraction = createExtraction(game, { avatar, onArrive: () => stationMenu.arrive() });
save.useLayout(game.planet.id, MAP_LAYOUT);
world.loadPlanet();
game.resetRun();

let escorted = 0;
game.events.on('player:died', ({ cause } = {}) => {
  game.pause('dead');
  joystick.reset();
  hud.showGameOver(() => game.resetRun(), { cause, recaptured: escorted });
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const move = { x: 0, z: 0 };
const belt = { x: 0, z: 0 };
function step(dt) {
  const { player } = game;
  orientation.update();
  game.sound.update();
  if (stationMenu.isOpen()) {
    stationMenu.update(game.inputBlocked() ? 0 : dt);
    hud.update(dt);
    return;
  }
  if (!game.isPaused() && player.alive) {
    rig.toWorld(joystick.read(), move);
    const ability = combat.sim.ability;
    if (ability.locksMovement()) {
      // The stick aims an aimed ability (a turret is bolted down); others steer themselves.
      if (ability.aiming()) ability.aim(move.x, move.z);
      player.moving = !ability.aiming();
    } else {
      const amount = Math.hypot(move.x, move.z);
      player.moving = amount > 0.01;
      if (player.moving) {
        player.dirX = move.x / amount;
        player.dirZ = move.z / amount;
        const distance = game.stats.moveSpeed * ability.moveFactor() * (player.chill > 0 ? 0.55 : 1) * dt;
        moveCircle(game.map, player, move.x * distance, move.z * distance, PLAYER_RADIUS);
      }
    }
    if (!ability.aiming() && beltVector(game.map, player.x, player.z, belt)) {
      moveCircle(game.map, player, belt.x * dt, belt.z * dt, PLAYER_RADIUS);
    }
    game.run.time += dt;
    escorted = game.prisoners.followers().length; // counted before a death releases them
    combat.update(dt);
    game.prisoners.update(dt);
  } else if (extraction.arriving) {
    combat.draw(dt);
  }
  // The world still redraws while paused; it must only advance gameplay when unpaused.
  avatar.update(dt);
  extraction.update(dt);
  turretView.update(dt);
  abilityButton.update();
  const ability = combat.ability();
  rig.update(dt, ability.id === 'turret' && ability.active > 0 && player.alive);
  world.update(dt);
  belts.update(dt);
  floaters.update(dt);
  prisonerView.update(dt);
  orbit.update(dt);
  hud.update(dt);
}

const pace = createPace(game);
const clock = new THREE.Clock();
// Hit-stop: big impacts freeze the action for a few frames, so they land with weight.
let hitstop = 0;
let hitstopCooldown = 0;
game.events.on('hitstop', (seconds) => {
  if (hitstopCooldown > 0 || (game.fx?.shake ?? 1) <= 0) return;
  hitstop = Math.max(hitstop, Math.min(0.09, seconds));
  hitstopCooldown = 0.35; // back-to-back blasts must not stutter the game
});
game.events.on('run:reset', () => { hitstop = hitstopCooldown = 0; });
renderer.setAnimationLoop((now) => {
  if (!pace.due(now)) return; // faster screens only make the phone hotter
  const real = Math.min(clock.getDelta(), 0.05);
  hitstopCooldown = Math.max(0, hitstopCooldown - real);
  let dt = real;
  if (hitstop > 0) {
    hitstop -= real;
    dt *= 0.06;
  }
  step(dt);
  if (orientation.upright()) return; // covered by the turn-your-phone screen
  if (stationMenu.isOpen()) stationMenu.render(renderer);
  else post.render(dt);
});

document.getElementById('loading')?.remove();
document.getElementById('load-error')?.remove(); // a slow load that got there in the end

// Handle for debugging from the console.
game.debug = { step, combat, extraction, station: stationMenu, world, rig, joystick, post, floaters, planets: PLANETS };
window.game = game;
