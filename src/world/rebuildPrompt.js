// The offer to rebuild a ruined tower, shown while the player stands beside one.
import { REBUILD_RADIUS } from '../core/config.js?v=78152c0';
import { rebuildCost } from '../combat/balance.js?v=78152c0';

const CSS = `
.world-rebuild { position: absolute; left: 50%; transform: translateX(-50%); z-index: 12; pointer-events: auto;
  bottom: calc(var(--safe-b) + 26px); min-width: 220px; max-width: calc(100% - 24px);
  min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 0; border-color: #5ee6ff; touch-action: manipulation; }
.world-rebuild[hidden] { display: none; }
.world-rebuild b { color: #5ee6ff; }
.world-rebuild small { color: var(--muted); font-size: 11px; }
`;

/** What a rebuilt tower will do here, given the station's tower components. */
function benefits(stats) {
  const list = ['Station link', 'sight'];
  if (stats.towerGun > 0) list.push(stats.towerChill > 0 ? 'frost gun' : 'gun');
  if (stats.towerHeal > 0) list.push('healing');
  if (stats.towerMight > 0) list.push('damage boost');
  return list.join(' + ');
}

export function createRebuildPrompt(game, combat) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn world-rebuild';
  button.hidden = true;
  const title = document.createElement('b');
  const detail = document.createElement('small');
  button.append(title, detail);
  game.uiRoot.appendChild(button);

  let target = null;
  let shown = '';

  function rebuild() {
    if (!target || game.isPaused()) return;
    combat.rebuild(target);
    button.blur();
  }
  button.addEventListener('click', rebuild);
  addEventListener('keydown', (event) => {
    if (event.code === 'KeyE' && !button.hidden) rebuild();
  });

  return {
    update() {
      const { player } = game;
      const ruin = !game.isPaused() && player.alive && combat.structures().find((s) => (
        s.type === 'tower' && s.destroyed && !s.friendly
        && Math.hypot(s.x - player.x, s.z - player.z) <= REBUILD_RADIUS
      ));
      target = ruin ? ruin.id : null;
      button.hidden = !ruin;
      if (!ruin) return;
      const cost = rebuildCost(game.planet.threat ?? 1);
      const short = cost - game.save.credits;
      const text = [
        short > 0 ? `Signal tower: need ${short} more cr` : `Build signal tower: ${cost} cr`,
        benefits(game.stats),
      ];
      if (text.join() === shown) return;
      shown = text.join();
      [title.textContent, detail.textContent] = text;
      button.disabled = short > 0;
    },
  };
}
