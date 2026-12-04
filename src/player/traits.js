// What each character does differently in play. Pure: no three, no DOM.
// `mods` are ordinary stat modifiers (see core/stats.js); `rescues` false means cages stay shut.

export const TRAITS = Object.freeze({
  astronaut: Object.freeze({ text: 'Planet abilities recharge twice as fast.', mods: { mul: { abilityCooldown: 0.5 } } }),
  rabbit: Object.freeze({ text: '+50% move speed, but half the health.', mods: { mul: { moveSpeed: 1.5, maxHp: 0.5 } } }),
  robot: Object.freeze({ text: 'Every pick that is not a weapon also fills half a level of XP.', mods: { add: { cardXp: 0.5 } } }),
  alien: Object.freeze({ text: 'Levels up twice as fast, but only laughs at prisoners.', mods: { mul: { xpGain: 2 } }, rescues: false }),
  shadok: Object.freeze({ text: '+1% XP for every point of missing health.', mods: { add: { missingHpXp: 0.01 } } }),
});

export const traitOf = (id) => TRAITS[id] ?? TRAITS.astronaut;

/** Whether this character will break a prisoner out. */
export const canRescue = (id) => traitOf(id).rescues !== false;

/** How much each gem's xp is worth right now. */
export function xpFactor(stats, player) {
  const missing = Math.max(0, stats.maxHp - player.hp);
  return (stats.xpGain ?? 1) * (1 + (stats.missingHpXp ?? 0) * missing);
}

/** XP a picked card pays on top of itself: `cardXp` of the next level, for anything but a weapon. */
export const cardXp = (card, stats, toNext) => (card.kind === 'new' || card.kind === 'upgrade' ? 0 : (stats.cardXp ?? 0) * toNext);
