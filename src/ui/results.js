// The end of a run, won or lost: what happened, what it earned, and where to go next.
import { WEAPONS, MAX_LEVEL, carried, isDrone } from '../combat/weapons.js?v=dab3088';
import { addStyle, el, button, formatTime, formatCount } from './dom.js?v=dab3088';
import { icon, weaponGlyph } from './icons.js?v=dab3088';

const TAP_GUARD_MS = 700; // a thumb that was steering must not skip the screen

const CSS = `
.overlay.results { z-index: 40; }
.results.lost { background: radial-gradient(ellipse at center, rgba(40, 4, 14, 0.62), rgba(8, 0, 4, 0.92)); animation-duration: 0.7s; }
.results > .panel { width: min(560px, 100%); text-align: center; padding: 14px 18px 16px; }
.results h2 { margin: 0; font-size: 27px; line-height: 1.1; color: var(--good); }
.results.lost h2 { color: #ff7a92; }
.results p { margin: 2px 0 10px; color: var(--muted); }
.results-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.results-stat { padding: 8px 4px; border-radius: 11px; background: rgba(120, 150, 235, 0.09); border: 1px solid var(--line-soft); }
.results-stat .icon-box { font-size: 18px; color: var(--accent); }
.results-stat b { display: block; font: 800 21px/1.15 var(--display); }
.results-stat small { color: var(--muted); font-size: 11px; }
.results-stat.gold .icon-box, .results-stat.gold b { color: var(--credit); }
.results-build { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 10px 0 0; }
.results-build > span { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px 3px 6px; border-radius: 999px; font-size: 12px; font-weight: 650;
  color: #fff; background: color-mix(in srgb, var(--c) 20%, #0b1022); border: 1px solid color-mix(in srgb, var(--c) 50%, transparent); }
.results-build .icon-box { color: var(--c); font-size: 15px; }
.results-actions { display: flex; gap: 10px; margin-top: 14px; }
.results-actions .btn { flex: 1; min-height: 48px; }
@media (max-width: 420px) { .results-stats { grid-template-columns: repeat(2, 1fr); } }
`;

export function createResults(game) {
  addStyle(CSS);
  let overlay = null;
  let timer = 0;

  function close() {
    clearTimeout(timer);
    overlay?.remove();
    overlay = null;
    game.resume('results');
  }
  game.events.on('run:reset', close);

  return {
    close,
    isOpen: () => overlay !== null,
    /** `actions`: [{ text, glyph, main, run }]. Each closes the screen first. */
    show({ won = false, title, note, bonus = 0, actions }) {
      close();
      const { run } = game;
      const stat = (glyph, value, label, className = '') => el('div', { className: `results-stat ${className}` },
        icon(glyph), el('b', { textContent: value }), el('small', { textContent: label }));
      const build = el('div', { className: 'results-build' }, ...carried(run.weapons).map((id) => {
        const chip = el('span', {}, icon(weaponGlyph(id, isDrone(id))),
          `${WEAPONS[id].name} ${run.weapons[id] >= MAX_LEVEL ? 'MAX' : run.weapons[id]}`);
        chip.style.setProperty('--c', WEAPONS[id].color);
        return chip;
      }));
      const buttons = actions.map(({ text, glyph, main, run: act }) => button(text, () => {
        close();
        act?.();
      }, { glyph, disabled: true, className: main ? 'btn primary' : 'btn' }));
      overlay = el('div', { className: `overlay results ${won ? 'won' : 'lost'}` },
        el('div', { className: 'panel' },
          el('h2', { className: 'display', textContent: title }),
          el('p', { textContent: note }),
          el('div', { className: 'results-stats' },
            stat('clock', formatTime(run.time), 'Time'),
            stat('star', `${run.level}`, 'Level'),
            stat('skull', formatCount(run.kills), 'Kills'),
            stat('coin', `+${formatCount((run.earned ?? 0) + bonus)}`, bonus ? `Credits (+${formatCount(bonus)} bonus)` : 'Credits', 'gold')),
          build,
          el('div', { className: 'results-actions' }, ...buttons)));
      game.uiRoot.append(overlay);
      game.pause('results');
      timer = setTimeout(() => { for (const b of buttons) b.disabled = false; }, TAP_GUARD_MS);
    },
  };
}
