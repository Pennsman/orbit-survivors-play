// Game-feel settings, changed from the settings screen (and the View panel) and kept apart from the camera settings.
export const FX_KEY = 'orbit.fx.v1';
export const FX_DEFAULTS = Object.freeze({
  post: true, saver: false, muted: false, haptics: true, numbers: true, dev: false,
  look: 'comic', // how the people are drawn: see LOOKS in models/figure.js
  bloom: 0.7, blur: 0.65, shake: 1, sound: 0.7, music: 0.5,
});
const SWITCHES = Object.keys(FX_DEFAULTS).filter((key) => typeof FX_DEFAULTS[key] === 'boolean');
const CHOICES = { look: ['comic', 'neon'] };
export const FX_RANGES = Object.freeze({
  bloom: [0, 2, 0.05, 'Glow'],
  blur: [0, 1.5, 0.05, 'Depth blur'],
  shake: [0, 2, 0.05, 'Screen shake'],
  sound: [0, 1, 0.05, 'Sound volume'],
  music: [0, 1, 0.05, 'Music volume'],
});

export function loadFx() {
  const settings = { ...FX_DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(FX_KEY));
    for (const key of SWITCHES) if (typeof saved?.[key] === 'boolean') settings[key] = saved[key];
    for (const [key, allowed] of Object.entries(CHOICES)) if (allowed.includes(saved?.[key])) settings[key] = saved[key];
    for (const [key, [min, max]] of Object.entries(FX_RANGES)) {
      if (Number.isFinite(saved?.[key])) settings[key] = Math.min(max, Math.max(min, saved[key]));
    }
  } catch { /* nothing usable stored */ }
  return settings;
}

export function saveFx(settings) {
  try {
    localStorage.setItem(FX_KEY, JSON.stringify(settings));
  } catch { /* storage unavailable: settings last for this visit only */ }
}
