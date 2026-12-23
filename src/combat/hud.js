// Heads-up display: who you are (top-left), the run's clock and goals (top centre), what you have earned
// (top-right, beside the pause button), the boss bar, toasts, the arrival banner and the hurt flash.
import { WEAPON_IDS, MAX_SHIELDS, DODGE_CAP } from '../core/config.js?v=78152c0';
import { xpForLevel } from './balance.js?v=78152c0';
import { WEAPONS, MAX_LEVEL, carried, isDrone } from './weapons.js?v=78152c0';
import { addStyle, el, formatTime, formatCount } from '../ui/dom.js?v=78152c0';
import { icon, weaponGlyph } from '../ui/icons.js?v=78152c0';

const TOAST_SECONDS = 2.8;
const MAX_TOASTS = 3;
const BANNER_SECONDS = 3.2;
const LOW_AIR = 20;

const CSS = `
.hud { position: absolute; inset: 0; pointer-events: none; font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); }
.hud [hidden] { display: none !important; }

.hud-id { position: absolute; left: var(--safe-l); top: var(--safe-t); display: flex; align-items: flex-start; gap: 7px; }
.hud-level { position: relative; z-index: 1; flex: none; width: 50px; height: 50px; border-radius: 50%; display: grid; place-content: center;
  text-align: center; background: conic-gradient(var(--accent) var(--xp, 0%), rgba(38, 50, 92, 0.95) 0);
  box-shadow: 0 0 0 2px rgba(3, 5, 14, 0.85), 0 3px 12px rgba(0, 0, 0, 0.5); }
.hud-level::before { content: ''; position: absolute; inset: 5px; border-radius: 50%;
  background: radial-gradient(circle at 40% 30%, #26346b, #0a1024 75%); }
.hud-level b { position: relative; font: 800 21px/0.95 var(--display); }
.hud-level small { position: relative; font: 700 8px/1 var(--display); letter-spacing: 0.12em; color: var(--accent); }
.hud-level.up { animation: hud-pop 0.5s ease-out; }
@keyframes hud-pop { 30% { transform: scale(1.28); filter: brightness(1.7); } }
.hud-bars { width: min(164px, 36vw); padding-top: 3px; }
.hud-bar { position: relative; height: 16px; margin-bottom: 4px; border-radius: 5px; overflow: hidden;
  background: rgba(5, 8, 20, 0.82); box-shadow: 0 0 0 1.5px rgba(3, 5, 14, 0.85), 0 2px 6px rgba(0, 0, 0, 0.4); }
.hud-bar i { position: absolute; inset: 0; transform-origin: left; }
.hud-bar i::after { content: ''; position: absolute; inset: 0 0 55%; background: rgba(255, 255, 255, 0.24); }
.hud-bar span { position: relative; display: flex; align-items: center; justify-content: center; gap: 4px; height: 100%;
  font-size: 11px; font-weight: 700; line-height: 1; }
.hud-bar.hp i { background: linear-gradient(90deg, #d92b52, #ff6b83); }
.hud-bar.hp i.lag { background: #ffe9ec; transition: transform 0.45s 0.22s ease-in; }
.hud-bar.hp i.lag::after { display: none; }
.hud-bar.air { height: 13px; }
.hud-bar.air i { background: linear-gradient(90deg, #1d86ad, #56cdee); }
.hud-bar.air span { font-size: 10px; }
.hud-bar.air.low i { background: linear-gradient(90deg, #e0641a, #ffb04a); }
.hud-bar.air.low { animation: hud-warn 0.8s ease-in-out infinite; }
@keyframes hud-warn { 50% { box-shadow: 0 0 0 1.5px #ffb04a, 0 0 14px #ff8a2e; } }
.hud-bar.barrier { height: 9px; }
.hud-bar.barrier i { background: linear-gradient(90deg, #3f6ff0, #8db4ff); }
.hud-bar.barrier span { font-size: 8px; }
.hud-guard { display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; color: #d5e2ff; white-space: nowrap; }
.hud-guard > span { display: inline-flex; align-items: center; gap: 3px; }
.hud-guard .icon-box { font-size: 12px; }
.hud-guard .pips { gap: 1px; color: var(--credit); }
.hud-guard .pips .spent { opacity: 0.28; }

.hud-weapons { position: absolute; left: var(--safe-l); top: calc(var(--safe-t) + 62px); display: flex; gap: 5px; }
.hud-id.tall + .hud-weapons { top: calc(var(--safe-t) + 78px); }
.hud-weapon { position: relative; width: 31px; height: 33px; border-radius: 8px; display: grid; place-content: start center; padding-top: 5px;
  box-sizing: border-box; font-size: 18px; color: var(--c); background: linear-gradient(180deg, color-mix(in srgb, var(--c) 26%, #0b1022), #090d1c);
  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--c) 55%, #0a0e1e), 0 2px 6px rgba(0, 0, 0, 0.45); }
.hud-weapon em { position: absolute; left: 0; right: 0; bottom: 2px; text-align: center; font: 800 9px/1 var(--display); color: #fff; }
.hud-weapon.max em { color: var(--credit); }
.hud-weapon.fresh { animation: hud-pop 0.5s ease-out; }

.hud-run { position: absolute; left: 50%; top: var(--safe-t); transform: translateX(-50%); text-align: center; white-space: nowrap;
  padding: 2px 26px 6px; margin-top: -4px; background: radial-gradient(ellipse at 50% 40%, rgba(4, 7, 18, 0.5), transparent 70%); }
.hud-time { font: 800 23px/1 var(--display); letter-spacing: 0.04em; }
.hud-goals { display: flex; justify-content: center; gap: 9px; margin-top: 3px; font-size: 11px; font-weight: 700; color: #d7e0ff; }
.hud-goals > span { display: inline-flex; align-items: center; gap: 3px; }
.hud-goals .icon-box { font-size: 13px; }
.hud-crew .icon-box { color: var(--good); }
.hud-crew.leading { color: var(--good); }
.hud-lairs .icon-box, .hud-threat .icon-box { color: #ff8095; }
.hud-threat.higher { color: #ffb14a; }
.hud-threat.higher .icon-box { color: #ff5a3c; }

.hud-chips { position: absolute; right: calc(var(--safe-r) + 54px); top: calc(var(--safe-t) + 5px); display: flex; flex-direction: column;
  align-items: flex-end; gap: 2px; font: 700 14px/1.2 system-ui, sans-serif; }
.hud-chips > span { display: inline-flex; align-items: center; gap: 4px; }
.hud-chips .icon-box { font-size: 14px; }
.hud-credits { color: var(--credit); }
.hud-kills { color: #dfe6ff; font-size: 12px; }

.hud-boss { position: absolute; left: 50%; top: calc(var(--safe-t) + 48px); transform: translateX(-50%); width: min(320px, 40vw); text-align: center;
  font: 800 13px/1.2 var(--display); letter-spacing: 0.1em; text-transform: uppercase; color: #ffc2cd; animation: fade-in 0.4s; }
.hud-boss .hud-bar { height: 12px; margin: 3px 0 0; box-shadow: 0 0 0 1.5px #ff8da0, 0 0 16px rgba(255, 47, 85, 0.5); }
.hud-boss .hud-bar i { background: linear-gradient(90deg, #c3123a, #ff4a6d); }

.hud-toasts { position: absolute; left: 50%; top: max(24%, calc(var(--safe-t) + 90px)); transform: translateX(-50%); width: min(360px, calc(100% - 32px)); display: flex;
  flex-direction: column; align-items: center; gap: 6px; pointer-events: none; z-index: 30; }
.hud-toast { padding: 7px 16px; background: linear-gradient(90deg, transparent, rgba(8, 12, 28, 0.88) 14%, rgba(8, 12, 28, 0.88) 86%, transparent);
  text-align: center; font-weight: 650; text-shadow: 0 1px 2px #000; transition: opacity 0.3s; animation: toast-in 0.22s ease-out; }
@keyframes toast-in { from { opacity: 0; transform: translateY(8px); } }

.hud-banner { position: absolute; left: 0; right: 0; top: 27%; text-align: center; pointer-events: none; text-shadow: 0 2px 16px #000, 0 0 3px #000;
  animation: banner 3.2s ease-out both; }
.hud-banner b { display: block; font: 800 34px/1.1 var(--display); letter-spacing: 0.22em; text-indent: 0.22em; text-transform: uppercase; }
.hud-banner span { font-size: 13px; font-weight: 600; color: var(--accent); }
@keyframes banner { 0% { opacity: 0; letter-spacing: 0.1em; } 14%, 74% { opacity: 1; } 100% { opacity: 0; } }

.hud-hurt { position: absolute; inset: 0; pointer-events: none; opacity: 0; box-shadow: inset 0 0 80px 16px rgba(255, 40, 80, 0.8); }
@media (orientation: portrait) {
  .hud-run { top: calc(var(--safe-t) + 104px); }
  .hud-boss { top: calc(var(--safe-t) + 152px); width: min(300px, 80vw); }
  .hud-banner b { font-size: 26px; }
}
`;

export function createHud(game) {
  addStyle(CSS);

  const hurt = el('div', { className: 'hud-hurt' });
  const root = el('div', { className: 'hud' });
  const bar = (name, glyph) => {
    const fill = el('i');
    const label = el('b');
    const box = el('div', { className: `hud-bar ${name}` }, fill, el('span', {}, glyph && icon(glyph), label));
    return { box, fill, label };
  };
  const stat = (className, glyph) => {
    const label = el('b');
    return { box: el('span', { className }, icon(glyph), label), label };
  };

  // Top-left: level inside a ring of experience, with health, barrier and air beside it.
  const level = el('b');
  const badge = el('div', { className: 'hud-level' }, el('small', { textContent: 'LV' }), level);
  const hp = bar('hp');
  const lag = el('i', { className: 'lag' });
  hp.box.prepend(lag);
  const shield = bar('barrier');
  const air = bar('air', 'air');
  const pips = el('span', { className: 'pips' });
  const armor = stat('', 'armor');
  const dodge = stat('', 'dodge');
  const guard = el('div', { className: 'hud-guard' }, pips, armor.box, dodge.box);
  const identity = el('div', { className: 'hud-id' }, badge, el('div', { className: 'hud-bars' }, hp.box, shield.box, air.box, guard));
  const weaponBox = el('div', { className: 'hud-weapons' });

  // Top centre: the clock over the planet's goals.
  const time = el('div', { className: 'hud-time' });
  const crew = stat('hud-crew', 'person');
  const lairs = stat('hud-lairs', 'lair');
  const threat = stat('hud-threat', 'threat');
  const run = el('div', { className: 'hud-run' }, time, el('div', { className: 'hud-goals' }, crew.box, lairs.box, threat.box));

  const credits = stat('hud-credits', 'coin');
  const kills = stat('hud-kills', 'skull');
  const chips = el('div', { className: 'hud-chips' }, credits.box, kills.box);

  const bossName = el('div');
  const bossFill = el('i');
  const bossBox = el('div', { className: 'hud-boss', hidden: true }, bossName, el('div', { className: 'hud-bar' }, bossFill));
  root.append(identity, weaponBox, run, chips, bossBox);
  const toastBox = el('div', { className: 'hud-toasts' });
  game.uiRoot.append(hurt, root, toastBox);

  const weaponChips = {};
  const toasts = [];
  let banner = null;
  let bannerLeft = 0;
  let lastHealth = null;
  let lastLevel = 1;
  let flash = 0;
  let weaponKey = '';

  // Only touch the DOM when a value changes.
  const cache = new Map();
  function changed(key, value) {
    if (cache.get(key) === value) return false;
    cache.set(key, value);
    return true;
  }
  const setText = (node, value) => { if (changed(node, value)) node.textContent = value; };
  function setFill(node, fraction) {
    const value = Math.round(Math.max(0, Math.min(1, fraction || 0)) * 500) / 500;
    if (changed(node, value)) node.style.transform = `scaleX(${value})`;
  }
  const show = (node, visible) => { if (node.hidden === visible) node.hidden = !visible; };

  function updateWeapons(weapons) {
    let key = '';
    for (const id of WEAPON_IDS) if (weapons[id]) key += `${id}${weapons[id]},`;
    if (key === weaponKey) return;
    weaponKey = key;
    const owned = carried(weapons);
    for (const id of Object.keys(weaponChips)) {
      if (owned.includes(id)) continue;
      weaponChips[id].box.remove();
      delete weaponChips[id];
    }
    for (const id of owned) {
      if (!weaponChips[id]) {
        const label = el('em');
        const box = el('div', { className: 'hud-weapon' }, icon(weaponGlyph(id, isDrone(id))), label);
        box.style.setProperty('--c', WEAPONS[id].color);
        weaponBox.append(box);
        weaponChips[id] = { box, label, level: 0 };
      }
      const chip = weaponChips[id];
      if (chip.level === weapons[id]) continue;
      chip.level = weapons[id];
      const max = chip.level >= MAX_LEVEL;
      chip.label.textContent = max ? 'MAX' : chip.level;
      chip.box.classList.toggle('max', max);
      replay(chip.box, 'fresh');
    }
  }

  /** Plays a one-off CSS animation again. */
  function replay(node, name) {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  function removeToast(index) {
    toasts[index].node.remove();
    toasts.splice(index, 1);
  }

  game.events.on('toast', ({ text }) => {
    const same = toasts.findIndex((t) => t.node.textContent === text);
    if (same >= 0) removeToast(same);
    if (toasts.length >= MAX_TOASTS) removeToast(0);
    const node = el('div', { className: 'hud-toast', textContent: text });
    toastBox.append(node);
    toasts.push({ node, life: TOAST_SECONDS });
  });

  function clearBanner() {
    banner?.remove();
    banner = null;
  }

  // The planet's name, as the player beams down.
  game.events.on('extract:arrive', () => {
    clearBanner();
    const { planet, save } = game;
    const left = planet.prisoners - save.rescuedCount(planet.id);
    const goal = left > 0 ? `${left} prisoner${left > 1 ? 's' : ''} to rescue`
      : save.isSiteDone(planet.id, game.map.sites.find((s) => s.type === 'boss')?.id) ? 'All clear' : `Defeat ${planet.boss}`;
    banner = el('div', { className: 'hud-banner' }, el('b', { textContent: planet.name }), el('span', { textContent: goal }));
    bannerLeft = BANNER_SECONDS;
    root.append(banner);
  });

  game.events.on('run:reset', () => {
    while (toasts.length) removeToast(0);
    clearBanner();
    lastHealth = null;
    lastLevel = 1;
    flash = 0;
  });

  return {
    update(dt) {
      const { player, stats, run: now } = game;
      const health = player.hp + (player.barrier || 0);
      if (lastHealth !== null && health < lastHealth - 0.5) flash = 1;
      lastHealth = health;
      flash = Math.max(0, flash - dt * 2.5);
      const low = player.alive && player.hp < stats.maxHp * 0.3 ? 0.35 : 0;
      const glow = Math.round(Math.max(flash * 0.8, low) * 50) / 50;
      if (changed(hurt, glow)) hurt.style.opacity = glow;

      setFill(hp.fill, player.hp / stats.maxHp);
      setFill(lag, player.hp / stats.maxHp);
      setText(hp.label, `${Math.ceil(Math.max(0, player.hp))} / ${Math.round(stats.maxHp)}`);
      const charges = Math.min(MAX_SHIELDS, Math.floor(stats.maxShields));
      const held = player.shields || 0;
      if (changed('pips', `${held}/${charges}`)) {
        pips.replaceChildren(...Array.from({ length: Math.max(charges, held) }, (_, i) => icon('shield', i < held ? '' : 'spent')));
      }
      show(armor.box, stats.armor > 0);
      setText(armor.label, `${Math.round(stats.armor)}`);
      show(dodge.box, stats.dodge > 0);
      setText(dodge.label, `${Math.round(Math.min(DODGE_CAP, stats.dodge) * 100)}%`);
      const guarded = charges > 0 || stats.armor > 0 || stats.dodge > 0;
      show(guard, guarded);
      const barrier = stats.maxBarrier > 0;
      show(shield.box, barrier);
      if (barrier) {
        setFill(shield.fill, player.barrier / stats.maxBarrier);
        setText(shield.label, `${Math.floor(player.barrier)}`);
      }
      if (changed('tall', guarded && barrier)) identity.classList.toggle('tall', guarded && barrier);

      const left = Math.max(0, stats.oxygen - now.airUsed);
      setFill(air.fill, left / stats.oxygen);
      setText(air.label, formatTime(Math.ceil(left)));
      if (changed('low', left <= LOW_AIR)) air.box.classList.toggle('low', left <= LOW_AIR);

      const xp = Math.round(Math.min(1, now.xp / xpForLevel(now.level)) * 100);
      if (changed('xp', xp)) badge.style.setProperty('--xp', `${xp}%`);
      setText(level, `${now.level}`);
      if (now.level > lastLevel) replay(badge, 'up');
      lastLevel = now.level;

      setText(time, formatTime(now.time));
      setText(kills.label, formatCount(now.kills));
      setText(credits.label, formatCount(game.save.credits));
      if (game.prisoners) {
        const escorting = game.prisoners.followers().length;
        setText(crew.label, `${game.save.rescuedCount(game.planet.id)}/${game.planet.prisoners}${escorting ? ` +${escorting}` : ''}`);
        if (changed('leading', escorting > 0)) crew.box.classList.toggle('leading', escorting > 0);
      }

      const combat = game.debug?.combat;
      if (combat) {
        let total = 0;
        let alive = 0;
        let boss = null;
        for (const s of combat.structures()) {
          if (s.type === 'boss') boss = s;
          if (s.type !== 'lair') continue;
          total++;
          if (!s.destroyed) alive++;
        }
        const fighting = Boolean(boss && boss.engaged && !boss.destroyed && player.alive);
        show(bossBox, fighting);
        if (fighting) {
          setText(bossName, game.planet.boss);
          setFill(bossFill, boss.hp / boss.maxHp);
        }
        show(lairs.box, total > 0);
        setText(lairs.label, `${alive}/${total}`);
        const value = combat.threat();
        setText(threat.label, `${Math.round(value * 100)}%`);
        if (changed('angrier', value > 1.001)) threat.box.classList.toggle('higher', value > 1.001);
      }
      updateWeapons(now.weapons);

      if (banner && (bannerLeft -= dt) <= 0) clearBanner();
      for (let i = toasts.length - 1; i >= 0; i--) {
        const toast = toasts[i];
        toast.life -= dt;
        if (toast.life <= 0) removeToast(i);
        else if (toast.life < 0.3) toast.node.style.opacity = '0';
      }
    },
  };
}
