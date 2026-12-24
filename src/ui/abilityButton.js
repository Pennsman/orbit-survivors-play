// The round button for the planet's ability, above the minimap. Space or E also work.
import { ABILITIES } from '../combat/abilities.js?v=65cfb4c';
import { iconSvg } from './icons.js?v=65cfb4c';

const GLYPHS = {
  'neon-circuit-stop': 'clock', jet: 'moveSpeed', cloak: 'ghost', sonic: 'wave', turret: 'tower', 'brood-hollow-decoy': 'burst', 'corona-forge-ward': 'shield',
  'dune-sea-burrow': 'mine', 'storm-spire-blink': 'bolt', 'tidal-shelf-surge': 'wave', 'wreck-yard-well': 'orbital',
};

const CSS = `
.ability { position: absolute; right: calc(var(--safe-r) + 6px); bottom: calc(var(--safe-b) + 128px); width: 80px; height: 80px;
  box-sizing: border-box; padding: 0; border: 0; border-radius: 50%; color: var(--text); pointer-events: auto; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 1px; font: 700 11px/1.1 system-ui, sans-serif; text-align: center; cursor: pointer; z-index: 6; touch-action: none;
  background: conic-gradient(var(--accent) var(--ready), rgba(40, 52, 96, 0.9) 0); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5), 0 0 18px rgba(94, 230, 255, 0.35);
  transition: transform 0.08s, box-shadow 0.2s; }
.ability::before { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: radial-gradient(circle at 40% 28%, #2f5f8e, #0b1430 72%); }
.ability > * { position: relative; }
.ability .icon-box { font-size: 27px; color: #d8f8ff; }
.ability span { max-width: 66px; }
.ability small { font-weight: 600; font-size: 10px; color: #b7c5ef; }
.ability:active { transform: scale(0.92); }
.ability.cooling { box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5); }
.ability.cooling .icon-box, .ability.cooling span { opacity: 0.5; }
.ability.cooling small { font-size: 14px; color: #fff; }
.ability.running { background: conic-gradient(var(--credit) var(--ready), rgba(40, 52, 96, 0.9) 0); box-shadow: 0 0 22px var(--credit); }
.ability.pop { animation: ability-pop 0.45s ease-out; }
@keyframes ability-pop { 35% { transform: scale(1.16); filter: brightness(1.6); } }
.ability[hidden] { display: none; }
.ability-hint { position: absolute; left: 50%; bottom: 18%; transform: translateX(-50%); padding: 6px 16px; font-weight: 650;
  background: rgba(8, 12, 28, 0.85); border: 1px solid var(--line-soft); border-radius: 999px; white-space: nowrap; pointer-events: none; }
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
  const art = document.createElement('i');
  art.className = 'icon-box';
  button.append(art, name, note);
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
      set('name', spec.name, (v) => {
        name.textContent = v;
        art.innerHTML = iconSvg(GLYPHS[ability.id] ?? 'star');
      });
      const text = running
        ? spec.exitable ? 'Tap to exit' : `${Math.ceil(ability.active)}s`
        : cooling ? `${Math.ceil(ability.cooldown)}s` : 'Ready';
      set('note', text, (v) => { note.textContent = v; });
      set('running', running, (v) => button.classList.toggle('running', v));
      set('cooling', cooling, (v) => {
        button.classList.toggle('cooling', v);
        button.classList.toggle('pop', !v && !running); // back from cooling: a pulse says so
      });
      const ready = running ? ability.active / spec.duration : cooling ? 1 - ability.cooldown / (ability.recharge || spec.cooldown) : 1;
      set('ready', Math.round(ready * 100), (v) => button.style.setProperty('--ready', `${v}%`));
    },
  };
}
