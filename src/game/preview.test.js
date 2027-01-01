import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSelection } from './board.js';
import { applyBomb, applyPistol } from './items.js';
import { findBestTriangle } from './triangleSearch.js';
import {
  candidateThirdCells,
  previewBomb,
  previewLabel,
  previewMagnifier,
  previewPistol,
  previewTriangle,
} from './preview.js';
import { EndlessModeConfig } from './EndlessModeConfig.js';

function emptyIce() {
  return Array.from({ length: 10 }, () => Array(10).fill(0));
}

function fullMask() {
  return Array.from({ length: 10 }, () => Array(10).fill(true));
}

function appleBoard() {
  return Array.from({ length: 10 }, () => Array(10).fill('apple'));
}

test('triangle preview matches the real clear evaluation', () => {
  const mask = fullMask();
  const fruits = appleBoard();
  const ice = emptyIce();
  const selection = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }];
  const real = evaluateSelection(mask, fruits, selection, ice);
  const preview = previewTriangle(mask, fruits, ice, selection);
  assert.equal(preview.ok, true);
  assert.equal(preview.cleared, real.eliminated.length);
  assert.equal(preview.score, real.score);
  assert.equal(previewLabel(preview), `预览 ${real.eliminated.length} 颗 · +${real.score}`);
});

test('candidate third cells only complete legal same-kind triangles', () => {
  const mask = fullMask();
  const fruits = appleBoard();
  fruits[0][3] = 'banana';
  const ice = emptyIce();
  const cells = candidateThirdCells(mask, fruits, ice, [{ x: 0, y: 0 }, { x: 2, y: 0 }]);
  assert.equal(cells.some((cell) => cell.x === 0 && cell.y === 2), true);
  assert.equal(cells.some((cell) => cell.x === 3 && cell.y === 0), false);
});

test('bomb and pistol previews match the real item results', () => {
  const mask = fullMask();
  const fruits = appleBoard();
  fruits[1][1] = 'kiwi';
  const ice = emptyIce();
  ice[0][0] = 1;
  const bomb = previewBomb(mask, fruits, ice, { x: 1, y: 1 });
  const realBomb = applyBomb(mask, fruits, ice, { x: 1, y: 1 });
  assert.equal(bomb.cleared, realBomb.eliminated.length);
  assert.equal(bomb.score, realBomb.score);
  assert.equal(bomb.score, bomb.cleared * EndlessModeConfig.baseScore);
  const pistol = previewPistol(mask, fruits, ice, { x: 1, y: 1 });
  const realPistol = applyPistol(mask, fruits, ice, { x: 1, y: 1 });
  assert.equal(pistol.cleared, realPistol.eliminated.length);
  assert.equal(pistol.score, realPistol.score);
  assert.equal(pistol.kind, 'kiwi');
});

test('magnifier preview uses the real best triangle search', () => {
  const mask = fullMask();
  const fruits = appleBoard();
  const ice = emptyIce();
  const best = findBestTriangle(mask, fruits, ice);
  const preview = previewMagnifier(mask, fruits, ice);
  assert.equal(preview.ok, true);
  assert.equal(preview.score, best.score);
  assert.equal(preview.cleared, best.cleared);
});
