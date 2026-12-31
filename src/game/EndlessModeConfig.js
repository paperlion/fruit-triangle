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
    magnifier: { start: 3, moveCost: 0 },
    bomb: { start: 1, moveCost: 0 },
    pistol: { start: 1, moveCost: 0 },
    medkit: { start: 0, moveCost: 0 },
  },
  dropBands: [
    { minCleared: 40, magnifier: 0.20, bomb: 0.12, pistol: 0.08, medkit: 0.04, none: 0.56 },
    { minCleared: 25, magnifier: 0.15, bomb: 0.08, pistol: 0.04, medkit: 0.02, none: 0.71 },
    { minCleared: 15, magnifier: 0.10, bomb: 0.04, pistol: 0.02, medkit: 0.01, none: 0.83 },
    { minCleared: 6, magnifier: 0.06, bomb: 0.015, pistol: 0.01, medkit: 0.005, none: 0.91 },
    { minCleared: 3, magnifier: 0.03, bomb: 0.005, pistol: 0.003, medkit: 0.002, none: 0.96 },
  ],
  pityClears: 20,
  pityWeights: { magnifier: 0.50, bomb: 0.25, pistol: 0.20, medkit: 0.05 },
  bombRange: 1,
  pistolAnimationMs: 640,
  medkitMoveGain: 10,
  juiceCapacity: 200,
  juicePerFruit: 1,
  juiceRewardWeights: { magnifier: 0.50, bomb: 0.25, pistol: 0.20, medkit: 0.05 },
  juiceItemChance: 0.5,
  juiceDrinkScore: 5000,
  medkitExceedsMoveCap: true,
  medkitAnimationMs: 720,
  maxRefreshAttempts: 24,
  levelInterval: 20,
  fruitUnlockOrder: ['apple', 'banana', 'kiwi', 'blueberry', 'grape', 'orange', 'coconut'],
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

export function itemMoveCost(type) {
  return EndlessModeConfig.items[type]?.moveCost ?? 0;
}

export function startingItems() {
  return {
    magnifier: EndlessModeConfig.items.magnifier.start,
    bomb: EndlessModeConfig.items.bomb.start,
    pistol: EndlessModeConfig.items.pistol.start,
    medkit: EndlessModeConfig.items.medkit.start,
  };
}
