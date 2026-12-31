import test from 'node:test';
import assert from 'node:assert/strict';
import { EndlessModeConfig } from './EndlessModeConfig.js';
import {
  addClearedJuice,
  claimJuiceReward,
  juiceFillRatio,
  juiceFromClear,
  pourJuice,
  rollJuiceReward,
} from './juice.js';
import { applyBombUse, applyMedkit, applyPistolUse, applyTriangleClear, createEndlessSession, resolveNoMoves, spendMagnifier } from './endless.js';
import { findAllValidTriangles, hasValidTriangle } from './triangleSearch.js';

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('each cleared fruit adds one juice and a cup holds 200', () => {
  assert.equal(EndlessModeConfig.juiceCapacity, 200);
  assert.equal(EndlessModeConfig.juicePerFruit, 1);
  assert.equal(juiceFromClear(0), 0);
  assert.equal(juiceFromClear(7), 7);
  assert.equal(juiceFromClear(40), 40);
  const partial = pourJuice(120, 30);
  assert.equal(partial.fill, 150);
  assert.equal(partial.cups, 0);
  assert.equal(juiceFillRatio(50), 0.25);
  assert.equal(juiceFillRatio(100), 0.5);
  assert.equal(juiceFillRatio(200), 1);
  const exact = pourJuice(190, 10);
  assert.equal(exact.cups, 1);
  assert.equal(exact.fill, 0);
  const overflow = pourJuice(180, 50);
  assert.equal(overflow.cups, 1);
  assert.equal(overflow.fill, 30);
  const many = pourJuice(100, 400);
  assert.equal(many.cups, 2);
  assert.equal(many.fill, 100);
});

test('juice rewards drop half the time and keep the item weights among drops', () => {
  assert.equal(EndlessModeConfig.juiceItemChance, 0.5);
  assert.equal(EndlessModeConfig.juiceDrinkScore, 5000);
  assert.deepEqual(EndlessModeConfig.juiceRewardWeights, {
    magnifier: 0.50,
    bomb: 0.25,
    pistol: 0.20,
    medkit: 0.05,
  });
  const rolls = (values) => {
    let index = 0;
    return () => values[index++];
  };
  assert.equal(rollJuiceReward(rolls([0.10, 0.10])), 'magnifier');
  assert.equal(rollJuiceReward(rolls([0.10, 0.60])), 'bomb');
  assert.equal(rollJuiceReward(rolls([0.10, 0.80])), 'pistol');
  assert.equal(rollJuiceReward(rolls([0.10, 0.97])), 'medkit');
  assert.equal(rollJuiceReward(rolls([0.50, 0.10])), null);
  assert.equal(rollJuiceReward(rolls([0.90, 0.10])), null);

  const session = {
    items: { magnifier: 1, bomb: 0, pistol: 0, medkit: 0 },
    juice: 40,
    score: 120,
    pendingJuiceRewards: 2,
    stats: { juiceRewards: 0, itemsGained: { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 } },
  };
  const first = claimJuiceReward(session, rolls([0.1, 0.1]));
  assert.equal(first.claimed, true);
  assert.equal(first.item, 'magnifier');
  assert.equal(first.session.items.magnifier, 2);
  assert.equal(first.session.score, 5120);
  assert.equal(first.session.pendingJuiceRewards, 1);
  const second = claimJuiceReward(first.session, rolls([0.9, 0.1]));
  assert.equal(second.claimed, true);
  assert.equal(second.item, null);
  assert.equal(second.session.items.magnifier, 2);
  assert.equal(second.session.score, 10120);
  assert.equal(second.session.pendingJuiceRewards, 0);
  const again = claimJuiceReward(second.session, rolls([0.1, 0.1]));
  assert.equal(again.claimed, false);
  assert.equal(again.session.items.magnifier, 2);
  assert.equal(again.session.score, 10120);
});

test('triangle clears add juice, while magnifier and medkit do not', () => {
  const session = createEndlessSession(seeded(4));
  const triangles = findAllValidTriangles(session.mask, session.fruits, session.ice);
  const cleared = applyTriangleClear(session, triangles[0].vertices, seeded(5));
  assert.equal(cleared.ok, true);
  assert.equal(cleared.session.juice, juiceFromClear(cleared.result.eliminated.length));
  assert.equal(cleared.session.pendingJuiceRewards, 0);

  const hinted = spendMagnifier(cleared.session);
  assert.equal(hinted.juice, cleared.session.juice);

  hinted.items = { ...hinted.items, medkit: 1 };
  const healed = applyMedkit(hinted, seeded(6));
  assert.equal(healed.ok, true);
  assert.equal(healed.session.juice, cleared.session.juice);
  assert.equal(healed.session.pendingJuiceRewards, cleared.session.pendingJuiceRewards);
  assert.equal(healed.gain, 10);
});

test('overflow queues one reward per finished cup and keeps leftover juice', () => {
  const session = addClearedJuice({ juice: 190, pendingJuiceRewards: 0 }, 25);
  assert.equal(session.pendingJuiceRewards, 1);
  assert.equal(session.juice, 15);
  const stacked = addClearedJuice({ juice: 10, pendingJuiceRewards: 1 }, 400);
  assert.equal(stacked.pendingJuiceRewards, 3);
  assert.equal(stacked.juice, 10);
});

test('bomb and pistol clears add one juice per cleared fruit', () => {
  const session = createEndlessSession(seeded(8));
  session.items = { magnifier: 3, bomb: 1, pistol: 1, medkit: 0 };
  session.juice = 4;
  const blasted = applyBombUse(session, { x: 4, y: 4 }, seeded(9));
  assert.equal(blasted.ok, true);
  assert.equal(blasted.session.juice, 4 + blasted.blasted.eliminated.length);

  const shotSession = createEndlessSession(seeded(10));
  shotSession.items = { magnifier: 3, bomb: 0, pistol: 1, medkit: 0 };
  shotSession.juice = 7;
  const shot = applyPistolUse(shotSession, { x: 0, y: 0 }, seeded(11));
  assert.equal(shot.ok, true);
  assert.equal(shot.session.juice, 7 + shot.shot.eliminated.length);
});

test('auto shuffle does not add juice', () => {
  const session = createEndlessSession(seeded(14));
  session.items = { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 };
  session.moves = 12;
  session.juice = 40;
  session.pendingJuiceRewards = 0;
  session.ice = session.ice.map((row) => row.map(() => 1));
  for (let y = 0; y < 3; y += 1) {
    for (let x = 0; x < 3; x += 1) session.ice[y][x] = 0;
  }
  const kinds = ['apple', 'banana', 'kiwi', 'blueberry'];
  for (let guard = 0; guard < 40; guard += 1) {
    const triangles = findAllValidTriangles(session.mask, session.fruits, session.ice);
    if (triangles.length === 0) break;
    const point = triangles[0].vertices[0];
    const current = session.fruits[point.y][point.x];
    session.fruits[point.y][point.x] = kinds[(kinds.indexOf(current) + 1) % kinds.length];
  }
  assert.equal(hasValidTriangle(session.mask, session.fruits, session.ice), false);
  const resolved = resolveNoMoves(session, seeded(15));
  assert.equal(resolved.autoShuffled, true);
  assert.equal(resolved.session.juice, 40);
  assert.equal(resolved.session.pendingJuiceRewards, 0);
});
