import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_SIZE,
  FRUIT_TYPES,
  LEVEL_TARGET,
  ensureClearableBoard,
  hasScoringMove,
  maskFromRows,
  shuffleFruits,
} from './board.js';
import { CLASSIC_LEVELS, ENDLESS_LAYOUTS, createClassicSession, createEndlessSession } from './levels.js';

test('classic and endless maps are 10 by 10 and target 1000', () => {
  assert.equal(CLASSIC_LEVELS.length, 10);
  for (const level of CLASSIC_LEVELS) {
    assert.equal(level.layout.length, BOARD_SIZE);
    assert.equal(level.layout.every((row) => row.length === BOARD_SIZE), true);
    assert.equal(level.target, LEVEL_TARGET);
    const session = createClassicSession(level.id, () => 0.2);
    assert.equal(session.mask.length, 10);
    assert.equal(session.mask[0].length, 10);
    assert.equal(session.target, 1000);
  }
  for (const layout of ENDLESS_LAYOUTS) {
    assert.equal(layout.length, BOARD_SIZE);
    assert.equal(layout.every((row) => row.length === BOARD_SIZE), true);
  }
  const endless = createEndlessSession(1, 40, () => 0.3);
  assert.equal(endless.mask.length, 10);
  assert.equal(endless.target, 1000);
});

test('the fruit set is exactly the five named fruits', () => {
  assert.deepEqual(FRUIT_TYPES, ['apple', 'banana', 'kiwi', 'blueberry', 'grape']);
});

test('shuffle keeps deleted cells empty and can restore a clearable triangle', () => {
  const mask = maskFromRows(CLASSIC_LEVELS[0].layout);
  const fruits = mask.map((row) => row.map(() => null));
  fruits[0][1] = 'apple';
  fruits[0][2] = 'banana';
  fruits[0][3] = 'kiwi';
  assert.equal(hasScoringMove(mask, fruits), false);

  const shuffled = shuffleFruits(mask, fruits, () => 0.4);
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
      if (!mask[y][x]) assert.equal(shuffled[y][x], null);
    }
  }
  const kept = shuffled.flat().filter(Boolean).sort();
  assert.deepEqual(kept, ['apple', 'banana', 'kiwi']);

  const ensured = ensureClearableBoard(mask, fruits, () => 0.17);
  assert.equal(hasScoringMove(mask, ensured.fruits), true);
  assert.ok(ensured.shuffles > 0);
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
      if (!mask[y][x]) assert.equal(ensured.fruits[y][x], null);
    }
  }
});
