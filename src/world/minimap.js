// Bottom-right map with fog of war. Terrain is painted once per newly explored cell into an
// offscreen canvas; the visible canvas only blits that and draws a few markers. Tap to enlarge.
import { CELL_SIZE } from '../core/config.js?v=65cfb4c';
import { TILE, BELT_DIRS, tileAtCell } from '../core/map.js?v=65cfb4c';
import { icon } from '../ui/icons.js?v=65cfb4c';

// What the large map's key explains, in the colours the markers use.
const KEY = [
  ['pad', '#5ee6ff', 'Landing pad'], ['person', '#7dffb0', 'Prisoner'], ['lair', '#ff3d5c', 'Lair'], ['tower', '#ffffff', 'Tower'],
  ['treasure', '#ffd45e', 'Cache'], ['star', '#ff2f55', 'Boss'], ['threat', '#ff9a2e', 'Hazard'],
];

const PIXELS = 4;          // offscreen pixels per cell
const SMALL_CELLS = 56;    // width of the zoomed-in small view
const FOG = '#070a16';
const REDRAW_SECONDS = 0.1;
const ARROW_GAP = 13;      // CSS pixels between the arrows along a belt

const CSS = `
.world-minimap { position: absolute; right: max(8px, env(safe-area-inset-right));
  bottom: max(8px, env(safe-area-inset-bottom)); width: 116px; height: 116px; box-sizing: border-box; padding: 0;
  overflow: hidden; pointer-events: auto; cursor: pointer; background: ${FOG}; border: 2px solid rgba(110, 140, 215, 0.6);
  border-radius: 14px; opacity: 0.94; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5); z-index: 5; touch-action: manipulation; }
.world-minimap.large { width: min(560px, calc(100% - 16px), calc(100vh - 16px));
  width: min(560px, calc(100% - 16px), calc(100dvh - 16px)); height: auto; aspect-ratio: 1; opacity: 0.97; z-index: 15; }
@media (orientation: landscape) { .world-minimap.large { right: calc(var(--safe-r) + 54px); } }
.world-minimap.large ~ .hint { display: none; }
.world-minimap canvas { display: block; width: 100%; height: 100%; }
.map-key { position: absolute; left: var(--safe-l); bottom: var(--safe-b); z-index: 15; display: grid; gap: 5px; padding: 11px 15px; pointer-events: none;
  background: var(--panel); border: 1px solid var(--line); border-radius: 14px; font-size: 12.5px; font-weight: 600; }
.map-key[hidden] { display: none; }
.map-key > span { display: flex; align-items: center; gap: 8px; }
.map-key .icon-box { color: var(--c); font-size: 16px; }
@media (max-width: 640px) { .map-key { display: none; } }
`;

export function createMinimap(game) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('button');
  root.type = 'button';
  root.className = 'world-minimap';
  root.setAttribute('aria-label', 'Map. Tap to enlarge or shrink.');
  const canvas = document.createElement('canvas');
  root.appendChild(canvas);
  game.uiRoot.appendChild(root);
  const legend = document.createElement('div');
  legend.className = 'map-key';
  legend.hidden = true;
  for (const [glyph, tone, text] of KEY) {
    const row = document.createElement('span');
    row.style.setProperty('--c', tone);
    row.append(icon(glyph), text);
    legend.append(row);
  }
  game.uiRoot.appendChild(legend);
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const baseCtx = base.getContext('2d');

  let map = null;
  let colors = null;
  let large = false;
  let stale = true;
  let wait = 0;
  let lastKey = '';
  let known = null;  // 1 for every explored cell
  let arrows = [];   // where a belt's direction arrows may go: one per lane pair and cell along it

  /** One arrow slot per cell along each run, centred across its lanes (belts are laid two lanes wide). */
  function findArrows() {
    arrows = [];
    if (!map.belts) return;
    const same = (col, row, code) => col >= 0 && row >= 0 && col < map.cols && row < map.rows && map.belts[row * map.cols + col] === code;
    for (let i = 0; i < map.belts.length; i++) {
      const code = map.belts[i];
      if (!code) continue;
      const [dc, dr] = BELT_DIRS[code];
      const col = i % map.cols;
      const row = (i - col) / map.cols;
      // Across the run: count the lanes on the near side, and pair them off.
      const pc = Math.abs(dr);
      const pr = Math.abs(dc);
      let lane = 0;
      while (same(col - pc * (lane + 1), row - pr * (lane + 1), code)) lane++;
      if (lane % 2) continue;
      const pair = same(col + pc, row + pr, code) ? 0.5 : 0;
      arrows.push({ i, along: dc ? col : row, x: col + 0.5 + pc * pair, y: row + 0.5 + pr * pair, dc, dr });
    }
  }

  /** Small chevrons along every explored belt, pointing the way it carries. */
  function drawArrows(left, top, span, scale, unit) {
    if (!arrows.length) return;
    const cell = scale / unit; // CSS pixels per cell
    const step = Math.max(2, Math.round(ARROW_GAP / cell));
    const half = Math.min(Math.max(cell * 0.9, 2.2), 5) * unit;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = (pass ? 1.3 : 2.8) * unit;
      ctx.strokeStyle = pass ? '#ffe9a8' : 'rgba(0, 0, 0, 0.75)';
      ctx.beginPath();
      for (const a of arrows) {
        if (a.along % step || !known[a.i]) continue;
        const x = (a.x - left) * scale;
        const y = (a.y - top) * scale;
        if (x < -half || y < -half || x > span * scale + half || y > span * scale + half) continue;
        // Tip ahead, two barbs behind it.
        const tx = x + a.dc * half * 0.6;
        const ty = y + a.dr * half * 0.6;
        const bx = x - a.dc * half * 0.6;
        const by = y - a.dr * half * 0.6;
        ctx.moveTo(bx + a.dr * half, by + a.dc * half);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx - a.dr * half, by - a.dc * half);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  const setLarge = (value) => {
    large = value;
    root.classList.toggle('large', large);
    legend.hidden = !large;
    stale = true;
    wait = 0;
  };
  root.addEventListener('click', () => {
    setLarge(!large);
    root.blur();
  });

  function paint(index) {
    const col = index % map.cols;
    const row = (index - col) / map.cols;
    const tile = map.tiles[index];
    const name = tile === TILE.GROUND ? (map.belts?.[index] ? 'belt' : map.deck?.[index] ? 'deck' : 'ground')
      : Object.keys(TILE).find((key) => TILE[key] === tile).toLowerCase();
    const x = col * PIXELS;
    const y = row * PIXELS;
    baseCtx.fillStyle = colors[name];
    baseCtx.fillRect(x, y, PIXELS, PIXELS);
    if (tile === TILE.GROUND) return;
    // A thin pale edge wherever a barrier meets open ground.
    baseCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    const open = (dc, dr) => tileAtCell(map, col + dc, row + dr) === TILE.GROUND;
    if (open(0, -1)) baseCtx.fillRect(x, y, PIXELS, 1);
    if (open(0, 1)) baseCtx.fillRect(x, y + PIXELS - 1, PIXELS, 1);
    if (open(-1, 0)) baseCtx.fillRect(x, y, 1, PIXELS);
    if (open(1, 0)) baseCtx.fillRect(x + PIXELS - 1, y, 1, PIXELS);
  }

  function marker(type, x, y, size, done, friendly = false) {
    ctx.lineWidth = Math.max(1.5, size * 0.28);
    ctx.strokeStyle = '#000';
    ctx.fillStyle = friendly ? '#5ee6ff' : done ? '#8b8f9e' : { lair: '#ff3d5c', tower: '#ffffff', treasure: '#ffd45e', cage: '#7dffb0', pad: '#5ee6ff', boss: '#ff2f55', hazard: '#ff9a2e' }[type];
    ctx.beginPath();
    if (type === 'boss') {
      // A big spiked star.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = size * (i % 2 ? 0.8 : 1.9);
        ctx[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * r, y - Math.cos(a) * r);
      }
      ctx.closePath();
    } else if (type === 'hazard') {
      // A hollow warning ring, so it never hides other markers.
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff9a2e';
      ctx.stroke();
      ctx.fillRect(x - size * 0.2, y - size * 0.55, size * 0.4, size * 1.1);
      return;
    } else if (type === 'lair') {
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size, y);
      ctx.closePath();
    } else if (type === 'tower') {
      ctx.moveTo(x, y - size * 1.2);
      ctx.lineTo(x + size, y + size * 0.8);
      ctx.lineTo(x - size, y + size * 0.8);
      ctx.closePath();
    } else if (type === 'treasure') {
      ctx.rect(x - size * 0.65, y - size * 0.65, size * 1.3, size * 1.3);
    } else {
      ctx.arc(x, y, size, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.fill();
    if (type === 'cage') {
      // A ringed dot, so prisoners stand out from the other markers.
      ctx.strokeStyle = '#7dffb0';
      ctx.beginPath();
      ctx.arc(x, y, size * 1.7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (type === 'tower' && !done) {
      ctx.fillStyle = '#ff3d5c';
      ctx.fillRect(x - size * 0.22, y - size * 0.15, size * 0.44, size * 0.6);
    }
    if (type === 'pad') {
      ctx.fillStyle = '#04212b';
      ctx.fillRect(x - size * 0.35, y - size * 0.35, size * 0.7, size * 0.7);
    }
    if (done && !friendly) {
      // Struck through once cleared or looted.
      ctx.strokeStyle = '#6dff8a';
      ctx.beginPath();
      ctx.moveTo(x - size * 0.8, y);
      ctx.lineTo(x - size * 0.15, y + size * 0.65);
      ctx.lineTo(x + size, y - size * 0.75);
      ctx.stroke();
    }
  }

  function draw(player, sites, blips, coins) {
    const css = root.clientWidth || 120;
    const size = Math.round(css * Math.min(globalThis.devicePixelRatio || 1, 2));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const span = large ? map.cols : Math.min(SMALL_CELLS, map.cols);
    const clamp = (v) => Math.min(map.cols - span, Math.max(0, v - span / 2));
    const left = clamp(player.x / CELL_SIZE + map.cols / 2);
    const top = clamp(player.z / CELL_SIZE + map.rows / 2);
    const scale = size / span;
    ctx.fillStyle = FOG;
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = scale < PIXELS; // crisp when magnified, smooth when shrunk
    ctx.drawImage(base, left * PIXELS, top * PIXELS, span * PIXELS, span * PIXELS, 0, 0, size, size);

    const sx = (x) => (x / CELL_SIZE + map.cols / 2 - left) * scale;
    const sy = (z) => (z / CELL_SIZE + map.rows / 2 - top) * scale;
    const unit = size / css;
    drawArrows(left, top, span, scale, unit);
    const radius = (large ? 6 : 4.5) * unit;
    marker('pad', sx(map.start.x), sy(map.start.z), radius, false);
    ctx.fillStyle = '#ff6a7d';
    for (const e of blips) ctx.fillRect(sx(e.x) - unit, sy(e.z) - unit, 2 * unit, 2 * unit);
    ctx.fillStyle = '#ffd45e';
    for (const c of coins) ctx.fillRect(sx(c.x) - unit, sy(c.z) - unit, 2 * unit, 2 * unit);
    for (const site of sites) marker(site.type, sx(site.x), sy(site.z), radius, site.done, site.friendly);

    const heading = Math.atan2(player.dirX, -player.dirZ);
    ctx.save();
    ctx.translate(sx(player.x), sy(player.z));
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.4);
    ctx.lineTo(radius, radius);
    ctx.lineTo(0, radius * 0.45);
    ctx.lineTo(-radius, radius);
    ctx.closePath();
    ctx.lineWidth = 2 * unit;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#6dff8a';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  return {
    /** Starts over for a map, painting everything already explored. */
    setMap(nextMap, theme, cells) {
      map = nextMap;
      colors = theme.minimap;
      base.width = map.cols * PIXELS;
      base.height = map.rows * PIXELS;
      baseCtx.fillStyle = FOG;
      baseCtx.fillRect(0, 0, base.width, base.height);
      known = new Uint8Array(map.cols * map.rows);
      findArrows();
      for (let i = 0; i < cells.length; i++) if (cells[i]) { known[i] = 1; paint(i); }
      stale = true;
      wait = 0;
    },
    reveal(indices) {
      if (!indices.length) return;
      for (const i of indices) { known[i] = 1; paint(i); }
      stale = true;
    },
    shrink: () => setLarge(false),
    /** `sites` are the discovered ones: [{type, x, z, done}]. */
    update(dt, player, sites, blips = [], coins = []) {
      wait -= dt;
      if (!map || wait > 0) return;
      const key = `${Math.round(player.x)},${Math.round(player.z)},${player.dirX.toFixed(1)},${player.dirZ.toFixed(1)},`
        + `${root.clientWidth},${sites.map((s) => `${s.id}${s.done ? '!' : ''}${s.friendly ? '+' : ''}`).join()},${coins.length}`;
      if (!stale && key === lastKey && !blips.length) return;
      lastKey = key;
      stale = false;
      wait = REDRAW_SECONDS;
      draw(player, sites, blips, coins);
    },
  };
}
