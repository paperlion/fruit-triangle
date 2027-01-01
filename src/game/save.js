import { EndlessModeConfig, kindsForLevel } from './EndlessModeConfig.js';
import { FRUIT_TYPES } from './board.js';
import { cloneSession, emptyStats } from './endless.js';
import { normalizeItems } from './items.js';
import { autoReleaseMedkit, endGame } from './endless.js';
import { settleJuice } from './juice.js';
import {
  applyTrophyAwards,
  emptyTrophies,
  normalizeAwarded,
  normalizeTrophies,
} from './trophies.js';

const SAVE_KEY = 'fruit-triangle-save-v5';
const RECORD_KEY = 'fruit-triangle-records-v1';
const FRUIT_SET = new Set(FRUIT_TYPES);

export function migrateFruitName(name) {
  return name === 'peach' ? 'coconut' : name;
}

export function migrateFruitGrid(fruits) {
  if (!Array.isArray(fruits)) return fruits;
  return fruits.map((row) => (Array.isArray(row) ? row.map(migrateFruitName) : row));
}

export function migrateKinds(kinds) {
  if (!Array.isArray(kinds)) return kinds;
  return kinds.map(migrateFruitName);
}

function isFullBoard(mask, fruits, ice) {
  const size = EndlessModeConfig.boardSize;
  if (!Array.isArray(mask) || mask.length !== size) return false;
  if (!Array.isArray(fruits) || fruits.length !== size) return false;
  if (!Array.isArray(ice) || ice.length !== size) return false;
  return mask.every((row, y) => (
    Array.isArray(row)
    && row.length === size
    && Array.isArray(fruits[y])
    && fruits[y].length === size
    && Array.isArray(ice[y])
    && ice[y].length === size
    && row.every((cell, x) => (
      cell === true
      && FRUIT_SET.has(fruits[y][x])
      && (ice[y][x] === 0 || ice[y][x] === 1 || ice[y][x] === 2)
    ))
  ));
}

function emptyRecords() {
  return { bestScore: 0, highestLevel: 1, trophies: emptyTrophies() };
}

export function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return emptyRecords();
    const data = JSON.parse(raw);
    return {
      bestScore: Number(data.bestScore) || 0,
      highestLevel: Number(data.highestLevel) || 1,
      trophies: normalizeTrophies(data.trophies),
    };
  } catch {
    return emptyRecords();
  }
}

export function persistRecords(records) {
  const next = {
    bestScore: Number(records.bestScore) || 0,
    highestLevel: Number(records.highestLevel) || 1,
    trophies: normalizeTrophies(records.trophies),
  };
  localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  return next;
}

export function writeRecords(session) {
  const current = loadRecords();
  return persistRecords({
    bestScore: Math.max(current.bestScore, session.score || 0),
    highestLevel: Math.max(current.highestLevel, session.level || 1),
    trophies: current.trophies,
  });
}

export function awardSessionTrophies(session) {
  const current = loadRecords();
  const result = applyTrophyAwards(current, session);
  const records = persistRecords({
    bestScore: Math.max(current.bestScore, session?.score || 0),
    highestLevel: Math.max(current.highestLevel, session?.level || 1),
    trophies: result.records.trophies,
  });
  return {
    records,
    awardedTrophies: result.awardedTrophies,
    gained: result.gained,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.mode !== 'endless' || data.gameOver) return null;
    const migrated = {
      ...data,
      fruits: migrateFruitGrid(data.fruits),
      kinds: migrateKinds(data.kinds),
    };
    if (!isFullBoard(migrated.mask, migrated.fruits, migrated.ice)) return null;
    return migrated;
  } catch {
    return null;
  }
}

export function hasSave() {
  return loadSave() !== null;
}

export function clearSave() {
  localStorage.removeItem(SAVE_KEY);
}

export function patchSaveAwards(awardedTrophies) {
  const save = loadSave();
  if (!save) return null;
  const reached = normalizeAwarded(awardedTrophies).filter((id) => {
    const tier = { bronze: 100000, silver: 1000000, gold: 10000000 }[id];
    return (Number(save.score) || 0) >= tier;
  });
  const next = {
    ...save,
    awardedTrophies: normalizeAwarded([...(save.awardedTrophies || []), ...reached]),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(next));
  return next;
}

export function writeSave(session) {
  const payload = {
    ...cloneSession(session),
    items: normalizeItems(session.items),
    awardedTrophies: normalizeAwarded(session.awardedTrophies),
    ...settleJuice(session.juice, session.pendingJuiceRewards),
    savedAt: Date.now(),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  writeRecords(session);
  return payload;
}

export function sessionFromSave(save, { releaseMedkit = true } = {}) {
  const migrated = {
    ...save,
    fruits: migrateFruitGrid(save.fruits),
    kinds: migrateKinds(save.kinds),
  };
  const session = {
    ...cloneSession({
      ...migrated,
      kinds: migrated.kinds || kindsForLevel(migrated.level || 1),
      stats: save.stats || emptyStats(),
      items: normalizeItems(save.items),
      awardedTrophies: normalizeAwarded(save.awardedTrophies),
      ...settleJuice(save.juice, save.pendingJuiceRewards),
    }),
    mode: 'endless',
  };
  if (!releaseMedkit || session.gameOver || session.moves > 0) return session;
  const released = autoReleaseMedkit(session);
  if (released.released) return released.session;
  return endGame(session, 'moves');
}
