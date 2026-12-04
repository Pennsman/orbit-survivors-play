// "Level up" overlay: three rarity-coded cards. Pauses the game while open.
import { RARITIES, rollChoices, applyChoice, evolutionChoices, applyEvolution } from './upgrades.js?v=9b25b7f';
import { weaponPool, planetWeapon } from './weapons.js?v=9b25b7f';
import { xpForLevel } from './balance.js?v=9b25b7f';
import { cardXp } from '../player/traits.js?v=9b25b7f';

const TAP_GUARD_MS = 400; // ignore taps while the player's thumb is still steering

const CSS = `
.overlay.levelup { z-index: 25; }
.overlay.levelup > .panel { text-align: center; padding: 12px; }
.levelup h2 { margin: 0; color: var(--accent); }
.levelup p { margin: 0 0 10px; color: var(--muted); }
.levelup .choices { display: flex; flex-direction: column; gap: 8px; }
.levelup .choice { display: flex; flex-direction: column; align-items: stretch; gap: 3px; min-height: 76px; padding: 8px 12px; text-align: left; border: 2px solid var(--rarity); background: linear-gradient(135deg, color-mix(in srgb, var(--rarity) 28%, #121a36), #121a36 70%); touch-action: manipulation; }
.levelup .choice:hover:not(:disabled) { border-color: var(--rarity); filter: brightness(1.2); }
.levelup .choice:disabled { opacity: 0.65; }
.levelup .choice.r2 { box-shadow: 0 0 8px color-mix(in srgb, var(--rarity) 55%, transparent); }
.levelup .choice.r3 { box-shadow: 0 0 14px var(--rarity); }
.levelup .choice.r4 { border-width: 3px; animation: levelup-glow 1s ease-in-out infinite alternate; }
@keyframes levelup-glow { from { box-shadow: 0 0 8px var(--rarity); } to { box-shadow: 0 0 22px 4px var(--rarity); } }
.levelup .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; }
.levelup .rarity { padding: 1px 7px; border-radius: 4px; background: var(--rarity); color: #0a0e1e; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; }
.levelup .tag { color: var(--text); opacity: 0.85; }
.levelup .choice strong { font-size: 16px; }
.levelup .choice strong i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 50%; }
.levelup .choice small { color: #c4cdee; font-size: 12.5px; }
@media (orientation: landscape) and (max-height: 520px) {
  .overlay.levelup > .panel { width: min(680px, 100%); }
  .levelup .choices { flex-direction: row; }
  .levelup .choice { flex: 1; justify-content: flex-start; }
  .levelup p { margin-bottom: 6px; }
}
`;

export function createLevelUpModal(game, sim) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  let overlay = null;
  let choices = [];
  let timer = 0;
  let ready = false;

  function close() {
    if (!overlay) return;
    clearTimeout(timer);
    overlay.remove();
    overlay = null;
    removeEventListener('keydown', onKey);
    game.resume('levelup');
  }

  const evolving = () => (game.run.evoPending ?? []).length > 0;
  const next = () => (evolving() || sim.pendingLevels > 0 ? render() : close());

  function choose(index) {
    if (!overlay || !ready || !choices[index]) return;
    ready = false;
    const card = choices[index];
    if (card.kind === 'evolution') {
      applyEvolution(game, card.weapon, card.which);
      game.events.emit('level:pick');
      next();
      return;
    }
    applyChoice(game, card);
    // Bolt's trait: a pick that is not a weapon also fills part of the next level.
    const bonus = cardXp(card, game.stats, xpForLevel(game.run.level));
    if (bonus > 0) sim.gainXp(bonus);
    game.events.emit('level:pick');
    sim.pendingLevels = Math.max(0, sim.pendingLevels - 1);
    next();
  }

  function onKey(event) {
    const index = ['1', '2', '3'].indexOf(event.key);
    if (index >= 0 && !event.repeat) choose(index);
  }

  function element(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent?.appendChild(node);
    return node;
  }

  function render() {
    const { player, stats, run, planet } = game;
    const panel = element('div', 'panel');
    if (evolving()) {
      // A weapon reached its evolution level: pick one of its two evolutions for the rest of the run.
      const id = run.evoPending[0];
      choices = evolutionChoices(id);
      element('h2', '', panel, 'Evolution!');
      element('p', '', panel, 'Choose one. It lasts for the rest of the run.');
    } else {
      choices = rollChoices(Math.random, {
        weapons: run.weapons, stats, hurt: player.hp < stats.maxHp * 0.75, focus: planet.focus,
        local: planetWeapon(planet.id),
        available: weaponPool((id) => id === planet.id || game.canTravel?.(id)),
      });
      const level = run.level - sim.pendingLevels + 1; // one card set per level gained
      element('h2', '', panel, `Level ${level}!`);
      const more = sim.pendingLevels > 1 ? ` (${sim.pendingLevels - 1} more to come)` : '';
      element('p', '', panel, `Choose an upgrade${more}`);
    }
    const list = element('div', 'choices', panel);
    const buttons = choices.map((choice, index) => {
      const rarity = RARITIES[choice.rarity];
      const button = element('button', `btn choice r${choice.rarity}`, list);
      button.type = 'button';
      button.disabled = true;
      button.style.setProperty('--rarity', rarity.color);
      const top = element('span', 'top', button);
      element('span', 'rarity', top, rarity.name);
      element('span', 'tag', top, choice.tag);
      const name = element('strong', '', button);
      if (choice.color) element('i', '', name).style.background = choice.color;
      name.append(choice.name);
      element('small', '', button, choice.desc);
      button.addEventListener('click', () => choose(index));
      return button;
    });
    overlay.replaceChildren(panel);
    ready = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
      ready = true;
      for (const button of buttons) button.disabled = false;
    }, TAP_GUARD_MS);
  }

  return {
    close,
    /** Opens the modal if a level is waiting. */
    update() {
      if (overlay || (sim.pendingLevels <= 0 && !evolving()) || !game.player.alive) return;
      game.pause('levelup');
      overlay = element('div', 'overlay levelup', game.uiRoot);
      addEventListener('keydown', onKey);
      render();
      game.events.emit('level:up');
    },
  };
}
