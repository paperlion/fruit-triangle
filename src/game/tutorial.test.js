import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTORIAL_STEPS,
  loadTutorialDone,
  nextTutorialIndex,
  saveTutorialDone,
  tutorialStep,
} from './tutorial.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test('tutorial walks three steps and can be marked done', () => {
  const storage = memoryStorage();
  assert.equal(TUTORIAL_STEPS.length, 3);
  assert.equal(tutorialStep(0).id, 'select');
  assert.equal(nextTutorialIndex(0), 1);
  assert.equal(nextTutorialIndex(2), 3);
  assert.equal(tutorialStep(3), null);
  assert.equal(loadTutorialDone(storage), false);
  saveTutorialDone(true, storage);
  assert.equal(loadTutorialDone(storage), true);
});
