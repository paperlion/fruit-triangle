import { cellClearedByTriangle, isIsoscelesRightTriangle } from './triangle.js';

export const FRUIT_TYPES = ['apple', 'orange', 'lemon', 'grape', 'peach', 'kiwi'];

export const FRUIT_EMOJI = {
  apple: '🍎',
  orange: '🍊',
  lemon: '🍋',
  grape: '🍇',
  peach: '🍑',
  kiwi: '🥝',
};

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function maskFromRows(rows) {
  return rows.map((line) => [...line].map((ch) => ch === '#'));
}

export function boardSize(mask) {
  return { rows: mask.length, cols: mask[0].length };
}

export function listCells(mask) {
  const cells = [];
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
      if (mask[y][x]) cells.push({ x, y });
    }
  }
  return cells;
}

export function randomFruit(rng = Math.random) {
  return FRUIT_TYPES[Math.floor(rng() * FRUIT_TYPES.length)];
}

export function createEmptyFruits(mask) {
  return mask.map((row) => row.map((cell) => (cell ? null : null)));
}

export function fillBoard(mask, rng = Math.random) {
  return mask.map((row) => row.map((cell) => (cell ? randomFruit(rng) : null)));
}

export function cellKey(cell) {
  return `${cell.x},${cell.y}`;
}

/**
 * Fruits cleared by a valid triangle: interior, the three edges, and the
 * three vertices. Diagonal edges include every board cell the segment
 * crosses or clips, not only cells whose centers lie on the line.
 */
export function fruitsClearedByTriangle(mask, fruits, a, b, c) {
  const cleared = [];
  for (const cell of listCells(mask)) {
    if (!fruits[cell.y][cell.x]) continue;
    if (cellClearedByTriangle(cell, a, b, c)) cleared.push(cell);
  }
  return cleared;
}

export function evaluateSelection(mask, fruits, selection) {
  if (selection.length !== 3) {
    return { ok: false, reason: '请点选三颗水果' };
  }
  const [a, b, c] = selection;
  for (const cell of selection) {
    if (!mask[cell.y]?.[cell.x] || !fruits[cell.y][cell.x]) {
      return { ok: false, reason: '只能选择棋盘上的水果' };
    }
  }
  if (!isIsoscelesRightTriangle(a, b, c)) {
    return { ok: false, reason: '三颗水果必须组成等腰直角三角形' };
  }
  const eliminated = fruitsClearedByTriangle(mask, fruits, a, b, c);
  return { ok: true, eliminated, score: eliminated.length * 10 };
}

/**
 * Compact fruits downward through each column's board cells.
 * Holes are not board cells, so fruit falls past them onto the next board cell.
 */
export function applyGravity(mask, fruits) {
  const next = cloneGrid(fruits);
  const { rows, cols } = boardSize(mask);
  for (let x = 0; x < cols; x += 1) {
    const slots = [];
    for (let y = rows - 1; y >= 0; y -= 1) {
      if (mask[y][x]) slots.push(y);
    }
    const stack = [];
    for (const y of slots) {
      if (next[y][x]) stack.push(next[y][x]);
    }
    slots.forEach((y, index) => {
      next[y][x] = stack[index] ?? null;
    });
  }
  return next;
}

/** Refill only cells that belong to the board shape. */
export function refillBoard(mask, fruits, rng = Math.random) {
  return fruits.map((row, y) =>
    row.map((fruit, x) => {
      if (!mask[y][x]) return null;
      return fruit ?? randomFruit(rng);
    })
  );
}

export function settleBoard(mask, fruits, rng = Math.random) {
  return refillBoard(mask, applyGravity(mask, fruits), rng);
}

export function clearCells(fruits, cells) {
  const next = cloneGrid(fruits);
  for (const cell of cells) next[cell.y][cell.x] = null;
  return next;
}

export function hasScoringMove(mask, fruits) {
  const cells = listCells(mask).filter((cell) => fruits[cell.y][cell.x]);
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const a = cells[i];
        const b = cells[j];
        const c = cells[k];
        if (!isIsoscelesRightTriangle(a, b, c)) continue;
        if (fruitsClearedByTriangle(mask, fruits, a, b, c).length > 0) return true;
      }
    }
  }
  return false;
}

export function createPlayableBoard(mask, rng = Math.random, attempts = 40) {
  let fruits = fillBoard(mask, rng);
  for (let i = 0; i < attempts; i += 1) {
    if (hasScoringMove(mask, fruits)) return fruits;
    fruits = fillBoard(mask, rng);
  }
  return fruits;
}

export function findScoringMove(mask, fruits) {
  const cells = listCells(mask).filter((cell) => fruits[cell.y][cell.x]);
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const trio = [cells[i], cells[j], cells[k]];
        const result = evaluateSelection(mask, fruits, trio);
        if (result.ok && result.eliminated.length > 0) return trio;
      }
    }
  }
  return null;
}
