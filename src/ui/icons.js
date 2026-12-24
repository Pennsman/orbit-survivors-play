// Every icon in the interface, drawn as small inline SVGs so nothing has to be fetched.
// Paths sit on a 24x24 grid. `f:` before a path fills it; the rest are stroked in the current colour.
import { TAGS } from '../combat/catalog.js?v=65cfb4c';

const GLYPHS = {
  // Status
  heart: ['f:M12 20.5 4.2 12.8a4.9 4.9 0 0 1 7-6.9l.8.8.8-.8a4.9 4.9 0 0 1 7 6.9z'],
  air: ['M8.5 9.5h7v9a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z', 'M12 9.5V6M9 6h6M9.5 3.5h5', 'M8.5 13.5h7'],
  shield: ['M12 3.2 19 6v5.4c0 4.4-2.9 7.6-7 9.4-4.1-1.8-7-5-7-9.4V6z'],
  armor: ['M6 4.5 12 7l6-2.5 1.5 5L17 12v7.5H7V12L4.500 9.500z', 'M12 7v12'],
  dodge: ['M4 8h9M2.500 12H11M4 16h9', 'm14 6 6 6-6 6'],
  coin: ['M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z', 'f:m12 7.500 1.400 3.100 3.100 1.400-3.100 1.400-1.400 3.100-1.400-3.100L7.500 12l3.100-1.400z'],
  skull: ['M12 3.500c-4.600 0-7.500 3-7.500 7 0 2.600 1.200 4.300 3 5.400v3.600h9v-3.600c1.800-1.100 3-2.800 3-5.400 0-4-2.900-7-7.500-7z', 'f:M9 9.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM15 9.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z', 'M10.500 19.500V17M13.500 19.500V17'],
  clock: ['M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z', 'M12 7.500V12l3 2'],
  person: ['M12 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', 'M5 20c.4-4 3-6 7-6s6.600 2 7 6'],
  lair: ['M12 3.500 20.500 12 12 20.500 3.500 12z', 'f:m12 8.500 3.500 3.500-3.500 3.500L8.500 12z'],
  threat: ['M12 4 21 19.500H3z', 'M12 10v4.500M12 17v.2'],
  tower: ['M8 20.500 9.500 9h5L16 20.500zM7.500 9V4.500h2V6h1.500V4.500h2V6h1.500V4.500h2V9z'],
  treasure: ['M4 10.500C4 7.500 6 6 8 6h8c2 0 4 1.500 4 4.500v8H4z', 'M4 12h16M12 10.500v3.500'],
  star: ['f:m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z'],
  pad: ['M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z', 'M9 8v8M15 8v8M9 12h6'],
  ship: ['M12 2.500c3 2.500 4 6 4 9.500l3 3.500v3l-4.500-1.500h-5L5 18.500v-3L8 12c0-3.500 1-7 4-9.500z', 'M12 8v3M10.500 19.500 12 22l1.500-2.500'],
  // Controls
  pause: ['f:M7 5h3.500v14H7zM13.500 5H17v14h-3.500z'],
  play: ['f:M7.500 4.500 19.500 12l-12 7.500z'],
  gear: ['M12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z', 'M12 3v2.800M12 18.200V21M3 12h2.800M18.200 12H21M5.600 5.600l2 2M16.400 16.400l2 2M18.400 5.600l-2 2M7.600 16.400l-2 2'],
  home: ['M4 11.500 12 4.500l8 7', 'M6.500 10v9.500h11V10', 'M10.500 19.500V14h3v5.500'],
  close: ['m6 6 12 12M18 6 6 18'],
  back: ['M14.500 5 8 12l6.500 7'],
  sound: ['f:M4 9.500h3.500L12 5.500v13l-4.500-4H4z', 'M15 9c1.500 1.700 1.500 4.300 0 6M17.500 6.500c3 3.200 3 7.800 0 11'],
  music: ['M9 18V6l10-2v12', 'f:M6.500 15.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM16.500 13.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'],
  lock: ['M6.500 11h11v9h-11z', 'M8.500 11V8a3.500 3.500 0 0 1 7 0v3'],
  check: ['m5 12.500 4.500 4.500L19 7.500'],
  retry: ['M19 12a7 7 0 1 1-2.200-5.100', 'M19.500 3.500V8H15'],
  globe: ['M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z', 'M3.500 12h17M12 3.500c-5 5-5 12 0 17M12 3.500c5 5 5 12 0 17'],
  move: ['M12 3v18M3 12h18', 'm9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3'],
  // Upgrades
  might: ['f:M13.500 2.500 5 13.500h5.500L9 21.500l9-11.500h-5.500z'],
  cooldown: ['M12 5.500a7.500 7.500 0 1 0 7.500 7.500', 'M12 9v4h3.500', 'm15 3 4.500 2.500L17 10'],
  projectiles: ['M5 19 9.500 5M12 19V4M19 19 14.500 5', 'M8 7.500 9.500 5l2 2M13 6l1.500-1.500L17 7'],
  regen: ['M12 5v14M5 12h14', 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z'],
  barrier: ['M4 17a8 8 0 0 1 16 0z', 'M7.500 17a4.500 4.500 0 0 1 9 0', 'M2.500 20h19'],
  moveSpeed: ['m4 6 6 6-6 6M11 6l6 6-6 6'],
  pickup: ['M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z', 'M6 8h4M14 8h4'],
  luck: ['M12 11.500C9 11 7 9.500 7 7.200A2.600 2.600 0 0 1 12 6a2.600 2.600 0 0 1 5 1.200c0 2.300-2 3.800-5 4.300z', 'M12 12.500c-3 .5-5 2-5 4.300A2.600 2.600 0 0 0 12 18a2.600 2.600 0 0 0 5-1.200c0-2.300-2-3.800-5-4.300z'],
  repair: ['M14.500 4.500a5 5 0 0 0-5.500 6.800L4 16.300 7.700 20l5-5a5 5 0 0 0 6.800-5.500L16.500 12 12 7.500z'],
  // Weapons, then one for each type of weapon and for drones
  blaster: ['M3 9h13l2.500 2H21v3h-9l-1 5H6.500l1-5H3z'],
  laser: ['M3 21 15 9', 'M15 3v3M21 9h-3M19.500 4.500 17 7', 'f:M15 6.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'],
  orbital: ['f:M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', 'M12 4a8 8 0 1 0 8 8', 'f:M18 4.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
  meteor: ['M20 4 13 11M15 3.500 11 8M20.500 9 16 13', 'M9 10.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'],
  field: ['M3.500 17a8.500 8.500 0 0 1 17 0', 'M7 17a5 5 0 0 1 10 0', 'M2 20h20M12 4.500V8.500'],
  cryo: ['M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9', 'm9.500 4.500 2.500 2 2.500-2M9.500 19.500l2.500-2 2.500 2'],
  missile: ['M19.500 4.500c-5 0-8.500 2.500-11.500 7.500l4 4c5-3 7.500-6.500 7.500-11.500z', 'M8 12H4.500l3-4.500M12 16v3.500l4.500-3M6.500 17.500 4 20'],
  dice: ['M5 5h14v14H5z', 'f:M8.500 7.300a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zM12 10.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zM15.500 14.100a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z'],
  flame: ['M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.500-3.500 2-5.500 1.500.5 2 1.500 2 2.500C12 9 12.500 6 12 3z'],
  blade: ['M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z', 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', 'M12 3.500v5M20.500 12h-5M12 20.500v-5M3.500 12h5'],
  vine: ['M12 21c0-6-5-5-5-10 0-3 2-5 5-8', 'M7.500 13C5 13 3.500 11.500 3 9c2.500 0 4 1 4.500 4zM10.500 17c1-3 3.500-4.500 8-4-1 3.500-3.500 5-8 4zM9 7.500C11 5 14 4.500 17 6c-2 2.500-5 3-8 1.500z'],
  wave: ['M5 9c2 1.800 2 4.200 0 6M9 6.500c3.500 3 3.500 8 0 11M13.500 4c5 4.500 5 11.500 0 16'],
  mine: ['M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', 'M12 3v4M12 17v4M3 12h4M17 12h4M5.600 5.600 8.500 8.500M15.500 15.500l2.900 2.900M18.400 5.600l-2.900 2.900M8.500 15.500l-2.900 2.900'],
  bolt: ['f:M13.500 2.500 5 13.500h5.500L9 21.500l9-11.500h-5.500z'],
  venom: ['M12 3c3.500 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11z', 'M9 14.500a3 3 0 0 0 3 3'],
  sun: ['f:M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2.500V5M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700'],
  moon: ['M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10z'],
  ghost: ['M5.500 20V11a6.500 6.500 0 0 1 13 0v9l-2.200-1.800L14.200 20 12 18.200 9.800 20l-2.100-1.800z', 'M9.800 11v1M14.200 11v1'],
  bell: ['M6 17c1.500-1.500 1.500-3 1.500-6a4.500 4.500 0 0 1 9 0c0 3 0 4.500 1.500 6z', 'M10.500 20h3M12 6.500V4'],
  burst: ['m12 2.500 2 5.500 5.500-2.500-2.500 5.500 5 1.500-5 2 2.500 5.500-5.500-2.500-2 5-2-5-5.500 2.500L7 14.500l-5-2L7 11 4.500 5.500 10 8z'],
  trap: ['M4 18h16M6 18l1.500-7 2 3.500L12 9l2.500 5.500 2-3.500L18 18'],
  drone: ['M8.500 9.500h7v6h-7z', 'M8.500 10.500 5 7.500M15.500 10.500 19 7.500M2.500 7h5M16.500 7h5M10 15.500V18M14 15.500V18', 'f:M12 11.200a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z'],
};

const WEAPON_GLYPHS = {
  blaster: 'blaster', laser: 'laser', orbital: 'orbital', bombard: 'meteor', forcefield: 'field', cryo: 'cryo',
  missile: 'missile', dice: 'dice', flamer: 'flame', chakram: 'blade', rivet: 'projectiles', leech: 'vine', repulsor: 'wave',
  mine: 'mine', arc: 'bolt', venom: 'venom', rail: 'laser', saw: 'blade', sunbeam: 'sun', nova: 'burst', sunmarks: 'sun',
  corona: 'sun', eclipse: 'moon', thornring: 'vine', rotorhalo: 'blade', deathknell: 'bell', spirits: 'ghost',
  hauntpack: 'ghost', poltergeist: 'ghost', symbiote: 'venom',
};
const TYPE_GLYPHS = {
  Projectile: 'projectiles', Beam: 'laser', Explosive: 'burst', Satellite: 'orbital', Trap: 'trap', Aura: 'field',
};
const STAT_GLYPHS = {
  might: 'might', cooldown: 'cooldown', projectiles: 'projectiles', maxHp: 'heart', regen: 'regen', maxBarrier: 'barrier',
  barrierRegen: 'barrier', armor: 'armor', maxShields: 'shield', dodge: 'dodge', moveSpeed: 'moveSpeed',
  pickupRadius: 'pickup', luck: 'luck', creditGain: 'coin', oxygen: 'air', airDrop: 'air', towerAir: 'air',
  stillAir: 'air', towerGun: 'tower', towerChill: 'tower', towerHeal: 'tower', towerMight: 'tower', ability: 'star',
  abilityCooldown: 'star',
};

export const ICON_NAMES = Object.freeze(Object.keys(GLYPHS));

/** The markup of an icon; it takes its size from the font (1em) and its colour from the text. */
export function iconSvg(name) {
  const shapes = (GLYPHS[name] ?? GLYPHS.star).map((d) => (d.startsWith('f:')
    ? `<path d="${d.slice(2)}" fill="currentColor" stroke="none"/>`
    : `<path d="${d}"/>`)).join('');
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
}

/** The icon as an element. */
export function icon(name, className = '') {
  const box = document.createElement('span');
  box.className = `icon-box ${className}`.trim();
  box.innerHTML = iconSvg(name);
  return box;
}

/** `drone` weapons share a glyph unless they have one of their own. */
export function weaponGlyph(id, drone = false) {
  return WEAPON_GLYPHS[id] ?? (drone ? 'drone' : TYPE_GLYPHS[TAGS[id]?.[1]] ?? 'burst');
}

export const statGlyph = (stat) => STAT_GLYPHS[stat] ?? 'star';

/** The icon for a level-up card (combat/upgrades.js). */
export function cardGlyph(card, drone = false) {
  if (card.weapon) return weaponGlyph(card.weapon, drone);
  if (card.kind === 'heal') return 'repair';
  if (card.kind === 'credits') return 'coin';
  return statGlyph(card.stat);
}

/** The icon for a station room, by what it gives. */
export function nodeGlyph({ add = {}, mul = {} }) {
  const [key = ''] = [...Object.keys(add), ...Object.keys(mul)];
  const weapon = key.match(/^(?:start|power|cooldown)_(.+)$/)?.[1];
  return weapon ? (weapon === 'drones' ? 'drone' : weaponGlyph(weapon, !WEAPON_GLYPHS[weapon])) : statGlyph(key);
}
