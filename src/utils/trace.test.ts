import { describe, expect, it } from 'vitest';
import { coverageOfTargets, nearestDistance, pointToSegmentDistance } from './trace';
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
