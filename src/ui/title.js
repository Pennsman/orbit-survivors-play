// The title screen, over the live planet. The first tap here also unlocks sound and full screen.
import { addStyle, el, button, planetDisc, formatCount } from './dom.js?v=6c0fac6';
import { icon } from './icons.js?v=6c0fac6';

const CSS = `
.overlay.title { z-index: 32; align-items: stretch; justify-content: flex-start; animation: none;
  background: linear-gradient(90deg, rgba(3, 5, 16, 0.94) 0%, rgba(3, 5, 16, 0.72) 38%, rgba(3, 5, 16, 0.08) 72%, rgba(3, 5, 16, 0.3)); }
.title-main { display: flex; flex-direction: column; justify-content: center; gap: 12px; width: min(350px, 100%); padding: 6px 0 6px 18px; box-sizing: border-box; }
.logo { position: relative; margin: 0 0 4px; font-family: var(--display); font-weight: 800; text-transform: uppercase; line-height: 0.9; }
.logo b { display: block; font-size: clamp(46px, 17vh, 78px); letter-spacing: 0.13em; color: #fff;
  background: linear-gradient(180deg, #fff 20%, #8feaff 62%, #2f9fd0); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 3px 0 #0b3550) drop-shadow(0 0 22px rgba(94, 230, 255, 0.35)); }
.logo span { display: block; margin-top: 5px; font-size: clamp(17px, 6.2vh, 27px); letter-spacing: 0.352em; color: var(--credit); text-shadow: 0 2px 0 #553908; }
.title-place { display: flex; align-items: center; gap: 12px; }
.title-place strong { display: block; font-size: 16px; }
.title-place small { display: flex; flex-wrap: wrap; gap: 2px 12px; color: var(--muted); }
.title-place small > span { display: inline-flex; align-items: center; gap: 4px; }
.title-place .planet-disc { width: 44px; height: 44px; }
.title-main > .btn.primary { min-height: 56px; font-size: 19px; border-radius: 14px; }
.title-row { display: flex; gap: 10px; }
.title-row .btn { flex: 1; min-height: 46px; }
#ui.at-title .hud, #ui.at-title .hud-hurt, #ui.at-title .hud-toasts, #ui.at-title .world-minimap, #ui.at-title .world-pointers, #ui.at-title .ability,
#ui.at-title .ability-hint, #ui.at-title .world-rebuild, #ui.at-title .menu-open { display: none; }
@media (orientation: portrait) { .title-main { margin: auto; padding: 0 12px; }
  .overlay.title { background: linear-gradient(180deg, rgba(3, 5, 16, 0.55), rgba(3, 5, 16, 0.9)); } }
`;

export function createTitle(game, { onPlay, onStation, onSettings }) {
  addStyle(CSS);
  let overlay = null;

  function render() {
    const { planet, save } = game;
    const rescued = save.rescuedCount(planet.id);
    const fresh = save.credits === 0 && rescued === 0 && !Object.keys(save.getPlanet(planet.id).sites).length;
    overlay.replaceChildren(el('div', { className: 'title-main' },
      el('h1', { className: 'logo' }, el('b', { textContent: 'Orbit' }), el('span', { textContent: 'Survivors' })),
      el('div', { className: 'title-place' }, planetDisc(planet),
        el('div', {}, el('strong', { textContent: planet.name }),
          el('small', {},
            el('span', {}, icon('person'), `${rescued}/${planet.prisoners} rescued`),
            el('span', { className: 'hud-credits' }, icon('coin'), formatCount(save.credits))))),
      button(fresh ? 'Play' : 'Continue', () => {
        close();
        onPlay();
      }, { glyph: 'play', className: 'btn primary' }),
      el('div', { className: 'title-row' },
        button('Station', () => {
          close();
          onStation();
        }, { glyph: 'home' }),
        button('Settings', onSettings, { glyph: 'gear' }))));
  }

  function open() {
    if (overlay) return;
    overlay = el('div', { className: 'overlay title' });
    game.uiRoot.append(overlay);
    game.uiRoot.classList.add('at-title');
    game.pause('title');
    render();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    game.uiRoot.classList.remove('at-title');
    game.resume('title');
  }
  game.events.on('run:reset', close);
  game.events.on('save:changed', () => { if (overlay) render(); });

  return { open, close, isOpen: () => overlay !== null };
}
