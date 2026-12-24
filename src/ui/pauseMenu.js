// The pause button (top-right, on the planet and the station) and the menu behind it. The game also pauses
// itself when the player switches away.
import { WEAPONS, MAX_LEVEL, carried, isDrone } from '../combat/weapons.js?v=96c8b47';
import { EVOS } from '../combat/catalog.js?v=96c8b47';
import { addStyle, el, button } from './dom.js?v=96c8b47';
import { icon, iconSvg, weaponGlyph } from './icons.js?v=96c8b47';

const CSS = `
.menu-open { position: absolute; z-index: 18; right: var(--safe-r); top: var(--safe-t); font-size: 20px;
  background: rgba(14, 20, 42, 0.78); }
.menu-open::after { content: ''; position: absolute; inset: -8px; } /* a thumb-sized target */
.overlay.menu { z-index: 42; }
.menu > .panel { width: min(640px, 100%); display: grid; grid-template-columns: 1fr 210px; gap: 4px 20px; padding: 14px 18px 16px; }
.menu h2 { grid-column: 1 / -1; margin: 0; font-size: 22px; }
.menu-build { min-width: 0; }
.menu-weapon { display: flex; align-items: center; gap: 9px; padding: 5px 0; border-bottom: 1px solid var(--line-soft); }
.menu-weapon > .icon-box { color: var(--c); font-size: 22px; }
.menu-weapon div { flex: 1; min-width: 0; line-height: 1.2; font-weight: 650; }
.menu-weapon small { display: block; font-weight: 400; font-size: 11px; color: var(--muted); }
.menu-weapon em { font: 800 14px/1 var(--display); color: var(--credit); }
.menu-stats { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.menu-stats > span { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 99px; font-size: 11.5px; font-weight: 650;
  background: rgba(120, 150, 235, 0.11); }
.menu-stats .icon-box { color: var(--accent); font-size: 13px; }
.menu-actions { display: flex; flex-direction: column; gap: 9px; }
.menu-actions .btn { min-height: 46px; justify-content: flex-start; padding-left: 18px; }
.menu-actions p { margin: 0; font-size: 12px; color: #ffb3c0; }
@media (orientation: portrait) { .menu > .panel { grid-template-columns: 1fr; } .menu-actions { margin-top: 10px; } }
`;

const pct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;

export function createPauseMenu(game, { atStation, onSettings, onEndRun, onTitle }) {
  addStyle(CSS);
  let overlay = null;
  let confirming = false;
  const opener = button('', () => open(), { className: 'btn round menu-open', ariaLabel: 'Pause' });
  opener.innerHTML = iconSvg('pause');
  game.uiRoot.append(opener);

  function build() {
    const { run, stats } = game;
    const rows = carried(run.weapons).map((id) => {
      const evo = EVOS[id]?.[(run.evos?.[id] ?? 0) - 1];
      const row = el('div', { className: 'menu-weapon' }, icon(weaponGlyph(id, isDrone(id))),
        el('div', {}, WEAPONS[id].name, el('small', { textContent: evo ? `${evo[0]}: ${evo[1]}` : WEAPONS[id].desc })),
        el('em', { textContent: run.weapons[id] >= MAX_LEVEL ? 'MAX' : `LV ${run.weapons[id]}` }));
      row.style.setProperty('--c', WEAPONS[id].color);
      return row;
    });
    const chips = [
      ['might', stats.might - 1, `${pct(stats.might - 1)} damage`],
      ['cooldown', 1 - stats.cooldown, `${pct(1 / stats.cooldown - 1)} fire rate`],
      ['projectiles', stats.projectiles, `+${stats.projectiles} projectiles`],
      ['regen', stats.regen, `${stats.regen.toFixed(1)} HP/s`],
      ['armor', stats.armor, `${Math.round(stats.armor)} armor`],
      ['dodge', stats.dodge, `${Math.round(stats.dodge * 100)}% dodge`],
      ['luck', stats.luck, `${Math.round(stats.luck * 100)} luck`],
      ['coin', stats.creditGain - 1, `${pct(stats.creditGain - 1)} credits`],
      ['moveSpeed', 1, `${stats.moveSpeed.toFixed(1)} speed`],
    ].filter(([, amount]) => amount > 0.001);
    return el('div', { className: 'menu-build' }, ...rows,
      el('div', { className: 'menu-stats' }, ...chips.map(([glyph, , text]) => el('span', {}, icon(glyph), text))));
  }

  function render() {
    const station = atStation();
    const actions = el('div', { className: 'menu-actions' });
    if (confirming) {
      actions.append(
        el('p', { textContent: 'End this run? Anyone following you is locked up again. You keep the credits you have.' }),
        button('Keep playing', () => { confirming = false; render(); }, { glyph: 'back' }),
        button('End run', () => {
          close();
          onEndRun();
        }, { glyph: 'close', className: 'btn danger' }));
    } else {
      actions.append(button('Resume', close, { glyph: 'play', className: 'btn primary' }), button('Settings', onSettings, { glyph: 'gear' }));
      if (!station) actions.append(button('End run', () => { confirming = true; render(); }, { glyph: 'retry' }));
      else actions.append(button('Title screen', () => {
        close();
        onTitle();
      }, { glyph: 'home' }));
    }
    const left = station
      ? el('div', { className: 'menu-build' }, el('p', { textContent: 'Refugees you rescue open rooms, and credits upgrade them. Everything you open here helps on every run on this planet.' }))
      : build();
    overlay.replaceChildren(el('div', { className: 'panel' },
      el('h2', { className: 'display', textContent: 'Paused' }), left, actions));
  }

  /** Only over play or the station: never on top of another menu. */
  function open() {
    if (overlay || game.inputBlocked() || !game.player.alive || game.demo) return;
    confirming = false;
    overlay = el('div', { className: 'overlay menu' });
    game.uiRoot.append(overlay);
    game.pause('menu');
    render();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    game.resume('menu');
  }

  game.events.on('run:reset', close);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !atStation()) open();
  });
  addEventListener('keydown', (event) => {
    if (event.repeat || event.defaultPrevented || (event.key !== 'Escape' && event.code !== 'KeyP')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    if (!overlay) open();
    else close();
  });

  return { open, close, isOpen: () => overlay !== null };
}
