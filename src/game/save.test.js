import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTrophyAwards, pendingTrophies } from './trophies.js';
import { juiceFromClear, pourJuice, formatGrouped } from './juice.js';
import {
  awardSessionTrophies,
  loadRecords,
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

test('juice fill grows with cleared fruit and replaces a full cup', () => {
  assert.equal(juiceFromClear(0), 0);
  assert.ok(juiceFromClear(8) > juiceFromClear(3));
  assert.ok(juiceFromClear(20) > juiceFromClear(8));
  assert.ok(juiceFromClear(8) < 100);
  const poured = pourJuice(40, juiceFromClear(3));
  assert.equal(poured.replaced, false);
  const full = pourJuice(90, 40);
  assert.equal(full.replaced, true);
  assert.equal(full.fill, 30);
  assert.equal(formatGrouped(1000000), '1,000,000');
});
