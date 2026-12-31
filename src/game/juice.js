import { EndlessModeConfig } from './EndlessModeConfig.js';
import { DROPPABLE_ITEMS, addItem, normalizeItems } from './items.js';

export function juiceCapacity() {
  return EndlessModeConfig.juiceCapacity;
}

export function juiceFromClear(count) {
  const cleared = Math.max(0, Math.floor(Number(count) || 0));
  return cleared * EndlessModeConfig.juicePerFruit;
}

export function normalizeJuice(value) {
  const amount = Math.floor(Number(value) || 0);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return amount;
}

export function normalizePendingRewards(value) {
  const count = Math.floor(Number(value) || 0);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return count;
}

/**
 * Each cleared fruit adds juice. A full cup overflows into the next cup.
 * Capacity is EndlessModeConfig.juiceCapacity, currently 200.
 */
export function pourJuice(fill, amount) {
  const capacity = juiceCapacity();
  const start = normalizeJuice(fill);
  const add = normalizeJuice(amount);
  const total = start + add;
  const cups = Math.floor(total / capacity);
  const leftover = total % capacity;
  return {
    fill: leftover,
    cups,
    replaced: cups > 0,
    leftover,
  };
}

/**
 * Fold stored juice that reaches or passes capacity into pending cup rewards.
 * Older saves can hold more than one cup under the current capacity.
 */
export function settleJuice(juice, pendingJuiceRewards) {
  const poured = pourJuice(juice, 0);
  return {
    juice: poured.fill,
    pendingJuiceRewards: normalizePendingRewards(pendingJuiceRewards) + poured.cups,
  };
}

export function addClearedJuice(session, clearedCount) {
  if (!session) return session;
  const added = juiceFromClear(clearedCount);
  if (added <= 0) {
    return {
      ...session,
      juice: normalizeJuice(session.juice),
      pendingJuiceRewards: normalizePendingRewards(session.pendingJuiceRewards),
    };
  }
  const poured = pourJuice(session.juice, added);
  return {
    ...session,
    juice: poured.fill,
    pendingJuiceRewards: normalizePendingRewards(session.pendingJuiceRewards) + poured.cups,
  };
}

function pickWeighted(weights, rng) {
  const entries = DROPPABLE_ITEMS.map((type) => [type, weights[type] || 0]);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * (total || 1);
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll < 0) return type;
  }
  return entries[entries.length - 1][0];
}

export function rollJuiceReward(rng = Math.random) {
  if (rng() >= EndlessModeConfig.juiceItemChance) return null;
  return pickWeighted(EndlessModeConfig.juiceRewardWeights, rng);
}

/**
 * Claim one finished-cup reward. Pending count is stored on the session so
 * continue cannot grant the same cup twice.
 */
export function claimJuiceReward(session, rng = Math.random) {
  const pending = normalizePendingRewards(session?.pendingJuiceRewards);
  if (!session || pending <= 0) {
    return { session, item: null, claimed: false };
  }
  const item = rollJuiceReward(rng);
  const added = item ? addItem(session.items, item) : { items: normalizeItems(session.items) };
  const stats = session.stats
    ? {
      ...session.stats,
      juiceRewards: (session.stats.juiceRewards || 0) + 1,
      itemsGained: item
        ? {
          ...session.stats.itemsGained,
          [item]: (session.stats.itemsGained?.[item] || 0) + 1,
        }
        : session.stats.itemsGained,
    }
    : session.stats;
  return {
    claimed: true,
    item,
    session: {
      ...session,
      items: added.items,
      score: (Number(session.score) || 0) + EndlessModeConfig.juiceDrinkScore,
      pendingJuiceRewards: pending - 1,
      stats,
    },
  };
}

export function claimAllJuiceRewards(session, rng = Math.random) {
  let next = {
    ...session,
    items: normalizeItems(session.items),
    juice: normalizeJuice(session.juice),
    pendingJuiceRewards: normalizePendingRewards(session.pendingJuiceRewards),
  };
  const items = [];
  while (next.pendingJuiceRewards > 0) {
    const claimed = claimJuiceReward(next, rng);
    if (!claimed.claimed) break;
    next = claimed.session;
    items.push(claimed.item);
  }
  return { session: next, items };
}

export function juiceFillRatio(juice) {
  return Math.max(0, Math.min(1, normalizeJuice(juice) / juiceCapacity()));
}

export function formatGrouped(value) {
  return Math.max(0, Math.floor(Number(value) || 0)).toLocaleString('en-US');
}
