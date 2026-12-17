export interface Point {
  x: number;
  y: number;
}

export function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Fraction of target points that lie within `tolerance` of any drawn stroke.
 * Targets are sampled along the ideal letter path; drawn is the set of
 * freehand strokes (each a polyline of points).
 */
export function coverageOfTargets(
  targets: readonly Point[],
  drawn: readonly (readonly Point[])[],
  tolerance: number,
): number {
  if (targets.length === 0 || drawn.length === 0) return 0;
  let covered = 0;
  for (const t of targets) {
    if (nearestDistance(t, drawn) <= tolerance) covered++;
  }
  return covered / targets.length;
}

export function nearestDistance(t: Point, strokes: readonly (readonly Point[])[]): number {
  let best = Infinity;
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const d = pointToSegmentDistance(t, stroke[i], stroke[i + 1]);
      if (d < best) best = d;
      if (best === 0) return 0;
    }
  }
  return best;
}
