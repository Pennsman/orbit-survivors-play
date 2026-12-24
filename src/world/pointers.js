// Screen-edge arrows towards the landing pad and discovered sites. Never intercepts touches.
import * as THREE from 'three';
import { bendUniforms, bendDistance } from '../horizonBend.js?v=65cfb4c';
import { iconSvg } from '../ui/icons.js?v=65cfb4c';
import { layoutPointers } from './pointerLayout.js?v=65cfb4c';

const CSS = `
.world-pointers { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; }
.world-pointer { position: absolute; left: 0; top: 0; width: 34px; height: 34px; margin: -17px 0 0 -17px; color: var(--c); pointer-events: none;
  will-change: transform; }
.world-pointer[hidden] { display: none; }
.world-pointer .icon-box { position: absolute; inset: 2px; border-radius: 50%; display: grid; place-content: center; font-size: 18px;
  background: rgba(7, 11, 25, 0.82); box-shadow: 0 0 0 1.5px var(--c), 0 2px 8px rgba(0, 0, 0, 0.5); }
.world-pointer i { position: absolute; inset: -9px; }
.world-pointer i::before { content: ''; position: absolute; left: 50%; top: 0; margin-left: -6px; border: 6px solid transparent; border-top: 0;
  border-bottom: 8px solid currentColor; filter: drop-shadow(0 0 1.5px #000); }
.world-pointer b { position: absolute; left: 50%; top: 100%; transform: translate(-50%, -3px); padding: 0 5px; border-radius: 99px; font-size: 10.5px; line-height: 14px;
  font-weight: 700; color: #fff; background: rgba(7, 11, 25, 0.82); font-variant-numeric: tabular-nums; }
.world-pointer.south b { top: auto; bottom: 100%; transform: translate(-50%, 3px); }
`;

const NEAR = 35; // a target this close and on screen needs no arrow

/** The same displacement the vertex shader applies, for projecting a ground point. */
export function bendPoint(point) {
  const start = bendUniforms.uBendStart.value;
  const center = bendUniforms.uBendCenter.value;
  const x = point.x - center.x;
  const z = point.z - center.y;
  const distance = bendDistance(x, z);
  const forward = bendUniforms.uBendForward.value;
  const ahead = Math.max(x * forward.x + z * forward.y - start, 0);
  const swing = bendUniforms.uBendSide.value * ahead * ahead;
  point.y -= bendUniforms.uBendDown.value * distance * distance;
  point.x -= forward.y * swing; // along the "right" axis (-forward.y, forward.x)
  point.z += forward.x * swing;
  return point;
}

export function createPointers(game) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const layer = document.createElement('div');
  layer.className = 'world-pointers';
  game.uiRoot.appendChild(layer);

  const pool = new Map();
  const point = new THREE.Vector3();
  const right = new THREE.Vector3();

  function element(key) {
    let entry = pool.get(key);
    if (!entry) {
      const root = document.createElement('div');
      root.className = 'world-pointer';
      const arrow = document.createElement('i');
      const art = document.createElement('span');
      art.className = 'icon-box';
      const label = document.createElement('b');
      root.append(arrow, art, label);
      layer.appendChild(root);
      entry = { root, arrow, art, label, glyph: '', color: '', south: false };
      pool.set(key, entry);
    }
    return entry;
  }

  return {
    /** targets: [{key, x, z (render position), distance, glyph, color}] */
    update(targets, boss = false) {
      const width = layer.clientWidth || innerWidth;
      const height = layer.clientHeight || innerHeight;
      // The camera's right axis stays horizontal even when looking straight down.
      right.setFromMatrixColumn(game.camera.matrixWorld, 0).setY(0).normalize();
      const used = new Set();
      const shown = [];

      for (const target of targets) {
        bendPoint(point.set(target.x, 1, target.z)).project(game.camera);
        const screenX = ((point.x + 1) / 2) * width;
        const screenY = ((1 - point.y) / 2) * height;
        const onScreen = point.z < 1 && screenX > 0 && screenX < width && screenY > 0 && screenY < height;
        if (onScreen && target.distance < NEAR) continue;

        // Compass bearing relative to the camera: forward is (right.z, -right.x) on the ground.
        const sideways = target.x * right.x + target.z * right.z;
        const forward = target.x * right.z - target.z * right.x;
        shown.push({ target, angle: Math.atan2(sideways, forward) });
      }
      const spots = layoutPointers(shown.map((s) => s.angle), width, height, boss);
      for (let i = 0; i < shown.length; i++) {
        const { target, angle } = shown[i];
        const { x, y } = spots[i];
        const entry = element(target.key);
        entry.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        if (entry.color !== target.color) entry.root.style.setProperty('--c', entry.color = target.color);
        if (entry.glyph !== target.glyph) entry.art.innerHTML = iconSvg(entry.glyph = target.glyph);
        const south = Math.cos(angle) < -0.35; // the arrow is below, so the distance goes above
        if (entry.south !== south) entry.root.classList.toggle('south', entry.south = south);
        entry.arrow.style.transform = `rotate(${angle.toFixed(3)}rad)`;
        const text = `${Math.round(target.distance)}`;
        if (entry.label.textContent !== text) entry.label.textContent = text;
        entry.root.hidden = false;
        used.add(target.key);
      }
      for (const [key, entry] of pool) if (!used.has(key)) entry.root.hidden = true;
    },
    clear() {
      layer.replaceChildren();
      pool.clear();
    },
  };
}
