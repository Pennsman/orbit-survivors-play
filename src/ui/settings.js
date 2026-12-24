// The player's settings: sound, comfort and battery, and erasing the save. Opened from the title and pause menus.
import { addStyle, el, button } from './dom.js?v=96c8b47';
import { icon } from './icons.js?v=96c8b47';
import { saveFx } from '../fx/settings.js?v=96c8b47';
import { LOOKS } from '../models/figure.js?v=96c8b47';

const CSS = `
.overlay.settings { z-index: 46; }
.settings > .panel { width: min(620px, 100%); padding: 12px 18px 14px; }
.sheet-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.sheet-head h2 { flex: 1; margin: 0; font-size: 20px; }
.settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 0 26px; }
.setting { display: flex; align-items: center; gap: 10px; min-height: 46px; border-bottom: 1px solid var(--line-soft); }
.setting > .icon-box { font-size: 19px; color: var(--accent); }
.setting > span:not(.icon-box) { flex: 1; font-weight: 600; line-height: 1.2; }
.setting small { display: block; font-weight: 400; font-size: 11px; color: var(--muted); }
.setting input[type=range] { width: 108px; height: 34px; margin: 0; accent-color: var(--accent); touch-action: pan-y; }
.setting input[type=checkbox] { appearance: none; -webkit-appearance: none; flex: none; width: 46px; height: 27px; margin: 0; border-radius: 99px;
  background: #1a2346; border: 1px solid var(--line); position: relative; cursor: pointer; transition: background 0.15s; }
.setting input[type=checkbox]::after { content: ''; position: absolute; left: 3px; top: 3px; width: 19px; height: 19px; border-radius: 50%;
  background: #aebbe6; transition: transform 0.15s, background 0.15s; }
.setting input[type=checkbox]:checked { background: #1c89a8; border-color: var(--accent); }
.setting input[type=checkbox]:checked::after { transform: translateX(19px); background: #fff; }
.choice { display: flex; flex: none; border: 1px solid var(--line); border-radius: 99px; background: #1a2346; padding: 2px; }
.choice button { min-width: 64px; min-height: 38px; border: 0; border-radius: 99px; background: none; color: var(--muted); font: inherit; font-weight: 700; cursor: pointer; }
.choice button[aria-pressed=true] { background: #1c89a8; color: #fff; }
.choice button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.setting input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.settings-foot { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
.settings-foot p { flex: 1; margin: 0; font-size: 12px; color: #ffb3c0; }
.settings-foot .btn { min-height: 44px; }
`;

export function createSettings(game, { onReset }) {
  addStyle(CSS);
  let overlay = null;
  let confirming = false;

  const changed = () => {
    saveFx(game.fx);
    game.events.emit('settings:changed');
  };
  const row = (glyph, label, note, input) => el('label', { className: 'setting' }, icon(glyph),
    el('span', {}, label, note && el('small', { textContent: note })), input);
  function slider(glyph, label, key, max) {
    const input = el('input', { type: 'range', min: 0, max, step: 0.05 });
    input.value = game.fx[key];
    input.oninput = () => {
      game.fx[key] = Number(input.value);
      changed();
    };
    return row(glyph, label, '', input);
  }
  const toggle = (glyph, label, note, key, invert = false, className = '') => {
    const box = row(glyph, label, note, el('input', {
      type: 'checkbox', checked: game.fx[key] !== invert,
      onchange: (event) => {
        game.fx[key] = event.target.checked !== invert;
        changed();
      },
    }));
    if (className) box.classList.add(className);
    return box;
  };

  /** Comic or neon: how the heroes and prisoners are drawn. */
  function looks() {
    const buttons = Object.entries(LOOKS).map(([id, name]) => el('button', {
      type: 'button', textContent: name, ariaPressed: String(game.fx.look === id),
      onclick: () => {
        game.fx.look = id;
        for (const b of buttons) b.ariaPressed = String(b.textContent === name);
        changed();
      },
    }));
    return el('div', { className: 'setting', role: 'group', ariaLabel: 'Character style' }, icon('person'),
      el('span', {}, 'Character style', el('small', { textContent: 'Heroes, prisoners and refugees' })), el('div', { className: 'choice' }, ...buttons));
  }

  function foot() {
    if (!confirming) {
      return el('div', { className: 'settings-foot' },
        button('Erase save…', () => { confirming = true; render(); }, { className: 'btn danger' }),
        el('p'), button('Done', close, { className: 'btn primary', glyph: 'check' }));
    }
    return el('div', { className: 'settings-foot' },
      el('p', { textContent: 'Erase all credits, stations, rescued prisoners and maps on every planet? This cannot be undone.' }),
      button('Cancel', () => { confirming = false; render(); }),
      button('Erase', () => {
        close();
        onReset();
      }, { className: 'btn danger' }));
  }

  function render() {
    const scroll = overlay.firstChild?.scrollTop ?? 0;
    const panel = el('div', { className: 'panel' },
      el('div', { className: 'sheet-head' }, el('h2', { className: 'display', textContent: 'Settings' }),
        button('', close, { glyph: 'close', className: 'btn round', ariaLabel: 'Close settings' })),
      el('div', { className: 'settings-grid' },
        toggle('sound', 'Sound', '', 'muted', true),
        slider('sound', 'Effects', 'sound', 1),
        slider('music', 'Music', 'music', 1),
        slider('burst', 'Screen shake', 'shake', 2),
        navigator.vibrate && toggle('wave', 'Vibration', '', 'haptics'),
        looks(),
        toggle('dice', 'Damage numbers', '', 'numbers'),
        toggle('sun', 'Glow and depth blur', 'Turn off if the game stutters', 'post'),
        toggle('air', 'Battery saver', '30 frames a second, cooler phone', 'saver'),
        toggle('gear', 'Developer tools', 'View and Debug buttons', 'dev', false, 'dev-only')),
      foot());
    overlay.replaceChildren(panel);
    panel.scrollTop = scroll;
  }

  function open() {
    if (overlay) return;
    confirming = false;
    overlay = el('div', { className: 'overlay settings' });
    game.uiRoot.append(overlay);
    game.pause('settings');
    render();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    game.resume('settings');
  }
  game.events.on('run:reset', close);
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !overlay) return;
    event.preventDefault(); // one press closes one screen
    close();
  });

  return { open, close, isOpen: () => overlay !== null };
}
