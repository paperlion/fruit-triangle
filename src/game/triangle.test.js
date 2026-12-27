import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crossProducts,
  isInsideOrOnBoundary,
  isIsoscelesRightTriangle,
} from './triangle.js';
import {
  applyGravity,
  evaluateSelection,
  fruitsClearedByTriangle,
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

test('cross products clear a point only when all three share a sign or are zero', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 3, y: 0 };
  const c = { x: 0, y: 3 };

  assert.deepEqual(crossProducts(a, b, c, { x: 1, y: 1 }), { d1: 3, d2: 3, d3: 3 });
  assert.equal(isInsideOrOnBoundary({ x: 1, y: 1 }, a, b, c), true);

  assert.deepEqual(crossProducts(a, b, c, { x: 1, y: 0 }), { d1: 0, d2: 6, d3: 3 });
  assert.equal(isInsideOrOnBoundary({ x: 1, y: 0 }, a, b, c), true);

  assert.deepEqual(crossProducts(a, b, c, a), { d1: 0, d2: 9, d3: 0 });
  assert.equal(isInsideOrOnBoundary(a, a, b, c), true);

  assert.deepEqual(crossProducts(a, b, c, { x: 3, y: 3 }), { d1: 9, d2: -9, d3: 9 });
  assert.equal(isInsideOrOnBoundary({ x: 3, y: 3 }, a, b, c), false);
});

test('valid clear counts every fruit whose grid point is inside or on the boundary', () => {
  const mask = maskFromRows(['####', '####', '####', '####']);
  const fruits = [
    ['apple', 'orange', 'lemon', 'apple'],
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
  const keys = new Set(result.eliminated.map((cell) => `${cell.x},${cell.y}`));
  assert.equal(keys.has('1,1'), true, 'interior grid point');
  assert.equal(keys.has('1,0'), true, 'point on the horizontal edge');
  assert.equal(keys.has('0,1'), true, 'point on the vertical edge');
  assert.equal(keys.has('2,1'), true, 'point on the diagonal edge');
  assert.equal(keys.has('0,0'), true, 'vertex');
  assert.equal(keys.has('3,0'), true, 'vertex');
  assert.equal(keys.has('0,3'), true, 'vertex');
  assert.equal(keys.has('3,3'), false, 'grid point outside the triangle stays');
  assert.equal(keys.has('3,1'), false, 'grid point outside the triangle stays');
  assert.equal(result.eliminated.length, 10);
  assert.equal(result.score, 10 * 10 * 3);
});

test('a grid point outside the triangle is not cleared just because a diagonal passes nearby', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 4, y: 0 };
  const c = { x: 0, y: 4 };
  assert.deepEqual(crossProducts(a, b, c, { x: 4, y: 1 }), { d1: 4, d2: -4, d3: 16 });
  assert.equal(isInsideOrOnBoundary({ x: 4, y: 1 }, a, b, c), false);
  assert.equal(isInsideOrOnBoundary({ x: 2, y: 2 }, a, b, c), true);

  const mask = maskFromRows(['#####', '#####', '#####', '#####', '#####']);
  const fruits = mask.map((row) => row.map((cell) => (cell ? 'apple' : null)));
  const cleared = fruitsClearedByTriangle(mask, fruits, a, b, c);
  const keys = new Set(cleared.map((cell) => `${cell.x},${cell.y}`));
  assert.equal(keys.has('2,2'), true);
  assert.equal(keys.has('4,1'), false);
  assert.equal(keys.has('3,2'), false);
  assert.equal(keys.has('4,4'), false);

  const result = evaluateSelection(mask, fruits, [a, b, c]);
  assert.equal(result.ok, true);
  assert.equal(result.score, result.eliminated.length * 10 * 4);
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

test('hole cells are never cleared', () => {
  const mask = maskFromRows(['####', '#.##', '####', '####']);
  const fruits = mask.map((row) => row.map((cell) => (cell ? 'apple' : null)));
  const cleared = fruitsClearedByTriangle(
    mask,
    fruits,
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 0, y: 3 }
  );
  assert.equal(cleared.some((cell) => cell.x === 1 && cell.y === 1), false);
  assert.equal(cleared.some((cell) => cell.x === 0 && cell.y === 0), true);
});
