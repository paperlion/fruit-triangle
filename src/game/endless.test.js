import test from 'node:test';
import assert from 'node:assert/strict';
import { EndlessModeConfig, kindsForLevel, levelForClears, refundForClear } from './EndlessModeConfig.js';
import { evaluateSelection } from './board.js';
import {
  applyBombUse,
  applyMedkit,
  applyPistolUse,
  applyTriangleClear,
  createEndlessSession,
  resolveNoMoves,
  settleMoves,
} from './endless.js';
import { emptyItems, rollItemDrop, spendItem } from './items.js';
import { findAllValidTriangles, findBestTriangle, getTriangleCache, hasValidTriangle } from './triangleSearch.js';
import { fullMask } from './levels.js';

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('refunds follow the cleared-count bands and do not clamp a medkit surplus', () => {
  assert.equal(refundForClear(3), 0);
  assert.equal(refundForClear(14), 0);
  assert.equal(refundForClear(15), 1);
  assert.equal(refundForClear(25), 2);
  assert.equal(refundForClear(40), 3);
  assert.equal(settleMoves(30, 3), 30);
  assert.equal(settleMoves(1, 1), 1);
  assert.equal(settleMoves(1, 0), 0);
  assert.equal(settleMoves(35, 2), 36);
});

test('difficulty table uses triangle clears rather than score', () => {
  assert.equal(levelForClears(0).kinds, 4);
  assert.equal(levelForClears(19).iceTarget, 0);
  assert.equal(levelForClears(20).level, 2);
  assert.equal(levelForClears(140).iceTarget, 15);
  assert.deepEqual(kindsForLevel(1), ['apple', 'banana', 'kiwi', 'blueberry']);
  assert.equal(kindsForLevel(8).length, 6);
  assert.deepEqual(kindsForLevel(8), ['apple', 'banana', 'kiwi', 'blueberry', 'grape', 'orange']);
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

test('drops are kept above the old caps and pity resets after an item', () => {
  const miss = rollItemDrop(emptyItems(), 4, () => 0.99, 0);
  assert.equal(miss.dropped, null);
  assert.equal(miss.pity, 1);

  const stacked = rollItemDrop({ magnifier: 5, bomb: 0, pistol: 0, medkit: 0 }, 40, () => 0.01, 0);
  assert.equal(stacked.dropped, 'magnifier');
  assert.equal(stacked.items.magnifier, 6);

  const pity = rollItemDrop({ magnifier: 8, bomb: 4, pistol: 2, medkit: 1 }, 4, () => 0.99, EndlessModeConfig.pityClears);
  assert.equal(pity.dropped, 'medkit');
  assert.equal(pity.pity, 0);
});

test('bomb destroys ice and fruit, spends no move, and a second use cannot spend again', () => {
  const mask = fullMask();
  const fruits = mask.map(() => mask[0].map(() => 'kiwi'));
  const ice = mask.map(() => mask[0].map(() => 0));
  ice[4][4] = 1;
  const session = {
    ...createEndlessSession(seeded(3)),
    mask,
    fruits,
    ice,
    moves: 4,
    items: { magnifier: 0, bomb: 1, pistol: 0, medkit: 0 },
  };
  const blasted = applyBombUse(session, { x: 4, y: 4 }, seeded(4));
  assert.equal(blasted.ok, true);
  assert.equal(blasted.blasted.ice[4][4], 0);
  assert.equal(blasted.blasted.fruits[4][4], null);
  assert.equal(blasted.blasted.score, 90);
  assert.equal(blasted.session.items.bomb, 0);
  assert.equal(blasted.session.moves, 4);
  assert.equal(blasted.session.score, session.score + 90);

  const again = applyBombUse(blasted.session, { x: 4, y: 4 }, seeded(5));
  assert.equal(again.ok, false);
  assert.equal(again.session.score, blasted.session.score);
  assert.equal(again.session.items.bomb, 0);
  assert.equal(again.session.moves, blasted.session.moves);
});

test('pistol clears one kind including ice and spends no move', () => {
  const mask = fullMask();
  const fruits = mask.map((row, y) => row.map((_, x) => (x < 5 ? 'apple' : 'banana')));
  const ice = mask.map(() => mask[0].map(() => 0));
  ice[2][1] = 1;
  const session = {
    ...createEndlessSession(seeded(8)),
    mask,
    fruits,
    ice,
    moves: 6,
    items: { magnifier: 0, bomb: 0, pistol: 1, medkit: 0 },
  };
  const shot = applyPistolUse(session, { x: 1, y: 2 }, seeded(9));
  assert.equal(shot.ok, true);
  assert.equal(shot.shot.score, 500);
  assert.equal(shot.session.moves, 6);
  assert.equal(shot.session.items.pistol, 0);
  assert.equal(shot.shot.fruits.every((row) => row.every((fruit) => fruit !== 'apple')), true);
  assert.equal(shot.shot.fruits[2][6], 'banana');
  assert.equal(shot.shot.ice[2][1], 0);

  const empty = applyPistolUse({ ...session, items: { ...session.items, pistol: 0 } }, { x: 1, y: 2 }, seeded(9));
  assert.equal(empty.ok, false);

  const again = applyPistolUse(shot.session, { x: 1, y: 2 }, seeded(10));
  assert.equal(again.ok, false);
  assert.equal(again.session.score, shot.session.score);
  assert.equal(again.session.items.pistol, 0);
  assert.equal(again.session.moves, shot.session.moves);
  assert.equal(shot.session.triangleClears, session.triangleClears);
});

test('zero pistol or bomb count cannot be used, and a count over 100 can', () => {
  const session = createEndlessSession(seeded(15));
  session.items = { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 };
  assert.equal(applyBombUse(session, { x: 0, y: 0 }, seeded(1)).ok, false);
  assert.equal(applyPistolUse(session, { x: 0, y: 0 }, seeded(1)).ok, false);
  assert.equal(spendItem(session.items, 'medkit').spent, false);

  session.items = { magnifier: 0, bomb: 101, pistol: 0, medkit: 0 };
  const used = applyBombUse(session, { x: 5, y: 5 }, seeded(2));
  assert.equal(used.ok, true);
  assert.equal(used.session.items.bomb, 100);
});

test('medkit adds 10 moves, refreshes fruit, keeps ice, and leaves a legal triangle', () => {
  const session = createEndlessSession(seeded(11));
  session.ice[2][2] = 1;
  session.moves = 30;
  session.items = { magnifier: 3, bomb: 1, pistol: 1, medkit: 1 };
  const iceBefore = session.ice.map((row) => row.slice());
  const level = session.level;
  const score = session.score;
  const used = applyMedkit(session, seeded(12));
  assert.equal(used.ok, true);
  assert.equal(used.session.moves, 40);
  assert.equal(used.gain, 10);
  assert.equal(used.session.juice, 0);
  assert.equal(used.session.pendingJuiceRewards, 0);
  assert.equal(used.session.items.medkit, 0);
  assert.equal(used.session.level, level);
  assert.equal(used.session.score, score);
  assert.deepEqual(used.session.ice, iceBefore);
  assert.equal(used.session.items.magnifier, 3);
  assert.equal(hasValidTriangle(used.session.mask, used.session.fruits, used.session.ice), true);
  const allowed = new Set(kindsForLevel(level));
  assert.equal(used.session.fruits.every((row) => row.every((fruit) => allowed.has(fruit))), true);
  assert.equal(settleMoves(used.session.moves, 1), 40);
  assert.equal(used.session.triangleClears, session.triangleClears);

  const again = applyMedkit(used.session, seeded(13));
  assert.equal(again.ok, false);
  assert.equal(again.session.moves, used.session.moves);
  assert.equal(again.session.items.medkit, 0);
  assert.equal(again.session.score, used.session.score);
});

test('moves at zero auto-release a medkit and otherwise end the game', () => {
  const session = createEndlessSession(seeded(21));
  session.moves = 0;
  session.score = 800;
  session.ice[1][1] = 1;
  session.items = { magnifier: 0, bomb: 1, pistol: 1, medkit: 1 };
  const iceBefore = session.ice.map((row) => row.slice());
  const released = resolveNoMoves(session, seeded(22));
  assert.equal(released.medkitReleased, true);
  assert.equal(released.session.gameOver, false);
  assert.equal(released.session.movesExhausted, false);
  assert.equal(released.session.moves, 10);
  assert.equal(released.session.items.medkit, 0);
  assert.equal(released.session.score, 800);
  assert.deepEqual(released.session.ice, iceBefore);
  assert.equal(applyBombUse(released.session, { x: 0, y: 0 }, seeded(23)).ok, true);
  assert.equal(applyBombUse(released.session, { x: 0, y: 0 }, seeded(23)).session.moves, 10);

  const noKit = resolveNoMoves({ ...session, items: { ...session.items, medkit: 0 } }, seeded(22));
  assert.equal(noKit.medkitReleased, false);
  assert.equal(noKit.session.gameOver, true);
  assert.equal(noKit.session.endReason, 'moves');
});

test('a successful triangle clear spends a move, can refund, and may end at zero', () => {
  const session = createEndlessSession(seeded(21));
  const best = findBestTriangle(session.mask, session.fruits, session.ice);
  session.moves = 1;
  session.items = { ...session.items, medkit: 0 };
  const cleared = applyTriangleClear(session, best.vertices, seeded(22));
  assert.equal(cleared.ok, true);
  if (cleared.refund > 0) assert.equal(cleared.session.moves > 0 || cleared.session.gameOver, true);
  else assert.equal(cleared.session.gameOver, true);
});
