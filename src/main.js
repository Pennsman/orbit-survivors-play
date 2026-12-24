import * as THREE from 'three';
import './levels/index.js?v=96c8b47'; // first: adds the extra planets before anything reads the list
import { bendUniforms, bendScene } from './horizonBend.js?v=96c8b47';
import { PAD_RADIUS, PLAYER_RADIUS, MAP_LAYOUT } from './core/config.js?v=96c8b47';
import { PLANETS, planetById } from './core/planets.js?v=96c8b47';
import { moveCircle, beltVector } from './core/map.js?v=96c8b47';
import { createEvents } from './core/events.js?v=96c8b47';
import { computeStats } from './core/stats.js?v=96c8b47';
import { createJoystick } from './player/joystick.js?v=96c8b47';
import { createCameraRig } from './player/cameraRig.js?v=96c8b47';
import { createAvatar } from './player/avatar.js?v=96c8b47';
import { createToolbar } from './ui/toolbar.js?v=96c8b47';
import { createCombat } from './combat/combat.js?v=96c8b47';
import { createHud } from './combat/hud.js?v=96c8b47';
import { generateMap } from './world/mapgen.js?v=96c8b47';
import { createWorld } from './world/world.js?v=96c8b47';
import { createSaveStore } from './station/save.js?v=96c8b47';
import { getStationMods, getSignalMods, refundCapstones } from './station/station.js?v=96c8b47';
import { createStationMenu } from './station/stationMenu.js?v=96c8b47';
import { createOrbitStation } from './station/orbitStation.js?v=96c8b47';
import { createPost } from './fx/post.js?v=96c8b47';
import { loadFx } from './fx/settings.js?v=96c8b47';
import { currentLook, setLook } from './models/figure.js?v=96c8b47';
import { createPrisoners, isUnlocked } from './rescue/prisoners.js?v=96c8b47';
import { createPrisonerView } from './rescue/prisonerView.js?v=96c8b47';
import { createFloaters } from './world/floaters.js?v=96c8b47';
import { createBelts } from './world/belts.js?v=96c8b47';
import { createTurretView } from './player/turretView.js?v=96c8b47';
import { createPauseMenu } from './ui/pauseMenu.js?v=96c8b47';
import { createSettings } from './ui/settings.js?v=96c8b47';
import { createTitle } from './ui/title.js?v=96c8b47';
import { createResults } from './ui/results.js?v=96c8b47';
import { createHints } from './ui/hints.js?v=96c8b47';
import { createHaptics } from './ui/haptics.js?v=96c8b47';
import { createAbilityButton } from './ui/abilityButton.js?v=96c8b47';
import { createOrientationGuard } from './ui/orientation.js?v=96c8b47';
import { createDebugMenu } from './ui/debugMenu.js?v=96c8b47';
import { createWeaponDemo } from './ui/weaponDemo.js?v=96c8b47';
import { createPace, createQuality, pixelRatio } from './fx/pace.js?v=96c8b47';
import { createAudio } from './audio/audio.js?v=96c8b47';
import { loadCharacter } from './player/characters.js?v=96c8b47';
import { traitOf } from './player/traits.js?v=96c8b47';
import { createExtraction } from './world/extraction.js?v=96c8b47';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
const save = createSaveStore();
const refunded = refundCapstones(save);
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
    // Signal towers on the other planets send their bonuses here.
    game.stats = computeStats(stationMods, getSignalMods(save.planetStates(), game.planet.id), traitOf(game.character).mods, ...game.run.mods);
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
setLook(game.fx.look);
game.events.on('settings:changed', () => {
  if (game.fx.look === currentLook()) return;
  setLook(game.fx.look);
  game.events.emit('look:changed', currentLook());
});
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
game.haptics = createHaptics(game);
const hints = createHints(game);
const results = createResults(game);

/** The station without flying there: from the title screen or after a run ends. */
function visitStation() {
  extraction.skip();
  stationMenu.open();
}
const settings = createSettings(game, {
  onReset() {
    save.reset();
    game.travel(PLANETS[0].id);
    openTitle();
  },
});
const title = createTitle(game, { onPlay: () => game.resetRun(), onStation: visitStation, onSettings: () => settings.open() });
createPauseMenu(game, {
  atStation: () => stationMenu.isOpen(),
  onSettings: () => settings.open(),
  onEndRun: () => {
    game.resetRun();
    openTitle();
  },
  onTitle: () => {
    game.resetRun(); // leaves the station
    openTitle();
  },
});
function openTitle() {
  extraction.skip();
  Object.assign(game.player, { dirX: 0.25, dirZ: 0.97 }); // facing the camera
  title.open();
}
game.events.on('run:complete', ({ bonus, level }) => results.show({
  won: true, title: 'Beamed up', bonus,
  note: bonus ? `Safe aboard. Reaching level ${level} adds ${level}% to what you earned.` : 'Safe aboard.',
  actions: [{ text: 'To the station', glyph: 'home', main: true }],
}));
save.useLayout(game.planet.id, MAP_LAYOUT);
world.loadPlanet();
game.resetRun();
openTitle();
if (refunded) game.events.emit('toast', { text: `Signal towers now carry capstones: ${refunded} credits returned` });

let escorted = 0;
game.events.on('player:died', ({ cause } = {}) => {
  game.pause('dead');
  joystick.reset();
  results.show({
    title: cause === 'air' ? 'Out of oxygen' : 'Overrun',
    note: escorted ? `${escorted > 1 ? `${escorted} prisoners were` : 'Your prisoner was'} recaptured where you fell.`
      : cause === 'air' ? 'Get back to the landing pad before the air runs out.' : 'The swarm got you this time.',
    actions: [
      { text: 'Station', glyph: 'home', run: () => { game.resetRun(); visitStation(); } },
      { text: 'Try again', glyph: 'retry', main: true, run: () => game.resetRun() },
    ],
  });
});

addEventListener('resize', () => {
  if (!innerWidth || !innerHeight) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let loading = document.getElementById('loading');
let drawn = 0;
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
  avatar.update(dt, title.isOpen());
  extraction.update(dt);
  turretView.update(dt);
  abilityButton.update();
  const ability = combat.ability();
  if (title.isOpen()) titleCamera(dt);
  else rig.update(dt, ability.id === 'turret' && ability.active > 0 && player.alive);
  world.update(dt);
  belts.update(dt);
  floaters.update(dt);
  prisonerView.update(dt);
  orbit.update(dt);
  hud.update(dt);
  hints.update(dt);
}

// Behind the title screen the camera drifts low around the astronaut, who stands to the right of the menu.
let drift = 0;
function titleCamera(dt) {
  drift += dt;
  const angle = 0.5 + Math.sin(drift * 0.06) * 0.35;
  camera.position.set(Math.sin(angle) * 13, 5.2, Math.cos(angle) * 13);
  const wide = innerWidth > innerHeight;
  camera.lookAt(0, wide ? 2.6 : 0.5, 0);
  if (wide) camera.translateX(-3.6);
  if (camera.fov !== 44) {
    camera.fov = 44;
    camera.updateProjectionMatrix();
  }
  bendUniforms.uBendForward.value.set(-Math.sin(angle), -Math.cos(angle));
}

game.lively = () => title.isOpen() || extraction.arriving || extraction.launching; // paused, but worth drawing smoothly
const pace = createPace(game);
const quality = createQuality(game, (share) => renderer.setPixelRatio(pixelRatio() * share));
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
  const elapsed = clock.getDelta();
  quality.frame(elapsed);
  const real = Math.min(elapsed, 0.05);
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
  if (loading && ++drawn > 3) { // the first frames compile shaders; keep them behind the loading screen
    const cover = loading;
    loading = null;
    cover.classList.add('done');
    setTimeout(() => cover.remove(), 500);
  }
});

// A phone short of memory can drop the graphics; three.js rebuilds them once the browser hands them back.
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  game.pause('graphics');
});
renderer.domElement.addEventListener('webglcontextrestored', () => game.resume('graphics'));

document.getElementById('load-error')?.remove(); // a slow load that got there in the end

// Handle for debugging from the console.
game.debug = { step, combat, extraction, station: stationMenu, title, results, settings, quality, world, rig, joystick, post, floaters, planets: PLANETS };
window.game = game;
