// Game-feel settings, tuned from the View panel and kept apart from the camera settings.
export const FX_KEY = 'orbit.fx.v1';
export const FX_DEFAULTS = Object.freeze({ post: true, saver: false, muted: false, bloom: 0.7, blur: 0.65, shake: 1, sound: 0.7, music: 0.5 });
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
    if (typeof saved?.post === 'boolean') settings.post = saved.post;
    if (typeof saved?.saver === 'boolean') settings.saver = saved.saver;
    if (typeof saved?.muted === 'boolean') settings.muted = saved.muted;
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
