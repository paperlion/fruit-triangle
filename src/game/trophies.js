export const TROPHY_TIERS = [
  { id: 'bronze', score: 100000, label: '铜奖杯', unlock: '单局 100,000 分' },
  { id: 'silver', score: 1000000, label: '银奖杯', unlock: '单局 1,000,000 分' },
  { id: 'gold', score: 10000000, label: '金奖杯', unlock: '单局 10,000,000 分' },
];

export function emptyTrophies() {
  return { bronze: 0, silver: 0, gold: 0 };
}

export function normalizeTrophies(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    bronze: Math.max(0, Number(source.bronze) || 0),
    silver: Math.max(0, Number(source.silver) || 0),
    gold: Math.max(0, Number(source.gold) || 0),
  };
}

export function normalizeAwarded(list) {
  const have = new Set(Array.isArray(list) ? list : []);
  return TROPHY_TIERS.filter((tier) => have.has(tier.id)).map((tier) => tier.id);
}

export function pendingTrophies(score, awarded) {
  const have = new Set(normalizeAwarded(awarded));
  const total = Number(score) || 0;
  return TROPHY_TIERS.filter((tier) => total >= tier.score && !have.has(tier.id));
}

export function applyTrophyAwards(records, session) {
  const awarded = normalizeAwarded(session?.awardedTrophies);
  const gained = pendingTrophies(session?.score, awarded);
  const trophies = normalizeTrophies(records?.trophies);
  if (!gained.length) {
    return {
      records: { ...records, trophies },
      awardedTrophies: awarded,
      gained: [],
    };
  }
  for (const tier of gained) trophies[tier.id] += 1;
  return {
    records: { ...records, trophies },
    awardedTrophies: [...awarded, ...gained.map((tier) => tier.id)],
    gained,
  };
}
