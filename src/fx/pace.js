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

const STEPS = [1, 0.86, 0.74, 0.62]; // shares of the usual resolution
const WINDOW = 90;        // frames judged at a time
const SLOW = 1.3;         // this much over the frame budget counts as struggling

/**
 * Lowers the drawing resolution when a phone cannot keep up. `frame(seconds)` takes the time of each frame of
 * play and calls `apply(share)` when the resolution should drop. It never climbs back in the same visit, so the
 * picture does not flicker between two sizes.
 */
export function createQuality(game, apply) {
  let step = 0;
  let frames = 0;
  let total = 0;
  let slowWindows = 0;
  const clear = () => { frames = total = 0; };
  return {
    frame(seconds) {
      // Menus idle on purpose, and a long gap is a stall or a switched-away page, not slow drawing.
      if (game.inputBlocked() || seconds > 0.2) return clear();
      total += seconds;
      if (++frames < WINDOW) return;
      const budget = 1 / (game.fx.saver ? SAVER_FPS : FPS);
      slowWindows = total / frames > budget * SLOW ? slowWindows + 1 : 0;
      clear();
      if (slowWindows < 2 || step >= STEPS.length - 1) return;
      slowWindows = 0;
      apply(STEPS[++step]);
    },
    get share() { return STEPS[step]; },
  };
}

/** `due(now)` says whether to draw this screen refresh; `now` is in milliseconds. */
export function createPace(game) {
  let next = 0;
  return {
    due(now) {
      const idle = game.inputBlocked();
      const fps = idle ? (game.lively?.() ? SAVER_FPS : IDLE_FPS) : game.fx.saver ? SAVER_FPS : FPS;
      const frame = 1000 / fps;
      // A little early is on time: screen refreshes never land exactly.
      if (now < next - 3) return false;
      // Keep step with the target rate, without trying to catch up after a stall.
      next = Math.max(next + frame, now);
      return true;
    },
  };
}
