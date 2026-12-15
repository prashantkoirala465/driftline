import { describe, expect, it } from 'vitest';
import { C } from '../src/render/palette';
import { BULLET_ROWS, ENEMY_BULLET_ROWS, RAIDER_ROWS, SCRAP_ROWS, SHIP_ROWS } from '../src/render/sprites';
import { parse, rockPixels, rotate } from '../src/render/spritegen';

const legend = { o: C.ink2, H: C.steel1, M: C.steel2, D: C.steel3, C: C.cyan, A: C.pink, L: C.rock1, W: C.white, Y: C.yellow, R: C.amber, K: C.red };

describe('sprite art', () => {
  it('every authored sprite has uniform row widths and only legend colours', () => {
    for (const rows of [SHIP_ROWS, RAIDER_ROWS, SCRAP_ROWS, BULLET_ROWS, ENEMY_BULLET_ROWS]) {
      expect(() => parse(rows, legend)).not.toThrow();
    }
  });
  it('rejects ragged rows and unknown legend keys', () => {
    expect(() => parse(['..', '.'], legend)).toThrow(/width/);
    expect(() => parse(['?'], legend)).toThrow(/legend/);
  });
  it('the ship is left/right symmetric', () => {
    for (const row of SHIP_ROWS) {
      expect([...row].reverse().join('')).toBe(row);
    }
  });
});

describe('rotate', () => {
  const ship = parse(SHIP_ROWS, legend);
  const count = (px: (string | null)[][]) => px.flat().filter(Boolean).length;
  it('keeps the sprite intact at 0 rotation', () => {
    const r = rotate(ship, 0, 21);
    expect(count(r)).toBe(count(ship));
  });
  it('preserves roughly the same amount of ink at any angle (no fragmenting)', () => {
    const base = count(ship);
    for (let k = 1; k < 32; k++) {
      const n = count(rotate(ship, (k / 32) * Math.PI * 2, 21));
      expect(n).toBeGreaterThan(base * 0.8);
      expect(n).toBeLessThan(base * 1.25);
    }
  });
});

describe('procedural rocks', () => {
  it('are deterministic for the same inputs', () => {
    expect(rockPixels(14, 1, 0.7)).toEqual(rockPixels(14, 1, 0.7));
  });
  it('differ between variants', () => {
    expect(rockPixels(14, 0, 0)).not.toEqual(rockPixels(14, 1, 0));
  });
  it('produce a sprite of (2r+3) square with an ink outline', () => {
    const px = rockPixels(9, 0, 0);
    expect(px).toHaveLength(21);
    expect(px.flat()).toContain(C.ink2);
  });
});
