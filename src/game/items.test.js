import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateSelection,
  findLargestClearTriangle,
  listCells,
  settleBoard,
} from './board.js';
import { triangleSideLength } from './triangle.js';
import {
  applyBomb,
  bombCells,
  emptyItems,
  normalizeItems,
  rollItemDrop,
} from './items.js';
import { fullMask } from './levels.js';

test('a successful clear drops magnifier or bomb only into the first two slots', () => {
  const rolls = [0.05, 0.1];
  const magnifier = rollItemDrop(emptyItems(), () => rolls.shift());
  assert.equal(magnifier.dropped, 'magnifier');
  assert.deepEqual(magnifier.items, ['magnifier', null, null, null]);

  const bombRolls = [0.05, 0.9];
  const bomb = rollItemDrop(['magnifier', null, null, null], () => bombRolls.shift());
  assert.equal(bomb.dropped, 'bomb');
  assert.deepEqual(bomb.items, ['magnifier', 'bomb', null, null]);
});

test('no item drops when the chance misses, the usable slots are full, or the roll is skipped', () => {
  const missed = rollItemDrop(emptyItems(), () => 0.12);
  assert.equal(missed.dropped, null);
  assert.deepEqual(missed.items, emptyItems());

  const full = rollItemDrop(['magnifier', 'bomb', null, null], () => 0);
  assert.equal(full.dropped, null);
  assert.deepEqual(full.items, ['magnifier', 'bomb', null, null]);

  assert.deepEqual(normalizeItems(['bomb', 'magnifier', 'bomb', 'mystery']), ['bomb', 'magnifier', null, null]);
});

test('the bomb destroys the 3 by 3 around a cell, including ice, and scores 10 per unfrozen fruit', () => {
  const mask = fullMask();
  const fruits = mask.map(() => mask[0].map(() => 'kiwi'));
  const ice = mask.map(() => mask[0].map(() => 0));
  fruits[4][4] = 'banana';
  ice[4][4] = 2;
  fruits[4][5] = 'apple';

  const center = bombCells(mask, { x: 4, y: 4 });
  assert.equal(center.length, 9);
  assert.equal(bombCells(mask, { x: 0, y: 0 }).length, 4);

  const blasted = applyBomb(mask, fruits, ice, { x: 4, y: 4 });
  assert.equal(blasted.score, 80);
  assert.equal(blasted.fruits[4][4], null);
  assert.equal(blasted.ice[4][4], 0);
  assert.equal(blasted.fruits[4][5], null);
  assert.equal(blasted.fruits[3][3], null);
  assert.equal(blasted.fruits[5][5], null);
  assert.equal(blasted.fruits[2][4], 'kiwi');
  assert.equal(blasted.fruits[4][6], 'kiwi');

  const settled = settleBoard(mask, blasted.fruits, () => 0, blasted.ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
});

test('the magnifier picks the largest accepted same-kind triangle', () => {
  const mask = fullMask();
  const kinds = ['apple', 'banana', 'kiwi', 'blueberry', 'grape'];
  const fruits = mask.map((row, y) => row.map((_, x) => kinds[(x + y * 2) % kinds.length]));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[1][1] = 'grape';
  fruits[1][2] = 'grape';
  fruits[2][1] = 'grape';
  fruits[3][3] = 'grape';
  fruits[3][7] = 'grape';
  fruits[7][3] = 'grape';

  const found = findLargestClearTriangle(mask, fruits, ice);
  const foundSide = triangleSideLength(found[0], found[1], found[2]);
  let bestSide = 0;
  const cells = listCells(mask);
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const trio = [cells[i], cells[j], cells[k]];
        const result = evaluateSelection(mask, fruits, trio, ice);
        if (!result.ok || result.eliminated.length === 0) continue;
        bestSide = Math.max(bestSide, triangleSideLength(trio[0], trio[1], trio[2]));
      }
    }
  }
  assert.equal(foundSide, bestSide);
  assert.equal(foundSide >= 4, true);
  const vertexKinds = found.map((cell) => fruits[cell.y][cell.x]);
  assert.equal(vertexKinds[0], vertexKinds[1]);
  assert.equal(vertexKinds[1], vertexKinds[2]);
  assert.equal(evaluateSelection(mask, fruits, found, ice).ok, true);
});
