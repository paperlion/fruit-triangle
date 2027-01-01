export function clearFeedbackTier(clearedCount) {
  const count = Math.max(0, Math.floor(Number(clearedCount) || 0));
  if (count >= 40) return { id: 'perfect', min: 40, label: '完美消除', tone: 'perfect' };
  if (count >= 25) return { id: 'great', min: 25, label: '太棒了', tone: 'great' };
  if (count >= 15) return { id: 'good', min: 15, label: '精彩', tone: 'good' };
  if (count >= 6) return { id: 'nice', min: 6, label: '', tone: 'nice' };
  if (count >= 3) return { id: 'plain', min: 3, label: '', tone: 'plain' };
  return { id: 'none', min: 0, label: '', tone: 'none' };
}

export function shouldShowClearBanner(clearedCount) {
  return Boolean(clearFeedbackTier(clearedCount).label);
}
