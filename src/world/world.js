// Draws the current planet (sky, terrain, pad, sites), loots caches, and keeps the minimap and its fog.
import { PAD_RADIUS, REVEAL_RADIUS, TOWER_REVEAL_RADIUS, VIEW_RADIUS } from '../core/config.js?v=f47e5cd';
import { createRebuildPrompt } from './rebuildPrompt.js?v=f47e5cd';
import { createTerrain } from './terrain.js?v=f47e5cd';
import { createSky } from './sky.js?v=f47e5cd';
import { createPad, createSiteModel, disposeModel } from './models.js?v=f47e5cd';
import { createPointers } from './pointers.js?v=f47e5cd';
import { createMinimap } from './minimap.js?v=f47e5cd';
import { createFog } from './fog.js?v=f47e5cd';
import { createFeatures } from './features.js?v=f47e5cd';
import { createSolids } from './solids.js?v=f47e5cd';
import { themeFor } from './theme.js?v=f47e5cd';
import { HAZARDS, hazardKind } from '../combat/hazards.js?v=f47e5cd';
import { cacheReward, nearestPerType, LOOT_RADIUS, CACHE_COINS } from './sites.js?v=f47e5cd';

const LABELS = { lair: 'Lair', tower: 'Tower', treasure: 'Cache' };
const SIGNAL_RANGE = 180;  // a caged prisoner's distress call carries this far
const ROAR_RANGE = 220;    // and a boss can be heard this far off
const MODELLED = ['lair', 'tower', 'treasure'];
const CAGE_COLOR = '#7dffb0';
const SAVE_SECONDS = 5;    // how often new exploration is written out
const CHECK_SECONDS = 0.5; // how often the save is checked for a reset
const REVEAL_STEP = 2;     // distance walked before the fog is updated again
const BAR_RANGE = 40;      // structures this close show their health bar
const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

export function createWorld(game, combat) {
  const sky = createSky(game);
  const features = createFeatures(game);
  const solids = createSolids(game, combat, (list) => features.shadows(list));
  const pointers = createPointers(game);
  const minimap = createMinimap(game);
  const prompt = createRebuildPrompt(game, combat);
  let current = null;
  let time = 0;
  let wasPaused = false;

  const stored = (planetId) => game.save.getExplored?.(planetId) ?? '';

  function loadFog(state, text) {
    state.fog = createFog(state.map, text);
    state.saved = text;
    state.dirty = false;
    state.revealed = null;
    minimap.setMap(state.map, themeFor(state.planet), state.fog.cells);
  }

  /**
   * Writes new exploration to the save. If the stored value is not what this module last saw
   * (the save was reset), the fog is reloaded from it instead of overwriting it.
   */
  function syncFog(write) {
    if (!current) return;
    const { planet } = current;
    const text = stored(planet.id);
    if (text !== current.saved) {
      loadFog(current, text);
      return;
    }
    if (!write || !current.dirty) return;
    game.save.setExplored?.(planet.id, current.fog.encode());
    current.saved = stored(planet.id);
    current.dirty = false;
    current.sinceSave = 0;
  }

  function reveal(x, z, radius) {
    const added = current.fog.reveal(x, z, radius);
    if (!added.length) return;
    current.dirty = true;
    minimap.reveal(added);
  }

  function unload() {
    if (!current) return;
    syncFog(true);
    current.terrain.dispose();
    for (const model of [current.pad, ...current.entries.map((e) => e.model)]) disposeModel(game.scene, model.object);
    pointers.clear();
    current = null;
  }

  function loadPlanet() {
    unload();
    const { planet, map } = game;
    sky.setPlanet(planet);
    const pad = createPad(planet);
    // Cages, the boss and hazard fields move, so other modules draw them.
    const entries = map.sites.filter((site) => MODELLED.includes(site.type))
      .map((site) => ({ site, model: createSiteModel(site, planet) }));
    for (const model of [pad, ...entries.map((e) => e.model)]) {
      model.object.visible = false;
      game.addBent(model.object);
    }
    current = {
      planet, map, pad, entries,
      terrain: createTerrain(game, planet, map),
      sinceSave: 0,
      sinceCheck: 0,
    };
    loadFog(current, stored(planet.id));
    // Rebuilt towers keep watch from the moment you arrive.
    for (const { site } of entries) {
      if (game.save.isRebuilt(planet.id, site.id)) reveal(site.x, site.z, TOWER_REVEAL_RADIUS);
    }
  }

  /** Live enemies that a rebuilt tower can see, for the minimap. */
  function sighted(towers) {
    const pool = towers.length ? combat.enemies?.() : null;
    const blips = [];
    for (let i = 0; i < (pool?.count ?? 0); i++) {
      const e = pool.items[i];
      if (towers.some((t) => (t.x - e.x) ** 2 + (t.z - e.z) ** 2 <= TOWER_REVEAL_RADIUS ** 2)) blips.push(e);
    }
    return blips;
  }

  function loot(site) {
    if (!game.save.completeSite(current.planet.id, site.id)) return;
    // The credit bonus is applied as each coin is picked up.
    combat.scatterCredits(site.x, site.z, cacheReward(current.planet), CACHE_COINS);
    game.events.emit('toast', { text: 'Cache burst open! Grab the coins' });
  }

  function draw(dt) {
    const { player, camera, save } = game;
    const { planet, map, pad, entries, fog } = current;
    // Ground direction from the player towards the camera.
    const flat = Math.hypot(camera.position.x, camera.position.z) || 1;
    const viewX = camera.position.x / flat;
    const viewZ = camera.position.z / flat;
    const yaw = Math.atan2(viewX, viewZ);

    const place = (model, at) => {
      game.toRender(at.x, at.z, model.object.position);
      const distance = Math.hypot(at.x - player.x, at.z - player.z);
      model.object.visible = distance < VIEW_RADIUS - 6;
      return distance;
    };

    const padDistance = place(pad, map.start);
    if (pad.object.visible) pad.update({}, time);

    const structures = new Map((combat.structures?.() ?? []).map((s) => [s.id, s]));
    const discovered = [];
    const watchers = [];
    for (const { site, model } of entries) {
      const structure = structures.get(site.id);
      const destroyed = structure?.destroyed || save.isSiteDone(planet.id, site.id);
      const friendly = site.type === 'tower' && Boolean(structure?.friendly);
      if (friendly) watchers.push(site);
      const distance = place(model, site);
      if (model.object.visible) {
        const rx = site.x - player.x;
        const rz = site.z - player.z;
        const toward = rx * viewX + rz * viewZ;
        const aside = Math.abs(rz * viewX - rx * viewZ);
        model.update({
          destroyed,
          friendly,
          engaged: !destroyed && Boolean(structure?.engaged),
          hp: structure?.hp ?? 1,
          maxHp: structure?.maxHp || 1,
          near: distance < BAR_RANGE,
          yaw,
          aim: Math.atan2(-rx, -rz),
          hiding: !destroyed && toward > 2 && toward < 32 && aside < 8,
        }, time);
      }
      if (fog.isExplored(site.x, site.z)) {
        discovered.push({ id: site.id, type: site.type, x: site.x, z: site.z, done: destroyed, friendly, distance });
      }
    }

    const colors = { lair: hex(planet.colors.enemy), tower: hex(planet.colors.accent), treasure: '#ffd45e' };
    const target = (key, at, distance, label, color) => ({
      key, x: at.x - player.x, z: at.z - player.z, distance, label, color,
    });
    const targets = nearestPerType(discovered.filter((s) => !s.done))
      .map((s) => target(s.id, s, s.distance, LABELS[s.type], colors[s.type]));
    // Caged prisoners show once seen on the map or once their signal is in range.
    const cages = (game.prisoners?.list() ?? [])
      .filter((p) => p.state === 'caged' || p.state === 'free') // freed but not yet picked up still need you
      .map((p) => ({
        id: p.id, type: 'cage', x: p.x, z: p.z, done: false,
        distance: Math.hypot(p.x - player.x, p.z - player.z), seen: fog.isExplored(p.x, p.z),
      }))
      .filter((p) => p.seen || p.distance <= SIGNAL_RANGE);
    const nearest = [...cages].sort((a, b) => a.distance - b.distance)[0];
    if (nearest) {
      targets.push(target(nearest.id, nearest, nearest.distance, nearest.seen ? 'Prisoner' : 'Signal', CAGE_COLOR));
    }
    discovered.push(...cages);
    // A hazard that is everywhere (global) has no fields to mark.
    const everywhere = Boolean(HAZARDS[hazardKind(planet)]?.global);
    for (const site of map.sites) {
      const distance = Math.hypot(site.x - player.x, site.z - player.z);
      const seen = fog.isExplored(site.x, site.z);
      if (site.type === 'hazard' && seen && !everywhere) {
        discovered.push({ id: site.id, type: site.type, x: site.x, z: site.z, done: false, distance });
      }
      if (site.type !== 'boss') continue;
      const done = save.isSiteDone(planet.id, site.id);
      if (!seen && distance > ROAR_RANGE) continue;
      discovered.push({ id: site.id, type: 'boss', x: site.x, z: site.z, done, distance });
      if (!done && distance > BAR_RANGE) targets.push(target(site.id, site, distance, seen ? 'Boss' : 'Roar', '#ff2f55'));
    }
    const escorting = game.prisoners?.followers().length ?? 0;
    if (padDistance > PAD_RADIUS) {
      targets.push(target('pad', map.start, padDistance, escorting ? 'Ship' : 'Pad', escorting ? CAGE_COLOR : '#e8edff'));
    }
    pointers.update(targets);
    minimap.update(dt, player, discovered, sighted(watchers));
  }

  game.events.on('run:reset', () => {
    minimap.shrink();
    syncFog(true);
  });

  game.events.on('tower:rebuilt', ({ x, z }) => {
    if (!current) return;
    reveal(x, z, TOWER_REVEAL_RADIUS);
    syncFog(true);
    game.events.emit('toast', { text: 'Tower rebuilt: it maps the area and spots enemies' });
  });

  addEventListener('pagehide', () => syncFog(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') syncFog(true);
  });

  return {
    loadPlanet,
    update(dt) {
      if (!current || current.map !== game.map) return;
      time += dt;
      const { player } = game;
      const paused = game.isPaused();
      current.sinceSave += dt;
      current.sinceCheck += dt;
      if ((paused && !wasPaused) || current.sinceSave >= SAVE_SECONDS) syncFog(true);
      else if (current.sinceCheck >= CHECK_SECONDS) {
        current.sinceCheck = 0;
        syncFog(false);
      }
      wasPaused = paused;

      const last = current.revealed;
      if (!last || Math.hypot(player.x - last.x, player.z - last.z) >= REVEAL_STEP) {
        current.revealed = { x: player.x, z: player.z };
        reveal(player.x, player.z, REVEAL_RADIUS);
      }

      if (!paused && player.alive) {
        for (const { site } of current.entries) {
          if (site.type !== 'treasure') continue;
          if (Math.hypot(site.x - player.x, site.z - player.z) > LOOT_RADIUS) continue;
          if (!game.save.isSiteDone(current.planet.id, site.id)) loot(site);
        }
      }

      sky.update(dt);
      current.terrain.update(player, dt);
      features.update(player);
      solids.update(dt);
      draw(dt);
      prompt.update();
    },
  };
}
