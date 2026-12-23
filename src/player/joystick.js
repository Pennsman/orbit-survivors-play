export const STICK_RADIUS = 56; // px of knob travel
export const DEAD_ZONE = 0.12;  // fraction of the radius

const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Screen offset from the base (y down) -> knob offset in px (clamped to the radius)
 * and stick value (y up, length 0..1, rescaled past the dead zone).
 */
export function stickVector(dx, dy, radius = STICK_RADIUS, deadZone = DEAD_ZONE) {
  const length = Math.hypot(dx, dy);
  const clamp = length > radius ? radius / length : 1;
  const amount = Math.min(length / radius, 1);
  const scale = amount > deadZone ? (amount - deadZone) / (1 - deadZone) / length : 0;
  return { knobX: dx * clamp, knobY: dy * clamp, x: scale ? dx * scale : 0, y: scale ? -dy * scale : 0 };
}

/** Direction for a set of held key codes, length 0 or 1. */
export function keyVector(codes) {
  let up = false, down = false, left = false, right = false;
  for (const code of codes) {
    const [x, y] = KEYS[code] ?? [0, 0];
    if (x > 0) right = true;
    if (x < 0) left = true;
    if (y > 0) up = true;
    if (y < 0) down = true;
  }
  const x = right - left;
  const y = up - down;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

const isTyping = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

const CSS = `
.stick { position: absolute; width: ${STICK_RADIUS * 2}px; height: ${STICK_RADIUS * 2}px;
  margin: -${STICK_RADIUS}px 0 0 -${STICK_RADIUS}px; box-sizing: border-box; border-radius: 50%;
  border: 2px solid rgba(200, 225, 255, 0.4); background: radial-gradient(circle, rgba(94, 230, 255, 0.05) 35%, rgba(94, 230, 255, 0.2));
  box-shadow: 0 0 0 5px rgba(8, 12, 28, 0.22), 0 0 20px rgba(0, 0, 0, 0.3); pointer-events: none; z-index: 5; animation: fade-in 0.1s; }
.stick[hidden] { display: none; }
.stick-knob { position: absolute; left: 50%; top: 50%; box-sizing: border-box; width: 54px; height: 54px;
  margin: -27px 0 0 -27px; border: 2px solid rgba(255, 255, 255, 0.9); border-radius: 50%;
  background: radial-gradient(circle at 38% 30%, #c9f7ff, rgba(62, 190, 230, 0.85) 60%); box-shadow: 0 3px 12px rgba(0, 0, 0, 0.45);
  pointer-events: none; will-change: transform; }
`;

/** Floating touch/mouse joystick plus WASD and arrow keys. */
export function createJoystick(game) {
  const canvas = game.domElement;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  // The station holds the surface still but is walked around, so it does not block the stick.
  const blocked = () => game.inputBlocked?.() ?? game.isPaused();

  const base = document.createElement('div');
  base.className = 'stick';
  base.hidden = true;
  const knob = document.createElement('div');
  knob.className = 'stick-knob';
  base.appendChild(knob);
  game.uiRoot.appendChild(base);

  const keys = new Set();
  let drag = null; // { id, type, x, y, value }
  let frame = 0;

  function release() {
    if (!drag) return;
    const { id } = drag;
    drag = null; // cleared first: releasing capture fires lostpointercapture
    base.hidden = true;
    cancelAnimationFrame(frame);
    try {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    } catch { /* the pointer is already gone */ }
  }

  function reset() {
    release();
    keys.clear();
  }

  // read() is not called while paused, so a drag watches for pauses itself.
  function watch() {
    if (!drag) return;
    if (blocked()) release();
    else frame = requestAnimationFrame(watch);
  }

  function steer(event) {
    drag.value = stickVector(event.clientX - drag.x, event.clientY - drag.y);
    knob.style.transform = `translate(${drag.value.knobX}px, ${drag.value.knobY}px)`;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    // preventDefault keeps focus where it was; leave any text field so the keys work again.
    if (isTyping(document.activeElement)) document.activeElement.blur();
    // A new primary pointer of the same type means the old one ended without telling us.
    if (drag && event.isPrimary && event.pointerType === drag.type) release();
    if (drag || blocked()) return;
    drag = { id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY };
    base.style.left = `${drag.x}px`;
    base.style.top = `${drag.y}px`;
    base.hidden = false;
    steer(event);
    try {
      canvas.setPointerCapture(drag.id);
    } catch { /* the window listeners below still see the release */ }
    frame = requestAnimationFrame(watch);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id) return;
    // Paused, or a mouse button released where we could not see it.
    if (blocked() || (event.pointerType === 'mouse' && !(event.buttons & 1))) release();
    else steer(event);
  });

  const end = (event) => {
    if (event.pointerId === drag?.id) release();
  };
  canvas.addEventListener('lostpointercapture', end);
  addEventListener('pointerup', end, true);
  addEventListener('pointercancel', end, true);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  addEventListener('keydown', (event) => {
    if (!KEYS[event.code] || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('focusin', (event) => {
    if (isTyping(event.target)) keys.clear();
  });
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);

  return {
    read() {
      if (blocked()) {
        release();
        return { x: 0, y: 0 };
      }
      if (drag) return { x: drag.value.x, y: drag.value.y };
      return keyVector(keys);
    },
    reset,
  };
}
