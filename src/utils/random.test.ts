import { describe, expect, it } from 'vitest';
import { mulberry32, pickUnique, randInt, shuffle } from './random';

describe('mulberry32', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
  });

  it('produces values in [0,1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds diverge', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('randInt', () => {
  it('stays within [min,max] inclusive', () => {
    const rng = mulberry32(123);
    for (let i = 0; i < 500; i++) {
      const v = randInt(rng, 3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
      expect(Number.isInteger(v)).toBe(true);
    }
  });
});

describe('shuffle', () => {
  it('does not mutate input and keeps all items', () => {
    const rng = mulberry32(5);
    const input = [1, 2, 3, 4, 5, 6, 7];
    const out = shuffle(rng, input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...out].sort((x, y) => x - y)).toEqual(input);
  });

  it('is deterministic', () => {
    expect(shuffle(mulberry32(9), [1, 2, 3])).toEqual(shuffle(mulberry32(9), [1, 2, 3]));
  });
});

describe('pickUnique', () => {
  it('returns distinct items', () => {
    const rng = mulberry32(11);
    const out = pickUnique(rng, ['a', 'b', 'c', 'd', 'e'], 3);
    expect(new Set(out).size).toBe(3);
  });

  it('throws when count exceeds pool', () => {
    expect(() => pickUnique(mulberry32(1), [1, 2], 5)).toThrow();
  });
});
