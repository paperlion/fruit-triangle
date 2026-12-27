import { BOARD_SIZE, FRUIT_TYPES } from './board.js';
import { normalizeItems } from './items.js';

const SAVE_KEY = 'fruit-triangle-save-v3';
const FRUIT_SET = new Set(FRUIT_TYPES);

function isFullBoard(mask, fruits, ice) {
  if (!Array.isArray(mask) || mask.length !== BOARD_SIZE) return false;
  if (!Array.isArray(fruits) || fruits.length !== BOARD_SIZE) return false;
  if (!Array.isArray(ice) || ice.length !== BOARD_SIZE) return false;
  return mask.every((row, y) => (
    Array.isArray(row)
    && row.length === BOARD_SIZE
    && Array.isArray(fruits[y])
    && fruits[y].length === BOARD_SIZE
    && Array.isArray(ice[y])
    && ice[y].length === BOARD_SIZE
    && row.every((cell, x) => (
      cell === true
      && FRUIT_SET.has(fruits[y][x])
      && (ice[y][x] === 0 || ice[y][x] === 1 || ice[y][x] === 2)
    ))
  ));
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.mode !== 'endless' || !isFullBoard(data.mask, data.fruits, data.ice)) return null;
    return data;
  } catch {
    return null;
  }
}

export function hasSave() {
  return loadSave() !== null;
}

export function writeSave(session) {
  const payload = {
    mode: 'endless',
    score: session.score,
    mask: session.mask,
    fruits: session.fruits,
    ice: session.ice,
    items: normalizeItems(session.items),
    savedAt: Date.now(),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  return payload;
}

export function sessionFromSave(save) {
  return {
    mode: 'endless',
    score: save.score,
    mask: save.mask,
    fruits: save.fruits,
    ice: save.ice,
    items: normalizeItems(save.items),
  };
}
