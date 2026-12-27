import { refundForClear } from './EndlessModeConfig.js';
import { createEndlessSession, applyTriangleClear, applyBombUse, applyPistolUse, applyMedkit } from './endless.js';
import { findAllValidTriangles, hasValidTriangle } from './triangleSearch.js';
import { itemCount } from './items.js';
import { claimAllJuiceRewards } from './juice.js';

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function choose(strategy, triangles, rng) {
  if (triangles.length === 0) return null;
  if (strategy === 'random') return triangles[Math.floor(rng() * triangles.length)];
  if (strategy === 'cover') {
    return triangles.reduce((best, row) => (row.cleared > best.cleared ? row : best));
  }
  if (strategy === 'score') {
    return triangles.reduce((best, row) => (row.score > best.score ? row : best));
  }
  return triangles.reduce((best, row) => {
    const refund = refundForClear(row.cleared);
    const bestRefund = refundForClear(best.cleared);
    if (refund !== bestRefund) return refund > bestRefund ? row : best;
    return row.score > best.score ? row : best;
  });
}

function rescue(session, rng) {
  if (hasValidTriangle(session.mask, session.fruits, session.ice)) return session;
  if (session.movesExhausted && itemCount(session.items, 'medkit') > 0) {
    const healed = applyMedkit(session, rng);
    if (healed.ok) return healed.session;
  }
  if (itemCount(session.items, 'bomb') > 0 && session.moves >= 1) {
    return claimAllJuiceRewards(applyBombUse(session, { x: 4, y: 4 }, rng).session, rng).session;
  }
  if (itemCount(session.items, 'pistol') > 0 && session.moves >= 1) {
    return claimAllJuiceRewards(applyPistolUse(session, { x: 0, y: 0 }, rng).session, rng).session;
  }
  if (itemCount(session.items, 'medkit') > 0) {
    const healed = applyMedkit(session, rng);
    if (healed.ok) return healed.session;
  }
  return session;
}

function play(strategy, seed, turnCap = 400) {
  const rng = seeded(seed);
  let session = createEndlessSession(rng);
  let turns = 0;
  let noMoveEvents = 0;
  let fullMoveTurns = 0;
  while (!session.gameOver && turns < turnCap) {
    if (session.movesExhausted) session = rescue(session, rng);
    else session = rescue(session, rng);
    if (session.gameOver || session.movesExhausted) break;
    const triangles = findAllValidTriangles(session.mask, session.fruits, session.ice);
    const pick = choose(strategy, triangles, rng);
    if (!pick) {
      noMoveEvents += 1;
      break;
    }
    const result = applyTriangleClear(session, pick.vertices, rng);
    if (!result.ok) break;
    session = claimAllJuiceRewards(result.session, rng).session;
    turns += 1;
    if (session.moves >= 30) fullMoveTurns += 1;
    if (session.noMoves) noMoveEvents += 1;
  }
  return {
    strategy,
    seed,
    turns,
    score: session.score,
    level: session.level,
    itemsGained: session.stats.itemsGained,
    juiceRewards: session.stats.juiceRewards || 0,
    fruitCleared: session.stats.fruitCleared || 0,
    itemsUsed: session.stats.itemsUsed,
    netMoves: session.stats.movesSpent - session.stats.movesRefunded,
    noMoveEvents,
    fullMoveTurns,
    ended: session.gameOver,
    reason: session.endReason || (turns >= turnCap ? 'turn-cap' : 'stopped'),
    movesLeft: session.moves,
  };
}

const strategies = ['random', 'cover', 'score', 'refund'];
const games = [];
for (const strategy of strategies) {
  for (let i = 0; i < 12; i += 1) {
    games.push(play(strategy, 1000 + i * 17));
  }
}

function avg(rows, key) {
  return rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
}

const report = strategies.map((strategy) => {
  const rows = games.filter((game) => game.strategy === strategy);
  return {
    strategy,
    games: rows.length,
    avgTurns: Number(avg(rows, 'turns').toFixed(2)),
    avgScore: Number(avg(rows, 'score').toFixed(1)),
    avgLevel: Number(avg(rows, 'level').toFixed(2)),
    avgNetMoves: Number(avg(rows, 'netMoves').toFixed(2)),
    avgNoMove: Number(avg(rows, 'noMoveEvents').toFixed(2)),
    avgJuiceRewards: Number(avg(rows, 'juiceRewards').toFixed(2)),
    avgFruitCleared: Number(avg(rows, 'fruitCleared').toFixed(1)),
    fullMoveShare: Number((rows.reduce((sum, row) => sum + row.fullMoveTurns, 0) / Math.max(1, rows.reduce((sum, row) => sum + row.turns, 0))).toFixed(3)),
    ended: rows.filter((row) => row.ended).length,
    reasons: rows.reduce((map, row) => {
      map[row.reason] = (map[row.reason] || 0) + 1;
      return map;
    }, {}),
    itemsGained: rows.reduce((map, row) => {
      for (const [key, value] of Object.entries(row.itemsGained)) map[key] = (map[key] || 0) + value;
      return map;
    }, {}),
    itemsUsed: rows.reduce((map, row) => {
      for (const [key, value] of Object.entries(row.itemsUsed)) map[key] = (map[key] || 0) + value;
      return map;
    }, {}),
  };
});

console.log(JSON.stringify({ seedBase: 1000, games: games.length, report }, null, 2));
