import {
  isDiagonalTriangle,
  isInsideOrOnBoundary,
  isIsoscelesRightTriangle,
  triangleSideLength,
} from './triangle.js';

export const FRUIT_TYPES = ['apple', 'banana', 'kiwi', 'blueberry', 'grape'];

export const FRUIT_LABEL = {
  apple: '红苹果',
  banana: '黄香蕉',
  kiwi: '绿猕猴桃',
  blueberry: '蓝莓',
  grape: '紫葡萄',
};

export const BOARD_SIZE = 10;
export const FREEZE_STEP = 2000;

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
 * Clear a board fruit when its grid point is inside the triangle or on
 * the boundary: the three edge cross products are all >= 0 or all <= 0.
 */
export function emptyIce(mask) {
  return mask.map((row) => row.map(() => 0));
}

export function isFrozen(ice, cell) {
  return Boolean(ice?.[cell.y]?.[cell.x]);
}

export function fruitsCoveredByTriangle(mask, fruits, a, b, c) {
  const covered = [];
  for (const cell of listCells(mask)) {
    if (!fruits[cell.y][cell.x]) continue;
    if (isInsideOrOnBoundary(cell, a, b, c)) covered.push(cell);
  }
  return covered;
}

export function fruitsClearedByTriangle(mask, fruits, a, b, c, ice = emptyIce(mask)) {
  return fruitsCoveredByTriangle(mask, fruits, a, b, c).filter((cell) => !isFrozen(ice, cell));
}

/** clearedCount * 10 * int(sideLength) * (2 if the legs are diagonal, else 1). */
export function clearScore(selection, clearedCount) {
  const [a, b, c] = selection;
  const side = Math.trunc(triangleSideLength(a, b, c));
  const diagonal = isDiagonalTriangle(a, b, c) ? 2 : 1;
  return clearedCount * 10 * side * diagonal;
}

export function evaluateSelection(mask, fruits, selection, ice = emptyIce(mask)) {
  if (selection.length !== 3) {
    return { ok: false, reason: '请点选三颗水果' };
  }
  const [a, b, c] = selection;
  for (const cell of selection) {
    if (!mask[cell.y]?.[cell.x] || !fruits[cell.y][cell.x]) {
      return { ok: false, reason: '只能选择棋盘上的水果' };
    }
    if (isFrozen(ice, cell)) {
      return { ok: false, reason: '冰冻的水果不能选择' };
    }
  }
  if (!isIsoscelesRightTriangle(a, b, c)) {
    return { ok: false, reason: '三颗水果必须组成等腰直角三角形' };
  }
  const kind = fruits[a.y][a.x];
  if (fruits[b.y][b.x] !== kind || fruits[c.y][c.x] !== kind) {
    return { ok: false, reason: '三颗水果必须是同一种' };
  }
  const covered = fruitsCoveredByTriangle(mask, fruits, a, b, c);
  const eliminated = covered.filter((cell) => !isFrozen(ice, cell));
  const frozenHits = covered.filter((cell) => isFrozen(ice, cell));
  return {
    ok: true,
    eliminated,
    frozenHits,
    score: clearScore(selection, eliminated.length),
  };
}

/** First hit cracks the ice. Second hit removes the freeze. */
export function applyIceHits(ice, hits) {
  const next = cloneGrid(ice);
  for (const cell of hits) {
    const damage = next[cell.y][cell.x];
    if (!damage) continue;
    next[cell.y][cell.x] = damage >= 2 ? 0 : damage + 1;
  }
  return next;
}

export function crossedFreezeMarks(previousScore, nextScore) {
  const marks = [];
  const first = Math.floor(previousScore / FREEZE_STEP) + 1;
  const last = Math.floor(nextScore / FREEZE_STEP);
  for (let mark = first; mark <= last; mark += 1) marks.push(mark * FREEZE_STEP);
  return marks;
}

function isOuterRing(x, y, size = BOARD_SIZE) {
  return x === 0 || y === 0 || x === size - 1 || y === size - 1;
}

/** Freeze one unfrozen inner cell. Outer-ring cells are never chosen. */
export function freezeRandomInnerCell(ice, rng = Math.random) {
  const choices = [];
  for (let y = 1; y < ice.length - 1; y += 1) {
    for (let x = 1; x < ice[y].length - 1; x += 1) {
      if (!ice[y][x] && !isOuterRing(x, y, ice.length)) choices.push({ x, y });
    }
  }
  if (choices.length === 0) return cloneGrid(ice);
  const pick = choices[Math.floor(rng() * choices.length)];
  const next = cloneGrid(ice);
  next[pick.y][pick.x] = 1;
  return next;
}

export function applyScoreFreezes(ice, previousScore, nextScore, rng = Math.random) {
  let next = ice;
  for (let i = 0; i < crossedFreezeMarks(previousScore, nextScore).length; i += 1) {
    next = freezeRandomInnerCell(next, rng);
  }
  return next;
}

/**
 * Compact fruits downward through each column's board cells.
 * Holes are not board cells, so fruit falls past them onto the next board cell.
 */
export function applyGravity(mask, fruits, ice = emptyIce(mask)) {
  return planGravity(mask, fruits, ice).fruits;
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

export function settleBoard(mask, fruits, rng = Math.random, ice = emptyIce(mask)) {
  return planRefill(mask, applyGravity(mask, fruits, ice), rng, ice).fruits;
}

/**
 * Ice stays on its cell, keeps its fruit, and blocks the column.
 * Movable fruit falls straight down, then slides from the upper-left
 * or, if that cell cannot supply, the upper-right. The two steps repeat
 * until nothing moves.
 */
export function planGravity(mask, fruits, ice = emptyIce(mask)) {
  const next = cloneGrid(fruits);
  const { rows, cols } = boardSize(mask);
  const origin = next.map((row, y) => row.map((fruit, x) => (fruit ? { x, y } : null)));

  let moved = true;
  let guard = 0;
  while (moved && guard < rows * cols * rows) {
    moved = false;
    guard += 1;
    if (fallStraight(mask, next, ice, origin)) moved = true;
    if (diagonalFall(next, ice, origin)) moved = true;
  }

  const settled = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!next[y][x]) continue;
      settled.push({
        fruit: next[y][x],
        from: origin[y][x] || { x, y },
        to: { x, y },
      });
    }
  }
  return { fruits: next, moves: settled };
}

function fallStraight(mask, grid, ice, origin) {
  const { rows, cols } = boardSize(mask);
  let moved = false;
  for (let x = 0; x < cols; x += 1) {
    let y = rows - 1;
    while (y >= 0) {
      if (!mask[y][x] || ice[y][x]) {
        y -= 1;
        continue;
      }
      let top = y;
      while (top >= 0 && mask[top][x] && !ice[top][x]) top -= 1;
      const slots = [];
      for (let row = y; row > top; row -= 1) slots.push(row);
      const stack = [];
      for (const row of slots) {
        if (grid[row][x]) stack.push({ fruit: grid[row][x], from: origin[row][x] });
      }
      slots.forEach((row, index) => {
        const item = stack[index] || null;
        const fruit = item ? item.fruit : null;
        if (grid[row][x] !== fruit) moved = true;
        grid[row][x] = fruit;
        origin[row][x] = item ? item.from : null;
      });
      y = top;
    }
  }
  return moved;
}

/** Empty cell takes the upper-left movable fruit, otherwise the upper-right. */
function diagonalFall(grid, ice, origin) {
  const rows = grid.length;
  const cols = grid[0].length;
  let moved = false;
  for (let r = rows - 1; r > 0; r -= 1) {
    for (let c = 0; c < cols; c += 1) {
      if (ice[r][c] || grid[r][c]) continue;
      const source = diagonalSource(grid, ice, r, c);
      if (!source) continue;
      grid[r][c] = grid[source.y][source.x];
      origin[r][c] = origin[source.y][source.x];
      grid[source.y][source.x] = null;
      origin[source.y][source.x] = null;
      moved = true;
    }
  }
  return moved;
}

function diagonalSource(grid, ice, r, c) {
  if (c > 0 && grid[r - 1][c - 1] && !ice[r - 1][c - 1]) return { x: c - 1, y: r - 1 };
  if (c + 1 < grid[0].length && grid[r - 1][c + 1] && !ice[r - 1][c + 1]) {
    return { x: c + 1, y: r - 1 };
  }
  return null;
}

/**
 * Spawn only on an empty top cell that is not iced, then let gravity run again.
 * A hole that falling cannot reach is filled afterward so the board is full
 * and every iced cell still has a fruit.
 */
export function planRefill(mask, fruits, rng = Math.random, ice = emptyIce(mask)) {
  let next = cloneGrid(fruits);
  const spawns = [];
  const cols = mask[0].length;
  let guard = 0;
  while (guard < mask.length * cols) {
    guard += 1;
    let spawned = false;
    for (let x = 0; x < cols; x += 1) {
      if (!mask[0][x] || ice[0][x] || next[0][x]) continue;
      const fruit = randomFruit(rng);
      next[0][x] = fruit;
      spawns.push({ fruit, x, y: 0 });
      spawned = true;
    }
    if (!spawned) break;
    next = planGravity(mask, next, ice).fruits;
  }
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!mask[y][x] || next[y][x]) continue;
      const fruit = randomFruit(rng);
      next[y][x] = fruit;
      spawns.push({ fruit, x, y });
    }
  }
  return { fruits: next, spawns };
}

function shuffleInPlace(items, rng) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Shuffle every fruit, including fruit in frozen cells.
 * Ice stays on its cell with the same damage. The fruit under that ice may change.
 */
export function shuffleFruits(mask, fruits, rng = Math.random, ice = emptyIce(mask)) {
  void ice;
  const cells = listCells(mask);
  const bag = [];
  for (const cell of cells) {
    const fruit = fruits[cell.y][cell.x];
    if (fruit) bag.push(fruit);
  }
  shuffleInPlace(bag, rng);
  const slots = shuffleInPlace(cells.slice(), rng);
  const next = mask.map((row) => row.map(() => null));
  bag.forEach((fruit, index) => {
    const cell = slots[index];
    next[cell.y][cell.x] = fruit;
  });
  return next;
}

/** If the current fruits have no clearable triangle, shuffle until one exists. */
export function ensureClearableBoard(mask, fruits, rng = Math.random, attempts = 24, ice = emptyIce(mask)) {
  let next = fruits;
  let shuffles = 0;
  while (!hasScoringMove(mask, next, ice) && shuffles < attempts) {
    next = shuffleFruits(mask, next, rng, ice);
    shuffles += 1;
  }
  return { fruits: next, shuffles };
}

export function clearCells(fruits, cells) {
  const next = cloneGrid(fruits);
  for (const cell of cells) next[cell.y][cell.x] = null;
  return next;
}

export function hasScoringMove(mask, fruits, ice = emptyIce(mask)) {
  const cells = listCells(mask).filter((cell) => fruits[cell.y][cell.x] && !ice[cell.y][cell.x]);
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const a = cells[i];
        const b = cells[j];
        const c = cells[k];
        if (!isIsoscelesRightTriangle(a, b, c)) continue;
        const kind = fruits[a.y][a.x];
        if (fruits[b.y][b.x] !== kind || fruits[c.y][c.x] !== kind) continue;
        if (fruitsClearedByTriangle(mask, fruits, a, b, c, ice).length > 0) return true;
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
  return ensureClearableBoard(mask, fruits, rng).fruits;
}

export function findScoringMove(mask, fruits, ice = emptyIce(mask)) {
  const cells = listCells(mask).filter((cell) => fruits[cell.y][cell.x] && !ice[cell.y][cell.x]);
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const trio = [cells[i], cells[j], cells[k]];
        const result = evaluateSelection(mask, fruits, trio, ice);
        if (result.ok && result.eliminated.length > 0) return trio;
      }
    }
  }
  return null;
}

/** Largest same-kind triangle the current clear rule accepts. Ties keep the first one found. */
export function findLargestClearTriangle(mask, fruits, ice = emptyIce(mask)) {
  const cells = listCells(mask).filter((cell) => fruits[cell.y][cell.x] && !ice[cell.y][cell.x]);
  let best = null;
  let bestSide = -1;
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      for (let k = j + 1; k < cells.length; k += 1) {
        const trio = [cells[i], cells[j], cells[k]];
        const result = evaluateSelection(mask, fruits, trio, ice);
        if (!result.ok || result.eliminated.length === 0) continue;
        const side = triangleSideLength(trio[0], trio[1], trio[2]);
        if (side > bestSide) {
          bestSide = side;
          best = trio;
        }
      }
    }
  }
  return best;
}
