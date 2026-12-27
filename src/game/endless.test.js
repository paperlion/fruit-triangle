import test from 'node:test';
import assert from 'node:assert/strict';
import { EndlessModeConfig, kindsForLevel, levelForClears, refundForClear } from './EndlessModeConfig.js';
import { evaluateSelection } from './board.js';
import {
  applyBombUse,
  applyShuffleItem,
  applyTriangleClear,
  createEndlessSession,
  settleMoves,
} from './endless.js';
import { emptyItems, rollItemDrop } from './items.js';
import { findAllValidTriangles, findBestTriangle, getTriangleCache, hasValidTriangle } from './triangleSearch.js';
import { fullMask } from './levels.js';

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('refunds follow the cleared-count bands and moves stay capped', () => {
  assert.equal(refundForClear(3), 0);
  assert.equal(refundForClear(14), 0);
  assert.equal(refundForClear(15), 1);
  assert.equal(refundForClear(25), 2);
  assert.equal(refundForClear(40), 3);
  assert.equal(settleMoves(30, 3), 30);
  assert.equal(settleMoves(1, 1), 1);
  assert.equal(settleMoves(1, 0), 0);
});

test('difficulty table uses triangle clears rather than score', () => {
  assert.equal(levelForClears(0).kinds, 4);
  assert.equal(levelForClears(19).iceTarget, 0);
  assert.equal(levelForClears(20).level, 2);
  assert.equal(levelForClears(140).iceTarget, 15);
  assert.deepEqual(kindsForLevel(1), ['apple', 'banana', 'kiwi', 'blueberry']);
  assert.equal(kindsForLevel(8).length, 7);
});

test('cached search matches the player clear rule and finds a best score', () => {
  const cache = getTriangleCache(10);
  assert.equal(cache.length > 100, true);
  const session = createEndlessSession(seeded(7));
  assert.equal(hasValidTriangle(session.mask, session.fruits, session.ice), true);
  const all = findAllValidTriangles(session.mask, session.fruits, session.ice);
  const best = findBestTriangle(session.mask, session.fruits, session.ice);
  assert.equal(all.length > 0, true);
  assert.equal(best.score, Math.max(...all.map((row) => row.score)));
  const played = evaluateSelection(session.mask, session.fruits, best.vertices, session.ice);
  assert.equal(played.ok, true);
  assert.equal(played.score, best.score);
});

test('a capped drop is void and pity grants an item that is not capped', () => {
  const miss = rollItemDrop(emptyItems(), 4, () => 0.99, 0);
  assert.equal(miss.dropped, null);
  assert.equal(miss.pity, 1);

  const capped = rollItemDrop({ magnifier: 5, bomb: 0, shuffle: 0 }, 40, () => 0.01, 0);
  assert.equal(capped.dropped, null);

  const pity = rollItemDrop({ magnifier: 5, bomb: 3, shuffle: 0 }, 4, () => 0, EndlessModeConfig.pityClears);
  assert.equal(pity.dropped, 'shuffle');
  assert.equal(pity.pity, 0);

  const blocked = rollItemDrop({ magnifier: 5, bomb: 3, shuffle: 2 }, 4, () => 0, EndlessModeConfig.pityClears);
  assert.equal(blocked.dropped, null);
  assert.equal(blocked.pity, EndlessModeConfig.pityClears);
});

test('bomb hits ice without destroying it and scores 10 per cleared fruit', () => {
  const mask = fullMask();
  const fruits = mask.map(() => mask[0].map(() => 'kiwi'));
  const ice = mask.map(() => mask[0].map(() => 0));
  ice[4][4] = 1;
  const session = {
    ...createEndlessSession(seeded(3)),
    mask,
    fruits,
    ice,
    items: { magnifier: 0, bomb: 1, shuffle: 0 },
  };
  const blasted = applyBombUse(session, { x: 4, y: 4 }, seeded(4));
  assert.equal(blasted.ok, true);
  assert.equal(blasted.blasted.ice[4][4], 2);
  assert.equal(blasted.blasted.fruits[4][4], 'kiwi');
  assert.equal(blasted.blasted.score, 80);
});

test('shuffle keeps iced fruit and spends a move only after a legal board exists', () => {
  const session = createEndlessSession(seeded(11));
  session.ice[2][2] = 1;
  const frozen = session.fruits[2][2];
  const beforeMoves = session.moves;
  const shuffled = applyShuffleItem(session, seeded(12));
  assert.equal(shuffled.ok, true);
  assert.equal(shuffled.session.fruits[2][2], frozen);
  assert.equal(shuffled.session.ice[2][2], 1);
  assert.equal(shuffled.session.moves, beforeMoves - 1);
  assert.equal(hasValidTriangle(shuffled.session.mask, shuffled.session.fruits, shuffled.session.ice), true);
});

test('a successful triangle clear spends a move, can refund, and may end at zero', () => {
  const session = createEndlessSession(seeded(21));
  const best = findBestTriangle(session.mask, session.fruits, session.ice);
  session.moves = 1;
  const cleared = applyTriangleClear(session, best.vertices, seeded(22));
  assert.equal(cleared.ok, true);
  if (cleared.refund > 0) assert.equal(cleared.session.moves > 0 || cleared.session.gameOver, true);
  else assert.equal(cleared.session.gameOver, true);
});
