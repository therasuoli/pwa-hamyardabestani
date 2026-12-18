import { describe, expect, it } from 'vitest';
import {
  coverageOfTargets,
  evaluateTracing,
  flattenPath,
  nearestDistance,
  pointInPolygon,
  pointToSegmentDistance,
  polylineLength,
  traceStartPoint,
} from './trace';
import type { Point } from './trace';

describe('pointToSegmentDistance', () => {
  it('is 0 on the segment', () => {
    expect(pointToSegmentDistance({ x: 5, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(0);
  });

  it('measures perpendicular distance', () => {
    expect(pointToSegmentDistance({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
  });

  it('clamps beyond endpoints', () => {
    expect(pointToSegmentDistance({ x: -4, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(4);
  });
});

describe('nearestDistance', () => {
  it('finds minimum across strokes', () => {
    const strokes: Point[][] = [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      [
        { x: 10, y: 10 },
        { x: 12, y: 10 },
      ],
    ];
    expect(nearestDistance({ x: 0.5, y: 0.5 }, strokes)).toBeCloseTo(0.5);
  });
});

describe('coverageOfTargets', () => {
  const line: Point[] = [
    { x: 0, y: 0 },
    { x: 5, y: 0 },
    { x: 10, y: 0 },
  ];

  it('returns 1 when drawn stroke covers all targets', () => {
    const drawn: Point[][] = [
      [
        { x: 0, y: 0.5 },
        { x: 10, y: 0.5 },
      ],
    ];
    expect(coverageOfTargets(line, drawn, 2)).toBe(1);
  });

  it('returns 0 when drawn stroke is far away', () => {
    const drawn: Point[][] = [
      [
        { x: 0, y: 50 },
        { x: 10, y: 50 },
      ],
    ];
    expect(coverageOfTargets(line, drawn, 2)).toBe(0);
  });

  it('is partial when only part of the path is traced', () => {
    const manyTargets: Point[] = Array.from({ length: 10 }, (_, i) => ({ x: i, y: 0 }));
    const drawn: Point[][] = [
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ],
    ];
    const cov = coverageOfTargets(manyTargets, drawn, 1);
    expect(cov).toBeGreaterThan(0.3);
    expect(cov).toBeLessThan(0.7);
  });

  it('returns 0 with no drawn strokes', () => {
    expect(coverageOfTargets(line, [], 2)).toBe(0);
  });
});

describe('flattenPath', () => {
  it('flattens lines and closed paths', () => {
    const pts = flattenPath('M10,10 L30,10 L30,30 Z');
    expect(pts.length).toBeGreaterThanOrEqual(4);
    expect(pts[0]).toEqual({ x: 10, y: 10 });
    expect(pts[pts.length - 1]).toEqual({ x: 10, y: 10 }); // Z closes the loop
  });

  it('samples quadratics between their endpoints', () => {
    const pts = flattenPath('M0,0 Q10,0 20,0');
    // straight-line quad → all sampled points sit on y=0, x between 0 and 20
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 20, y: 0 });
    for (const p of pts) {
      expect(p.y).toBe(0);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(20);
    }
  });
});

describe('pointInPolygon', () => {
  const square: Point[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];

  it('detects inside and outside (winding order irrelevant)', () => {
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, square)).toBe(false);
    const reversed = [...square].reverse();
    expect(pointInPolygon({ x: 5, y: 5 }, reversed)).toBe(true);
  });
});

describe('polylineLength', () => {
  it('sums segment lengths', () => {
    expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }])).toBe(7);
  });
});

describe('evaluateTracing', () => {
  // A hollow square outline: 0..40 in both axes, like a big letter body.
  const square = 'M0,0 L40,0 L40,40 L0,40 Z';
  const opts = { grace: 2, minInk: 20, dotRadius: 8 };

  it('gives full accuracy for ink drawn inside the outline', () => {
    const drawn: Point[][] = [[{ x: 10, y: 20 }, { x: 30, y: 20 }]];
    const res = evaluateTracing([{ d: square }], drawn, opts);
    expect(res.accuracy).toBe(1);
    expect(res.dotsOk).toBe(true);
    expect(res.inkEnough).toBe(true);
  });

  it('still accepts ink slightly outside (grace for wobbly hands)', () => {
    const drawn: Point[][] = [[{ x: 41.2, y: 20 }, { x: 30, y: 20 }]];
    const res = evaluateTracing([{ d: square }], drawn, opts);
    expect(res.accuracy).toBe(1);
  });

  it('penalizes scribbles outside the letter', () => {
    const drawn: Point[][] = [[{ x: 60, y: 80 }, { x: 90, y: 90 }]];
    const res = evaluateTracing([{ d: square }], drawn, opts);
    expect(res.accuracy).toBe(0);
    expect(res.inkEnough).toBe(true);
  });

  it('requires the dots of dotted letters to be tapped', () => {
    const dot = 'M18,18 L22,18 L20,14 Z'; // small diamond above the square
    // ink far from the dot — the dot was NOT tapped
    const withoutTap: Point[][] = [[{ x: 10, y: 28 }, { x: 30, y: 28 }]];
    const res1 = evaluateTracing([{ d: square }, { d: dot, dot: true }], withoutTap, opts);
    expect(res1.dotsOk).toBe(false);

    const withTap: Point[][] = [[{ x: 10, y: 28 }, { x: 30, y: 28 }], [{ x: 20, y: 16.5 }, { x: 20, y: 16.5 }]];
    const res2 = evaluateTracing([{ d: square }, { d: dot, dot: true }], withTap, opts);
    expect(res2.dotsOk).toBe(true);
  });

  it('flags too little ink (a single tap never passes)', () => {
    const drawn: Point[][] = [[{ x: 20, y: 20 }, { x: 20.4, y: 20 }]];
    const res = evaluateTracing([{ d: square }], drawn, opts);
    expect(res.inkEnough).toBe(false);
    expect(res.accuracy).toBe(1); // the tap IS inside — ink is what fails
  });

  it('returns a zero result with nothing drawn', () => {
    const res = evaluateTracing([{ d: square }], [], opts);
    expect(res.accuracy).toBe(0);
    expect(res.inkEnough).toBe(false);
  });
});

describe('traceStartPoint', () => {
  it('picks the rightmost point of the biggest outline', () => {
    const big = 'M10,10 L40,10 L40,30 L10,30 Z';
    const small = 'M20,20 L24,20 L24,24 L20,24 Z';
    const start = traceStartPoint([{ d: big }, { d: small }]);
    expect(start).toEqual({ x: 40, y: 10 });
  });

  it('ignores dot strokes', () => {
    expect(traceStartPoint([{ d: 'M5,5 L6,5 Z', dot: true }])).toBeNull();
  });
});
