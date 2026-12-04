// Screen-edge arrows towards the landing pad and discovered sites. Never intercepts touches.
import * as THREE from 'three';
import { bendUniforms, bendDistance } from '../horizonBend.js?v=e2234b1';

const CSS = `
.world-pointers { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; }
.world-pointer { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center;
  width: 56px; margin: -22px 0 0 -28px; font-size: 11px; line-height: 1.2; text-shadow: 0 1px 3px #000, 0 0 3px #000;
  pointer-events: none; }
.world-pointer[hidden] { display: none; }
.world-pointer i { width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent;
  border-bottom: 12px solid currentColor; filter: drop-shadow(0 0 2px #000); }
.world-pointer b { font-weight: 600; white-space: nowrap; }
`;

// Keep clear of the HUD and toolbar at the top.
const INSET = { top: 136, bottom: 60, side: 34 };
const NEAR = 35; // a target this close and on screen needs no arrow

/** The same displacement the vertex shader applies, for projecting a ground point. */
function bendPoint(point) {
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
      const label = document.createElement('b');
      root.append(arrow, label);
      layer.appendChild(root);
      entry = { root, arrow, label };
      pool.set(key, entry);
    }
    return entry;
  }

  return {
    /** targets: [{key, x, z (render position), distance, label, color}] */
    update(targets) {
      const width = layer.clientWidth || innerWidth;
      const height = layer.clientHeight || innerHeight;
      // The camera's right axis stays horizontal even when looking straight down.
      right.setFromMatrixColumn(game.camera.matrixWorld, 0).setY(0).normalize();
      const centerX = width / 2;
      const centerY = (INSET.top + height - INSET.bottom) / 2;
      const radiusX = Math.max(40, width / 2 - INSET.side);
      const radiusY = Math.max(40, (height - INSET.top - INSET.bottom) / 2);
      const used = new Set();

      for (const target of targets) {
        bendPoint(point.set(target.x, 1, target.z)).project(game.camera);
        const screenX = ((point.x + 1) / 2) * width;
        const screenY = ((1 - point.y) / 2) * height;
        const onScreen = point.z < 1 && screenX > 0 && screenX < width && screenY > 0 && screenY < height;
        if (onScreen && target.distance < NEAR) continue;

        // Compass bearing relative to the camera: forward is (right.z, -right.x) on the ground.
        const sideways = target.x * right.x + target.z * right.z;
        const forward = target.x * right.z - target.z * right.x;
        const angle = Math.atan2(sideways, forward);
        const entry = element(target.key);
        const x = centerX + Math.sin(angle) * radiusX;
        const y = centerY - Math.cos(angle) * radiusY;
        entry.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        entry.root.style.color = target.color;
        entry.arrow.style.transform = `rotate(${angle.toFixed(3)}rad)`;
        const text = `${target.label} ${Math.round(target.distance)}`;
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
