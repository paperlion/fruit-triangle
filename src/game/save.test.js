import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTrophyAwards, pendingTrophies } from './trophies.js';
import { juiceFromClear, pourJuice, formatGrouped } from './juice.js';
import {
  awardSessionTrophies,
  loadRecords,
  loadSave,
  sessionFromSave,
  writeRecords,
  writeSave,
} from './save.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
}

function sampleSession(score, awardedTrophies = []) {
  const size = 10;
  return {
    mode: 'endless',
    score,
    level: 2,
    moves: 12,
    triangleClears: 4,
    mask: Array.from({ length: size }, () => Array(size).fill(true)),
    fruits: Array.from({ length: size }, () => Array(size).fill('apple')),
    ice: Array.from({ length: size }, () => Array(size).fill(0)),
    items: { magnifier: 1, bomb: 0, pistol: 2, medkit: 0 },
    kinds: ['apple', 'banana', 'kiwi', 'blueberry'],
    awardedTrophies,
    juice: 140,
    pendingJuiceRewards: 1,
    gameOver: false,
  };
}

test('trophy tiers unlock from one game score and stack', () => {
  assert.deepEqual(pendingTrophies(99999, []).map((tier) => tier.id), []);
  assert.deepEqual(pendingTrophies(100000, []).map((tier) => tier.id), ['bronze']);
  assert.deepEqual(pendingTrophies(10000000, []).map((tier) => tier.id), ['bronze', 'silver', 'gold']);
  const first = applyTrophyAwards({ trophies: { bronze: 1, silver: 0, gold: 0 } }, sampleSession(1000000));
  assert.deepEqual(first.gained.map((tier) => tier.id), ['bronze', 'silver']);
  assert.equal(first.records.trophies.bronze, 2);
  assert.equal(first.records.trophies.silver, 1);
  const again = applyTrophyAwards(first.records, { score: 1000000, awardedTrophies: first.awardedTrophies });
  assert.equal(again.gained.length, 0);
  assert.equal(again.records.trophies.bronze, 2);
});

test('reload and re-entry do not award the same game trophies twice', () => {
  globalThis.localStorage = memoryStorage();
  const session = sampleSession(100000);
  const first = awardSessionTrophies(session);
  assert.deepEqual(first.gained.map((tier) => tier.id), ['bronze']);
  assert.equal(loadRecords().trophies.bronze, 1);
  writeSave({ ...session, awardedTrophies: first.awardedTrophies });
  const restored = sessionFromSave(JSON.parse(localStorage.getItem('fruit-triangle-save-v5')));
  const second = awardSessionTrophies(restored);
  assert.equal(second.gained.length, 0);
  assert.equal(loadRecords().trophies.bronze, 1);
  writeRecords(restored);
  assert.equal(loadRecords().trophies.bronze, 1);
  assert.equal(loadRecords().bestScore, 100000);
});

test('juice fill grows with cleared fruit and carries overflow to the next cup', () => {
  assert.equal(juiceFromClear(0), 0);
  assert.equal(juiceFromClear(8), 8);
  assert.ok(juiceFromClear(20) > juiceFromClear(8));
  const poured = pourJuice(40, juiceFromClear(3));
  assert.equal(poured.replaced, false);
  assert.equal(poured.fill, 43);
  const full = pourJuice(190, 40);
  assert.equal(full.replaced, true);
  assert.equal(full.cups, 1);
  assert.equal(full.fill, 30);
  assert.equal(formatGrouped(1000000), '1,000,000');
});

test('a save with no moves releases a medkit or ends the run', () => {
  globalThis.localStorage = memoryStorage();
  const rescued = { ...sampleSession(900), moves: 0, items: { magnifier: 1, bomb: 0, pistol: 0, medkit: 1 } };
  writeSave(rescued);
  const restored = sessionFromSave(loadSave());
  assert.equal(restored.gameOver, false);
  assert.equal(restored.moves, 10);
  assert.equal(restored.items.medkit, 0);
  assert.equal(restored.score, 900);

  const ended = sessionFromSave({ ...rescued, items: { ...rescued.items, medkit: 0 } });
  assert.equal(ended.gameOver, true);
  assert.equal(ended.endReason, 'moves');
});

test('continue keeps juice and does not re-grant a claimed cup reward', () => {
  globalThis.localStorage = memoryStorage();
  const session = sampleSession(1200);
  writeSave(session);
  const restored = sessionFromSave(JSON.parse(localStorage.getItem('fruit-triangle-save-v5')));
  assert.equal(restored.juice, 140);
  assert.equal(restored.pendingJuiceRewards, 1);
  const claimed = {
    ...restored,
    items: { ...restored.items, bomb: restored.items.bomb + 1 },
    pendingJuiceRewards: 0,
  };
  writeSave(claimed);
  const again = sessionFromSave(JSON.parse(localStorage.getItem('fruit-triangle-save-v5')));
  assert.equal(again.juice, 140);
  assert.equal(again.pendingJuiceRewards, 0);
  assert.equal(again.items.bomb, claimed.items.bomb);
});

test('older saves above the cup capacity keep overflow and queue full cups', () => {
  globalThis.localStorage = memoryStorage();
  const legacy = { ...sampleSession(1200), juice: 650, pendingJuiceRewards: 1 };
  localStorage.setItem('fruit-triangle-save-v5', JSON.stringify(legacy));
  const restored = sessionFromSave(loadSave());
  assert.equal(restored.juice, 50);
  assert.equal(restored.pendingJuiceRewards, 4);
  assert.deepEqual(restored.items, legacy.items);

  writeSave(restored);
  const again = sessionFromSave(loadSave());
  assert.equal(again.juice, 50);
  assert.equal(again.pendingJuiceRewards, 4);

  const exact = sessionFromSave({ ...legacy, juice: 200, pendingJuiceRewards: 0 });
  assert.equal(exact.juice, 0);
  assert.equal(exact.pendingJuiceRewards, 1);
});

test('an older save that still says peach or coconut keeps a playable board', () => {
  globalThis.localStorage = memoryStorage();
  const legacy = sampleSession(800);
  legacy.level = 6;
  legacy.fruits = legacy.fruits.map((row) => row.slice());
  legacy.fruits[0][0] = 'peach';
  legacy.fruits[1][1] = 'coconut';
  legacy.kinds = ['apple', 'banana', 'kiwi', 'blueberry', 'grape', 'orange', 'peach'];
  localStorage.setItem('fruit-triangle-save-v5', JSON.stringify(legacy));
  const loaded = loadSave();
  assert.equal(loaded.fruits[0][0], 'orange');
  assert.equal(loaded.fruits[1][1], 'orange');
  assert.deepEqual(loaded.kinds, ['apple', 'banana', 'kiwi', 'blueberry', 'grape', 'orange']);
  const restored = sessionFromSave(loaded);
  assert.equal(restored.fruits[0][0], 'orange');
  assert.equal(restored.fruits.flat().includes('peach'), false);
  assert.equal(restored.fruits.flat().includes('coconut'), false);
  assert.equal(restored.kinds.includes('coconut'), false);
});
