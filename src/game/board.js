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
  return refillBoard(mask, applyGravity(mask, fruits, ice), rng);
}

/**
 * Ice stays on its cell and keeps its fruit.
 * Other fruit falls straight down, passing a frozen cell, into empty cells below.
 * If a column cannot fill an empty cell from above, fruit may slide in from
 * the upper-left or upper-right.
 */
export function planGravity(mask, fruits, ice = emptyIce(mask)) {
  const next = cloneGrid(fruits);
  const { rows, cols } = boardSize(mask);
  const origin = next.map((row, y) => row.map((fruit, x) => (fruit ? { x, y } : null)));
  const frozen = (x, y) => Boolean(ice[y]?.[x]);

  let moved = true;
  let guard = 0;
  while (moved && guard < rows * cols * 6) {
    moved = false;
    guard += 1;

    for (let y = rows - 2; y >= 0; y -= 1) {
      for (let x = 0; x < cols; x += 1) {
        if (!mask[y][x] || !next[y][x] || frozen(x, y)) continue;
        let target = -1;
        for (let below = y + 1; below < rows; below += 1) {
          if (!mask[below][x]) continue;
          if (frozen(x, below)) continue;
          if (!next[below][x]) {
            target = below;
            break;
          }
          break;
        }
        if (target < 0) continue;
        next[target][x] = next[y][x];
        origin[target][x] = origin[y][x];
        next[y][x] = null;
        origin[y][x] = null;
        moved = true;
      }
    }

    for (let y = 1; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        if (!mask[y][x] || frozen(x, y) || next[y][x]) continue;
        const aboveY = y - 1;
        if (mask[aboveY][x] && !frozen(x, aboveY) && next[aboveY][x]) continue;
        const sources = [
          { x: x - 1, y: aboveY },
          { x: x + 1, y: aboveY },
        ];
        for (const src of sources) {
          if (src.x < 0 || src.x >= cols || !mask[src.y][src.x]) continue;
          if (!next[src.y][src.x] || frozen(src.x, src.y)) continue;
          if (canFallStraight(mask, next, ice, src.x, src.y)) continue;
          next[y][x] = next[src.y][src.x];
          origin[y][x] = origin[src.y][src.x];
          next[src.y][src.x] = null;
          origin[src.y][src.x] = null;
          moved = true;
          break;
        }
      }
    }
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

function canFallStraight(mask, fruits, ice, x, y) {
  for (let below = y + 1; below < mask.length; below += 1) {
    if (!mask[below][x]) continue;
    if (ice[below][x]) continue;
    return !fruits[below][x];
  }
  return false;
}

/** New fruits fill empty cells. A frozen cell also keeps a fruit. */
export function planRefill(mask, fruits, rng = Math.random) {
  const next = cloneGrid(fruits);
  const spawns = [];
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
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
