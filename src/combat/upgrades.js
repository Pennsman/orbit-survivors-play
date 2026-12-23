// Level-up choices and their rarity. Pure: no three, no DOM.
import { WEAPON_IDS, MAX_WEAPONS, MAX_SHIELDS, DODGE_CAP } from '../core/config.js?v=960f7a5';
import { WEAPONS, MAX_LEVEL, carried, describeLevelUp, unlockOf } from './weapons.js?v=960f7a5';
import { EVOS, EVO_LEVEL, TAGS } from './catalog.js?v=960f7a5';

export const RARITIES = Object.freeze([
  { id: 'common', name: 'Common', color: '#b8c2d8', weight: 81 },
  { id: 'uncommon', name: 'Uncommon', color: '#55e072', weight: 14 },
  { id: 'rare', name: 'Rare', color: '#3da5ff', weight: 4 },
  { id: 'epic', name: 'Epic', color: '#c45cff', weight: 0.85 },
  { id: 'legendary', name: 'Legendary', color: '#ffb020', weight: 0.15 },
].map(Object.freeze));

// What a weapon card of each rarity gives.
export const UPGRADE_LEVELS = Object.freeze([1, 1, 1, 2, 2]);
export const NEW_LEVEL = Object.freeze([1, 1, 2, 2, 3]);
export const WEAPON_BONUS = Object.freeze([0, 0.12, 0.28, 0.45, 0.8]);

const pct = (v) => `${Math.round(Math.abs(v - 1) * 100)}%`;

// `values` is per rarity; null means the passive is not offered at that rarity.
export const PASSIVES = Object.freeze([
  { id: 'might', name: 'Overclock', op: 'mul', values: [1.08, 1.12, 1.18, 1.28, 1.45], text: (v) => `+${pct(v)} all weapon damage`, weight: 7 },
  { id: 'cooldown', name: 'Quick Cycle', op: 'mul', values: [0.94, 0.915, 0.88, 0.83, 0.75], text: (v) => `-${pct(v)} weapon cooldown`, weight: 6, ok: (s) => s.cooldown > 0.45 },
  { id: 'projectiles', name: 'Multiplier', op: 'add', values: [null, null, null, 1, 2], text: (v) => `+${v} bolt, beam, orb, strike and drone`, weight: 9, ok: (s) => s.projectiles < 4 },
  { id: 'maxHp', name: 'Plating', op: 'add', values: [15, 25, 40, 60, 100], text: (v) => `+${v} max HP`, weight: 5 },
  { id: 'regen', name: 'Nanobots', op: 'add', values: [0.4, 0.7, 1.1, 1.8, 3], text: (v) => `+${v} HP per second`, weight: 4 },
  { id: 'maxBarrier', name: 'Barrier Cell', op: 'add', values: [12, 20, 32, 50, 85], text: (v) => `+${v} barrier (recharges after 15s unhurt)`, weight: 2.5 },
  { id: 'armor', name: 'Armor Plate', op: 'add', values: [1, 2, 3, 4, 6], text: (v) => `+${v} armor: every hit does ${v} less`, weight: 2.5, ok: (s) => s.armor < 20 },
  { id: 'maxShields', name: 'Ward Charge', op: 'add', values: [null, 1, 1, 2, 3], text: (v) => `+${v} shield: blocks a whole hit, returns in 10s`, weight: 3, ok: (s) => s.maxShields < MAX_SHIELDS },
  { id: 'dodge', name: 'Sidestep', op: 'add', values: [0.04, 0.06, 0.09, 0.12, 0.18], text: (v) => `+${Math.round(v * 100)}% chance to dodge a hit`, weight: 2, ok: (s) => s.dodge < DODGE_CAP },
  { id: 'moveSpeed', name: 'Thrusters', op: 'mul', values: [1.05, 1.08, 1.11, 1.15, 1.22], text: (v) => `+${pct(v)} move speed`, weight: 4, ok: (s) => s.moveSpeed < 12 },
  { id: 'pickupRadius', name: 'Tractor Beam', op: 'mul', values: [1.18, 1.28, 1.42, 1.65, 2], text: (v) => `+${pct(v)} pickup radius`, weight: 4, ok: (s) => s.pickupRadius < 25 },
  { id: 'luck', name: 'Lucky Charm', op: 'add', values: [0.06, 0.1, 0.16, 0.25, 0.4], text: (v) => `+${Math.round(v * 100)} luck (rarer cards)`, weight: 2.5, ok: (s) => s.luck < 1 },
  { id: 'creditGain', name: 'Prospector', op: 'add', values: [0.1, 0.18, 0.28, 0.42, 0.7], text: (v) => `+${Math.round(v * 100)}% credits earned`, weight: 2.5 },
].map(Object.freeze));

const ORDINARY = Object.freeze(WEAPON_IDS.filter((id) => !unlockOf(id)));
const HEAL = Object.freeze([0.25, 0.35, 0.5, 0.75, 1]);
const BOUNTY = Object.freeze([10, 20, 35, 60, 120]);

/** Chance weights per rarity; luck (0..~1.5) moves weight toward the rare end. */
export function rarityWeights(luck = 0) {
  const l = Math.max(0, Math.min(1.5, luck));
  return RARITIES.map((r, i) => r.weight * (i === 0 ? 1 - 0.3 * l : 1 + l * i * 0.6));
}

function weightedIndex(rng, weights) {
  let roll = rng() * weights.reduce((sum, w) => sum + w, 0);
  let i = 0;
  while (i < weights.length - 1 && roll >= weights[i]) roll -= weights[i++];
  return i;
}

export const rollRarity = (rng, luck) => weightedIndex(rng, rarityWeights(luck));

function weaponCard(id, owned, rarity) {
  const def = WEAPONS[id];
  const from = owned ?? 0;
  const to = from ? Math.min(MAX_LEVEL, from + UPGRADE_LEVELS[rarity]) : NEW_LEVEL[rarity];
  const bonus = WEAPON_BONUS[rarity];
  let change = from ? describeLevelUp(id, from, to) : def.desc;
  if (EVOS[id] && from < EVO_LEVEL && to >= EVO_LEVEL) change += ' · choose an evolution';
  const what = def.drone ? 'drone' : 'weapon';
  const tags = TAGS[id] ? ` · ${TAGS[id].join(' ')}` : '';
  return {
    key: `weapon:${id}`, kind: from ? 'upgrade' : 'new', weapon: id, from, to, bonus, rarity,
    name: def.name, color: def.color,
    tag: from ? `Lv ${from} → ${to === MAX_LEVEL ? 'MAX' : to}` : `New ${what} · Lv ${to}${tags}`,
    desc: bonus ? `${change} · +${Math.round(bonus * 100)}% ${def.name} power` : change,
  };
}

function passiveCard(p, rarity) {
  const value = p.values[rarity];
  return {
    key: `passive:${p.id}`, kind: 'passive', stat: p.id, op: p.op, value, rarity,
    name: p.name, tag: 'Passive', desc: p.text(value),
  };
}

const healCard = (rarity) => ({
  key: 'heal', kind: 'heal', value: HEAL[rarity], rarity, name: 'Repair Kit', tag: 'Instant',
  desc: `Restore ${Math.round(HEAL[rarity] * 100)}% HP and restore barrier and shields`,
});
const bountyCard = (rarity) => ({
  key: 'bounty', kind: 'credits', value: BOUNTY[rarity], rarity, name: 'Salvage', tag: 'Instant',
  desc: `+${BOUNTY[rarity]} credits`,
});

/**
 * Rolls `count` different cards. `ctx` is `{ weapons, stats, hurt, focus, local, available }`:
 * `available` lists the weapons that may be offered (the ordinary ones if left out), and `focus` and the
 * planet's own weapon `local` come up more often.
 * The first card is a weapon whenever one can be offered, so builds keep growing.
 */
export function rollChoices(rng, { weapons, stats, hurt = false, focus = null, local = null, available = ORDINARY }, count = 3) {
  const owned = carried(weapons);
  // However many weapons are on offer, new ones together never crowd out upgrades.
  const unowned = available.filter((id) => !weapons[id]).length;
  const share = Math.min(1, 7 / Math.max(1, unowned));
  const full = owned.length >= MAX_WEAPONS;
  const picked = [];
  const used = new Set();

  while (picked.length < count) {
    const rarity = rollRarity(rng, stats.luck);
    const pool = [];
    const add = (key, weight, make) => { if (!used.has(key)) pool.push({ key, weight, make }); };
    for (const id of WEAPON_IDS) {
      if (!weapons[id] && !available.includes(id)) continue;
      const level = weapons[id] ?? 0;
      if (level >= MAX_LEVEL || (!level && full)) continue;
      const favoured = id === focus || id === local ? 1.8 : 1;
      // New weapons matter most while few are carried.
      const base = level ? 10 : Math.max(2.5, 9 - owned.length * 1.8) * share;
      add(`weapon:${id}`, base * favoured, () => weaponCard(id, level, rarity));
    }
    const weaponsOnly = picked.length === 0 && pool.length > 0;
    if (!weaponsOnly) {
      for (const p of PASSIVES) {
        if (p.values[rarity] === null || (p.ok && !p.ok(stats))) continue;
        add(`passive:${p.id}`, p.weight, () => passiveCard(p, rarity));
      }
      if (hurt) add('heal', 4, () => healCard(rarity));
    }
    if (!pool.length) add('bounty', 1, () => bountyCard(rarity));
    if (!pool.length) add('heal', 1, () => healCard(rarity));
    if (!pool.length) break;
    const choice = pool[weightedIndex(rng, pool.map((c) => c.weight))];
    used.add(choice.key);
    picked.push(choice.make());
  }
  return picked;
}

/** Applies a card to the game (see CONTRACT.md for `game`). */
export function applyChoice(game, card) {
  const { player, run } = game;
  if (card.kind === 'heal') {
    player.hp = Math.min(game.stats.maxHp, player.hp + game.stats.maxHp * card.value);
    player.barrier = game.stats.maxBarrier;
    player.shields = Math.floor(game.stats.maxShields);
    return;
  }
  if (card.kind === 'credits') {
    const gained = Math.round(card.value * game.stats.creditGain);
    game.save.addCredits(gained);
    game.run.earned = (game.run.earned ?? 0) + gained;
    return;
  }
  if (card.kind === 'passive') {
    run.mods.push({ id: card.key, [card.op]: { [card.stat]: card.value } });
    const before = game.stats.maxBarrier;
    const charges = Math.floor(game.stats.maxShields);
    game.refreshStats();
    // New capacity arrives charged.
    if (game.stats.maxBarrier > before) player.barrier += game.stats.maxBarrier - before;
    const gained = Math.min(MAX_SHIELDS, Math.floor(game.stats.maxShields)) - Math.min(MAX_SHIELDS, charges);
    if (gained > 0) player.shields = (player.shields ?? 0) + gained;
    return;
  }
  run.weapons[card.weapon] = card.to;
  if (card.bonus) run.mods.push({ id: card.key, mul: { [`power_${card.weapon}`]: 1 + card.bonus } });
  syncWeaponBarrier(game);
  game.refreshStats();
  queueEvolutions(game);
}

/** Weapons at EVO_LEVEL or above that have not evolved yet wait in `run.evoPending` for the player to pick. */
export function queueEvolutions(game) {
  const { run } = game;
  run.evos ??= {};
  run.evoPending ??= [];
  for (const id of carried(run.weapons)) {
    if (!EVOS[id] || run.weapons[id] < EVO_LEVEL || run.evos[id] || run.evoPending.includes(id)) continue;
    run.evoPending.push(id);
  }
}

/** The two evolution cards for a weapon. */
export function evolutionChoices(id) {
  const def = WEAPONS[id];
  return EVOS[id].map(([name, text], i) => ({
    key: `evo:${id}:${i + 1}`, kind: 'evolution', weapon: id, which: i + 1, rarity: 3,
    name: `${def.name}: ${name}`, color: def.color, tag: `Evolution ${i ? 'B' : 'A'}`, desc: text,
  }));
}

/** Locks in evolution 1 or 2 for a weapon. */
export function applyEvolution(game, id, which) {
  const { run } = game;
  run.evos ??= {};
  run.evos[id] = which;
  run.evoPending = (run.evoPending ?? []).filter((other) => other !== id);
}

/** The force field's shield capacity lives in one run mod that follows its level. */
export function syncWeaponBarrier(game) {
  const { run, player } = game;
  const level = run.weapons.forcefield ?? 0;
  const shield = level ? WEAPONS.forcefield.at(level, 0).barrier ?? 0 : 0;
  let mod = run.mods.find((m) => m.id === 'forcefield-barrier');
  const previous = mod?.add.maxBarrier ?? 0;
  if (shield === previous) return;
  if (!mod) run.mods.push((mod = { id: 'forcefield-barrier', add: { maxBarrier: 0 } }));
  mod.add.maxBarrier = shield;
  game.refreshStats();
  if (shield > previous) player.barrier = Math.min(game.stats.maxBarrier, player.barrier + shield - previous);
}
