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

/* ------------------------------------------------------------------ */
/* Outline-based tracing evaluation (v0.6.0)                           */
/*                                                                     */
/* The guide shapes are the REAL Vazirmatn glyph outlines (generated   */
/* by scripts/generate-handwriting.py), so accuracy is now measured    */
/* the way a teacher would check a worksheet: how much of the child's  */
/* ink landed INSIDE the letter outline. The old path-following       */
/* metric punished children for writing smooth letters against zigzag  */
/* schematic shapes — the root cause of «دقت پایینه».                  */
/* ------------------------------------------------------------------ */

/** Quadratic sampling density per Q segment when flattening a path. */
const Q_STEPS = 14;

/**
 * Flatten an M/L/Q/Z path into a polyline. Works with every contour the
 * generator emits (TrueType quadratic outlines), in any environment —
 * no SVG geometry API needed, so it also runs in jsdom tests.
 */
export function flattenPath(d: string): Point[] {
  const pts: Point[] = [];
  const tokens = d.match(/([MLQZ])([^MLQZ]*)/g) ?? [];
  let cur: Point = { x: 0, y: 0 };
  for (const token of tokens) {
    const cmd = token[0];
    const nums = token.slice(1).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    if (cmd === 'M') {
      cur = { x: nums[0] ?? 0, y: nums[1] ?? 0 };
      pts.push(cur);
    } else if (cmd === 'L') {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        cur = { x: nums[i], y: nums[i + 1] };
        pts.push(cur);
      }
    } else if (cmd === 'Q') {
      for (let i = 0; i + 3 < nums.length; i += 4) {
        const c = { x: nums[i], y: nums[i + 1] };
        const end = { x: nums[i + 2], y: nums[i + 3] };
        for (let s = 1; s <= Q_STEPS; s++) {
          const t = s / Q_STEPS;
          const mt = 1 - t;
          pts.push({
            x: mt * mt * cur.x + 2 * mt * t * c.x + t * t * end.x,
            y: mt * mt * cur.y + 2 * mt * t * c.y + t * t * end.y,
          });
        }
        cur = end;
      }
    } else if (cmd === 'Z') {
      if (pts.length > 0) pts.push(pts[0]);
    }
  }
  return pts;
}

/** Even-odd ray casting — winding order does not matter. */
export function pointInPolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersects = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Sum of segment lengths of a polyline. */
export function polylineLength(pts: readonly Point[]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return len;
}

/** Vertex average of a small closed polygon (the dot diamonds). */
export function polygonCentroid(polygon: readonly Point[]): Point {
  let x = 0;
  let y = 0;
  for (const p of polygon) {
    x += p.x;
    y += p.y;
  }
  const n = Math.max(1, polygon.length);
  return { x: x / n, y: y / n };
}

export interface TraceCheckResult {
  /** Share (0..1) of drawn points that landed inside the outlines. */
  accuracy: number;
  /** Every dot ring (ب ت ث …) received a tap near its center. */
  dotsOk: boolean;
  /** Enough ink was drawn that a single stray tap cannot pass. */
  inkEnough: boolean;
}

export interface TraceEvalOptions {
  /** Distance outside an outline that still counts as inside (kid-kind grace). */
  grace: number;
  /** Minimum total drawn ink length for the attempt to be evaluated. */
  minInk: number;
  /** Radius around a dot center that counts as a successful tap. */
  dotRadius: number;
}

interface StrokeLike {
  d: string;
  dot?: boolean;
}

/**
 * Evaluate a tracing attempt against the letter's real outlines:
 * - accuracy  = share of drawn points inside (or within `grace` of) any
 *   outline — filling the letter counts, wobbling outside does not.
 * - dotsOk    = each dot of the letter was tapped.
 * - inkEnough = total ink length ≥ minInk, so a single tap never passes.
 */
export function evaluateTracing(
  strokes: readonly StrokeLike[],
  drawn: readonly (readonly Point[])[],
  opts: TraceEvalOptions,
): TraceCheckResult {
  const flat = drawn.flat();
  if (flat.length === 0) return { accuracy: 0, dotsOk: strokes.every((s) => !s.dot), inkEnough: false };

  const polygons = strokes.map((s) => ({ dot: s.dot === true, pts: flattenPath(s.d) }));
  const shapes = polygons.filter((p) => p.pts.length >= 3).map((p) => p.pts);

  let inside = 0;
  for (const p of flat) {
    if (shapes.some((poly) => pointInPolygon(p, poly)) || nearestDistance(p, shapes) <= opts.grace) {
      inside++;
    }
  }
  const accuracy = inside / flat.length;

  const dotPolys = polygons.filter((p) => p.dot && p.pts.length >= 3);
  let dotsOk = true;
  for (const dp of dotPolys) {
    const c = polygonCentroid(dp.pts);
    if (nearestDistance(c, drawn) > opts.dotRadius) dotsOk = false;
  }

  const ink = drawn.reduce((sum, pts) => sum + polylineLength(pts), 0);
  return { accuracy, dotsOk, inkEnough: ink >= opts.minInk };
}

/**
 * Where to place the green «شروع» marker: the rightmost point of the
 * biggest (body) outline — Persian letters start on the right.
 */
export function traceStartPoint(strokes: readonly StrokeLike[]): Point | null {
  let best: { area: number; pts: Point[] } | null = null;
  for (const s of strokes) {
    if (s.dot) continue;
    const pts = flattenPath(s.d);
    if (pts.length < 3) continue;
    const area = Math.abs(shoelaceArea(pts));
    if (!best || area > best.area) best = { area, pts };
  }
  if (!best) return null;
  let start = best.pts[0];
  for (const p of best.pts) {
    if (p.x > start.x + 0.01 || (Math.abs(p.x - start.x) <= 0.01 && p.y < start.y)) start = p;
  }
  return start;
}

function shoelaceArea(pts: readonly Point[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    area += p.x * q.y - q.x * p.y;
  }
  return area / 2;
}
