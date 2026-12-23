import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { STORAGE_KEY, BEND_RANGES, CAMERA_RANGES, loadView, serializeView } from '../player/viewSettings.js?v=78152c0';
import { FX_DEFAULTS, FX_RANGES, saveFx } from '../fx/settings.js?v=78152c0';

// Above .overlay (z 20) so settings stay usable while paused. Modals get extra top
// padding so the collapsed title bar never sits on top of their panel.
const CSS = `
.view-tool { position: absolute; z-index: 30; pointer-events: auto; width: 96px;
  top: max(8px, env(safe-area-inset-top)); right: calc(var(--safe-r) + 152px);
  max-height: calc(100% - 16px); overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
.view-tool.open { width: min(290px, calc(100% - 16px)); }
.view-tool .lil-gui { width: 100%; }
.view-tool input, .view-tool textarea { user-select: text; -webkit-user-select: text; }
.view-tool .view-copy { padding: 8px; }
.view-tool .view-copy[hidden], .view-tool:not(.open) .view-copy { display: none; }
.view-tool textarea { display: block; box-sizing: border-box; width: 100%; height: 180px; margin: 6px 0;
  font: 12px/1.3 ui-monospace, monospace; color: var(--text); background: #03040a; border: 1px solid var(--line); }
#ui:not(.dev-tools) .view-tool { display: none; }
`;

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/** Bend and camera tuning panel, saved in localStorage. */
export function createToolbar(game, { rig, bendUniforms }) {
  // Plain-number view of the uniforms for lil-gui.
  const bend = {};
  const uniforms = { down: bendUniforms.uBendDown, side: bendUniforms.uBendSide, flatRadius: bendUniforms.uBendStart, sideCurve: bendUniforms.uBendWrap };
  for (const [key, uniform] of Object.entries(uniforms)) {
    Object.defineProperty(bend, key, {
      enumerable: true,
      get: () => uniform.value,
      set: (value) => { uniform.value = value; },
    });
  }
  const bendDefaults = { ...bend };

  loadView(readStored(), rig.settings, bend);
  rig.update(0);

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const container = document.createElement('div');
  container.className = 'view-tool';
  game.uiRoot.appendChild(container);

  const gui = new GUI({ container, title: 'View' });
  // The bundled lil-gui (0.17) has no open/close callback, so follow its `closed` class.
  const isOpen = () => !gui.domElement.classList.contains('closed');
  const syncWidth = () => container.classList.toggle('open', isOpen());
  new MutationObserver(syncWidth).observe(gui.domElement, { attributes: true, attributeFilter: ['class'] });
  syncWidth();

  function addFolder(title, target, ranges) {
    const folder = gui.addFolder(title);
    for (const [key, [min, max, step, label]] of Object.entries(ranges)) {
      folder.add(target, key, min, max, step).name(label);
    }
  }
  addFolder('Bend', bend, BEND_RANGES);
  addFolder('Camera', rig.settings, CAMERA_RANGES);
  addFolder('Effects', game.fx, FX_RANGES);
  gui.folders[gui.folders.length - 1].add(game.fx, 'post').name('Post effects');
  gui.folders[gui.folders.length - 1].add(game.fx, 'saver').name('Battery saver');

  const copyBox = document.createElement('div');
  copyBox.className = 'view-copy panel';
  copyBox.hidden = true;
  const hint = document.createElement('div');
  hint.textContent = 'Could not copy automatically. Select and copy:';
  const text = document.createElement('textarea');
  text.readOnly = true;
  const dismiss = document.createElement('button');
  dismiss.className = 'btn';
  dismiss.textContent = 'Close';
  dismiss.addEventListener('click', () => { copyBox.hidden = true; });
  copyBox.append(hint, text, dismiss);

  async function copy() {
    const json = serializeView(rig.settings, bend, 2);
    try {
      await navigator.clipboard.writeText(json); // throws on insecure origins too
      copyBox.hidden = true;
      game.events.emit('toast', { text: 'View settings copied' });
    } catch {
      text.value = json;
      copyBox.hidden = false;
      text.focus();
      text.select();
      copyBox.scrollIntoView({ block: 'nearest' });
    }
  }

  function reset() {
    rig.reset();
    Object.assign(bend, bendDefaults);
    Object.assign(game.fx, FX_DEFAULTS);
    saveFx(game.fx);
    rig.update(0);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch { /* nothing stored */ }
    copyBox.hidden = true;
    for (const controller of gui.controllersRecursive()) controller.updateDisplay();
  }

  gui.add({ reset }, 'reset').name('Reset');
  gui.add({ copy }, 'copy').name('Copy settings');
  container.appendChild(copyBox);

  // Fires for every slider change (buttons do not trigger it).
  gui.onChange(() => {
    copyBox.hidden = true; // its contents are out of date
    rig.update(0);
    saveFx(game.fx);
    try {
      localStorage.setItem(STORAGE_KEY, serializeView(rig.settings, bend));
    } catch { /* storage unavailable: settings last for this visit only */ }
  });

  const showTools = () => game.uiRoot.classList.toggle('dev-tools', game.fx.dev);
  game.events.on('settings:changed', () => {
    showTools();
    for (const controller of gui.controllersRecursive()) controller.updateDisplay();
  });
  showTools();

  const small = () => innerWidth < 700 || innerHeight < 500;
  if (small()) gui.close();

  // On small screens get out of the way when a modal opens; it can be reopened while paused.
  let wasPaused = false;
  (function watch() {
    const paused = game.isPaused();
    if (paused && !wasPaused && small()) gui.close();
    wasPaused = paused;
    requestAnimationFrame(watch);
  })();
}
