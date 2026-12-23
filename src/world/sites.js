// Small site rules. Pure.

export const LOOT_RADIUS = 3.5;
export const CACHE_CREDITS = 60; // before the planet's threat and the creditGain stat
export const CACHE_COINS = 15;
export const LAIR_CREDITS = CACHE_CREDITS * 1.5; // a lair's hoard, before threat and creditGain
export const LAIR_COINS = 18;

export const cacheReward = (planet, creditGain = 1) => Math.round(CACHE_CREDITS * planet.threat * creditGain);

/** The closest few of each site type, so edge pointers stay uncluttered. `sites` need `type` and `distance`. */
export function nearestPerType(sites, limit = 2) {
  const counts = {};
  return [...sites]
    .sort((a, b) => a.distance - b.distance)
    .filter((site) => (counts[site.type] = (counts[site.type] ?? 0) + 1) <= limit);
}
