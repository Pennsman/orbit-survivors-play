// Play-testing shortcuts, behind a small button beside the View toolbar.
import { PLANETS } from '../core/planets.js?v=960f7a5';

const CREDITS = 250;
const LEVELS = 5;

// The button sits under an opened View toolbar (z 30); the panel sits over every other screen.
const CSS = `
.debug-open { position: absolute; z-index: 29; pointer-events: auto; min-height: 30px; padding: 4px 10px;
  top: max(8px, env(safe-area-inset-top)); right: calc(var(--safe-r) + 254px);
  font-size: 12px; touch-action: manipulation; }
#ui:not(.dev-tools) .debug-open { display: none; }
#ui .overlay.debug { z-index: 40; padding-top: 8px; }
.debug > .panel { width: min(360px, 100%); display: flex; flex-direction: column; gap: 8px; padding: 12px;
  max-height: 100%; box-sizing: border-box; overflow: auto; }
.debug h2 { margin: 0; text-align: center; font-size: 17px; }
.debug p { margin: 0; text-align: center; color: var(--muted); font-size: 12px; }
.debug .btn { flex: none; min-height: 44px; touch-action: manipulation; }
.debug .danger { color: var(--danger); }
`;

export function createDebugMenu(game, { combat, stationMenu, weaponDemo }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const element = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const button = (textContent, onclick, props = {}) =>
    element('button', { type: 'button', className: 'btn', textContent, onclick, ...props });

  const opener = button('Debug', open, { className: 'btn debug-open' });
  game.uiRoot.appendChild(opener);

  let overlay = null;
  let confirming = false; // reset needs a second tap
  let message = '';

  function render() {
    // Experience belongs to a run, and there is none on the station or death screens.
    const running = game.player.alive && !stationMenu.isOpen();
    const panel = element('div', { className: 'panel' },
      element('h2', { textContent: 'Debug' }),
      element('p', { textContent: message || `${game.save.credits} credits · Run level ${game.run.level}` }),
      button(`Add ${CREDITS} credits`, addCredits),
      button(game.save.allUnlocked ? 'All levels unlocked' : 'Unlock all levels', unlock,
        { disabled: game.save.allUnlocked }),
      button(running ? `Level up ${LEVELS} times` : `Level up ${LEVELS} times (start a run first)`, levelUp,
        { disabled: !running }),
      button(running ? 'Weapon demo' : 'Weapon demo (start a run first)', demo,
        { disabled: !running || weaponDemo.isOpen() }),
      button(confirming ? 'Tap again to erase everything' : 'Reset all progress', reset, { className: 'btn danger' }),
      button('Close', close));
    overlay.replaceChildren(panel);
  }

  /** After any change to the save: other screens redraw, and so does this one. */
  function changed(text) {
    confirming = false;
    message = text;
    game.events.emit('save:changed');
    render();
  }

  function addCredits() {
    game.save.addCredits(CREDITS);
    changed(`+${CREDITS} credits (now ${game.save.credits})`);
  }

  function unlock() {
    game.save.unlockAllPlanets();
    changed('Every level can be travelled to');
  }

  function levelUp() {
    combat.gainLevels(LEVELS);
    close(); // the upgrade cards appear as play resumes
  }

  function demo() {
    close();
    weaponDemo.open();
  }

  function reset() {
    if (!confirming) {
      confirming = true;
      render();
      return;
    }
    close();
    game.save.reset();
    game.travel(PLANETS[0].id);
    game.events.emit('toast', { text: 'All progress reset' });
  }

  function open() {
    if (overlay) return;
    confirming = false;
    message = '';
    game.pause('debug');
    overlay = element('div', { className: 'overlay debug' });
    game.uiRoot.appendChild(overlay);
    render();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    game.resume('debug');
  }

  game.events.on('run:reset', close);
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !overlay) return;
    event.preventDefault();
    close();
  });

  return { open, close };
}
