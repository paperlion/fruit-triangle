/**
 * Grid geometry for isosceles right triangles.
 * Cells use integer coordinates (x = column, y = row).
 */

export function orient(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function samePoint(a, b) {
  return a.x === b.x && a.y === b.y;
}

function legFrom(origin, point) {
  return { x: point.x - origin.x, y: point.y - origin.y };
}

function isRightIsoscelesAt(origin, p, q) {
  const u = legFrom(origin, p);
  const v = legFrom(origin, q);
  const lenU = u.x * u.x + u.y * u.y;
  const lenV = v.x * v.x + v.y * v.y;
  if (lenU === 0 || lenV === 0 || lenU !== lenV) return false;
  return u.x * v.x + u.y * v.y === 0;
}

/** True when the three distinct points form an isosceles right triangle. */
export function isIsoscelesRightTriangle(a, b, c) {
  if (samePoint(a, b) || samePoint(a, c) || samePoint(b, c)) return false;
  return (
    isRightIsoscelesAt(a, b, c) ||
    isRightIsoscelesAt(b, a, c) ||
    isRightIsoscelesAt(c, a, b)
  );
}

/**
 * Clear test for fruit point P against triangle A, B, C.
 * d1 = AB × AP, d2 = BC × BP, d3 = CA × CP.
 * P is cleared when the three values are all >= 0 or all <= 0.
 */
export function crossProducts(a, b, c, p) {
  return {
    d1: orient(a, b, p),
    d2: orient(b, c, p),
    d3: orient(c, a, p),
  };
}

export function isInsideOrOnBoundary(p, a, b, c) {
  const { d1, d2, d3 } = crossProducts(a, b, c, p);
  const allNonNegative = d1 >= 0 && d2 >= 0 && d3 >= 0;
  const allNonPositive = d1 <= 0 && d2 <= 0 && d3 <= 0;
  return allNonNegative || allNonPositive;
}

export function findRightAngleVertex(a, b, c) {
  if (isRightIsoscelesAt(a, b, c)) return a;
  if (isRightIsoscelesAt(b, a, c)) return b;
  if (isRightIsoscelesAt(c, a, b)) return c;
  return null;
}

/** Euclidean leg length from the right-angle vertex to one endpoint. */
export function triangleSideLength(a, b, c) {
  const right = findRightAngleVertex(a, b, c);
  if (!right) return 0;
  const end = samePoint(right, a) ? b : a;
  return Math.hypot(end.x - right.x, end.y - right.y);
}

/** Diagonal when the legs are neither horizontal nor vertical. */
export function isDiagonalTriangle(a, b, c) {
  const right = findRightAngleVertex(a, b, c);
  if (!right) return false;
  const ends = [a, b, c].filter((point) => !samePoint(point, right));
  return ends.every((point) => point.x !== right.x && point.y !== right.y);
}
