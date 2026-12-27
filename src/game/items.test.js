import test from 'node:test';
import assert from 'node:assert/strict';
import { settleBoard } from './board.js';
import {
  addItem,
  applyBomb,
  bombCells,
  canHoldItem,
  emptyItems,
  isValidBombCell,
  normalizeItems,
  rollItemDrop,
  spendItem,
} from './items.js';
import { findBestTriangle, findAllValidTriangles } from './triangleSearch.js';
import { evaluateSelection } from './board.js';
import { fullMask } from './levels.js';
import { EndlessModeConfig } from './EndlessModeConfig.js';

test('drops use the cleared-count table and do not convert a capped reward', () => {
  const miss = rollItemDrop(emptyItems(), 4, () => 0.99, 0);
  assert.equal(miss.dropped, null);

  const magnifier = rollItemDrop(emptyItems(), 4, () => 0.01, 0);
  assert.equal(magnifier.dropped, 'magnifier');
  assert.equal(magnifier.items.magnifier, 1);

  const capped = rollItemDrop({ magnifier: 5, bomb: 1, shuffle: 0 }, 40, () => 0.01, 0);
  assert.equal(capped.dropped, null);
  assert.equal(capped.items.magnifier, 5);

  assert.deepEqual(normalizeItems(['bomb', 'magnifier', 'shuffle']), { magnifier: 1, bomb: 1, shuffle: 1 });
  assert.equal(canHoldItem({ magnifier: 5, bomb: 0, shuffle: 0 }, 'magnifier'), false);
  assert.equal(addItem({ magnifier: 5, bomb: 0, shuffle: 0 }, 'magnifier').added, false);
  assert.equal(spendItem({ magnifier: 0, bomb: 1, shuffle: 0 }, 'bomb').items.bomb, 0);
});

test('the bomb clears unfrozen fruit, hits ice, and scores 10 per cleared fruit', () => {
  const mask = fullMask();
  const fruits = mask.map(() => mask[0].map(() => 'kiwi'));
  const ice = mask.map(() => mask[0].map(() => 0));
  fruits[4][4] = 'banana';
  ice[4][4] = 1;
  fruits[4][5] = 'apple';

  assert.equal(bombCells(mask, { x: 4, y: 4 }).length, 9);
  assert.equal(bombCells(mask, { x: 0, y: 0 }).length, 4);
  assert.equal(isValidBombCell(mask, { x: 4, y: 4 }), true);

  const blasted = applyBomb(mask, fruits, ice, { x: 4, y: 4 });
  assert.equal(blasted.score, 80);
  assert.equal(blasted.fruits[4][4], 'banana');
  assert.equal(blasted.ice[4][4], 2);
  assert.equal(blasted.fruits[4][5], null);
  assert.equal(blasted.fruits[3][3], null);
  assert.equal(blasted.fruits[2][4], 'kiwi');

  const settled = settleBoard(mask, blasted.fruits, () => 0, blasted.ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
});

test('the magnifier picks the highest scoring accepted triangle', () => {
  const mask = fullMask();
  const kinds = EndlessModeConfig.fruitUnlockOrder;
  const fruits = mask.map((row, y) => row.map((_, x) => kinds[(x + y * 2) % 5]));
  const ice = mask.map((row) => row.map(() => 0));
  const found = findBestTriangle(mask, fruits, ice);
  const all = findAllValidTriangles(mask, fruits, ice);
  assert.equal(found.score, Math.max(...all.map((row) => row.score)));
  assert.equal(evaluateSelection(mask, fruits, found.vertices, ice).ok, true);
});
