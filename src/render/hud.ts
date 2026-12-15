import { H, W } from '../core/math';
import type { World } from '../game/world';
import { drawText, textWidth } from './font';
import { C } from './palette';
import type { Sprites } from './sprites';

export interface HudState {
  displayScore: number;
  best: number;
  /** 0..1 red pulse after losing a life. */
  flash: number;
  time: number;
}

const pad = (n: number, w = 6): string => String(Math.max(0, Math.floor(n))).padStart(w, '0');

/** A thin bordered bar. Fill is drawn in whole pixels from a 0..1 fraction. */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: number, fill: string, back: string): void {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.round(w * Math.min(Math.max(f, 0), 1)), h);
}

export function drawHud(ctx: CanvasRenderingContext2D, sp: Sprites, w: World, h: HudState): void {
  // Score + combo (top left)
  drawText(ctx, 'SCORE', 8, 6, { color: C.steel2 });
  drawText(ctx, pad(h.displayScore), 8, 16, { color: C.white, scale: 2, shadow: C.ink });
  if (w.multiplier > 1) {
    drawText(ctx, `×${w.multiplier}`, 8, 34, { color: C.amber, scale: 2, shadow: C.ink });
    bar(ctx, 32, 38, 36, 3, w.comboFraction, C.amber, C.indigo);
  }

  // Wave (top centre)
  if (w.wave > 0) drawText(ctx, `WAVE ${w.wave}`, W / 2, 6, { color: C.steel2, align: 'center', shadow: C.ink });

  // Best (top right)
  drawText(ctx, 'BEST', W - 8, 6, { color: C.steel2, align: 'right' });
  drawText(ctx, pad(Math.max(h.best, w.score)), W - 8, 16, { color: C.pink, scale: 2, align: 'right', shadow: C.ink });

  // Lives (bottom left): one ship icon each, capped so a long run can't overflow.
  const shown = Math.min(w.lives, 8);
  for (let i = 0; i < shown; i++) ctx.drawImage(sp.shipIcon, 8 + i * 13, H - 22);
  if (w.lives > 8) drawText(ctx, `+${w.lives - 8}`, 8 + 8 * 13, H - 18, { color: C.steel1 });

  // Surge meter (bottom centre)
  const full = w.surgeMeter >= 1;
  const bw = 80;
  const bx = Math.round(W / 2 - bw / 2);
  const pulse = full && Math.floor(h.time * 6) % 2 === 0;
  bar(ctx, bx, H - 14, bw, 5, w.surgeMeter, full ? (pulse ? C.white : C.cyan) : C.teal, C.indigo);
  for (let i = 1; i < 12; i++) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(bx + Math.round((bw * i) / 12), H - 14, 1, 5);
  }
  drawText(ctx, full ? 'SURGE READY - SHIFT' : 'SURGE', W / 2, H - 25, {
    color: full ? C.cyan : C.steel3, align: 'center', shadow: C.ink,
  });

  // Damage flash: red frame that fades, drawn as a 3px border.
  if (h.flash > 0.02) {
    const t = Math.ceil(h.flash * 3);
    ctx.fillStyle = C.red;
    ctx.fillRect(0, 0, W, t);
    ctx.fillRect(0, H - t, W, t);
    ctx.fillRect(0, 0, t, H);
    ctx.fillRect(W - t, 0, t, H);
  }
}

/** Centered banner with a drop shadow, used for wave announcements. */
export function drawBanner(ctx: CanvasRenderingContext2D, text: string, y: number, color: string, scale = 3): void {
  const w = textWidth(text, scale);
  ctx.fillStyle = C.ink;
  ctx.fillRect(Math.round(W / 2 - w / 2) - 10, y - 5, w + 20, 7 * scale + 10);
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(W / 2 - w / 2) - 10, y - 5, w + 20, 1);
  ctx.fillRect(Math.round(W / 2 - w / 2) - 10, y + 7 * scale + 4, w + 20, 1);
  drawText(ctx, text, W / 2, y, { color, scale, align: 'center' });
}
