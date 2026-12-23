// Small helpers shared by the interface modules.
import { icon } from './icons.js?v=78152c0';

export function addStyle(css) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
}

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

/** A button with an optional icon in front of its label. */
export function button(text, onclick, { glyph, ...props } = {}) {
  const node = el('button', { type: 'button', className: 'btn', onclick, ...props });
  if (glyph) node.append(icon(glyph));
  if (text) node.append(el('span', { textContent: text }));
  return node;
}

export const formatTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** 950 -> 950, 1240 -> 1,240, 48200 -> 48.2k: always short enough for a phone. */
export const formatCount = (n) => {
  const v = Math.floor(n);
  if (v < 10000) return v.toLocaleString('en-US');
  if (v < 1e6) return `${(Math.floor(v / 100) / 10).toFixed(1)}k`;
  return `${(Math.floor(v / 1e5) / 10).toFixed(1)}m`;
};

export const cssHex = (color) => `#${color.toString(16).padStart(6, '0')}`;

/** A small shaded planet, for the menus. */
export function planetDisc(planet, className = '') {
  const node = el('i', { className: `planet-disc ${className}`.trim() });
  node.style.setProperty('--ground', cssHex(planet.colors.ground));
  node.style.setProperty('--accent-p', cssHex(planet.colors.accent));
  node.style.setProperty('--spot', cssHex(planet.colors.enemy));
  return node;
}
