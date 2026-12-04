// Planet definitions shared by the terrain, combat and station modules. Pure.
// Each planet holds exactly as many prisoners as its station has nodes. src/levels adds more planets.
export const PLANETS = [
  {
    id: 'pale-reach', prisoners: 15, ability: 'jet', boss: 'Crater Tyrant', name: 'Pale Reach', seed: 1031, threat: 1,
    focus: 'laser',      // this planet's station specialises in this weapon
    terrain: 'craters',  // ravines, mountain ridges, ruined walls
    floaters: true,      // loose rocks hovering over the surface (decoration)
    colors: { sky: 0x050813, ground: 0x6b738f, accent: 0x5ee6ff, enemy: 0xff4f6d },
  },
  {
    id: 'cinder-maw', prisoners: 15, ability: 'cloak', boss: 'Magma Matriarch', name: 'Cinder Maw', seed: 4242, threat: 1.5,
    focus: 'forcefield',
    terrain: 'volcanic', // lava rivers with crossings, ravines, mountains
    colors: { sky: 0x100504, ground: 0x8c4a32, accent: 0xffa23d, enemy: 0xa66bff },
  },
  {
    id: 'glass-hollow', prisoners: 15, ability: 'sonic', boss: 'Glass Colossus', name: 'Glass Hollow', seed: 9001, threat: 2,
    focus: 'cryo',
    terrain: 'ice',      // frozen rivers, crystal walls, crevasses
    colors: { sky: 0x04100f, ground: 0x24655f, accent: 0xd59bff, enemy: 0xffd23d },
  },
  {
    id: 'iron-works', prisoners: 14, ability: 'turret', boss: 'Foundry Overlord', name: 'Iron Works', seed: 7777, threat: 2.5,
    focus: 'hellion',
    terrain: 'industrial', // factory walls, drop shafts, conveyor belts
    colors: { sky: 0x0c0905, ground: 0x59554d, accent: 0x7dff9a, enemy: 0xff7a1f },
  },
];

export const planetById = (id) => PLANETS.find((p) => p.id === id) ?? PLANETS[0];
