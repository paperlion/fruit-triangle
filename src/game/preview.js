import { evaluateSelection } from './board.js';
import { applyBomb, applyPistol, isValidBombCell } from './items.js';
import { findBestTriangle } from './triangleSearch.js';
import { isFrozen } from './board.js';

export function previewTriangle(mask, fruits, ice, selection) {
  if (!selection || selection.length !== 3) {
    return { ok: false, reason: 'need-three', eliminated: [], score: 0, cleared: 0 };
  }
  const result = evaluateSelection(mask, fruits, selection, ice);
  if (!result.ok) {
    return { ok: false, reason: result.reason, eliminated: [], score: 0, cleared: 0 };
  }
  return {
    ok: true,
    vertices: selection,
    eliminated: result.eliminated,
    frozenHits: result.frozenHits,
    cleared: result.eliminated.length,
    score: result.score,
  };
}

export function candidateThirdCells(mask, fruits, ice, selection) {
  if (!selection || selection.length !== 2) return [];
  const [a, b] = selection;
  const kind = fruits[a.y]?.[a.x];
  if (!kind || fruits[b.y]?.[b.x] !== kind) return [];
  if (isFrozen(ice, a) || isFrozen(ice, b)) return [];
  const found = [];
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
      if (!mask[y][x] || fruits[y][x] !== kind || ice?.[y]?.[x]) continue;
      if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
      const preview = previewTriangle(mask, fruits, ice, [a, b, { x, y }]);
      if (preview.ok) found.push({ x, y, cleared: preview.cleared, score: preview.score });
    }
  }
  return found;
}

export function previewBomb(mask, fruits, ice, cell) {
  if (!isValidBombCell(mask, cell)) {
    return { ok: false, cells: [], eliminated: [], cleared: 0, score: 0 };
  }
  const blasted = applyBomb(mask, fruits, ice, cell);
  return {
    ok: true,
    cells: blasted.cells,
    eliminated: blasted.eliminated,
    cleared: blasted.eliminated.length,
    score: blasted.score,
  };
}

export function previewPistol(mask, fruits, ice, cell) {
  const shot = applyPistol(mask, fruits, ice, cell);
  if (!shot.ok) {
    return { ok: false, cells: [], eliminated: [], cleared: 0, score: 0, kind: null };
  }
  return {
    ok: true,
    kind: shot.kind,
    cells: shot.cells,
    eliminated: shot.eliminated,
    cleared: shot.eliminated.length,
    score: shot.score,
  };
}

export function previewMagnifier(mask, fruits, ice) {
  const found = findBestTriangle(mask, fruits, ice);
  if (!found) return { ok: false, vertices: [], eliminated: [], cleared: 0, score: 0 };
  return {
    ok: true,
    vertices: found.vertices,
    eliminated: found.eliminated,
    cleared: found.cleared,
    score: found.score,
  };
}

export function previewLabel(preview) {
  if (!preview?.ok) return '';
  return `预览 ${preview.cleared} 颗 · +${preview.score}`;
}
