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

/** Cell-center test: strictly inside, never on an edge or vertex. */
export function isStrictlyInside(point, a, b, c) {
  const o1 = orient(a, b, point);
  const o2 = orient(b, c, point);
  const o3 = orient(c, a, point);
  if (o1 === 0 || o2 === 0 || o3 === 0) return false;
  const hasNeg = o1 < 0 || o2 < 0 || o3 < 0;
  const hasPos = o1 > 0 || o2 > 0 || o3 > 0;
  return !(hasNeg && hasPos);
}

export function findRightAngleVertex(a, b, c) {
  if (isRightIsoscelesAt(a, b, c)) return a;
  if (isRightIsoscelesAt(b, a, c)) return b;
  if (isRightIsoscelesAt(c, a, b)) return c;
  return null;
}
