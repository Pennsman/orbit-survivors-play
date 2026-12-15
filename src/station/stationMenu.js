// The station: walked about in its own scene. Standing in a room offers to assign a prisoner there or to
// upgrade it; the ship's bay launches the next run, travels and changes character.
import { isBeaten } from '../rescue/prisoners.js?v=f47e5cd';
import { PLANETS } from '../core/planets.js?v=f47e5cd';
import {
  DOCK_ID, MAX_NODE_LEVEL, getStation, repairedNodes, nodeStatus, nodeLevel, nextCost, effectsAt, improveNode,
  stationProgress, describeEffects, weaponName, freeCrew,
  capstoneOf, capstoneCost, hasCapstone, buyCapstone, ownedCapstones, getCapstoneMods, shipReturnGold,
} from './station.js?v=f47e5cd';
import { SHIP_ID, LOUNGE_ID } from './interior.js?v=f47e5cd';
import { createInteriorView } from './interiorView.js?v=f47e5cd';
import { CHARACTERS, loadCharacter, saveCharacter } from '../player/characters.js?v=f47e5cd';
import { traitOf } from '../player/traits.js?v=f47e5cd';
import { WEAPONS, planetWeapon } from '../combat/weapons.js?v=f47e5cd';

// The View toolbar sits over the top-right corner, so the header keeps that corner empty.
const CSS = `
#ui.at-station .hud, #ui.at-station .hud-hurt, #ui.at-station .hud-boss, #ui.at-station .world-minimap,
#ui.at-station .world-pointers, #ui.at-station .ability, #ui.at-station .ability-hint,
#ui.at-station .world-rebuild, #ui.at-station .view-tool { display: none; }
.stn { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.stn[hidden] { display: none; }
.stn-tags { position: absolute; inset: 0; overflow: hidden; }
.stn-tag { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center;
  white-space: nowrap; font-size: 11px; line-height: 1.25; text-shadow: 0 1px 3px #000, 0 0 4px #000; }
.stn-tag[hidden] { display: none; }
.stn-tag span { color: var(--muted); font-size: 10px; }
.stn-tag.ready span { color: #7dffb0; font-weight: 700; }
.stn-tag.locked { opacity: 0.55; }
.stn-head { position: absolute; left: max(8px, env(safe-area-inset-left)); top: max(8px, env(safe-area-inset-top));
  padding: 6px 12px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
.stn-head h2 { margin: 0; font-size: 15px; line-height: 1.2; }
.stn-sub { display: flex; flex-wrap: wrap; gap: 0 14px; max-width: 46vw; font-size: 14px; font-weight: 700; color: var(--text, #fff); }
.stn-credits { color: var(--credit); font-weight: 700; }
.stn-cap { color: #ffd34d; }
.stn-detail .stn-cap-list { color: #ffd34d; }
.stn-capsum { margin: 0 0 8px; padding: 8px 10px; border: 1px solid #6b5a1e; border-radius: 10px; font-size: 12px; }
.stn-capsum strong { color: #ffd34d; }
.stn-capsum ul { margin: 3px 0 0; padding-left: 18px; color: #ffd34d; }
.stn-card { position: absolute; right: max(8px, env(safe-area-inset-right)); bottom: max(8px, env(safe-area-inset-bottom));
  width: min(270px, 42vw); max-height: calc(100% - 66px); display: flex; flex-direction: column; gap: 8px;
  padding: 10px; box-sizing: border-box; pointer-events: auto; background: var(--panel); border: 1px solid var(--line);
  border-radius: 12px; }
.stn-card[hidden] { display: none; }
.stn-detail { min-height: 0; overflow: auto; overscroll-behavior: contain; font-size: 13px; }
.stn-detail h3 { margin: 0; font-size: 15px; }
.stn-detail ul { margin: 3px 0; padding-left: 18px; color: var(--accent); }
.stn-detail p { margin: 2px 0; color: var(--muted); font-size: 12px; }
.stn .btn, .stn-sheet .btn { flex: none; min-height: 44px; touch-action: manipulation; }
.stn-card .stn-main { border-color: var(--credit); color: var(--credit); font-weight: 700; }
.stn-card .stn-main.crew { border-color: #7dffb0; color: #7dffb0; }
.stn-card .stn-main:disabled { border-color: var(--line); color: var(--text); }
.stn-row { display: flex; gap: 8px; }
.stn-row .btn { flex: 1; padding: 6px 8px; }
#ui .overlay.stn-sheet { flex-direction: column; align-items: stretch; justify-content: flex-start; padding-bottom: 0;
  padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); background: rgba(3, 4, 10, 0.94); }
.stn-title { flex: none; margin: 0 0 4px; text-align: center; font-size: 16px; }
.stn-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 6px 12px; }
.stn-list > * { max-width: 560px; margin-left: auto; margin-right: auto; }
.stn-note { margin-top: 0; margin-bottom: 8px; color: var(--muted); font-size: 12px; }
.stn-planet { display: flex; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid #202845; }
.stn-planet > div { flex: 1; min-width: 0; }
.stn-planet small { display: block; color: var(--muted); font-size: 12px; }
.stn-planet .btn { min-width: 92px; }
.stn-planet small.stn-trait { color: #ffd45e; margin-top: 2px; }
.stn-bar { height: 6px; margin-top: 4px; border-radius: 3px; background: #0a0e1e; overflow: hidden; }
.stn-bar i { display: block; height: 100%; background: var(--accent); }
.stn-list .stn-row { margin-top: 16px; }
.stn-danger { color: var(--danger) !important; }
.stn-foot { flex: none; padding: 8px 10px 10px; border-top: 1px solid var(--line); }
.stn-foot .stn-row { max-width: 560px; margin: 0 auto; }
`;


function el(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const button = (text, onclick, props = {}) =>
  el('button', { type: 'button', className: 'btn', textContent: text, onclick, ...props });

export function createStationMenu(game, { joystick }) {
  document.head.appendChild(el('style', { textContent: CSS }));
  const root = el('div', { className: 'stn', hidden: true });
  const tags = el('div', { className: 'stn-tags' });
  const head = el('div', { className: 'stn-head' });
  const card = el('div', { className: 'stn-card', hidden: true });
  root.append(tags, head, card);
  const sheet = el('div', { className: 'overlay stn-sheet', hidden: true });
  game.uiRoot.append(root, sheet);
  const interior = createInteriorView(game, tags);

  let view = null;       // sheet shown: 'travel', 'character' or none
  let shown = null;      // room whose card is shown
  let shownNearby = null; // lounge character whose card is shown
  let confirming = null; // 'reset' or a planet id awaiting a second tap

  const planetState = () => game.save.getPlanet(game.planet.id);

  /** Just what matters at a glance: credits to spend and prisoners free to assign. */
  function header() {
    const free = freeCrew(game.planet.id, planetState());
    head.replaceChildren(
      el('div', { className: 'stn-sub' },
        el('span', { className: 'stn-credits', textContent: `${game.save.credits} cr` }),
        el('span', { textContent: `Available prisoners ${free}` })));
  }

  /** What every capstone owned gives, on every planet: shown on the travel sheet. */
  function capstoneSummary() {
    const owned = ownedCapstones(game.save.planetStates());
    const box = el('div', { className: 'stn-capsum' },
      el('strong', { textContent: `Capstones: ${owned.length}` }),
      el('small', { textContent: owned.length
        ? ' · they work on every planet. Together they give:'
        : ' · fully upgrade a room, then buy its capstone: a small bonus on every planet.' }));
    if (owned.length) {
      box.append(el('ul', {}, ...describeEffects(getCapstoneMods(game.save.planetStates()))
        .map((text) => el('li', { textContent: text }))));
    }
    return box;
  }

  /** The card for a node's room: what it gives, and the one thing that can be done there. */
  function nodeCard(n) {
    const station = getStation(game.planet.id);
    const done = repairedNodes(game.planet.id, planetState());
    const status = nodeStatus(game.planet.id, planetState(), n.id, done);
    const level = nodeLevel(game.planet.id, planetState(), n.id, done);
    const cost = nextCost(n, level);
    const free = freeCrew(game.planet.id, planetState(), done);
    const opening = !level;
    const capped = hasCapstone(planetState(), n.id);
    const box = el('div', { className: 'stn-detail' },
      el('h3', { textContent: `${n.name} · Lv ${level}/${MAX_NODE_LEVEL}${capped ? ' ★' : ''}` }));
    const list = (lines, className = '') => el('ul', { className }, ...lines.map((text) => el('li', { textContent: text })));
    const now = describeEffects(effectsAt(n, level));
    if (now.length) box.append(list(now));
    if (cost !== null) {
      // Show the totals the next level would give.
      box.append(el('p', { textContent: level ? `At level ${level + 1}:` : 'With a prisoner aboard:' }));
      box.append(list(describeEffects(effectsAt(n, level + 1))));
    }
    // The capstone: bought after the last level, works on every planet.
    const capLines = describeEffects(capstoneOf(n)).map((line) => `${line} on every planet`);
    const capCost = capstoneCost(n);
    box.append(el('p', { className: 'stn-cap', textContent: capped
      ? 'Capstone owned:'
      : `Capstone (${capCost} cr, after level ${MAX_NODE_LEVEL}):` }));
    box.append(list(capLines, 'stn-cap-list'));
    box.append(el('p', { textContent: n.desc }));
    if (status === 'locked') {
      const names = n.links.map((id) => station.node(id).name).join(' or ');
      box.append(el('p', { textContent: `Sealed: open ${names} first.` }));
    } else if (opening && !free) {
      box.append(el('p', { className: 'stn-danger', textContent: 'No prisoner is free. Rescue one to open another room.' }));
    }
    if (cost === null) {
      const capShort = capCost - game.save.credits;
      const capText = capped ? 'Capstone owned' : capShort > 0 ? `Capstone: need ${capShort} more cr` : `Buy capstone for ${capCost} cr`;
      return [box, button(capText, () => capstone(n.id), { className: 'btn stn-main', disabled: capped || capShort > 0 })];
    }
    const short = cost - game.save.credits;
    let text = `Upgrade for ${cost} cr`;
    if (status === 'locked') text = 'Sealed';
    else if (opening) text = free ? 'Assign a prisoner' : 'Needs a prisoner';
    else if (short > 0) text = `Need ${short} more cr`;
    const action = button(text, () => improve(n.id), {
      className: opening ? 'btn stn-main crew' : 'btn stn-main',
      disabled: status === 'locked' || (opening ? !free : short > 0),
    });
    return [box, action];
  }

  function shipCard() {
    return [
      el('div', { className: 'stn-detail' }, el('h3', { textContent: 'Your ship' }),
        el('p', { textContent: 'Walk into a room to assign prisoners and upgrade it. Visit the crew lounge off the docking port to change character. Launch when you are ready.' })),
      button('Launch new run', newRun, { className: 'btn stn-main' }),
      el('div', { className: 'stn-row' }, button('Travel', () => show('travel'))),
    ];
  }

  /** The lounge: walk up to someone to play as them. */
  function loungeCard() {
    const id = interior.nearby;
    const current = CHARACTERS[loadCharacter()];
    if (!id) {
      return [el('div', { className: 'stn-detail' }, el('h3', { textContent: 'Crew lounge' }),
        el('p', { textContent: `You are playing as ${current.name}. Everyone else hangs out here between runs: walk up to someone to swap in.` }))];
    }
    const c = CHARACTERS[id];
    return [
      el('div', { className: 'stn-detail' }, el('h3', { textContent: c.name }),
        el('p', { textContent: c.desc }),
        el('p', { className: 'stn-trait', textContent: traitOf(id).text })),
      button(`Play as ${c.name}`, () => {
        saveCharacter(id);
        game.events.emit('character:changed', id);
        game.events.emit('toast', { text: `${c.name} suits up. ${current.name} takes a break in the lounge` });
        renderCard();
      }, { className: 'btn stn-main' }),
    ];
  }

  function renderCard() {
    shown = interior.room;
    shownNearby = interior.nearby;
    const lounge = shown === LOUNGE_ID;
    const n = shown && shown !== SHIP_ID && shown !== DOCK_ID && !lounge ? getStation(game.planet.id).node(shown) : null;
    card.hidden = !(shown === SHIP_ID || lounge || n);
    if (!card.hidden) card.replaceChildren(...(lounge ? loungeCard() : n ? nodeCard(n) : shipCard()));
  }

  function improve(nodeId) {
    const barrierBefore = game.stats.maxBarrier;
    const result = improveNode(game.save, game.planet.id, nodeId);
    if (!result.ok) return render();
    game.refreshStats();
    if (game.stats.maxBarrier > barrierBefore) game.player.barrier = game.stats.maxBarrier;
    const { name } = getStation(game.planet.id).node(nodeId);
    game.events.emit('station:improved', { id: nodeId, level: result.level });
    game.events.emit('toast', {
      text: result.level > 1 ? `${name} upgraded to level ${result.level}` : `${name} is back in service`,
    });
    render();
  }

  function capstone(nodeId) {
    const result = buyCapstone(game.save, game.planet.id, nodeId);
    if (!result.ok) return render();
    game.refreshStats();
    const n = getStation(game.planet.id).node(nodeId);
    game.events.emit('station:improved', { id: nodeId, level: MAX_NODE_LEVEL, capstone: true });
    game.events.emit('toast', { text: `${n.name} capstone: ${describeEffects(capstoneOf(n))[0]} on every planet` });
    render();
  }

  function show(next) {
    view = next;
    confirming = null;
    if (view) game.pause('sheet');
    else game.resume('sheet');
    renderSheet();
  }

  function planetRow(planet) {
    const state = game.save.getPlanet(planet.id);
    const { repaired, total } = stationProgress(planet.id, state);
    const sites = Object.keys(state.sites).length;
    const here = planet.id === game.planet.id;
    const locked = !game.canTravel(planet.id);
    const rescued = game.save.rescuedCount(planet.id);
    let control;
    if (here) control = button('Here', null, { disabled: true });
    else if (locked) control = button('Locked', null, { disabled: true });
    else if (confirming === planet.id) control = button('Confirm', () => travel(planet.id), { className: 'btn stn-danger' });
    else control = button('Travel', () => { confirming = planet.id; renderSheet(); });
    const bar = el('i');
    bar.style.width = `${(100 * repaired) / total}%`;
    const info = el('div', {},
      el('strong', { textContent: planet.name }),
      el('small', { textContent: `${getStation(planet.id).name} · ${weaponName(planet.focus)} focus · Threat x${planet.threat}` }),
      el('small', { textContent: `Prisoners ${rescued}/${planet.prisoners} · Station ${repaired}/${total} · Sites cleared: ${sites}` }),
      el('small', { textContent: `Boss: ${planet.boss} (${isBeaten(game.save, planet.id) ? 'defeated' : 'undefeated'})` }),
      el('small', { textContent: `Weapon: ${WEAPONS[planetWeapon(planet.id)].name}${locked && !here ? ' (reach this planet to find it)' : ''}` }),
      el('div', { className: 'stn-bar' }, bar));
    if (locked && !here) {
      const before = PLANETS[PLANETS.indexOf(planet) - 1];
      info.append(el('small', { textContent: `Locked: defeat ${before.boss} on ${before.name}.` }));
    }
    if (confirming === planet.id) {
      info.append(el('small', { className: 'stn-danger', textContent: 'Tap Confirm to fly there.' }));
    }
    return el('div', { className: 'stn-planet' }, info, control);
  }

  function resetSection() {
    if (confirming !== 'reset') {
      return el('div', { className: 'stn-row' },
        button('Reset save…', () => { confirming = 'reset'; renderSheet(); }, { className: 'btn stn-danger' }));
    }
    return el('div', {},
      el('p', {
        className: 'stn-danger',
        textContent: 'Erase all credits, station nodes, rescued prisoners, cleared sites and explored maps on every planet? This cannot be undone.',
      }),
      el('div', { className: 'stn-row' },
        button('Cancel', () => { confirming = null; renderSheet(); }),
        button('Erase everything', () => {
          close();
          game.save.reset();
          game.travel(PLANETS[0].id);
        }, { className: 'btn stn-danger' })));
  }

  function characterRows() {
    const chosen = loadCharacter();
    return Object.entries(CHARACTERS).map(([id, c]) => el('div', { className: 'stn-planet' },
      el('div', {}, el('strong', { textContent: c.name }), el('small', { textContent: c.desc }),
        el('small', { className: 'stn-trait', textContent: traitOf(id).text })),
      button(id === chosen ? 'Chosen' : 'Choose', () => {
        saveCharacter(id);
        game.events.emit('character:changed', id);
        renderSheet();
      }, { disabled: id === chosen })));
  }

  function renderSheet() {
    sheet.hidden = !view;
    if (!view) return sheet.replaceChildren();
    const scroll = sheet.querySelector('.stn-list')?.scrollTop ?? 0;
    const travelling = view === 'travel';
    const list = el('div', { className: 'stn-list' }, ...(travelling
      ? [el('p', {
        className: 'stn-note',
        textContent: 'Credits are shared. Each planet has its own station and prisoners, and they only help on that planet. Capstones help everywhere.',
      }), capstoneSummary(), ...PLANETS.map(planetRow), resetSection()]
      : characterRows()));
    sheet.replaceChildren(
      el('h2', { className: 'stn-title', textContent: travelling ? 'Travel' : 'Character' }),
      list,
      el('div', { className: 'stn-foot' }, el('div', { className: 'stn-row' }, button('Back to station', () => show(null)))));
    list.scrollTop = scroll;
  }

  function render() {
    if (root.hidden) return;
    interior.refresh();
    header();
    renderCard();
    renderSheet();
  }

  function open() {
    view = confirming = null;
    game.pause('station');
    root.hidden = false;
    game.uiRoot.classList.add('at-station');
    joystick().reset();
    interior.arrive();
    render();
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    view = confirming = null;
    renderSheet();
    card.replaceChildren();
    interior.leave();
    game.uiRoot.classList.remove('at-station');
    game.resume('sheet');
    game.resume('station');
  }

  /** Reaching the ship ends the run: the gold earned on it is multiplied by 1% per level reached. */
  function arrive() {
    const { level, earned = 0 } = game.run;
    const bonus = Math.round(earned * 0.01 * level);
    if (bonus) game.save.addCredits(bonus);
    open();
    game.events.emit('toast', { text: `Level ${level} reached: +${level}% on ${earned} cr = +${bonus} cr` });
  }

  /** The only way off the station without travelling: the last run ended on reaching the ship. */
  function newRun() {
    close();
    game.resetRun();
  }

  function travel(planetId) {
    if (!game.canTravel(planetId)) return;
    close();
    game.travel(planetId);
  }

  game.events.on('run:reset', close);
  game.events.on('save:changed', render); // the debug menu hands out credits and unlocks
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && view) show(null);
  });

  return {
    open,
    /** The run ended on the pad (see world/extraction.js): pay out and open the station. */
    arrive,
    isOpen: () => !root.hidden,
    interior,
    /** Walks the astronaut about; call every frame while open. */
    update(dt) {
      interior.update(dt, joystick().read());
      if (interior.room !== shown || interior.nearby !== shownNearby) renderCard();
    },
    render: (renderer) => {
      renderer.setRenderTarget(null);
      renderer.render(interior.scene, interior.camera);
    },
  };
}
