import test from 'node:test';
import assert from 'node:assert/strict';
import { debugToolsEnabled, testEntryEnabled } from './buildFlags.js';

test('development and test builds keep debug tools and the test entry', () => {
  assert.equal(debugToolsEnabled({ DEV: true }), true);
  assert.equal(testEntryEnabled({ DEV: true }), true);
  assert.equal(debugToolsEnabled({ DEV: false, VITE_BUILD_CHANNEL: 'test' }), true);
  assert.equal(testEntryEnabled({ DEV: false, VITE_BUILD_CHANNEL: 'test' }), true);
});

test('release builds hide debug tools and the test entry', () => {
  assert.equal(debugToolsEnabled({ DEV: false, VITE_BUILD_CHANNEL: 'release' }), false);
  assert.equal(testEntryEnabled({ DEV: false, VITE_BUILD_CHANNEL: 'release' }), false);
  assert.equal(debugToolsEnabled({ DEV: false }), false);
  assert.equal(testEntryEnabled({}), false);
});
