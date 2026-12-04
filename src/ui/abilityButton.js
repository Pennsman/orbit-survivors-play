// The round button for the planet's ability, above the minimap. Space or E also work.
import { ABILITIES } from '../combat/abilities.js?v=9b25b7f';

const CSS = `
.ability { position: absolute; right: max(12px, env(safe-area-inset-right));
  bottom: calc(max(8px, env(safe-area-inset-bottom)) + 136px); width: 78px; height: 78px; box-sizing: border-box;
  padding: 4px; border-radius: 50%; border: 2px solid var(--accent); color: var(--text); pointer-events: auto;
  font: 700 12px/1.15 system-ui, sans-serif; text-align: center; cursor: pointer; z-index: 6; touch-action: none;
  background: conic-gradient(rgba(94, 230, 255, 0.55) var(--ready), rgba(12, 16, 32, 0.82) 0); }
.ability small { display: block; font-weight: 500; font-size: 10px; color: var(--muted); }
.ability.cooling { border-color: var(--line); }
.ability.running { border-color: #ffd45e; box-shadow: 0 0 16px #ffd45e; }
.ability[hidden] { display: none; }
.ability-hint { position: absolute; left: 50%; bottom: 18%; transform: translateX(-50%); padding: 5px 14px;
  background: rgba(12, 16, 32, 0.85); border: 1px solid var(--line); border-radius: 999px; white-space: nowrap;
  pointer-events: none; }
.ability-hint[hidden] { display: none; }
`;

export function createAbilityButton(game, combat) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ability';
  const name = document.createElement('span');
  const note = document.createElement('small');
  button.append(name, note);
  const hint = document.createElement('div');
  hint.className = 'ability-hint';
  game.uiRoot.append(button, hint);

  const use = () => {
    if (!game.isPaused()) combat.useAbility();
  };
  // pointerdown, not click: a second finger gets no click while the first is steering.
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    use();
  });
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  addEventListener('keydown', (event) => {
    if ((event.code !== 'Space' && event.code !== 'KeyE') || event.repeat) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    event.preventDefault();
    use();
  });

  const cache = {};
  const set = (key, value, apply) => {
    if (cache[key] === value) return;
    cache[key] = value;
    apply(value);
  };

  return {
    update() {
      const ability = combat.ability();
      const spec = ABILITIES[ability.id];
      set('hidden', !spec, (v) => { button.hidden = v; });
      set('hint', !(spec?.hint && ability.active > 0), (v) => { hint.hidden = v; });
      if (!spec) return;
      set('hintText', spec.hint ?? '', (v) => { hint.textContent = v; });
      const running = ability.active > 0;
      const cooling = !running && ability.cooldown > 0;
      set('name', spec.name, (v) => { name.textContent = v; });
      const text = running
        ? spec.exitable ? 'Tap to exit' : `${Math.ceil(ability.active)}s`
        : cooling ? `${Math.ceil(ability.cooldown)}s` : 'Ready';
      set('note', text, (v) => { note.textContent = v; });
      set('running', running, (v) => button.classList.toggle('running', v));
      set('cooling', cooling, (v) => button.classList.toggle('cooling', v));
      const ready = running ? ability.active / spec.duration : cooling ? 1 - ability.cooldown / (ability.recharge || spec.cooldown) : 1;
      set('ready', Math.round(ready * 100), (v) => button.style.setProperty('--ready', `${v}%`));
    },
  };
}
