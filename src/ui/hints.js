// A new player's first minute: one short tip at a time, each shown until it has been acted on, then never again.
import { addStyle, el } from './dom.js?v=65cfb4c';
import { icon } from './icons.js?v=65cfb4c';

const KEY = 'orbit.hints.v1';
const CSS = `
.hint { position: absolute; left: 50%; bottom: calc(var(--safe-b) + 34px); transform: translateX(-50%); z-index: 11; pointer-events: none;
  display: flex; align-items: center; gap: 10px; max-width: min(430px, calc(100% - 300px)); padding: 9px 16px 9px 12px; border-radius: 14px;
  background: rgba(8, 13, 30, 0.88); border: 1px solid rgba(94, 230, 255, 0.45); font-weight: 600; line-height: 1.25; animation: toast-in 0.3s ease-out; }
.hint .icon-box { font-size: 25px; color: var(--accent); }
.hint.move .icon-box { animation: hint-drag 1.6s ease-in-out infinite; }
@keyframes hint-drag { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
#ui.at-station .hint, #ui.at-title .hint { display: none; }
@media (orientation: portrait) { .hint { bottom: 150px; max-width: calc(100% - 40px); } }
`;

/** Each tip waits for `when`, and is finished once `done` (or after `seconds` on screen). */
export const HINTS = Object.freeze([
  { id: 'move', glyph: 'move', text: 'Drag anywhere to move. Your weapons fire on their own.', when: () => true, done: (g, s) => s.walked > 12, seconds: 60 },
  { id: 'gems', glyph: 'star', text: 'Pick up the gems enemies drop to level up.', when: (g) => g.run.kills > 0, done: (g) => g.run.level > 1, seconds: 9 },
  { id: 'rescue', glyph: 'person', text: 'Follow the green marker to a prison, then lead the prisoner back to the pad.', when: (g) => g.run.time > 25, done: () => false, seconds: 9 },
  { id: 'air', glyph: 'air', text: 'Oxygen is running down. Stand on the landing pad to beam up with a bonus.', when: (g) => g.stats.oxygen - g.run.airUsed < 45, done: () => false, seconds: 9 },
]);

export function createHints(game) {
  addStyle(CSS);
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch { /* nothing usable stored */ }
  // Anyone with progress already knows how to play.
  if (game.save.credits > 0 || game.save.rescuedCount(game.planet.id) > 0) for (const h of HINTS) seen[h.id] = true;
  let node = null;
  let current = null;
  let shown = 0;
  const state = { walked: 0, x: null, z: null };

  function finish() {
    seen[current.id] = true;
    node.remove();
    node = current = null;
    try {
      localStorage.setItem(KEY, JSON.stringify(seen));
    } catch { /* the tip may show again next time */ }
  }
  game.events.on('run:reset', () => { state.x = null; state.walked = 0; });

  return {
    update(dt) {
      if (game.isPaused() || !game.player.alive || game.demo) {
        if (node) node.style.visibility = 'hidden';
        return;
      }
      const { x, z } = game.player;
      if (state.x !== null) state.walked += Math.min(2, Math.hypot(x - state.x, z - state.z));
      state.x = x;
      state.z = z;
      if (!current) {
        current = HINTS.find((h) => !seen[h.id] && h.when(game)) ?? null;
        if (!current) return;
        shown = 0;
        node = el('div', { className: `hint ${current.id}` }, icon(current.glyph), current.text);
        game.uiRoot.append(node);
      }
      node.style.visibility = '';
      shown += dt;
      if (current.done(game, state) || shown > current.seconds) finish();
    },
  };
}
