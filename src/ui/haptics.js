// Short buzzes for the moments that matter, on phones that allow it (Android).
const PATTERNS = { hurt: 28, 'level:up': [18, 40, 30], 'player:died': [60, 60, 140], 'prisoner:rescued': [20, 40, 20, 40, 40], 'station:improved': 25 };
const HURT_GAP = 220; // ms, so a swarm does not turn into one long buzz

export function createHaptics(game) {
  const buzz = (pattern) => {
    if (game.fx.haptics && navigator.vibrate && matchMedia('(pointer: coarse)').matches && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  };
  let last = 0;
  for (const name of Object.keys(PATTERNS)) {
    if (name !== 'hurt') game.events.on(name, () => buzz(PATTERNS[name]));
  }
  return {
    fx(kind) {
      const now = performance.now();
      if (kind !== 'hurt' || now - last < HURT_GAP) return;
      last = now;
      buzz(PATTERNS.hurt);
    },
  };
}
