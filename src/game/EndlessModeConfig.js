/** All endless-mode balance numbers live here. */

export const EndlessModeConfig = {
  boardSize: 10,
  baseScore: 10,
  startMoves: 30,
  maxMoves: 30,
  refundThresholds: [
    { minCleared: 40, refund: 3 },
    { minCleared: 25, refund: 2 },
    { minCleared: 15, refund: 1 },
    { minCleared: 3, refund: 0 },
  ],
  items: {
    magnifier: { start: 3, max: 5 },
    bomb: { start: 1, max: 3 },
    shuffle: { start: 1, max: 2 },
  },
  dropBands: [
    { minCleared: 40, magnifier: 0.20, bomb: 0.15, shuffle: 0.05, none: 0.60 },
    { minCleared: 25, magnifier: 0.15, bomb: 0.08, shuffle: 0.02, none: 0.75 },
    { minCleared: 15, magnifier: 0.10, bomb: 0.04, shuffle: 0.01, none: 0.85 },
    { minCleared: 6, magnifier: 0.06, bomb: 0.015, shuffle: 0.005, none: 0.92 },
    { minCleared: 3, magnifier: 0.03, bomb: 0.005, shuffle: 0, none: 0.965 },
  ],
  pityClears: 20,
  bombRange: 1,
  levelInterval: 20,
  fruitUnlockOrder: ['apple', 'banana', 'kiwi', 'blueberry', 'grape', 'orange', 'peach'],
  levels: [
    { level: 1, minClears: 0, kinds: 4, iceTarget: 0 },
    { level: 2, minClears: 20, kinds: 5, iceTarget: 2 },
    { level: 3, minClears: 40, kinds: 5, iceTarget: 4 },
    { level: 4, minClears: 60, kinds: 6, iceTarget: 6 },
    { level: 5, minClears: 80, kinds: 6, iceTarget: 8 },
    { level: 6, minClears: 100, kinds: 7, iceTarget: 10 },
    { level: 7, minClears: 120, kinds: 7, iceTarget: 12 },
    { level: 8, minClears: 140, kinds: 7, iceTarget: 15 },
  ],
  levelUpIceAdd: 2,
  iceAfterClear: 1,
  autoShuffleCost: 3,
  maxShuffleAttempts: 24,
  maxIceSpawnAttempts: 40,
  lowMovesWarning: 5,
};

export function refundForClear(clearedCount) {
  for (const band of EndlessModeConfig.refundThresholds) {
    if (clearedCount >= band.minCleared) return band.refund;
  }
  return 0;
}

export function dropBandForClear(clearedCount) {
  for (const band of EndlessModeConfig.dropBands) {
    if (clearedCount >= band.minCleared) return band;
  }
  return EndlessModeConfig.dropBands[EndlessModeConfig.dropBands.length - 1];
}

export function levelForClears(triangleClears) {
  const { levels } = EndlessModeConfig;
  let current = levels[0];
  for (const row of levels) {
    if (triangleClears >= row.minClears) current = row;
  }
  return current;
}

export function kindsForLevel(level) {
  const row = EndlessModeConfig.levels.find((entry) => entry.level === Math.min(level, 8))
    || EndlessModeConfig.levels[EndlessModeConfig.levels.length - 1];
  return EndlessModeConfig.fruitUnlockOrder.slice(0, row.kinds);
}

export function nextLevelClears(triangleClears) {
  const current = levelForClears(triangleClears);
  const next = EndlessModeConfig.levels.find((row) => row.level === current.level + 1);
  if (!next) return null;
  return next.minClears;
}

export function itemCap(type) {
  return EndlessModeConfig.items[type]?.max ?? 0;
}

export function startingItems() {
  return {
    magnifier: EndlessModeConfig.items.magnifier.start,
    bomb: EndlessModeConfig.items.bomb.start,
    shuffle: EndlessModeConfig.items.shuffle.start,
  };
}
