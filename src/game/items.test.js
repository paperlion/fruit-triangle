import test from 'node:test';
import assert from 'node:assert/strict';
import { settleBoard } from './board.js';
import {
  CLEAR_ANIMATION,
  addItem,
  animationForSource,
  applyBomb,
  applyPistol,
  bombCells,
  emptyItems,
  isValidBombCell,
  normalizeItems,
  pistolTargets,
  rollItemDrop,
  spendItem,
} from './items.js';
import { findBestTriangle, findAllValidTriangles } from './triangleSearch.js';
import { evaluateSelection } from './board.js';
import { fullMask } from './levels.js';
import { EndlessModeConfig } from './EndlessModeConfig.js';

test('drops use the cleared-count table and keep every rolled item', () => {
  const miss = rollItemDrop(emptyItems(), 4, () => 0.99, 0);
  assert.equal(miss.dropped, null);

  const magnifier = rollItemDrop(emptyItems(), 4, () => 0.01, 0);
  assert.equal(magnifier.dropped, 'magnifier');
  assert.equal(magnifier.items.magnifier, 1);

  const stacked = rollItemDrop({ magnifier: 120, bomb: 1, pistol: 0, medkit: 0 }, 40, () => 0.01, 0);
  assert.equal(stacked.dropped, 'magnifier');
  assert.equal(stacked.items.magnifier, 121);

  assert.deepEqual(
    normalizeItems(['bomb', 'magnifier', 'pistol', 'medkit']),
    { magnifier: 1, bomb: 1, pistol: 1, medkit: 1 }
  );
  assert.equal(addItem({ magnifier: 100, bomb: 0, pistol: 0, medkit: 0 }, 'magnifier').items.magnifier, 101);
  assert.equal(spendItem({ magnifier: 0, bomb: 1, pistol: 0, medkit: 0 }, 'bomb').items.bomb, 0);
  assert.equal(spendItem({ magnifier: 0, bomb: 0, pistol: 0, medkit: 0 }, 'pistol').spent, false);
});

test('pity grants one item from the configured weights', () => {
  const pity = rollItemDrop(emptyItems(), 4, () => 0, EndlessModeConfig.pityClears);
  assert.equal(pity.dropped, 'magnifier');
  assert.equal(pity.pity, 0);
  assert.equal(pity.fromPity, true);

  const pistol = rollItemDrop(emptyItems(), 4, () => 0.8, EndlessModeConfig.pityClears);
  assert.equal(pistol.dropped, 'pistol');
});

test('the bomb destroys ice and frozen fruit and scores 10 per cleared fruit', () => {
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
  assert.equal(blasted.score, 90);
  assert.equal(blasted.fruits[4][4], null);
  assert.equal(blasted.ice[4][4], 0);
  assert.equal(blasted.fruits[4][5], null);
  assert.equal(blasted.fruits[3][3], null);
  assert.equal(blasted.fruits[2][4], 'kiwi');
  assert.equal(blasted.animation, 'explode');

  const settled = settleBoard(mask, blasted.fruits, () => 0, blasted.ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
});

test('the pistol clears every fruit of one kind, including frozen fruit, and leaves other kinds', () => {
  const mask = fullMask();
  const fruits = mask.map((row, y) => row.map((_, x) => ((x + y) % 2 === 0 ? 'apple' : 'kiwi')));
  const ice = mask.map(() => mask[0].map(() => 0));
  ice[0][0] = 2;
  ice[1][0] = 1;
  const targets = pistolTargets(mask, fruits, 'apple');
  assert.equal(targets.length, 50);

  const shot = applyPistol(mask, fruits, ice, { x: 0, y: 0 });
  assert.equal(shot.ok, true);
  assert.equal(shot.kind, 'apple');
  assert.equal(shot.score, 500);
  assert.equal(shot.animation, 'shoot');
  assert.equal(shot.fruits.flat().every((fruit) => fruit === 'kiwi' || fruit === null), true);
  assert.equal(shot.fruits.flat().filter((fruit) => fruit === 'kiwi').length, 50);
  assert.equal(shot.ice[0][0], 0);
  assert.equal(shot.fruits[0][0], null);
  assert.equal(shot.ice[1][0], 1);
  assert.equal(shot.fruits[1][0], 'kiwi');
});

test('each clear source uses its own animation', () => {
  assert.equal(animationForSource('triangle'), 'slice');
  assert.equal(animationForSource('bomb'), 'explode');
  assert.equal(animationForSource('pistol'), 'shoot');
  assert.equal(CLEAR_ANIMATION.medkit, 'refresh');
  assert.notEqual(CLEAR_ANIMATION.bomb, CLEAR_ANIMATION.pistol);
  assert.notEqual(CLEAR_ANIMATION.pistol, CLEAR_ANIMATION.triangle);
  assert.notEqual(CLEAR_ANIMATION.medkit, CLEAR_ANIMATION.bomb);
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
