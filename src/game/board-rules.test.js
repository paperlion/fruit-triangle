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

test('shuffle keeps a frozen fruit in place and can restore a clearable triangle', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => null));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[4][4] = 'grape';
  ice[4][4] = 1;
  fruits[0][0] = 'apple';
  fruits[0][1] = 'apple';
  fruits[1][0] = 'apple';
  assert.equal(hasScoringMove(mask, fruits, ice), true);

  fruits[1][0] = null;
  fruits[8][8] = 'apple';
  assert.equal(hasScoringMove(mask, fruits, ice), false);

  const shuffled = shuffleFruits(mask, fruits, () => 0.4, ice);
  assert.equal(shuffled[4][4], 'grape');
  const kept = shuffled.flat().filter(Boolean).sort();
  assert.deepEqual(kept, ['apple', 'apple', 'apple', 'grape']);

  let seed = 17;
  const rng = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const ensured = ensureClearableBoard(mask, fruits, rng, 80, ice);
  assert.equal(hasScoringMove(mask, ensured.fruits, ice), true);
  assert.equal(ensured.fruits[4][4], 'grape');
});

test('a frozen fruit blocks falling fruit in its column', () => {
  const mask = fullMask();
  const fruits = mask.map((row) => row.map(() => null));
  const ice = mask.map((row) => row.map(() => 0));
  fruits[2][0] = 'apple';
  fruits[6][0] = 'banana';
  ice[6][0] = 1;
  const fallen = planGravity(mask, fruits, ice).fruits;
  assert.equal(fallen[6][0], 'banana');
  assert.equal(fallen[5][0], 'apple');
  assert.equal(fallen[2][0], null);
});
