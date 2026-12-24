// The station: walked about in its own scene. Standing in a room offers to assign a prisoner there or to
// upgrade it; the ship's bay launches the next run, travels and changes character.
import { isBeaten } from '../rescue/prisoners.js?v=65cfb4c';
import { PLANETS } from '../core/planets.js?v=65cfb4c';
import {
  DOCK_ID, MAX_NODE_LEVEL, getStation, repairedNodes, nodeStatus, nodeLevel, nextCost, effectsAt, improveNode,
  stationProgress, describeEffects, weaponName, freeCrew,
  capstoneOf, signalSlots, transmitting, isTransmitting, toggleSignal, receivedSignals, getSignalMods,
} from './station.js?v=65cfb4c';
import { SHIP_ID, LOUNGE_ID } from './interior.js?v=65cfb4c';
import { createInteriorView } from './interiorView.js?v=65cfb4c';
import { CHARACTERS, loadCharacter, saveCharacter } from '../player/characters.js?v=65cfb4c';
import { traitOf } from '../player/traits.js?v=65cfb4c';
import { WEAPONS, planetWeapon } from '../combat/weapons.js?v=65cfb4c';
import { addStyle, el, button, planetDisc, formatCount } from '../ui/dom.js?v=65cfb4c';
import { icon, nodeGlyph } from '../ui/icons.js?v=65cfb4c';

// The pause button sits in the top-right corner, so the header and card keep clear of it.
const CSS = `
#ui.at-station .hud, #ui.at-station .hud-hurt, #ui.at-station .world-minimap, #ui.at-station .map-key,
#ui.at-station .world-pointers, #ui.at-station .ability, #ui.at-station .ability-hint,
#ui.at-station .world-rebuild, #ui.at-station .view-tool { display: none; }
.stn { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.stn[hidden] { display: none; }
.stn-tags { position: absolute; inset: 0; overflow: hidden; }
.stn-tag { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center; padding: 2px 9px 3px; border-radius: 9px;
  white-space: nowrap; font-size: 12px; line-height: 1.25; background: rgba(6, 9, 22, 0.62); text-shadow: 0 1px 2px #000; }
.stn-tag[hidden] { display: none; }
.stn-tag span { color: #b3c0ea; font-size: 10.5px; }
.stn-tag.ready { background: rgba(8, 48, 34, 0.82); box-shadow: 0 0 0 1.5px var(--good); }
.stn-tag.ready span { color: var(--good); font-weight: 700; }
.stn-tag.locked { opacity: 0.6; }
.stn-head { position: absolute; left: var(--safe-l); top: var(--safe-t); display: flex; align-items: center; gap: 11px; padding: 6px 16px 6px 7px;
  background: rgba(9, 14, 32, 0.82); border: 1px solid var(--line-soft); border-radius: 99px; }
.stn-head .planet-disc { width: 34px; height: 34px; }
.stn-head h2 { margin: 0; font-size: 14px; line-height: 1.1; }
.stn-sub { display: flex; gap: 0 13px; font-size: 13px; font-weight: 700; }
.stn-sub > span { display: inline-flex; align-items: center; gap: 4px; }
.stn-credits { color: var(--credit); }
.stn-crew { color: var(--good); }
.stn-card { position: absolute; right: var(--safe-r); bottom: var(--safe-b);
  width: min(280px, 39vw); max-height: calc(100% - 70px); display: flex; flex-direction: column; gap: 9px; padding: 13px; animation: card-up 0.2s ease-out; }
@keyframes card-up { from { transform: translateY(12px); opacity: 0; } }
.stn-card[hidden] { display: none; }
.stn-detail { min-height: 0; overflow: auto; overscroll-behavior: contain; font-size: 13px; }
.stn-title-row { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.stn-title-row > .icon-box { width: 38px; height: 38px; place-content: center; display: grid; border-radius: 11px; font-size: 23px; color: var(--accent);
  background: rgba(94, 230, 255, 0.13); box-shadow: 0 0 0 1px rgba(94, 230, 255, 0.35); }
.stn-detail h3 { margin: 0; font-size: 16px; line-height: 1.15; }
.stn-pips { display: flex; gap: 4px; margin-top: 4px; }
.stn-pips i { width: 22px; height: 5px; border-radius: 3px; background: rgba(140, 165, 230, 0.24); }
.stn-pips i.on { background: var(--accent); box-shadow: 0 0 8px rgba(94, 230, 255, 0.6); }
.stn-pips i.cap { width: 5px; border-radius: 50%; }
.stn-pips i.cap.on { background: var(--credit); box-shadow: 0 0 8px var(--credit); }
.stn-detail ul { list-style: none; margin: 2px 0 7px; padding: 0; font-weight: 650; color: #d9e4ff; }
.stn-detail ul.next { color: var(--accent); }
.stn-detail p { margin: 2px 0; color: var(--muted); font-size: 12px; }
.stn-detail p.stn-cap, .stn-detail .stn-cap-list { color: var(--credit); }
.stn-detail .stn-cap-list { font-size: 12px; font-weight: 500; }
.stn-capsum { margin: 0 0 12px; padding: 10px 14px; border: 1px solid #6b5a1e; border-radius: 13px; font-size: 12px; background: rgba(90, 70, 16, 0.2); }
.stn-capsum strong { color: var(--credit); }
.stn-capsum ul { margin: 3px 0 0; padding-left: 18px; color: var(--credit); columns: 2; }
.stn .btn, .stn-sheet .btn { flex: none; min-height: 46px; touch-action: manipulation; }
.stn-row { display: flex; gap: 8px; }
.stn-row .btn { flex: 1; padding: 6px 8px; }
#ui .overlay.stn-sheet { flex-direction: column; align-items: stretch; justify-content: flex-start; padding-bottom: 0; background: rgba(4, 6, 17, 0.96); }
.stn-sheet .sheet-head { flex: none; width: min(980px, 100%); margin: 0 auto 6px; }
.stn-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding-bottom: calc(var(--safe-b) + 8px); }
.stn-list > * { max-width: 980px; margin-left: auto; margin-right: auto; }
.stn-note { margin-top: 0; margin-bottom: 8px; color: var(--muted); font-size: 12px; }
.stn-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(350px, 100%), 1fr)); gap: 10px; }
.stn-planet { display: flex; gap: 13px; align-items: center; padding: 12px; border-radius: 15px; border: 1px solid var(--line-soft); background: rgba(110, 140, 225, 0.08); }
.stn-planet.here { border-color: var(--accent); background: rgba(94, 230, 255, 0.09); }
.stn-planet.locked .planet-disc { filter: grayscale(0.85) brightness(0.5); }
.stn-planet.locked strong { color: var(--muted); }
.stn-planet > div { flex: 1; min-width: 0; }
.stn-planet strong { font-size: 16px; }
.stn-planet .planet-disc { width: 58px; height: 58px; }
.stn-planet small { display: block; color: var(--muted); font-size: 11.5px; line-height: 1.4; }
.stn-planet .facts { display: flex; flex-wrap: wrap; gap: 0 11px; margin-top: 2px; color: #d5dffc; font-weight: 650; }
.stn-planet .facts > span { display: inline-flex; align-items: center; gap: 3px; }
.stn-planet .facts .icon-box { font-size: 13px; color: var(--accent); }
.stn-planet .facts .beaten { color: var(--good); }
.stn-planet > .icon-box { font-size: 24px; color: var(--muted); margin-right: 14px; }
.stn-planet .btn { min-width: 88px; padding: 8px 10px; }
.stn-planet small.stn-trait, .stn-detail p.stn-trait { color: var(--credit); margin-top: 2px; }
.stn-bar { height: 5px; margin-top: 6px; border-radius: 3px; background: rgba(5, 8, 20, 0.9); overflow: hidden; }
.stn-bar i { display: block; height: 100%; background: linear-gradient(90deg, #35b8dd, var(--accent)); }
.stn-danger { color: #ff9db0 !important; }
`;

export function createStationMenu(game, { joystick }) {
  addStyle(CSS);
  const root = el('div', { className: 'stn', hidden: true });
  const tags = el('div', { className: 'stn-tags' });
  const head = el('div', { className: 'stn-head' });
  const card = el('div', { className: 'stn-card panel', hidden: true });
  root.append(tags, head, card);
  const sheet = el('div', { className: 'overlay stn-sheet', hidden: true });
  game.uiRoot.append(root, sheet);
  const interior = createInteriorView(game, tags);

  let view = null;       // sheet shown: 'travel', 'character' or none
  let shown = null;      // room whose card is shown
  let shownNearby = null; // lounge character whose card is shown
  let confirming = null; // a planet id awaiting a second tap

  const planetState = () => game.save.getPlanet(game.planet.id);

  /** Just what matters at a glance: credits to spend and prisoners free to assign. */
  function header() {
    const free = freeCrew(game.planet.id, planetState());
    head.replaceChildren(planetDisc(game.planet), el('div', {},
      el('h2', { className: 'display', textContent: getStation(game.planet.id).name }),
      el('div', { className: 'stn-sub' },
        el('span', { className: 'stn-credits' }, icon('coin'), formatCount(game.save.credits)),
        el('span', { className: free ? 'stn-crew' : '' }, icon('person'), `${free} ready to assign`))));
  }

  /** What the other planets' signal towers send to this one: shown on the travel sheet. */
  function signalSummary() {
    const states = game.save.planetStates();
    const received = receivedSignals(states, game.planet.id);
    const box = el('div', { className: 'stn-capsum' },
      el('strong', { textContent: `Signals reaching ${game.planet.name}: ${received.length}` }),
      el('small', { textContent: received.length
        ? ' · sent by signal towers on other planets. Together they give:'
        : ' · rebuild a tower on another planet, then have a fully upgraded room there transmit: its bonus reaches every other planet.' }));
    if (received.length) {
      box.append(el('ul', {}, ...describeEffects(getSignalMods(states, game.planet.id))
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
    const sending = isTransmitting(game.planet.id, planetState(), n.id);
    const box = el('div', { className: 'stn-detail' },
      el('div', { className: 'stn-title-row' }, icon(nodeGlyph(n)), el('div', {}, el('h3', { textContent: n.name }),
        el('div', { className: 'stn-pips', ariaLabel: `Level ${level} of ${MAX_NODE_LEVEL}` },
          ...Array.from({ length: MAX_NODE_LEVEL }, (_, i) => el('i', { className: i < level ? 'on' : '' })),
          el('i', { className: sending ? 'cap on' : 'cap' })))));
    const list = (lines, className = '') => el('ul', { className }, ...lines.map((text) => el('li', { textContent: text })));
    const now = describeEffects(effectsAt(n, level));
    if (now.length) box.append(list(now));
    if (cost !== null) {
      // Show the totals the next level would give.
      box.append(el('p', { textContent: level ? `At level ${level + 1}:` : 'With a refugee aboard:' }));
      box.append(list(describeEffects(effectsAt(n, level + 1)), 'next'));
    }
    // What a signal tower can carry to the other planets, once the room is fully upgraded.
    box.append(el('p', { className: 'stn-cap', textContent: sending
      ? 'Transmitting to every other planet:'
      : `Signal to every other planet (at level ${MAX_NODE_LEVEL}, one per signal tower):` }));
    box.append(list(describeEffects(capstoneOf(n)), 'stn-cap-list'));
    box.append(el('p', { textContent: n.desc }));
    if (status === 'locked') {
      const names = n.links.map((id) => station.node(id).name).join(' or ');
      box.append(el('p', { textContent: `Sealed: open ${names} first.` }));
    } else if (opening && !free) {
      box.append(el('p', { className: 'stn-danger', textContent: 'No refugee is free. Rescue a prisoner to open another room.' }));
    }
    if (cost === null) {
      const slots = signalSlots(planetState());
      const spare = slots - transmitting(game.planet.id, planetState()).length;
      const text = sending ? 'Stop transmitting'
        : spare > 0 ? `Transmit (${spare} of ${slots} tower${slots > 1 ? 's' : ''} free)`
          : slots ? `${slots > 1 ? `All ${slots} signal towers` : 'Signal tower'} in use` : 'Rebuild a tower to transmit';
      return [box, button(text, () => transmit(n.id), {
        className: sending ? 'btn' : 'btn gold', glyph: 'tower', disabled: !sending && spare <= 0,
      })];
    }
    const short = cost - game.save.credits;
    let text = `Upgrade for ${cost} cr`;
    if (status === 'locked') text = 'Sealed';
    else if (opening) text = free ? 'Assign a refugee' : 'Needs a refugee';
    else if (short > 0) text = `Need ${short} more cr`;
    const action = button(text, () => improve(n.id), {
      className: opening ? 'btn green' : 'btn gold',
      glyph: status === 'locked' ? 'lock' : opening ? 'person' : 'coin',
      disabled: status === 'locked' || (opening ? !free : short > 0),
    });
    return [box, action];
  }

  function shipCard() {
    return [
      el('div', { className: 'stn-detail' }, el('div', { className: 'stn-title-row' }, icon('ship'), el('h3', { textContent: 'Your ship' })),
        el('p', { textContent: 'Walk into a room to assign refugees and upgrade it. Change character in the crew lounge.' })),
      button('Launch', newRun, { className: 'btn primary', glyph: 'play' }),
      el('div', { className: 'stn-row' }, button('Travel', () => show('travel'), { glyph: 'globe' })),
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
      }, { className: 'btn primary', glyph: 'check' }),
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

  /** Points a signal tower at a room, or frees the tower again. */
  function transmit(nodeId) {
    const result = toggleSignal(game.save, game.planet.id, nodeId);
    if (!result.ok) return render();
    const n = getStation(game.planet.id).node(nodeId);
    if (result.on) game.events.emit('station:improved', { id: nodeId, level: MAX_NODE_LEVEL });
    game.events.emit('toast', { text: result.on
      ? `${n.name} transmitting: ${describeEffects(capstoneOf(n))[0]} on every other planet`
      : `${n.name} stopped transmitting` });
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
    const here = planet.id === game.planet.id;
    const locked = !here && !game.canTravel(planet.id);
    const rescued = game.save.rescuedCount(planet.id);
    const beaten = isBeaten(game.save, planet.id);
    let control = null;
    if (here) control = button('Here', null, { disabled: true });
    else if (locked) control = icon('lock');
    else if (confirming === planet.id) control = button('Confirm', () => travel(planet.id), { className: 'btn primary' });
    else control = button('Travel', () => { confirming = planet.id; renderSheet(); });
    const bar = el('i');
    bar.style.width = `${(50 * rescued) / planet.prisoners + (50 * repaired) / total}%`;
    const fact = (glyph, text, className = '') => el('span', { className }, icon(glyph), text);
    const info = el('div', {}, el('strong', { textContent: planet.name }));
    if (locked) {
      const before = PLANETS[PLANETS.indexOf(planet) - 1];
      info.append(el('small', { textContent: `Defeat ${before.boss} on ${before.name} to unlock` }));
    } else {
      info.append(
        el('small', { className: 'facts' },
          fact('threat', `x${planet.threat}`), fact('person', `${rescued}/${planet.prisoners}`),
          fact('home', `${repaired}/${total}`),
          fact('tower', `${transmitting(planet.id, state).length}/${signalSlots(state)}`), fact(beaten ? 'check' : 'skull', planet.boss, beaten ? 'beaten' : '')),
        el('small', { textContent: `${weaponName(planet.focus)} station · home of the ${WEAPONS[planetWeapon(planet.id)].name}` }),
        el('div', { className: 'stn-bar' }, bar));
    }
    return el('div', { className: `stn-planet${here ? ' here' : ''}${locked ? ' locked' : ''}` }, planetDisc(planet), info, control);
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
        textContent: 'Credits are shared. Each planet has its own station and refugees, and they only help on that planet, except for what its signal towers transmit.',
      }), signalSummary(), el('div', { className: 'stn-grid' }, ...PLANETS.map(planetRow))]
      : characterRows()));
    sheet.replaceChildren(
      el('div', { className: 'sheet-head' },
        button('', () => show(null), { glyph: 'back', className: 'btn round', ariaLabel: 'Back to station' }),
        el('h2', { className: 'display', textContent: travelling ? 'Travel' : 'Character' }),
        el('span', { className: 'stn-credits' }, `${formatCount(game.save.credits)} cr`)),
      list);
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
    game.events.emit('run:complete', { bonus, level });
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
    if (event.key !== 'Escape' || !view) return;
    event.preventDefault();
    show(null);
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
