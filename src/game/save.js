import { EndlessModeConfig, kindsForLevel } from './EndlessModeConfig.js';
import { FRUIT_TYPES } from './board.js';
import { cloneSession, emptyStats } from './endless.js';
import { normalizeItems } from './items.js';

const SAVE_KEY = 'fruit-triangle-save-v4';
const RECORD_KEY = 'fruit-triangle-records-v1';
const FRUIT_SET = new Set(FRUIT_TYPES);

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

export function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { bestScore: 0, highestLevel: 1 };
    const data = JSON.parse(raw);
    return {
      bestScore: Number(data.bestScore) || 0,
      highestLevel: Number(data.highestLevel) || 1,
    };
  } catch {
    return { bestScore: 0, highestLevel: 1 };
  }
}

export function writeRecords(session) {
  const current = loadRecords();
  const next = {
    bestScore: Math.max(current.bestScore, session.score || 0),
    highestLevel: Math.max(current.highestLevel, session.level || 1),
  };
  localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  return next;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.mode !== 'endless' || data.gameOver) return null;
    if (!isFullBoard(data.mask, data.fruits, data.ice)) return null;
    return data;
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

export function writeSave(session) {
  const payload = {
    ...cloneSession(session),
    items: normalizeItems(session.items),
    savedAt: Date.now(),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  writeRecords(session);
  return payload;
}

export function sessionFromSave(save) {
  return {
    ...cloneSession({
      ...save,
      kinds: save.kinds || kindsForLevel(save.level || 1),
      stats: save.stats || emptyStats(),
      items: normalizeItems(save.items),
    }),
    mode: 'endless',
  };
}
