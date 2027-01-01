import {
  EndlessModeConfig,
  itemMoveCost,
  kindsForLevel,
  levelForClears,
  refundForClear,
} from './EndlessModeConfig.js';
import {
  applyIceHits,
  cellKey,
  clearCells,
  cloneGrid,
  createPlayableBoard,
  emptyIce,
  evaluateSelection,
  planGravity,
  planRefill,
  randomFruit,
  shuffleFruits,
} from './board.js';
import {
  ClearSource,
  applyBomb,
  applyPistol,
  defaultEndlessItems,
  itemCount,
  normalizeItems,
  rollItemDrop,
  spendItem,
} from './items.js';
import { getTriangleCache, hasValidTriangle } from './triangleSearch.js';
import { addClearedJuice, normalizeJuice, normalizePendingRewards } from './juice.js';

export function emptyStats() {
  return {
    triangleClears: 0,
    fruitCleared: 0,
    triangleFruitCleared: 0,
    triangleScore: 0,
    largestClear: 0,
    highestSingleScore: 0,
    itemsUsed: { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 },
    itemsGained: { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 },
    drops: 0,
    juiceRewards: 0,
    pity: 0,
    movesSpent: 0,
    movesRefunded: 0,
    startedAt: Date.now(),
  };
}

export function createEndlessSession(rng = Math.random) {
  const size = EndlessModeConfig.boardSize;
  const mask = Array.from({ length: size }, () => Array(size).fill(true));
  const kinds = kindsForLevel(1);
  return {
    mode: 'endless',
    score: 0,
    moves: EndlessModeConfig.startMoves,
    triangleClears: 0,
    level: 1,
    mask,
    fruits: createPlayableBoard(mask, rng, 40, kinds),
    ice: emptyIce(mask),
    items: defaultEndlessItems(),
    kinds,
    protectedIce: [],
    stats: emptyStats(),
    awardedTrophies: [],
    juice: 0,
    pendingJuiceRewards: 0,
    gameOver: false,
    endReason: null,
    noMoves: false,
    movesExhausted: false,
  };
}

export function cloneSession(session) {
  return {
    ...session,
    mask: cloneGrid(session.mask),
    fruits: cloneGrid(session.fruits),
    ice: cloneGrid(session.ice),
    items: normalizeItems(session.items),
    kinds: session.kinds ? session.kinds.slice() : kindsForLevel(session.level || 1),
    protectedIce: (session.protectedIce || []).map((cell) => ({ ...cell })),
    awardedTrophies: Array.isArray(session.awardedTrophies) ? session.awardedTrophies.slice() : [],
    juice: normalizeJuice(session.juice),
    pendingJuiceRewards: normalizePendingRewards(session.pendingJuiceRewards),
    stats: {
      ...emptyStats(),
      ...(session.stats || {}),
      itemsUsed: { ...emptyStats().itemsUsed, ...(session.stats?.itemsUsed || {}) },
      itemsGained: { ...emptyStats().itemsGained, ...(session.stats?.itemsGained || {}) },
    },
  };
}

export function settleMoves(moves, refund) {
  const next = moves - 1 + refund;
  if (EndlessModeConfig.medkitExceedsMoveCap && moves > EndlessModeConfig.maxMoves) return next;
  return Math.min(EndlessModeConfig.maxMoves, next);
}

function iceCount(ice) {
  return ice.flat().filter(Boolean).length;
}

function gravityBlocked(mask, fruits, ice) {
  const settled = planRefill(mask, planGravity(mask, fruits, ice).fruits, () => 0, ice).fruits;
  return settled.some((row, y) => row.some((fruit, x) => mask[y][x] && !fruit));
}

function protectedSet(session) {
  return new Set((session.protectedIce || []).map(cellKey));
}

export function spawnIceTowardTarget(session, rng, amount) {
  const target = levelForClears(session.triangleClears).iceTarget;
  let ice = cloneGrid(session.ice);
  const blocked = protectedSet(session);
  let added = 0;
  let attempts = 0;
  while (added < amount && iceCount(ice) < target && attempts < EndlessModeConfig.maxIceSpawnAttempts) {
    attempts += 1;
    const choices = [];
    for (let y = 0; y < ice.length; y += 1) {
      for (let x = 0; x < ice[y].length; x += 1) {
        if (!session.mask[y][x] || ice[y][x]) continue;
        if (blocked.has(`${x},${y}`)) continue;
        choices.push({ x, y });
      }
    }
    if (choices.length === 0) break;
    const pick = choices[Math.floor(rng() * choices.length)];
    const trial = cloneGrid(ice);
    trial[pick.y][pick.x] = 1;
    if (!hasValidTriangle(session.mask, session.fruits, trial)) continue;
    if (gravityBlocked(session.mask, session.fruits, trial)) continue;
    ice = trial;
    added += 1;
  }
  return { ice, added };
}

export function applyDifficulty(session, rng) {
  const previous = levelForClears(Math.max(0, session.triangleClears - 1));
  const current = levelForClears(session.triangleClears);
  const leveledUp = current.level > previous.level;
  const kinds = kindsForLevel(current.level);
  const unlockedKind = kinds.find((kind) => !(session.kinds || []).includes(kind)) || null;
  let next = {
    ...session,
    level: current.level,
    kinds,
  };
  let iceAdded = 0;
  if (leveledUp) {
    const burst = spawnIceTowardTarget(next, rng, EndlessModeConfig.levelUpIceAdd);
    next = { ...next, ice: burst.ice };
    iceAdded += burst.added;
  }
  const drip = spawnIceTowardTarget(next, rng, EndlessModeConfig.iceAfterClear);
  next = { ...next, ice: drip.ice, protectedIce: [] };
  iceAdded += drip.added;
  return { session: next, leveledUp, unlockedKind, iceAdded, iceTarget: current.iceTarget };
}

export function settleBoardState(session, rng) {
  const gravity = planGravity(session.mask, session.fruits, session.ice);
  const refill = planRefill(session.mask, gravity.fruits, rng, session.ice, session.kinds);
  return {
    session: { ...session, fruits: refill.fruits },
    gravity,
    refill,
  };
}

function recordClear(session, eliminatedCount, score) {
  return {
    ...session.stats,
    triangleClears: session.stats.triangleClears + 1,
    fruitCleared: session.stats.fruitCleared + eliminatedCount,
    triangleFruitCleared: (session.stats.triangleFruitCleared || 0) + eliminatedCount,
    triangleScore: (session.stats.triangleScore || 0) + score,
    largestClear: Math.max(session.stats.largestClear, eliminatedCount),
    highestSingleScore: Math.max(session.stats.highestSingleScore, score),
  };
}

function recordItemClear(session, type, eliminatedCount, score) {
  return {
    ...session.stats,
    fruitCleared: session.stats.fruitCleared + eliminatedCount,
    largestClear: Math.max(session.stats.largestClear, eliminatedCount),
    highestSingleScore: Math.max(session.stats.highestSingleScore, score),
    itemsUsed: { ...session.stats.itemsUsed, [type]: (session.stats.itemsUsed[type] || 0) + 1 },
    movesSpent: session.stats.movesSpent + itemMoveCost(type),
  };
}

function canPayMoveCost(session, type) {
  if (session.mode === 'test') return true;
  return session.moves >= itemMoveCost(type);
}

function spendMoveCost(session, type) {
  if (session.mode === 'test') return session.moves;
  return session.moves - itemMoveCost(type);
}

export function applyTriangleClear(session, selection, rng = Math.random) {
  const result = evaluateSelection(session.mask, session.fruits, selection, session.ice);
  if (!result.ok || result.eliminated.length === 0) {
    return { ok: false, session, result };
  }
  const refund = refundForClear(result.eliminated.length);
  const ice = applyIceHits(session.ice, result.frozenHits);
  const protectedIce = [];
  for (const cell of result.frozenHits) {
    if (ice[cell.y][cell.x] === 0) protectedIce.push(cell);
  }
  const fruits = clearCells(session.fruits, result.eliminated);
  const moves = settleMoves(session.moves, refund);
  let next = {
    ...session,
    fruits,
    ice,
    score: session.score + result.score,
    moves,
    triangleClears: session.triangleClears + 1,
    protectedIce,
    stats: {
      ...recordClear(session, result.eliminated.length, result.score),
      movesSpent: session.stats.movesSpent + 1,
      movesRefunded: session.stats.movesRefunded + refund,
    },
  };
  const drop = rollItemDrop(next.items, result.eliminated.length, rng, next.stats.pity);
  next.items = drop.items;
  next.stats = {
    ...next.stats,
    pity: drop.pity,
    drops: next.stats.drops + (drop.dropped ? 1 : 0),
    itemsGained: drop.dropped
      ? { ...next.stats.itemsGained, [drop.dropped]: next.stats.itemsGained[drop.dropped] + 1 }
      : next.stats.itemsGained,
  };
  next = addClearedJuice(next, result.eliminated.length);
  const settled = settleBoardState(next, rng);
  next = settled.session;
  const difficulty = applyDifficulty(next, rng);
  next = difficulty.session;
  next = resolveNoMoves(next, rng).session;
  return {
    ok: true,
    session: next,
    result,
    refund,
    drop,
    source: ClearSource.Triangle,
    gravity: settled.gravity,
    refill: settled.refill,
    difficulty,
  };
}

function finishItemClear(session, type, cleared, rng) {
  const spent = spendItem(session.items, type);
  if (!spent.spent) return { ok: false, session };
  let next = {
    ...session,
    fruits: cleared.fruits,
    ice: cleared.ice,
    items: spent.items,
    score: session.score + cleared.score,
    moves: spendMoveCost(session, type),
    protectedIce: [],
    stats: session.stats ? recordItemClear(session, type, cleared.eliminated.length, cleared.score) : session.stats,
  };
  next = addClearedJuice(next, cleared.eliminated.length);
  const settled = settleBoardState(next, rng);
  next = settled.session;
  next = resolveNoMoves(next, rng).session;
  return { ok: true, session: next, cleared, gravity: settled.gravity, refill: settled.refill };
}

export function applyBombUse(session, center, rng = Math.random) {
  if (itemCount(session.items, 'bomb') <= 0) return { ok: false, session };
  if (!canPayMoveCost(session, 'bomb')) return { ok: false, session, reason: 'moves' };
  const blasted = applyBomb(session.mask, session.fruits, session.ice, center);
  return { ...finishItemClear(session, 'bomb', blasted, rng), blasted };
}

export function applyPistolUse(session, target, rng = Math.random) {
  if (itemCount(session.items, 'pistol') <= 0) return { ok: false, session };
  if (!canPayMoveCost(session, 'pistol')) return { ok: false, session, reason: 'moves' };
  const shot = applyPistol(session.mask, session.fruits, session.ice, target);
  if (!shot.ok || shot.eliminated.length === 0) return { ok: false, session };
  return { ...finishItemClear(session, 'pistol', shot, rng), shot };
}

function fillKinds(mask, kinds, rng) {
  return mask.map((row) => row.map((cell) => (cell ? randomFruit(rng, kinds) : null)));
}

function placeLegalTriangle(session) {
  const kinds = session.kinds || kindsForLevel(session.level || 1);
  const kind = kinds[0];
  for (const entry of getTriangleCache(session.mask.length)) {
    const open = entry.vertices.every((point) => (
      session.mask[point.y]?.[point.x] && !session.ice[point.y][point.x]
    ));
    if (!open) continue;
    const fruits = session.mask.map((row, y) => row.map((cell, x) => (
      cell ? kind : session.fruits[y][x]
    )));
    for (const point of entry.vertices) fruits[point.y][point.x] = kind;
    if (hasValidTriangle(session.mask, fruits, session.ice)) return fruits;
  }
  return null;
}

export function refreshBoardFruits(session, rng = Math.random) {
  const kinds = session.kinds || kindsForLevel(session.level || 1);
  for (let attempt = 0; attempt < EndlessModeConfig.maxRefreshAttempts; attempt += 1) {
    const fruits = fillKinds(session.mask, kinds, rng);
    if (hasValidTriangle(session.mask, fruits, session.ice)) {
      return { ok: true, fruits, fallback: false, attempts: attempt + 1 };
    }
  }
  const fruits = placeLegalTriangle(session);
  if (!fruits) return { ok: false, fruits: session.fruits, fallback: true, attempts: EndlessModeConfig.maxRefreshAttempts };
  return { ok: true, fruits, fallback: true, attempts: EndlessModeConfig.maxRefreshAttempts };
}

export function applyMedkit(session, rng = Math.random) {
  if (itemCount(session.items, 'medkit') <= 0) return { ok: false, session, reason: 'none' };
  const refreshed = refreshBoardFruits(session, rng);
  if (!refreshed.ok) return { ok: false, session, reason: 'refresh' };
  const spent = spendItem(session.items, 'medkit');
  if (!spent.spent) return { ok: false, session, reason: 'none' };
  const gain = EndlessModeConfig.medkitMoveGain;
  let next = {
    ...session,
    fruits: refreshed.fruits,
    items: spent.items,
    moves: session.mode === 'test' ? session.moves : session.moves + gain,
    movesExhausted: false,
    noMoves: false,
    stats: session.stats
      ? {
        ...session.stats,
        itemsUsed: { ...session.stats.itemsUsed, medkit: (session.stats.itemsUsed.medkit || 0) + 1 },
      }
      : session.stats,
  };
  next = resolveNoMoves(next, rng).session;
  return { ok: true, session: next, gain, fallback: refreshed.fallback };
}

export function tryShuffleBoard(session, rng = Math.random) {
  let fruits = session.fruits;
  for (let attempt = 0; attempt < EndlessModeConfig.maxShuffleAttempts; attempt += 1) {
    fruits = shuffleFruits(session.mask, session.fruits, rng, session.ice);
    if (hasValidTriangle(session.mask, fruits, session.ice)) {
      return { ok: true, fruits, attempts: attempt + 1 };
    }
  }
  return { ok: false, fruits: session.fruits, attempts: EndlessModeConfig.maxShuffleAttempts };
}

export function spendMagnifier(session) {
  const spent = spendItem(session.items, 'magnifier');
  if (!spent.spent) return session;
  return {
    ...session,
    items: spent.items,
    stats: session.stats
      ? {
        ...session.stats,
        itemsUsed: { ...session.stats.itemsUsed, magnifier: (session.stats.itemsUsed.magnifier || 0) + 1 },
      }
      : session.stats,
  };
}

export function hasRescueItem(session) {
  if (itemCount(session.items, 'medkit') > 0) return true;
  return itemCount(session.items, 'bomb') > 0 || itemCount(session.items, 'pistol') > 0;
}

export function endGame(session, reason) {
  return {
    ...session,
    gameOver: true,
    movesExhausted: false,
    endReason: reason,
    noMoves: false,
    stats: session.stats
      ? { ...session.stats, endedAt: Date.now() }
      : session.stats,
  };
}

export function autoReleaseMedkit(session, rng = Math.random) {
  if (!session || session.mode === 'test' || session.gameOver) {
    return { ok: false, session, released: false };
  }
  if (session.moves > 0 || itemCount(session.items, 'medkit') <= 0) {
    return { ok: false, session, released: false };
  }
  const healed = applyMedkit(session, rng);
  if (!healed.ok) return { ok: false, session, released: false };
  return { ok: true, session: healed.session, released: true, gain: healed.gain };
}

export function resolveNoMoves(session, rng = Math.random) {
  if (session.gameOver) return { session, autoShuffled: false, medkitReleased: false };
  if (session.mode === 'test') {
    return { session: { ...session, noMoves: false, movesExhausted: false }, autoShuffled: false, medkitReleased: false };
  }
  if (session.moves <= 0) {
    const released = autoReleaseMedkit(session, rng);
    if (released.released) {
      return { session: released.session, autoShuffled: false, medkitReleased: true };
    }
    return { session: endGame(session, 'moves'), autoShuffled: false, medkitReleased: false };
  }
  if (hasValidTriangle(session.mask, session.fruits, session.ice)) {
    return { session: { ...session, noMoves: false, movesExhausted: false }, autoShuffled: false, medkitReleased: false };
  }
  if (hasRescueItem(session)) {
    return { session: { ...session, noMoves: true }, autoShuffled: false, medkitReleased: false };
  }
  if (session.moves < EndlessModeConfig.autoShuffleCost) {
    return { session: endGame({ ...session, noMoves: true }, 'no-moves-for-shuffle'), autoShuffled: false, medkitReleased: false };
  }
  const shuffled = tryShuffleBoard(session, rng);
  if (!shuffled.ok) {
    return { session: endGame({ ...session, noMoves: true }, 'no-valid-board'), autoShuffled: false, medkitReleased: false };
  }
  let next = {
    ...session,
    fruits: shuffled.fruits,
    moves: session.moves - EndlessModeConfig.autoShuffleCost,
    noMoves: false,
    stats: {
      ...session.stats,
      movesSpent: session.stats.movesSpent + EndlessModeConfig.autoShuffleCost,
    },
  };
  if (next.moves <= 0) {
    const released = autoReleaseMedkit(next, rng);
    if (released.released) return { session: released.session, autoShuffled: true, medkitReleased: true };
    next = endGame(next, 'moves');
  }
  return { session: next, autoShuffled: true, medkitReleased: false };
}
