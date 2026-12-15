/** Logical playfield size in pixels. The renderer buffer matches this exactly. */
export const W = 480;
export const H = 270;

export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Wrap a coordinate onto [0, size). Handles negatives. */
export const wrap = (v: number, size: number): number => ((v % size) + size) % size;

/** Shortest signed delta from a to b on a wrapping axis (minimum-image convention). */
export function wrapDelta(a: number, b: number, size: number): number {
  let d = b - a;
  if (d > size / 2) d -= size;
  else if (d < -size / 2) d += size;
  return d;
}

/** Squared toroidal distance between two points on the playfield. */
export function torusDist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = wrapDelta(ax, bx, W);
  const dy = wrapDelta(ay, by, H);
  return dx * dx + dy * dy;
}

/** Smallest signed angle from a to b, in (-PI, PI]. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d <= -Math.PI) d += TAU;
  return d;
}
