// Keeps phones cool: no more frames or pixels than are worth drawing. The load is steady, so it is heat
// building up over minutes, not a game that gets heavier.
const touch = () => globalThis.matchMedia?.('(pointer: coarse)').matches === true;

/** Phone screens are dense enough that drawing every pixel costs far more than it shows. */
export const pixelRatio = () => Math.min(globalThis.devicePixelRatio || 1, touch() ? 1.35 : 1.75);
/** Smoothed edges cost memory bandwidth, the main source of heat on phones. */
export const samples = () => (touch() ? 2 : 4);

export const FPS = 60;
export const SAVER_FPS = 30;
export const IDLE_FPS = 15; // while a menu holds the game

/** `due(now)` says whether to draw this screen refresh; `now` is in milliseconds. */
export function createPace(game) {
  let next = 0;
  return {
    due(now) {
      const idle = game.inputBlocked();
      const fps = idle ? IDLE_FPS : game.fx.saver ? SAVER_FPS : FPS;
      const frame = 1000 / fps;
      // A little early is on time: screen refreshes never land exactly.
      if (now < next - 3) return false;
      // Keep step with the target rate, without trying to catch up after a stall.
      next = Math.max(next + frame, now);
      return true;
    },
  };
}
