import test from 'node:test';
import assert from 'node:assert/strict';
import { squareBoardSize } from './viewport.js';

test('board size stays square and uses the smaller available side', () => {
  assert.equal(squareBoardSize({ width: 377, height: 855, reserved: 360 }), 377);
  assert.equal(squareBoardSize({ width: 400, height: 500, reserved: 200 }), 300);
  assert.equal(squareBoardSize({ width: 280, height: 700, reserved: 360 }), 280);
});

test('board size never goes negative', () => {
  assert.equal(squareBoardSize({ width: 320, height: 200, reserved: 360 }), 0);
});
