// "Level up" overlay: three rarity-coded cards. Pauses the game while open.
import { RARITIES, rollChoices, applyChoice, evolutionChoices, applyEvolution } from './upgrades.js?v=6c0fac6';
import { weaponPool, planetWeapon, isDrone } from './weapons.js?v=6c0fac6';
import { xpForLevel } from './balance.js?v=6c0fac6';
import { cardXp } from '../player/traits.js?v=6c0fac6';
import { icon, cardGlyph } from '../ui/icons.js?v=6c0fac6';

const TAP_GUARD_MS = 400; // ignore taps while the player's thumb is still steering

const CSS = `
.overlay.levelup { z-index: 25; flex-direction: column; gap: 10px;
  background: radial-gradient(ellipse at 50% 45%, rgba(24, 52, 104, 0.72), rgba(2, 3, 12, 0.9) 78%); }
.levelup-head { text-align: center; pointer-events: none; }
.levelup-head h2 { margin: 0; font-size: 30px; line-height: 1; color: #fff; text-shadow: 0 0 20px var(--accent), 0 2px 0 #0b3550; animation: levelup-title 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.4); }
.levelup-head p { margin: 4px 0 0; color: #b9c7f2; }
.levelup.evolve .levelup-head h2 { text-shadow: 0 0 22px #c45cff, 0 2px 0 #3a1060; }
@keyframes levelup-title { from { transform: scale(1.5); opacity: 0; } }
.levelup .choices { display: flex; justify-content: center; gap: 12px; width: min(760px, 100%); min-height: 0; }
.levelup .choice { position: relative; flex: 1 1 0; max-width: 244px; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 5px;
  padding: 0 10px 12px; text-align: center; border: 2px solid var(--rarity); border-radius: 16px; overflow: hidden; font-weight: 400;
  background: linear-gradient(180deg, color-mix(in srgb, var(--rarity) 34%, #0d1330), #0c1229 62%); box-shadow: 0 10px 26px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  animation: card-in 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.15) both; animation-delay: calc(var(--i) * 70ms); }
@keyframes card-in { from { opacity: 0; transform: translateY(34px) rotate(1.5deg); } }
.levelup .choice:disabled { opacity: 1; cursor: default; }
.levelup .choice .rarity { align-self: stretch; margin: 0 -10px 5px; padding: 3px 0; background: var(--rarity); color: #0a0e1e; font: 800 11px/1.35 var(--display); text-transform: uppercase; letter-spacing: 0.14em; }
.levelup .choice .art { position: relative; width: 52px; height: 52px; display: grid; place-content: center; border-radius: 14px; font-size: 32px; color: var(--c);
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--c) 36%, transparent), rgba(5, 8, 20, 0.75) 75%); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--c) 55%, transparent); }
.levelup .choice strong { font-size: 16px; line-height: 1.15; }
.levelup .tag { padding: 1px 8px; border-radius: 99px; background: rgba(255, 255, 255, 0.1); font-size: 11px; font-weight: 650; color: #dbe4ff; }
.levelup .choice small { color: #c4cdee; font-size: 12.5px; line-height: 1.32; }
.levelup .choice.r2 { box-shadow: 0 0 14px color-mix(in srgb, var(--rarity) 55%, transparent); }
.levelup .choice.r3 { box-shadow: 0 0 22px color-mix(in srgb, var(--rarity) 80%, transparent); }
.levelup .choice.r4 { box-shadow: 0 0 30px 3px var(--rarity); }
.levelup .choice.r3::after, .levelup .choice.r4::after { content: ''; position: absolute; top: -20%; bottom: -20%; left: -60%; width: 38%; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.34), transparent); transform: skewX(-18deg); animation: card-shine 2.2s 0.5s ease-in-out infinite; }
@keyframes card-shine { 60%, 100% { left: 130%; } }
@media (orientation: portrait) {
  .levelup .choices { flex-direction: column; align-items: stretch; width: min(420px, 100%); }
  .levelup .choice { max-width: none; display: grid; grid-template-columns: 60px 1fr; justify-items: start; text-align: left; padding: 0 12px 10px; }
  .levelup .choice .rarity { grid-column: 1 / -1; justify-self: stretch; margin: 0 -12px 4px; text-align: center; }
  .levelup .choice .art { grid-row: 2 / 5; }
}
@media (max-height: 340px) { .levelup .choice .art { width: 40px; height: 40px; font-size: 25px; } .levelup-head h2 { font-size: 23px; } }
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
    const panel = document.createDocumentFragment();
    const head = element('div', 'levelup-head', panel);
    overlay.classList.toggle('evolve', evolving());
    if (evolving()) {
      // A weapon reached its evolution level: pick one of its two evolutions for the rest of the run.
      const id = run.evoPending[0];
      choices = evolutionChoices(id);
      element('h2', 'display', head, 'Evolution');
      element('p', '', head, 'Choose one. It lasts for the rest of the run.');
    } else {
      choices = rollChoices(Math.random, {
        weapons: run.weapons, stats, hurt: player.hp < stats.maxHp * 0.75, focus: planet.focus,
        local: planetWeapon(planet.id),
        available: weaponPool((id) => id === planet.id || game.canTravel?.(id)),
      });
      const level = run.level - sim.pendingLevels + 1; // one card set per level gained
      element('h2', 'display', head, `Level ${level}`);
      const more = sim.pendingLevels > 1 ? ` (${sim.pendingLevels - 1} more to come)` : '';
      element('p', '', head, `Choose an upgrade${more}`);
    }
    const list = element('div', 'choices', panel);
    const buttons = choices.map((choice, index) => {
      const rarity = RARITIES[choice.rarity];
      const button = element('button', `btn choice r${choice.rarity}`, list);
      button.type = 'button';
      button.disabled = true;
      button.style.setProperty('--rarity', rarity.color);
      button.style.setProperty('--c', choice.color ?? rarity.color);
      button.style.setProperty('--i', index);
      element('span', 'rarity', button, choice.kind === 'evolution' ? 'Evolution' : rarity.name);
      button.append(icon(cardGlyph(choice, isDrone(choice.weapon)), 'art'));
      element('strong', '', button, choice.name);
      element('span', 'tag', button, choice.tag);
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
