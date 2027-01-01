const SETTINGS_KEY = 'fruit-triangle-settings-v1';

export const DEFAULT_SETTINGS = {
  musicVolume: 0.45,
  soundVolume: 0.7,
  largeText: false,
  highContrast: false,
  reducedMotion: false,
  animationSpeed: 'standard',
};

export const ANIMATION_SPEEDS = {
  slow: 1.35,
  standard: 1,
  fast: 0.65,
};

function clampVolume(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(1, number));
}

export function normalizeSettings(value) {
  const source = value && typeof value === 'object' ? value : {};
  const speed = ANIMATION_SPEEDS[source.animationSpeed] ? source.animationSpeed : DEFAULT_SETTINGS.animationSpeed;
  return {
    musicVolume: clampVolume(source.musicVolume, DEFAULT_SETTINGS.musicVolume),
    soundVolume: clampVolume(source.soundVolume, DEFAULT_SETTINGS.soundVolume),
    largeText: Boolean(source.largeText),
    highContrast: Boolean(source.highContrast),
    reducedMotion: Boolean(source.reducedMotion),
    animationSpeed: speed,
  };
}

function storageOf(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadSettings(storage) {
  const store = storageOf(storage);
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next, storage) {
  const settings = normalizeSettings(next);
  const store = storageOf(storage);
  if (store) store.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

export function motionScale(settings) {
  const current = normalizeSettings(settings);
  if (current.reducedMotion) return 0.35;
  return ANIMATION_SPEEDS[current.animationSpeed] || 1;
}

export function scaledMs(ms, settings) {
  return Math.max(40, Math.round(Number(ms) * motionScale(settings)));
}

export function settingsClassName(settings) {
  const current = normalizeSettings(settings);
  return [
    current.largeText ? 'large-text' : '',
    current.highContrast ? 'high-contrast' : '',
    current.reducedMotion ? 'reduced-motion' : '',
    `speed-${current.animationSpeed}`,
  ].filter(Boolean).join(' ');
}
