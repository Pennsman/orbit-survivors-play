// Persistent progress. Pure apart from the injected storage (localStorage by default).
import { PLANETS } from '../core/planets.js?v=65cfb4c';

export const SAVE_KEY = 'orbit.save.v3';
export const SAVE_VERSION = 3;

const MAX_CREDITS = 1e12;

// Merely reading `localStorage` throws when the browser blocks storage.
function defaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const entries = (v) => (isObject(v) ? Object.entries(v).filter(([key]) => key !== '__proto__') : []);
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.min(MAX_CREDITS, Math.floor(v)) : 0);
const flags = (raw) => Object.fromEntries(entries(raw).filter(([, value]) => value === true));
const MAX_NODE_LEVEL = 3;
const levels = (raw) => Object.fromEntries(entries(raw)
  .filter(([, value]) => Number.isInteger(value) && value >= 1)
  .map(([key, value]) => [key, Math.min(MAX_NODE_LEVEL, value)]));
const text = (v) => (typeof v === 'string' ? v : '');
const knownPlanet = (id) => PLANETS.some((p) => p.id === id);

const freshData = () => ({ version: SAVE_VERSION, credits: 0, currentPlanetId: PLANETS[0].id, planets: {} });

// Where a recaptured prisoner is held, and how strong that prison is (1..5, when known).
const positions = (raw) => Object.fromEntries(entries(raw)
  .filter(([, p]) => Number.isFinite(p?.x) && Number.isFinite(p?.z))
  .map(([key, p]) => [key, {
    x: p.x, z: p.z, ...(Number.isInteger(p.level) && p.level >= 1 && { level: Math.min(5, p.level) }),
  }]));

// `signals`: node ids whose bonus the planet's signal towers send to the other planets. `capstones` were once
// bought with credits; station.js pays them back. Both are kept only when there are some.
const station = (raw) => {
  const signals = flags(raw?.signals);
  const capstones = flags(raw?.capstones);
  return {
    repaired: levels(raw?.repaired),
    ...(Object.keys(signals).length && { signals }),
    ...(Object.keys(capstones).length && { capstones }),
  };
};

// Coins lying on the ground: [x, z, value].
const coins = (raw) => (Array.isArray(raw) ? raw : [])
  .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && count(c[2]))
  .slice(0, 400)
  .map(([x, z, value]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, count(value)]);

const cleanPlanet = (raw) => ({
  sites: flags(raw?.sites),
  rebuilt: flags(raw?.rebuilt),
  prisoners: flags(raw?.prisoners), // cage id -> rescued
  cages: positions(raw?.cages),     // cage id -> where a recaptured prisoner is now held
  station: station(raw?.station), // open node id -> level, and what is transmitted
  explored: text(raw?.explored),
  ...(coins(raw?.coins).length && { coins: coins(raw.coins) }),
  // Map shape the fog and cage spots belong to.
  ...(count(raw?.layout) && { layout: count(raw.layout) }),
});

/** Turns whatever was stored into valid data, keeping every field that is usable. */
function parse(stored) {
  let raw;
  try {
    raw = JSON.parse(stored);
  } catch {
    return freshData();
  }
  if (!isObject(raw) || raw.version !== SAVE_VERSION) return freshData();
  const data = freshData();
  data.credits = count(raw.credits);
  if (raw.allUnlocked === true) data.allUnlocked = true;
  if (knownPlanet(raw.currentPlanetId)) data.currentPlanetId = raw.currentPlanetId;
  for (const [id, planet] of entries(raw.planets)) data.planets[id] = cleanPlanet(planet);
  return data;
}

export function createSaveStore(storage = defaultStorage()) {
  let data;
  try {
    data = parse(storage?.getItem(SAVE_KEY) ?? 'null');
  } catch {
    data = freshData();
  }

  const store = {
    get credits() {
      return data.credits;
    },
    addCredits(n) {
      const amount = count(Math.round(n));
      if (!amount) return;
      data.credits = count(data.credits + amount);
      store.commit();
    },
    spend(n) {
      if (!Number.isInteger(n) || n < 0 || n > data.credits) return false;
      data.credits -= n;
      store.commit();
      return true;
    },
    /** Set from the debug menu: every planet can be travelled to. */
    get allUnlocked() {
      return data.allUnlocked === true;
    },
    unlockAllPlanets() {
      data.allUnlocked = true;
      store.commit();
    },
    get currentPlanetId() {
      return data.currentPlanetId;
    },
    set currentPlanetId(id) {
      data.currentPlanetId = id;
      store.commit();
    },
    /** Live state for one planet; call commit() after changing it. */
    getPlanet(id) {
      if (!Object.hasOwn(data.planets, id)) data.planets[id] = cleanPlanet();
      return data.planets[id];
    },
    /** `[planetId, state]` for every planet with saved progress (signals reach every other planet). */
    planetStates() {
      return Object.entries(data.planets);
    },
    isSiteDone(planetId, siteId) {
      return store.getPlanet(planetId).sites[siteId] === true;
    },
    /** Returns true only the first time, so rewards cannot be paid twice. */
    completeSite(planetId, siteId) {
      if (store.isSiteDone(planetId, siteId)) return false;
      store.getPlanet(planetId).sites[siteId] = true;
      store.commit();
      return true;
    },
    isRebuilt(planetId, siteId) {
      return store.getPlanet(planetId).rebuilt[siteId] === true;
    },
    /** A destroyed tower made friendly. */
    rebuildSite(planetId, siteId) {
      store.getPlanet(planetId).rebuilt[siteId] = true;
      store.commit();
    },
    isRescued(planetId, cageId) {
      return store.getPlanet(planetId).prisoners[cageId] === true;
    },
    rescuedCount(planetId) {
      return Object.keys(store.getPlanet(planetId).prisoners).length;
    },
    rescuePrisoner(planetId, cageId) {
      const planet = store.getPlanet(planetId);
      planet.prisoners[cageId] = true;
      delete planet.cages[cageId];
      store.commit();
    },
    /** Where a recaptured prisoner is held now, or null for the original cage. */
    cagePosition(planetId, cageId) {
      return store.getPlanet(planetId).cages[cageId] ?? null;
    },
    moveCage(planetId, cageId, x, z, level) {
      store.getPlanet(planetId).cages[cageId] = { x, z, ...(Number.isInteger(level) && { level }) };
      store.commit();
    },
    /** Drops anything tied to positions on an older map shape. Progress itself is kept. */
    useLayout(planetId, layout) {
      const planet = store.getPlanet(planetId);
      if (planet.layout === layout) return;
      planet.layout = layout;
      planet.cages = {};
      planet.explored = '';
      delete planet.coins;
      store.commit();
    },
    /** Minimap fog of war, as an opaque string owned by the world module ('' if none). */
    getExplored(planetId) {
      return store.getPlanet(planetId).explored;
    },
    setExplored(planetId, explored) {
      const planet = store.getPlanet(planetId);
      if (typeof explored !== 'string' || explored === planet.explored) return;
      planet.explored = explored;
      store.commit();
    },
    /** Coins left on the ground, as `[x, z, value]`: they wait there until picked up. */
    getCoins(planetId) {
      return store.getPlanet(planetId).coins ?? [];
    },
    /** `write` false leaves storing it to the next commit. */
    setCoins(planetId, list, write = true) {
      const planet = store.getPlanet(planetId);
      const clean = coins(list);
      if (clean.length) planet.coins = clean;
      else delete planet.coins;
      if (write) store.commit();
    },
    commit() {
      try {
        storage?.setItem(SAVE_KEY, JSON.stringify(data));
      } catch {
        // Storage full or blocked: progress lasts for this session only.
      }
    },
    reset() {
      data = freshData();
      store.commit();
    },
  };
  return store;
}
