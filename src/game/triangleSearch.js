import { EndlessModeConfig } from './EndlessModeConfig.js';
import {
  isDiagonalTriangle,
  isInsideOrOnBoundary,
  isIsoscelesRightTriangle,
  triangleSideLength,
} from './triangle.js';

const cacheBySize = new Map();

function cellIndex(x, y, size) {
  return y * size + x;
}

function inBoard(x, y, size) {
  return x >= 0 && y >= 0 && x < size && y < size;
}

function vertexKey(points) {
  return points
    .map((point) => `${point.x},${point.y}`)
    .sort()
    .join('|');
}

function buildCache(size) {
  const triangles = [];
  const seen = new Set();
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      for (let dy = -(size - 1); dy < size; dy += 1) {
        for (let dx = -(size - 1); dx < size; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const rotations = [
            { x: -dy, y: dx },
            { x: dy, y: -dx },
          ];
          for (const rot of rotations) {
            const b = { x: x + dx, y: y + dy };
            const c = { x: x + rot.x, y: y + rot.y };
            if (!inBoard(b.x, b.y, size) || !inBoard(c.x, c.y, size)) continue;
            const a = { x, y };
            if (!isIsoscelesRightTriangle(a, b, c)) continue;
            const key = vertexKey([a, b, c]);
            if (seen.has(key)) continue;
            seen.add(key);
            const vertices = [a, b, c].sort((p, q) => (p.y - q.y) || (p.x - q.x));
            const covered = [];
            for (let cy = 0; cy < size; cy += 1) {
              for (let cx = 0; cx < size; cx += 1) {
                if (isInsideOrOnBoundary({ x: cx, y: cy }, a, b, c)) {
                  covered.push(cellIndex(cx, cy, size));
                }
              }
            }
            const side = Math.trunc(triangleSideLength(a, b, c));
            const multiplier = isDiagonalTriangle(a, b, c) ? 2 : 1;
            triangles.push({
              vertices,
              indices: vertices.map((point) => cellIndex(point.x, point.y, size)),
              side,
              diagonal: multiplier === 2,
              multiplier,
              covered,
            });
          }
        }
      }
    }
  }
  return triangles;
}

export function getTriangleCache(size = EndlessModeConfig.boardSize) {
  if (!cacheBySize.has(size)) cacheBySize.set(size, buildCache(size));
  return cacheBySize.get(size);
}

function flattenBoard(mask, fruits, ice) {
  const size = mask.length;
  const kind = new Array(size * size);
  const frozen = new Array(size * size);
  const playable = new Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = cellIndex(x, y, size);
      playable[index] = Boolean(mask[y][x]);
      kind[index] = fruits[y][x];
      frozen[index] = Boolean(ice?.[y]?.[x]);
    }
  }
  return { size, kind, frozen, playable };
}

function evaluateCached(entry, board) {
  const [i, j, k] = entry.indices;
  if (!board.playable[i] || !board.playable[j] || !board.playable[k]) return null;
  if (board.frozen[i] || board.frozen[j] || board.frozen[k]) return null;
  const fruit = board.kind[i];
  if (!fruit || board.kind[j] !== fruit || board.kind[k] !== fruit) return null;
  let cleared = 0;
  const eliminated = [];
  const frozenHits = [];
  for (const index of entry.covered) {
    if (!board.playable[index] || !board.kind[index]) continue;
    const x = index % board.size;
    const y = Math.floor(index / board.size);
    if (board.frozen[index]) frozenHits.push({ x, y });
    else {
      cleared += 1;
      eliminated.push({ x, y });
    }
  }
  if (cleared <= 0) return null;
  return {
    vertices: entry.vertices,
    eliminated,
    frozenHits,
    cleared,
    side: entry.side,
    diagonal: entry.diagonal,
    score: cleared * EndlessModeConfig.baseScore * entry.side * entry.multiplier,
  };
}

export function findAllValidTriangles(mask, fruits, ice) {
  const board = flattenBoard(mask, fruits, ice);
  const found = [];
  for (const entry of getTriangleCache(board.size)) {
    const result = evaluateCached(entry, board);
    if (result) found.push(result);
  }
  return found;
}

export function findBestTriangle(mask, fruits, ice) {
  let best = null;
  for (const result of findAllValidTriangles(mask, fruits, ice)) {
    if (!best || result.score > best.score) best = result;
  }
  return best;
}

export function hasValidTriangle(mask, fruits, ice) {
  const board = flattenBoard(mask, fruits, ice);
  for (const entry of getTriangleCache(board.size)) {
    if (evaluateCached(entry, board)) return true;
  }
  return false;
}

export function searchStats(mask, fruits, ice) {
  const all = findAllValidTriangles(mask, fruits, ice);
  let largestCover = 0;
  let bestScore = 0;
  for (const row of all) {
    largestCover = Math.max(largestCover, row.cleared);
    bestScore = Math.max(bestScore, row.score);
  }
  return {
    legalCount: all.length,
    largestCover,
    bestScore,
  };
}
