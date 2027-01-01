import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  motionScale,
  saveSettings,
  scaledMs,
  settingsClassName,
} from './settings.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test('settings keep separate volumes and senior options', () => {
  const storage = memoryStorage();
  const saved = saveSettings({
    musicVolume: 0.2,
    soundVolume: 0.9,
    largeText: true,
    highContrast: true,
    reducedMotion: true,
    animationSpeed: 'slow',
  }, storage);
  const loaded = loadSettings(storage);
  assert.equal(saved.musicVolume, 0.2);
  assert.equal(loaded.soundVolume, 0.9);
  assert.equal(loaded.largeText, true);
  assert.equal(loaded.highContrast, true);
  assert.equal(loaded.animationSpeed, 'slow');
  assert.equal(motionScale(loaded), 0.35);
  assert.equal(settingsClassName(loaded).includes('large-text'), true);
  assert.equal(scaledMs(1000, { ...DEFAULT_SETTINGS, animationSpeed: 'fast' }), 650);
});
