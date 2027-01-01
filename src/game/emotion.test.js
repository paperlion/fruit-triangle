import test from 'node:test';
import assert from 'node:assert/strict';
import { emotionForEvent, idleEmotion, nextEmotion } from './emotion.js';

test('drink emotion outranks a later idle or clear', () => {
  const drink = nextEmotion(idleEmotion(), 'drink-sip');
  assert.equal(drink.drinkPhase, 'drink');
  const held = nextEmotion(drink, 'clear');
  assert.equal(held.drinkPhase, 'drink');
  assert.equal(emotionForEvent('trophy').mood, 'clap');
  assert.equal(emotionForEvent('low-moves').mood, 'encourage');
});
