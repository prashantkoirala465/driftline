import { describe, expect, it } from 'vitest';
import { H, W, angleDelta, torusDist2, wrap, wrapDelta } from '../src/core/math';
import { Rng } from '../src/core/rng';

describe('math', () => {
  it('wraps negatives and overflow onto [0,size)', () => {
    expect(wrap(-1, 10)).toBe(9);
    expect(wrap(10, 10)).toBe(0);
    expect(wrap(25, 10)).toBe(5);
  });
  it('wrapDelta takes the shortest path across the seam', () => {
    expect(wrapDelta(W - 2, 3, W)).toBe(5);
    expect(wrapDelta(3, W - 2, W)).toBe(-5);
  });
  it('torusDist2 sees objects across opposite edges as close', () => {
    expect(torusDist2(1, 1, W - 1, H - 1)).toBe(8);
  });
  it('angleDelta returns the smallest signed rotation', () => {
    expect(angleDelta(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2);
  });
});

describe('Rng', () => {
  it('is deterministic per seed and stays in [0,1)', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 100; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('differs across seeds', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });
});
