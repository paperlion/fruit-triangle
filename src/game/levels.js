import { EndlessModeConfig, kindsForLevel } from './EndlessModeConfig.js';
import { createPlayableBoard } from './board.js';
import { createEndlessSession } from './endless.js';
import { emptyItems } from './items.js';

export { createEndlessSession };

export function fullMask() {
  return Array.from({ length: EndlessModeConfig.boardSize }, () => Array(EndlessModeConfig.boardSize).fill(true));
}

export function emptyIce() {
  return Array.from({ length: EndlessModeConfig.boardSize }, () => Array(EndlessModeConfig.boardSize).fill(0));
}

export function createTestSession(rng = Math.random) {
  const mask = fullMask();
  return {
    mode: 'test',
    score: 0,
    moves: EndlessModeConfig.startMoves,
    triangleClears: 0,
    level: 1,
    mask,
    fruits: createPlayableBoard(mask, rng, 40, kindsForLevel(8)),
    ice: emptyIce(),
    items: emptyItems(),
    kinds: kindsForLevel(8),
    protectedIce: [],
    stats: null,
    gameOver: false,
    endReason: null,
    noMoves: false,
  };
}

export function sessionBoardLabel(session) {
  return session?.mode === 'test' ? '测试模式' : '无尽模式';
}

export function describeMask(mask) {
  return `${mask.length}×${mask[0].length}`;
}
