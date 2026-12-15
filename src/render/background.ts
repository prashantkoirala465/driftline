import { H, W } from '../core/math';
import { C } from './palette';
import { LIGHT, bayer } from './spritegen';

/** Pick from a colour ramp at position t in [0,1], dithering between neighbours (ordered dither). */
function ramp(colors: readonly string[], t: number, x: number, y: number): string {
  const f = Math.min(Math.max(t, 0), 1) * (colors.length - 1);
  const lo = Math.floor(f);
  const frac = f - lo;
  const idx = bayer(x, y) < frac ? lo + 1 : lo;
  return colors[Math.min(idx, colors.length - 1)] ?? colors[0] ?? C.ink;
}

function layer(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  return [cv, g];
}

/** A shaded, dithered sphere. Light comes from the upper left, same as the rocks. */
function sphere(
  g: CanvasRenderingContext2D, cx: number, cy: number, r: number,
  colors: readonly string[], bands = 0, rim: string = C.pink,
): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r;
      const d = Math.hypot(dx, dy);
      if (d > 1) continue;
      let l = dx * LIGHT.x + dy * LIGHT.y; // -1..1, lit side positive
      l += Math.sin(dy * bands) * (bands ? 0.1 : 0);
      // Bring the terminator inward so the dark side is truly dark.
      const t = (l + 0.55) / 1.45;
      g.fillStyle = ramp(colors, t, x, y);
      g.fillRect(x, y, 1, 1);
      if (d > 0.9 && l > 0.55) {
        g.fillStyle = rim;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Pre-render the static backdrop once: dithered sky, nebula, planet, moon. */
export function buildBackground(): HTMLCanvasElement {
  const [cv, g] = layer(W, H);
  const sky = [C.ink, C.ink, C.ink2, C.indigo, C.violet] as const;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // Soft diagonal nebula built from a few low-frequency waves.
      const n =
        Math.sin(x * 0.011 + y * 0.017) * 0.5 +
        Math.sin(x * 0.023 - y * 0.009 + 1.7) * 0.3 +
        Math.sin((x + y) * 0.006 + 0.6) * 0.2;
      const glow = Math.max(0, n - 0.15) * 0.55;
      const base = Math.pow(y / H, 1.6) * 0.8;
      g.fillStyle = ramp(sky, base + glow, x, y);
      g.fillRect(x, y, 1, 1);
    }
  }

  // Warm horizon haze: sparse magenta dither along the bottom edge.
  for (let y = H - 36; y < H; y++) {
    const k = ((y - (H - 36)) / 36) ** 2 * 0.5;
    for (let x = 0; x < W; x++) {
      if (bayer(x, y) < k) {
        g.fillStyle = C.plum;
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  sphere(g, 404, 222, 56, [C.ink2, C.indigo, C.violet, C.plum, C.magenta], 22);
  // Deliberately dim and violet: it must never be mistaken for a (shootable) rock.
  sphere(g, 78, 58, 9, [C.ink, C.ink2, C.indigo, C.violet], 0, C.plum);
  return cv;
}

/** Dithered vignette: pixels toward the corners are knocked back to ink in an ordered pattern. */
export function buildVignette(): HTMLCanvasElement {
  const [cv, g] = layer(W, H);
  g.fillStyle = C.ink;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
      const d = Math.hypot(dx, dy) / Math.SQRT2; // 0 centre .. 1 corner
      const k = Math.max(0, (d - 0.55) / 0.45) ** 1.5 * 0.75;
      if (bayer(x, y) < k) g.fillRect(x, y, 1, 1);
    }
  }
  return cv;
}
