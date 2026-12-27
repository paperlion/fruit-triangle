import { BOARD_SIZE, createPlayableBoard } from './board.js';
import { emptyItems } from './items.js';

export function fullMask() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(true));
}

export function emptyIce() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
}

export function createEndlessSession(score = 0, rng = Math.random) {
  const mask = fullMask();
  return {
    mode: 'endless',
    score,
    mask,
    fruits: createPlayableBoard(mask, rng),
    ice: emptyIce(),
    items: emptyItems(),
  };
}

export function createTestSession(rng = Math.random) {
  return {
    ...createEndlessSession(0, rng),
    mode: 'test',
  };
}

export function sessionBoardLabel(session) {
  return session?.mode === 'test' ? '测试模式' : '无尽模式';
}

export function describeMask(mask) {
  return `${mask.length}×${mask[0].length}`;
}
