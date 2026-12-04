// Phones play in landscape only: portrait shows a "turn your phone" screen and holds the game.
// Where the browser allows it (Android), a tap also goes full screen and locks the rotation.

const CSS = `
.rotate { position: fixed; inset: 0; z-index: 100; display: none; flex-direction: column; align-items: center;
  justify-content: center; gap: 18px; padding: 24px; text-align: center; background: #03040a;
  pointer-events: auto; touch-action: none; }
.rotate i { width: 56px; height: 96px; border: 4px solid var(--accent); border-radius: 12px;
  animation: rotate-turn 2.2s ease-in-out infinite; }
.rotate strong { font-size: 20px; }
.rotate span { color: var(--muted); }
@keyframes rotate-turn { 0%, 20% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }
@media (orientation: portrait) and (pointer: coarse) { .rotate { display: flex; } }
`;

export function createOrientationGuard(game) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const screenCover = document.createElement('div');
  screenCover.className = 'rotate';
  screenCover.innerHTML = '<i></i><strong>Turn your phone sideways</strong>'
    + '<span>This game plays in landscape. If nothing happens, switch off rotation lock.</span>';
  game.uiRoot.appendChild(screenCover);

  const touch = matchMedia('(pointer: coarse)');
  const upright = matchMedia('(orientation: portrait) and (pointer: coarse)');

  /** Needs a tap. Browsers without full screen or rotation lock (iPhone) just carry on. */
  async function lock() {
    if (!touch.matches || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } catch { /* not supported here */ }
  }
  addEventListener('pointerup', lock, true);

  return {
    upright: () => upright.matches,
    update() {
      if (upright.matches) game.pause('rotate');
      else game.resume('rotate');
    },
  };
}
