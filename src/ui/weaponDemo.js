// Weapon demo: a quiet test range for reviewing weapon and drone visuals, launched from the Debug menu.
// Up to three weapons (each with a level and an evolution) and three dummies at close, medium and long range
// that never die and never move. Nothing else spawns or attacks. Closing it starts a fresh run.
// The sim side (no spawns, pinned dummies, no harm) is in combat/sim.js, keyed on `game.demo`.
import { WEAPON_IDS } from '../core/config.js?v=e2234b1';
import { isWalkable } from '../core/map.js?v=e2234b1';
import { WEAPONS, MAX_LEVEL, isDrone } from '../combat/weapons.js?v=e2234b1';
import { EVOS } from '../combat/catalog.js?v=e2234b1';

// Dummies to the player's right (across the wide screen): distance, and angle off due east so none hides another.
const DUMMIES = [
  { label: 'Close', distance: 5, angle: 0.45 },
  { label: 'Medium', distance: 12, angle: -0.22 },
  { label: 'Long', distance: 22, angle: 0.08 },
];
// Where to stand, relative to the landing pad: the first spot where the player and every dummy have ground.
const SPOTS = [[-14, 12], [-14, -12], [-22, 0], [-8, 18], [-26, 10], [-26, -10]];

const CSS = `
.weapon-demo { position: absolute; z-index: 28; pointer-events: auto; left: 50%; transform: translateX(-50%);
  bottom: max(8px, env(safe-area-inset-bottom)); width: min(420px, calc(100% - 16px)); box-sizing: border-box;
  background: var(--panel); border: 1px solid var(--accent); border-radius: 10px; padding: 8px 10px;
  font: 12px/1.3 system-ui, sans-serif; display: flex; flex-direction: column; gap: 6px; }
.weapon-demo header { display: flex; align-items: center; gap: 8px; }
.weapon-demo h3 { margin: 0; flex: 1; font-size: 14px; }
.weapon-demo .body { display: flex; flex-direction: column; gap: 6px; }
.weapon-demo .row { display: grid; grid-template-columns: 1fr 52px 1fr; gap: 4px; }
.weapon-demo select { min-width: 0; min-height: 30px; font: inherit; color: inherit; background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 6px; padding: 2px 4px; }
.weapon-demo .dummies { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
.weapon-demo label { display: flex; align-items: center; gap: 4px; cursor: pointer; }
.weapon-demo .btn { min-height: 30px; padding: 2px 10px; font-size: 12px; touch-action: manipulation; }
.weapon-demo.collapsed .body { display: none; }
`;

const element = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export function createWeaponDemo(game, { combat }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  let panel = null;
  let opening = false;

  /** A spot near the pad where the player and all three dummies stand on open ground. */
  function findSpot() {
    const { map } = game;
    const { start } = map;
    for (const [ox, oz] of SPOTS) {
      const x = start.x + ox;
      const z = start.z + oz;
      const dummies = DUMMIES.map((d) => ({ x: x + Math.cos(d.angle) * d.distance, z: z + Math.sin(d.angle) * d.distance }));
      if (isWalkable(map, x, z) && dummies.every((d) => isWalkable(map, d.x, d.z))) return { x, z, dummies };
    }
    return null;
  }

  function open() {
    if (game.demo) return;
    opening = true;
    game.demo = {
      slots: [{ id: 'blaster', level: 1, evo: 0 }, { id: '', level: 1, evo: 0 }, { id: '', level: 1, evo: 0 }],
      dummies: DUMMIES.map(() => ({ on: true, x: 0, z: 0, uid: 0 })),
    };
    game.resetRun(); // a clean run: no enemies, no pickups, nothing carried
    opening = false;
    const spot = findSpot();
    if (spot) {
      Object.assign(game.player, { x: spot.x, z: spot.z, dirX: 1, dirZ: 0 });
      spot.dummies.forEach((p, i) => Object.assign(game.demo.dummies[i], p));
    } else {
      // No open ground found: stand where the run starts, with the dummies off.
      for (const d of game.demo.dummies) d.on = false;
      game.events.emit('toast', { text: 'No open ground for dummies here' });
    }
    combat.sim.equip();
    render();
  }

  /** Ends the demo; `fresh` starts a new run (closing does, a run reset from elsewhere already has). */
  function close(fresh = true) {
    if (!game.demo) return;
    game.demo = null;
    panel?.remove();
    panel = null;
    if (fresh) game.resetRun();
  }

  // Anything else that resets the run (travel, the station) ends the demo too.
  game.events.on('run:reset', () => { if (!opening) close(false); });

  function weaponSelect(slot) {
    const select = element('select', { title: 'Weapon' }, element('option', { value: '', textContent: '— empty —' }));
    const groups = [['Weapons', WEAPON_IDS.filter((id) => !isDrone(id))], ['Drones', WEAPON_IDS.filter(isDrone)]];
    for (const [label, ids] of groups) {
      const group = element('optgroup', { label });
      for (const id of ids) group.append(element('option', { value: id, textContent: WEAPONS[id].name }));
      select.append(group);
    }
    select.value = slot.id;
    select.onchange = () => {
      slot.id = select.value;
      slot.evo = 0;
      changed();
    };
    return select;
  }

  function levelSelect(slot) {
    const select = element('select', { title: 'Level' });
    for (let level = 1; level <= MAX_LEVEL; level++) select.append(element('option', { value: level, textContent: `Lv ${level}` }));
    select.value = slot.level;
    select.disabled = !slot.id;
    select.onchange = () => {
      slot.level = Number(select.value);
      changed();
    };
    return select;
  }

  function evoSelect(slot) {
    const choices = EVOS[slot.id] ?? [];
    const select = element('select', { title: 'Evolution' }, element('option', { value: 0, textContent: 'No evolution' }));
    choices.forEach(([name], i) => select.append(element('option', { value: i + 1, textContent: `${'AB'[i]}: ${name}` })));
    select.value = slot.evo;
    select.disabled = !choices.length;
    select.onchange = () => {
      slot.evo = Number(select.value);
      // Evolutions come at level 4 in a real run.
      if (slot.evo && slot.level < 4) slot.level = 4;
      changed();
    };
    return select;
  }

  function changed() {
    combat.sim.equip();
    render();
  }

  function render() {
    if (!game.demo) return;
    const collapsed = panel?.classList.contains('collapsed') ?? false;
    const { slots, dummies } = game.demo;
    const hide = element('button', { type: 'button', className: 'btn', textContent: collapsed ? 'Show' : 'Hide' });
    hide.onclick = () => {
      panel.classList.toggle('collapsed');
      hide.textContent = panel.classList.contains('collapsed') ? 'Show' : 'Hide';
    };
    const done = element('button', { type: 'button', className: 'btn', textContent: 'Close' });
    done.onclick = () => close(true);

    const rows = slots.map((slot) => element('div', { className: 'row' }, weaponSelect(slot), levelSelect(slot), evoSelect(slot)));
    const toggles = dummies.map((d, i) => {
      const box = element('input', { type: 'checkbox', checked: d.on });
      box.onchange = () => { d.on = box.checked; };
      return element('label', {}, box, `${DUMMIES[i].label} (${DUMMIES[i].distance}m)`);
    });

    const next = element('div', { className: `weapon-demo${collapsed ? ' collapsed' : ''}` },
      element('header', {}, element('h3', { textContent: 'Weapon demo' }), hide, done),
      element('div', { className: 'body' },
        ...rows,
        element('div', { className: 'dummies' }, ...toggles)));
    if (panel) panel.replaceWith(next);
    else game.uiRoot.appendChild(next);
    panel = next;
  }

  return { open, close, isOpen: () => !!game.demo };
}
