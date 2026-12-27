export const CUP_CAPACITY = 100;

export function juiceFromClear(count) {
  const cleared = Math.max(0, Number(count) || 0);
  if (cleared <= 0) return 0;
  return Math.min(78, Math.round(6 + cleared * 2.2));
}

export function pourJuice(fill, amount) {
  const start = Math.max(0, Math.min(CUP_CAPACITY, Number(fill) || 0));
  const add = Math.max(0, Number(amount) || 0);
  const total = start + add;
  if (total < CUP_CAPACITY) {
    return { fill: total, replaced: false, leftover: 0 };
  }
  return {
    fill: Math.min(CUP_CAPACITY, total - CUP_CAPACITY),
    replaced: true,
    leftover: Math.max(0, total - CUP_CAPACITY),
  };
}

export function formatGrouped(value) {
  return Math.max(0, Math.floor(Number(value) || 0)).toLocaleString('en-US');
}
