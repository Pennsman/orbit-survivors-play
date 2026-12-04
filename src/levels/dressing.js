// Small helpers shared by the planets that dress their ground with props (Brood Hollow, Neon Circuit, Wreck
// Yard). Pure apart from the optional screen overlay: no three. Props live in MAP coordinates.
import { CELL_SIZE } from '../core/config.js?v=e2234b1';
import { TILE, tileAtCell } from '../core/map.js?v=e2234b1';
import { hash2 } from '../world/noise.js?v=e2234b1';

export { TILE, hash2 };
export const TAU = Math.PI * 2;
export const smooth = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** Cell maths for the game's current map; `sync()` is true on the first call after the map changed. */
export function createMapView(game) {
  let map = null;
  const view = {
    seed: 0,
    sync() {
      if (game.map === map) return false;
      map = game.map;
      view.seed = ((game.planet.seed ?? 0) ^ 0x5eed) >>> 0;
      return true;
    },
    cx: (x) => Math.floor(x / CELL_SIZE + map.cols / 2),
    cz: (z) => Math.floor(z / CELL_SIZE + map.rows / 2),
    x: (c) => (c - map.cols / 2 + 0.5) * CELL_SIZE,
    z: (r) => (r - map.rows / 2 + 0.5) * CELL_SIZE,
    tile: (c, r) => tileAtCell(map, c, r),
    /** True within `range` of the landing pad or any site (lair, prisoner, boss): props stay away. */
    near(x, z, range) {
      const s = map.start;
      if (s && Math.hypot(s.x - x, s.z - z) < range) return true;
      for (const site of map.sites ?? []) if (Math.hypot(site.x - x, site.z - z) < range) return true;
      return false;
    },
    /** How far a render-space point is from the line between the camera and the player: 0 on it, 1 well clear.
     *  Tall props scale themselves with this so nothing stands between the camera and the player. */
    clearOfLine(game_, rx, rz) {
      const cam = game_.camera.position;
      const len2 = cam.x * cam.x + cam.z * cam.z || 1;
      const t = Math.min(1, Math.max(0, (rx * cam.x + rz * cam.z) / len2));
      const d = Math.hypot(rx - cam.x * t, rz - cam.z * t);
      return smooth((d - 2.5) / 5);
    },
  };
  return view;
}

/** A full-screen, click-through layer under the HUD (CSS only: no draw call). */
export function createOverlay(game, css) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;inset:0;pointer-events:none;opacity:0;${css}`;
  let shown = -1;
  return {
    el,
    set(opacity) {
      const v = Math.round(Math.min(1, Math.max(0, opacity)) * 100) / 100;
      if (v === shown) return;
      shown = v;
      if (!el.parentNode) game.uiRoot.insertBefore(el, game.uiRoot.firstChild);
      el.style.opacity = String(v);
    },
    hide() {
      shown = -1;
      el.style.opacity = '0';
    },
  };
}
