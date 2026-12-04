// Heads-up display (top-left), toasts, hurt flash and the game over screen.
import { WEAPON_IDS, MAX_SHIELDS, DODGE_CAP } from '../core/config.js?v=e2234b1';
import { xpForLevel } from './balance.js?v=e2234b1';
import { WEAPONS, MAX_LEVEL, carried } from './weapons.js?v=e2234b1';

const TOAST_SECONDS = 2.8;
const MAX_TOASTS = 3;

const CSS = `
.hud { position: absolute; left: max(8px, env(safe-area-inset-left)); top: max(8px, env(safe-area-inset-top)); width: min(200px, 52vw); padding: 7px 9px; box-sizing: border-box; pointer-events: none; background: rgba(12, 16, 32, 0.72); border: 1px solid var(--line); border-radius: 10px; font-size: 12px; font-variant-numeric: tabular-nums; }
.hud-bar { position: relative; height: 14px; margin-bottom: 3px; background: #0a0e1e; border-radius: 7px; overflow: hidden; }
.hud-bar[hidden] { display: none; }
.hud-bar i { position: absolute; inset: 0; transform-origin: left; }
.hud-bar span { position: relative; display: block; text-align: center; font-size: 10px; line-height: 14px; text-shadow: 0 1px 2px #000; }
.hud-bar.hp i { background: var(--danger); }
.hud-bar.barrier { height: 9px; }
.hud-bar.barrier i { background: #5a8cff; }
.hud-bar.barrier span { font-size: 8px; line-height: 9px; }
.hud-bar.xp { height: 6px; }
.hud-bar.air i { background: #2f9fc4; }
.hud-bar.air.low i { background: #ff9a2e; animation: hud-blink 0.7s steps(2, start) infinite; }
@keyframes hud-blink { to { opacity: 0.35; } }
.hud-crew { color: #7dffb0; }
.hud-guard { display: flex; justify-content: space-between; gap: 6px; color: #cfe0ff; white-space: nowrap; }
.hud-guard[hidden] { display: none; }
.hud-guard b { color: #ffd45e; letter-spacing: 2px; }
.hud-bar.xp i { background: var(--accent); }
.hud-row { display: flex; justify-content: space-between; gap: 6px; white-space: nowrap; }
.hud-credits { color: var(--credit); font-weight: 600; }
.hud-planet { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hud-threat { color: var(--danger); }
.hud-threat.lower { color: #55e072; }
.hud-weapons { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 4px; }
.hud-weapon { padding: 0 5px; border-left: 3px solid; background: #121a36; border-radius: 3px; font-size: 10.5px; line-height: 16px; white-space: nowrap; }
.hud-boss { position: absolute; left: 50%; top: max(8px, env(safe-area-inset-top)); transform: translateX(-50%); width: min(300px, 38vw); pointer-events: none; text-align: center; font-weight: 700; text-shadow: 0 1px 3px #000; }
.hud-boss[hidden] { display: none; }
.hud-boss .hud-bar { height: 12px; margin-top: 2px; border: 1px solid #ff9aac; }
.hud-boss .hud-bar i { background: #ff2f55; }
@media (orientation: portrait) { .hud-boss { top: 190px; width: min(300px, 80vw); } }
.hud-toasts { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); width: min(340px, calc(100% - 32px)); display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; z-index: 30; }
.hud-toast { padding: 7px 14px; background: var(--panel); border: 1px solid var(--accent); border-radius: 999px; text-align: center; transition: opacity 0.3s; }
.hud-hurt { position: absolute; inset: 0; pointer-events: none; opacity: 0; box-shadow: inset 0 0 70px 18px rgba(255, 40, 80, 0.85); }
.overlay.gameover { z-index: 40; }
.gameover .panel { text-align: center; }
.gameover h2 { margin: 0 0 8px; color: var(--danger); }
.gameover p { margin: 0 0 14px; color: var(--muted); }
.gameover .btn { min-height: 48px; width: 100%; }
`;

const formatTime = (seconds) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function createHud(game) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  function element(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent?.appendChild(node);
    return node;
  }

  const hurt = element('div', 'hud-hurt', game.uiRoot);
  const root = element('div', 'hud', game.uiRoot);
  const bar = (name, labelled) => {
    const box = element('div', `hud-bar ${name}`, root);
    return { box, fill: element('i', '', box), label: labelled ? element('span', '', box) : null };
  };
  const hp = bar('hp', true);
  const shield = bar('barrier', true);
  // Shield charges as pips, with armour and dodge beside them.
  const guard = element('div', 'hud-guard', root);
  const pips = element('b', '', guard);
  const guardText = element('span', '', guard);
  const air = bar('air', true);
  const xp = bar('xp');
  const row = () => element('div', 'hud-row', root);
  const row1 = row();
  const level = element('span', '', row1);
  const time = element('span', '', row1);
  const row2 = row();
  const kills = element('span', '', row2);
  const credits = element('span', 'hud-credits', row2);
  const planet = element('div', 'hud-planet', root);
  const threat = element('div', 'hud-threat', root);
  const crew = element('div', 'hud-crew', root);
  const weaponBox = element('div', 'hud-weapons', root);
  const weaponChips = Object.fromEntries(WEAPON_IDS.map((id) => {
    const chip = element('span', 'hud-weapon', weaponBox);
    chip.style.borderLeftColor = WEAPONS[id].color;
    chip.hidden = true;
    return [id, chip];
  }));
  const toastBox = element('div', 'hud-toasts', game.uiRoot);
  const bossBox = element('div', 'hud-boss', game.uiRoot);
  const bossName = element('div', '', bossBox);
  const bossFill = element('i', '', element('div', 'hud-bar', bossBox));
  bossBox.hidden = true;

  const toasts = [];
  let gameOver = null;
  let gameOverTimer = 0;
  let lastHealth = null;
  let flash = 0;
  let weaponKey = '';

  // Only touch the DOM when a value changes.
  const cache = new Map();
  function setText(node, value) {
    if (cache.get(node) !== value) {
      cache.set(node, value);
      node.textContent = value;
    }
  }
  function setFill(node, fraction) {
    const value = Math.round(Math.max(0, Math.min(1, fraction || 0)) * 500) / 500;
    if (cache.get(node) !== value) {
      cache.set(node, value);
      node.style.transform = `scaleX(${value})`;
    }
  }

  function updateWeapons(weapons) {
    let key = '';
    for (const id of WEAPON_IDS) key += `${weapons[id] ?? 0},`;
    if (key === weaponKey) return;
    weaponKey = key;
    const owned = carried(weapons);
    for (const id of WEAPON_IDS) {
      const chip = weaponChips[id];
      chip.hidden = !owned.includes(id);
      chip.textContent = `${WEAPONS[id].name} ${weapons[id] >= MAX_LEVEL ? 'MAX' : weapons[id]}`;
    }
  }

  function closeGameOver() {
    clearTimeout(gameOverTimer);
    gameOver?.remove();
    gameOver = null;
  }

  function removeToast(index) {
    toasts[index].node.remove();
    toasts.splice(index, 1);
  }

  game.events.on('toast', ({ text }) => {
    const same = toasts.findIndex((t) => t.node.textContent === text);
    if (same >= 0) removeToast(same);
    if (toasts.length >= MAX_TOASTS) removeToast(0);
    toasts.push({ node: element('div', 'hud-toast', toastBox, text), life: TOAST_SECONDS });
  });

  game.events.on('run:reset', () => {
    closeGameOver();
    while (toasts.length) removeToast(0);
    lastHealth = null;
    flash = 0;
  });

  return {
    update(dt) {
      const { player, stats, run } = game;
      const health = player.hp + (player.barrier || 0);
      if (lastHealth !== null && health < lastHealth - 0.5) flash = 1;
      lastHealth = health;
      flash = Math.max(0, flash - dt * 2.5);
      const low = player.alive && player.hp < stats.maxHp * 0.3 ? 0.35 : 0;
      const glow = Math.round(Math.max(flash * 0.8, low) * 50) / 50;
      if (cache.get(hurt) !== glow) {
        cache.set(hurt, glow);
        hurt.style.opacity = glow;
      }

      setFill(hp.fill, player.hp / stats.maxHp);
      setText(hp.label, `${Math.ceil(Math.max(0, player.hp))} / ${Math.round(stats.maxHp)}`);
      const charges = Math.min(MAX_SHIELDS, Math.floor(stats.maxShields));
      const defences = [
        stats.armor > 0 && `Armor ${Math.round(stats.armor)}`,
        stats.dodge > 0 && `Dodge ${Math.round(Math.min(DODGE_CAP, stats.dodge) * 100)}%`,
      ].filter(Boolean).join(' · ');
      guard.hidden = !charges && !defences;
      setText(pips, '◆'.repeat(player.shields || 0) + '◇'.repeat(Math.max(0, charges - (player.shields || 0))));
      setText(guardText, defences);
      shield.box.hidden = !(stats.maxBarrier > 0);
      if (!shield.box.hidden) {
        setFill(shield.fill, player.barrier / stats.maxBarrier);
        setText(shield.label, `Barrier ${Math.floor(player.barrier)} / ${Math.round(stats.maxBarrier)}`);
      }
      const left = Math.max(0, stats.oxygen - run.airUsed);
      setFill(air.fill, left / stats.oxygen);
      setText(air.label, `O₂ ${formatTime(Math.ceil(left))}`);
      air.box.classList.toggle('low', left <= 20);
      if (game.prisoners) {
        const rescued = game.save.rescuedCount(game.planet.id);
        const escorting = game.prisoners.followers().length;
        setText(crew, `Prisoners ${rescued}/${game.planet.prisoners}${escorting ? ` · Escorting ${escorting}` : ''}`);
      }
      setFill(xp.fill, run.xp / xpForLevel(run.level));
      setText(level, `Lv ${run.level}`);
      setText(time, formatTime(run.time));
      setText(kills, `Kills ${run.kills}`);
      setText(credits, `${game.save.credits} cr`);
      setText(planet, game.planet.name);

      const combat = game.debug?.combat;
      const boss = combat?.structures().find((s) => s.type === 'boss');
      const fighting = Boolean(boss && boss.engaged && !boss.destroyed && player.alive);
      if (bossBox.hidden === fighting) bossBox.hidden = !fighting;
      if (fighting) {
        setText(bossName, game.planet.boss);
        setFill(bossFill, boss.hp / boss.maxHp);
      }
      if (combat) {
        let lairs = 0;
        let alive = 0;
        for (const s of combat.structures()) {
          if (s.type !== 'lair') continue;
          lairs++;
          if (!s.destroyed) alive++;
        }
        const value = combat.threat();
        setText(threat, `Threat ${Math.round(value * 100)}%${lairs ? ` · Lairs ${alive}/${lairs}` : ''}`);
        threat.classList.toggle('lower', value < 0.999);
      }
      updateWeapons(run.weapons);

      for (let i = toasts.length - 1; i >= 0; i--) {
        const toast = toasts[i];
        toast.life -= dt;
        if (toast.life <= 0) removeToast(i);
        else if (toast.life < 0.3) toast.node.style.opacity = '0';
      }
    },

    showGameOver(onContinue, { cause, recaptured = 0 } = {}) {
      closeGameOver();
      const { run } = game;
      gameOver = element('div', 'overlay gameover', game.uiRoot);
      const panel = element('div', 'panel', gameOver);
      element('h2', '', panel, cause === 'air' ? 'Out of oxygen' : 'You were overrun');
      element('p', '', panel, `Survived ${formatTime(run.time)} · Level ${run.level} · ${run.kills} kills`);
      if (recaptured) {
        element('p', '', panel, `${recaptured > 1 ? `${recaptured} prisoners were` : 'Your prisoner was'} recaptured where you fell.`);
      }
      const button = element('button', 'btn', panel, 'Back to the landing pad');
      button.type = 'button';
      button.disabled = true;
      // A short delay so a thumb that was steering does not skip the screen.
      gameOverTimer = setTimeout(() => { button.disabled = false; }, 600);
      button.addEventListener('click', () => {
        closeGameOver();
        onContinue();
      });
    },
  };
}
