import { Rng } from '../core/rng';
import { C } from './palette';

/** A sprite as a 2D grid of CSS colours (null = transparent). Pure data: no canvas needed. */
export type Pixels = (string | null)[][];

/** Parse text rows into pixels using a legend; rejects ragged rows so art typos fail loudly. */
export function parse(rows: readonly string[], legend: Record<string, string>): Pixels {
  const w = rows[0]?.length ?? 0;
  return rows.map((row, y) => {
    if (row.length !== w) throw new Error(`sprite row ${y} has width ${row.length}, expected ${w}`);
    return [...row].map((ch) => {
      if (ch === '.') return null;
      const c = legend[ch];
      if (!c) throw new Error(`sprite uses unknown legend key '${ch}'`);
      return c;
    });
  });
}

/**
 * Rotate pixel art by inverse-mapping each destination pixel. A 3x3 grid of sub-samples is
 * taken per pixel and the most common colour wins (transparent loses ties), which keeps
 * thin outlines and the canopy intact where plain nearest-neighbour would drop them.
 * Used at boot to bake frames, so runtime never rotates a canvas (ADR-005).
 * Angle is clockwise radians on a y-down screen.
 */
export function rotate(src: Pixels, angle: number, size: number): Pixels {
  const sh = src.length;
  const sw = src[0]?.length ?? 0;
  const scx = (sw - 1) / 2, scy = (sh - 1) / 2, dc = (size - 1) / 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const SUB = [-1 / 3, 0, 1 / 3];
  const out: Pixels = [];
  for (let y = 0; y < size; y++) {
    const row: (string | null)[] = [];
    for (let x = 0; x < size; x++) {
      const votes = new Map<string, number>();
      let opaque = 0;
      for (const oy of SUB) {
        for (const ox of SUB) {
          const dx = x + ox - dc, dy = y + oy - dc;
          const sx = Math.round(cos * dx + sin * dy + scx);
          const sy = Math.round(-sin * dx + cos * dy + scy);
          const c = src[sy]?.[sx];
          if (c) {
            opaque++;
            votes.set(c, (votes.get(c) ?? 0) + 1);
          }
        }
      }
      let best: string | null = null;
      let bestN = 0;
      for (const [c, n] of votes) if (n > bestN) { best = c; bestN = n; }
      row.push(opaque >= 4 ? best : null);
    }
    out.push(row);
  }
  return out;
}

/** 4x4 Bayer matrix, normalised to (0,1): ordered dithering gives the hand-pixeled gradient look. */
const BAYER4 = [
  [0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5],
].map((r) => r.map((v) => (v + 0.5) / 16));
export const bayer = (x: number, y: number): number => BAYER4[y & 3]?.[x & 3] ?? 0.5;

/** Unit vector pointing from a rock's centre toward the light (upper left). */
export const LIGHT = { x: -0.6, y: -0.8 } as const;

/**
 * Procedural rock. Shape and craters rotate with `rot`, but shading is evaluated in screen
 * space afterwards, so the light direction stays fixed while the rock tumbles.
 */
export function rockPixels(radius: number, variant: number, rot: number): Pixels {
  const rng = new Rng(radius * 7919 + variant * 104729 + 17);
  const p1 = rng.range(0, 6.28), p2 = rng.range(0, 6.28), p3 = rng.range(0, 6.28);
  const a2 = rng.range(0.05, 0.1), a3 = rng.range(0.03, 0.07), a5 = rng.range(0.02, 0.05);
  const craterCount = radius >= 9 ? 2 + (variant % 2) : radius >= 5 ? 1 : 0;
  const craters = Array.from({ length: craterCount }, () => ({
    a: rng.range(0, 6.28), d: rng.range(0.15, 0.55) * radius, r: rng.range(0.16, 0.26) * radius,
  }));

  const size = radius * 2 + 3;
  const c = radius + 1;
  const mask: boolean[][] = [];
  for (let y = 0; y < size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < size; x++) {
      const dx = x - c, dy = y - c;
      const th = Math.atan2(dy, dx) - rot;
      const rho = radius * (0.9 + a2 * Math.sin(2 * th + p1) + a3 * Math.sin(3 * th + p2) + a5 * Math.sin(5 * th + p3));
      row.push(Math.hypot(dx, dy) <= rho);
    }
    mask.push(row);
  }

  const out: Pixels = [];
  for (let y = 0; y < size; y++) {
    const row: (string | null)[] = [];
    for (let x = 0; x < size; x++) {
      if (!mask[y]?.[x]) { row.push(null); continue; }
      const dx = x - c, dy = y - c;
      const edge = !mask[y - 1]?.[x] || !mask[y + 1]?.[x] || !mask[y]?.[x - 1] || !mask[y]?.[x + 1];
      if (edge) { row.push(C.ink2); continue; }
      // > 0 means this pixel faces the light
      const l = (dx * LIGHT.x + dy * LIGHT.y) / radius + (bayer(x, y) - 0.5) * 0.22;
      let col: string = l > 0.42 ? C.rock1 : l > -0.05 ? C.rock2 : l > -0.5 ? C.rock3 : C.rock4;
      for (const k of craters) {
        const ox = dx - Math.cos(k.a + rot) * k.d;
        const oy = dy - Math.sin(k.a + rot) * k.d;
        if (Math.hypot(ox, oy) <= k.r) {
          // The inner wall facing away from the light catches it; the near wall is in shadow.
          const facing = (ox * LIGHT.x + oy * LIGHT.y) / Math.max(k.r, 1);
          col = facing < -0.35 ? C.rock1 : C.rock3;
        }
      }
      row.push(col);
    }
    out.push(row);
  }
  return out;
}
