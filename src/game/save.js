import { BOARD_SIZE, FRUIT_TYPES } from './board.js';

const SAVE_KEY = 'fruit-triangle-save-v2';
const FRUIT_SET = new Set(FRUIT_TYPES);

function isBoard(mask, fruits) {
  if (!Array.isArray(mask) || mask.length !== BOARD_SIZE) return false;
  if (!Array.isArray(fruits) || fruits.length !== BOARD_SIZE) return false;
  return mask.every((row, y) => (
    Array.isArray(row)
    && row.length === BOARD_SIZE
    && Array.isArray(fruits[y])
    && fruits[y].length === BOARD_SIZE
    && row.every((cell, x) => {
      if (!cell) return fruits[y][x] == null;
      return fruits[y][x] == null || FRUIT_SET.has(fruits[y][x]);
    })
  ));
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.mode || !isBoard(data.mask, data.fruits)) return null;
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
    mode: session.mode,
    levelId: session.levelId,
    endlessStage: session.endlessStage,
    score: session.score,
    target: session.target,
    mask: session.mask,
    fruits: session.fruits,
    won: Boolean(session.won),
    savedAt: Date.now(),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  return payload;
}

export function sessionFromSave(save) {
  return {
    mode: save.mode,
    levelId: save.levelId,
    endlessStage: save.endlessStage,
    score: save.score,
    target: save.target,
    mask: save.mask,
    fruits: save.fruits,
    won: Boolean(save.won),
  };
}
