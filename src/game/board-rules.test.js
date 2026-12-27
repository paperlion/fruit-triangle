import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_SIZE,
  FRUIT_TYPES,
  applyIceHits,
  applyScoreFreezes,
  clearScore,
  crossedFreezeMarks,
  ensureClearableBoard,
  evaluateSelection,
  freezeRandomInnerCell,
  hasScoringMove,
  planGravity,
  planRefill,
  settleBoard,
  shuffleFruits,
} from './board.js';
import { createEndlessSession, fullMask } from './levels.js';

test('endless starts on a full 10 by 10 board', () => {
  const session = createEndlessSession(0, () => 0.3);
  assert.equal(session.mode, 'endless');
  assert.equal(session.mask.length, BOARD_SIZE);
  assert.equal(session.mask.every((row) => row.length === BOARD_SIZE && row.every(Boolean)), true);
  assert.equal(session.fruits.every((row) => row.every(Boolean)), true);
  assert.equal(session.ice.every((row) => row.every((value) => value === 0)), true);
  assert.equal('target' in session, false);
});

test('the fruit set is exactly the five named fruits', () => {
  assert.deepEqual(FRUIT_TYPES, ['apple', 'banana', 'kiwi', 'blueberry', 'grape']);
});

test('axis-aligned and diagonal clears use side length and the diagonal multiplier', () => {
  const axis = [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 0, y: 3 },
  ];
  assert.equal(clearScore(axis, 4), 4 * 10 * 3 * 1);

  const diagonal = [
    { x: 2, y: 2 },
    { x: 4, y: 3 },
    { x: 1, y: 4 },
  ];
  assert.equal(Math.trunc(Math.hypot(2, 1)), 2);
  assert.equal(clearScore(diagonal, 5), 5 * 10 * 2 * 2);
});

test('same-kind vertices clear, and mixed-kind vertices fail', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'banana'));
  fruits[0][0] = 'apple';
  fruits[0][2] = 'apple';
  fruits[2][0] = 'apple';
  const same = evaluateSelection(mask, fruits, [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 2 },
  ]);
  assert.equal(same.ok, true);
  assert.equal(same.eliminated.some((cell) => cell.x === 1 && cell.y === 1), true);
  assert.equal(fruits[1][1], 'banana');

  fruits[2][0] = 'kiwi';
  const mixed = evaluateSelection(mask, fruits, [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 2 },
  ]);
  assert.equal(mixed.ok, false);
});

test('frozen fruit is covered but not cleared and does not count', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'apple'));
  const ice = mask.map((row) => row.map(() => 0));
  ice[1][1] = 1;
  const selection = [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 0, y: 3 },
  ];
  const result = evaluateSelection(mask, fruits, selection, ice);
  assert.equal(result.ok, true);
  assert.equal(result.eliminated.some((cell) => cell.x === 1 && cell.y === 1), false);
  assert.equal(result.frozenHits.some((cell) => cell.x === 1 && cell.y === 1), true);
  assert.equal(result.score, clearScore(selection, result.eliminated.length));
  assert.equal(result.eliminated.length, 9);

  const cracked = applyIceHits(ice, result.frozenHits);
  assert.equal(cracked[1][1], 2);
  const thawed = applyIceHits(cracked, result.frozenHits);
  assert.equal(thawed[1][1], 0);
});

test('score crossing a multiple of 2000 freezes one inner cell', () => {
  assert.deepEqual(crossedFreezeMarks(1990, 2100), [2000]);
  assert.deepEqual(crossedFreezeMarks(2000, 2000), []);
  assert.deepEqual(crossedFreezeMarks(1900, 4100), [2000, 4000]);

  const ice = fullMask().map((row) => row.map(() => 0));
  const frozen = freezeRandomInnerCell(ice, () => 0);
  let count = 0;
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      if (!frozen[y][x]) continue;
      count += 1;
      assert.equal(x > 0 && x < 9 && y > 0 && y < 9, true);
    }
  }
  assert.equal(count, 1);

  const twice = applyScoreFreezes(ice, 1900, 4100, () => 0);
  assert.equal(twice.flat().filter(Boolean).length, 2);
});

test('shuffle leaves ice and its damage in place', () => {
  const mask = fullMask();
  const kinds = ['apple', 'banana', 'kiwi', 'blueberry', 'grape'];
  const fruits = mask.map((row, y) => row.map((_, x) => kinds[(x + y * 2) % kinds.length]));
  const ice = mask.map((row) => row.map(() => 0));
  ice[4][4] = 2;
  const before = fruits[4][4];

  let seed = 9;
  const rng = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const shuffled = shuffleFruits(mask, fruits, rng, ice);
  assert.equal(ice[4][4], 2);
  assert.equal(Boolean(shuffled[4][4]), true);
  assert.equal(shuffled.flat().filter(Boolean).length, 100);
  const kept = shuffled.flat().slice().sort();
  assert.deepEqual(kept, fruits.flat().slice().sort());
  assert.equal(typeof before, 'string');
});

test('ice splits a column and the fruit above it does not fall through', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => null));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[2][0] = 'apple';
  fruits[6][0] = 'banana';
  ice[6][0] = 1;
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[6][0], 'banana');
  assert.equal(fallen[7][0], null);
  assert.equal(fallen[8][0], null);
  assert.equal(fallen[9][0], null);
  assert.equal(fallen.flat().includes('apple'), true);
  assert.equal(ice[6][0], 1);

  const settled = settleBoard(mask, fruits, () => 0, ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
  assert.equal(settled[6][0], 'banana');
});

test('diagonal fall prefers the upper-left fruit', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[8][1] = null;
  ice[7][1] = 1;
  fruits[7][1] = 'banana';
  fruits[7][0] = 'apple';
  fruits[7][2] = 'grape';
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[8][1], 'apple');
  assert.equal(fallen[7][0], 'kiwi');
  assert.equal(fallen[7][2], 'grape');
  assert.equal(fallen[7][1], 'banana');
});

test('an edge hole can fill from its only diagonal', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[8][0] = null;
  ice[7][0] = 1;
  fruits[7][0] = 'banana';
  fruits[7][1] = 'apple';
  const left = planGravity(mask, fruits, ice).fruits;
  assert.equal(left[8][0], 'apple');
  assert.equal(left[7][0], 'banana');

  fruits[8][0] = 'kiwi';
  ice[7][0] = 0;
  fruits[7][0] = 'kiwi';
  fruits[7][1] = 'kiwi';
  fruits[8][9] = null;
  ice[7][9] = 1;
  fruits[7][9] = 'banana';
  fruits[7][8] = 'apple';
  const right = planGravity(mask, fruits, ice).fruits;
  assert.equal(right[8][9], 'apple');
  assert.equal(right[7][9], 'banana');
});

test('ice is not swapped, and a hole blocked by ice on both diagonals stays empty until refill', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => null));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[4][1] = 'banana';
  ice[4][1] = 1;
  fruits[4][0] = 'apple';
  ice[4][0] = 1;
  fruits[4][2] = 'grape';
  ice[4][2] = 1;
  fruits[5][1] = null;
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[4][1], 'banana');
  assert.equal(fallen[4][0], 'apple');
  assert.equal(fallen[4][2], 'grape');
  assert.equal(fallen[5][1], null);

  const settled = settleBoard(mask, fruits, () => 0, ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
  assert.equal(settled[4][0], 'apple');
  assert.equal(settled[4][1], 'banana');
  assert.equal(settled[4][2], 'grape');
});

test('a repeated fall fills a hole that one diagonal scan leaves', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[9][3] = null;
  ice[8][3] = 1;
  fruits[8][3] = 'banana';
  ice[8][4] = 1;
  fruits[8][4] = 'blueberry';
  fruits[8][2] = null;
  ice[7][2] = 1;
  fruits[7][2] = 'grape';
  fruits[7][1] = 'apple';
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[9][3], 'apple');
  assert.equal(fallen[8][2], 'kiwi');
  assert.equal(fallen[8][3], 'banana');
  assert.equal(fallen[7][1], 'kiwi');
});

test('upper-left preference leaves the upper-right fruit for the hole that still needs it', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[8][2] = null;
  fruits[8][4] = null;
  ice[7][2] = 1;
  fruits[7][2] = 'banana';
  ice[7][4] = 1;
  fruits[7][4] = 'blueberry';
  ice[7][5] = 1;
  fruits[7][5] = 'grape';
  fruits[7][1] = 'apple';
  fruits[7][3] = 'grape';
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[8][2], 'apple');
  assert.equal(fallen[8][4], 'grape');
  assert.equal(fallen[7][2], 'banana');
  assert.equal(fallen[7][4], 'blueberry');
});

test('a shared fruit can leave a sealed hole until refill', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[8][1] = null;
  fruits[8][3] = null;
  for (const x of [0, 1, 3, 4]) {
    ice[7][x] = 1;
    fruits[7][x] = 'banana';
  }
  for (const x of [1, 2, 3]) {
    ice[6][x] = 1;
    fruits[6][x] = 'grape';
  }
  fruits[7][2] = 'apple';
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[8][1], 'apple');
  assert.equal(fallen[8][3], null);
  assert.equal(fallen[7][2], null);
  assert.equal(fallen[6][2], 'grape');

  const settled = settleBoard(mask, fruits, () => 0, ice);
  assert.equal(settled.every((row) => row.every(Boolean)), true);
  assert.equal(settled[6][2], 'grape');
  assert.equal(settled[7][0], 'banana');
});

test('fruit under ice stays put when the cells below it are cleared', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'kiwi'));
  const ice = mask.map((row) => row.map(() => 0));
  ice[5][4] = 1;
  fruits[5][4] = 'banana';
  fruits[6][4] = null;
  fruits[7][4] = null;
  fruits[8][4] = null;
  fruits[9][4] = null;
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[5][4], 'banana');
  const settled = settleBoard(mask, fruits, () => 0, ice);
  assert.equal(settled[5][4], 'banana');
  assert.equal(settled.every((row) => row.every(Boolean)), true);
});

test('top refill does not spawn into an occupied or iced cell', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'banana'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[0][0] = null;
  fruits[3][3] = 'grape';
  ice[3][3] = 1;
  const filled = planRefill(mask, fruits, () => 0, ice).fruits;
  assert.equal(filled[0][0], 'apple');
  assert.equal(filled[0][1], 'banana');
  assert.equal(filled[3][3], 'grape');
  assert.equal(filled.every((row) => row.every(Boolean)), true);
});

test('a cover scores unfrozen fruit and leaves the frozen fruit', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => 'banana'));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[0][0] = 'apple';
  fruits[0][2] = 'apple';
  fruits[2][0] = 'apple';
  ice[1][1] = 1;
  const selection = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 2 },
  ];
  const result = evaluateSelection(mask, fruits, selection, ice);
  assert.equal(result.ok, true);
  assert.equal(result.eliminated.some((cell) => cell.x === 1 && cell.y === 1), false);
  assert.equal(result.eliminated.length, 5);
  assert.equal(result.score, clearScore(selection, 5));
  const cracked = applyIceHits(ice, result.frozenHits);
  assert.equal(cracked[1][1], 2);
  assert.equal(fruits[1][1], 'banana');
});
