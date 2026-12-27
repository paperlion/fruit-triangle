import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsoscelesRightTriangle, isStrictlyInside } from './triangle.js';
import {
  applyGravity,
  evaluateSelection,
  fruitsInsideTriangle,
  maskFromRows,
  refillBoard,
} from './board.js';

test('axis-aligned isosceles right triangle is valid in every orientation', () => {
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 3 }), true);
  assert.equal(isIsoscelesRightTriangle({ x: 3, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 3 }), true);
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 3 }, { x: 0, y: 0 }, { x: 3, y: 3 }), true);
  assert.equal(isIsoscelesRightTriangle({ x: 3, y: 3 }, { x: 0, y: 3 }, { x: 3, y: 0 }), true);
});

test('diagonal legs still form an isosceles right triangle', () => {
  assert.equal(isIsoscelesRightTriangle({ x: 2, y: 0 }, { x: 0, y: 2 }, { x: 4, y: 2 }), true);
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 2, y: -2 }), true);
});

test('rejects non-isosceles, non-right, and collinear triples', () => {
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 2 }), false);
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 2 }), false);
  assert.equal(isIsoscelesRightTriangle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }), false);
});

test('only strictly interior cell centers are eliminated', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 3, y: 0 };
  const c = { x: 0, y: 3 };
  assert.equal(isStrictlyInside({ x: 1, y: 1 }, a, b, c), true);
  assert.equal(isStrictlyInside({ x: 1, y: 0 }, a, b, c), false);
  assert.equal(isStrictlyInside({ x: 1, y: 2 }, a, b, c), false);
  assert.equal(isStrictlyInside(a, a, b, c), false);
});

test('valid clear scores 10 per interior fruit and keeps vertices', () => {
  const mask = maskFromRows(['####', '####', '####', '####']);
  const fruits = [
    ['apple', 'orange', 'lemon', 'grape'],
    ['peach', 'kiwi', 'apple', 'orange'],
    ['lemon', 'grape', 'peach', 'kiwi'],
    ['apple', 'orange', 'lemon', 'grape'],
  ];
  const result = evaluateSelection(mask, fruits, [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 0, y: 3 },
  ]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.eliminated, [{ x: 1, y: 1 }]);
  assert.equal(result.score, 10);
});

test('invalid selection is rejected', () => {
  const mask = maskFromRows(['###', '###', '###']);
  const fruits = [
    ['apple', 'apple', 'apple'],
    ['apple', 'apple', 'apple'],
    ['apple', 'apple', 'apple'],
  ];
  const result = evaluateSelection(mask, fruits, [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
  ]);
  assert.equal(result.ok, false);
});

test('gravity and refill stay inside the board shape', () => {
  const mask = maskFromRows(['#.#', '#.#', '###']);
  const fruits = [
    ['apple', null, 'lemon'],
    [null, null, null],
    [null, 'grape', 'peach'],
  ];
  const fallen = applyGravity(mask, fruits);
  assert.equal(fallen[0][0], null);
  assert.equal(fallen[1][0], null);
  assert.equal(fallen[2][0], 'apple');
  assert.equal(fallen[2][1], 'grape');
  const filled = refillBoard(mask, fallen, () => 0);
  assert.equal(filled[0][1], null);
  assert.equal(filled[1][1], null);
  assert.equal(filled[0][0], 'apple');
  assert.equal(filled[1][0], 'apple');
  assert.equal(filled[0][2], 'apple');
});

test('hole cells are never treated as interior fruit', () => {
  const mask = maskFromRows(['####', '#.##', '####', '####']);
  const fruits = mask.map((row) => row.map((cell) => (cell ? 'apple' : null)));
  const inside = fruitsInsideTriangle(
    mask,
    fruits,
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 0, y: 3 }
  );
  assert.equal(inside.some((cell) => cell.x === 1 && cell.y === 1), false);
});
