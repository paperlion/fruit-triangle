import { writeFileSync } from 'node:fs';
import { refundForClear } from './EndlessModeConfig.js';
import { createEndlessSession, applyTriangleClear, applyBombUse, applyPistolUse, applyMedkit } from './endless.js';
import { findAllValidTriangles, hasValidTriangle } from './triangleSearch.js';
import { itemCount } from './items.js';
import { claimAllJuiceRewards } from './juice.js';
import { TROPHY_TIERS } from './trophies.js';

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
  return triangles.reduce((best, row) => {
    const refund = refundForClear(row.cleared);
    const bestRefund = refundForClear(best.cleared);
    if (refund !== bestRefund) return refund > bestRefund ? row : best;
    return row.score > best.score ? row : best;
  });
}

function rescue(session, rng) {
  if (hasValidTriangle(session.mask, session.fruits, session.ice)) return session;
  if (itemCount(session.items, 'bomb') > 0) {
    return claimAllJuiceRewards(applyBombUse(session, { x: 4, y: 4 }, rng).session, rng).session;
  }
  if (itemCount(session.items, 'pistol') > 0) {
    return claimAllJuiceRewards(applyPistolUse(session, { x: 0, y: 0 }, rng).session, rng).session;
  }
  if (itemCount(session.items, 'medkit') > 0) {
    const healed = applyMedkit(session, rng);
    if (healed.ok) return healed.session;
  }
  return session;
}

function play(strategy, seed, turnCap) {
  const rng = seeded(seed);
  let session = createEndlessSession(rng);
  let turns = 0;
  let largest = 0;
  while (!session.gameOver && turns < turnCap) {
    session = rescue(session, rng);
    if (session.gameOver || session.movesExhausted) break;
    const triangles = findAllValidTriangles(session.mask, session.fruits, session.ice);
    const pick = choose(strategy, triangles, rng);
    if (!pick) break;
    const result = applyTriangleClear(session, pick.vertices, rng);
    if (!result.ok) break;
    session = claimAllJuiceRewards(result.session, rng).session;
    largest = Math.max(largest, pick.cleared);
    turns += 1;
  }
  return {
    score: session.score,
    turns,
    level: session.level,
    fruitCleared: session.stats?.fruitCleared || 0,
    juiceRewards: session.stats?.juiceRewards || 0,
    largestClear: largest,
    ended: session.gameOver,
    reason: session.endReason || (turns >= turnCap ? 'turn-cap' : 'stopped'),
  };
}

function summarize(rows) {
  const scores = rows.map((row) => row.score).sort((a, b) => a - b);
  const pick = (p) => scores[Math.min(scores.length - 1, Math.floor((scores.length - 1) * p))];
  const avg = (key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  const rate = (score) => rows.filter((row) => row.score >= score).length / rows.length;
  return {
    games: rows.length,
    avgScore: Number(avg('score').toFixed(1)),
    p50Score: pick(0.5),
    p90Score: pick(0.9),
    avgTurns: Number(avg('turns').toFixed(2)),
    avgLevel: Number(avg('level').toFixed(2)),
    avgFruitCleared: Number(avg('fruitCleared').toFixed(1)),
    avgJuiceRewards: Number(avg('juiceRewards').toFixed(2)),
    avgLargestClear: Number(avg('largestClear').toFixed(2)),
    ended: rows.filter((row) => row.ended).length,
    turnCapHits: rows.filter((row) => row.reason === 'turn-cap').length,
    reasons: rows.reduce((map, row) => {
      map[row.reason] = (map[row.reason] || 0) + 1;
      return map;
    }, {}),
    bronzeRate: Number(rate(TROPHY_TIERS[0].score).toFixed(4)),
    silverRate: Number(rate(TROPHY_TIERS[1].score).toFixed(4)),
    goldRate: Number(rate(TROPHY_TIERS[2].score).toFixed(4)),
  };
}

const started = Date.now();
const randomGames = [];
for (let i = 0; i < 10000; i += 1) {
  randomGames.push(play('random', 1000 + i * 17, 4000));
}
const skilledGames = [];
for (let i = 0; i < 400; i += 1) {
  skilledGames.push(play('refund-then-score', 1000 + i * 17, 2000));
}

const report = {
  seedRule: '1000 + i * 17',
  elapsedMs: Date.now() - started,
  note: 'Balance numbers were not changed. Random play ends when moves run out. Refund-seeking play can stay alive through the turn cap.',
  randomUntilEnd: { strategy: 'random', turnCap: 4000, ...summarize(randomGames) },
  refundSeeking: { strategy: 'refund-then-score', turnCap: 2000, ...summarize(skilledGames) },
};

writeFileSync(new URL('../../balance-report.json', import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
