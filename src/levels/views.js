// Looks for planets added under src/levels. Filled in by ./index.js.
const views = new Map();

export const registerLevelView = (planetId, view) => views.set(planetId, view);
/** `{enemies, boss, hazard, effects, create, paintGround, paintLiquid}`, all optional, or undefined. */
export const levelView = (planetId) => views.get(planetId);
