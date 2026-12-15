import { H, W } from '../core/math';
import type { Bullet, Raider, Rock, Scrap, Ship } from '../game/types';
import { SCRAP } from '../game/tuning';
import { blit, rockFrame, shipFrame, type Sprites } from './sprites';

/**
 * Draw a sprite, plus wrapped copies when it straddles an edge, so objects slide through
 * the screen seam instead of popping across it.
 */
export function blitWrapped(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  blit(ctx, img, x, y);
  const hw = img.width / 2, hh = img.height / 2;
  const ox = x < hw ? W : x > W - hw ? -W : 0;
  const oy = y < hh ? H : y > H - hh ? -H : 0;
  if (ox) blit(ctx, img, x + ox, y);
  if (oy) blit(ctx, img, x, y + oy);
  if (ox && oy) blit(ctx, img, x + ox, y + oy);
}

export function drawRocks(ctx: CanvasRenderingContext2D, s: Sprites, rocks: readonly Rock[]): void {
  for (const r of rocks) {
    const img = s.rocks[r.size]?.[r.variant]?.[rockFrame(r.rot)];
    if (img) blitWrapped(ctx, img, r.x, r.y);
  }
}

export function drawShip(ctx: CanvasRenderingContext2D, s: Sprites, ship: Ship): void {
  // Blink while invulnerable; the last half second blinks faster as a "shield ending" cue.
  if (ship.invuln > 0) {
    const rate = ship.invuln < 0.6 ? 16 : 8;
    if (Math.floor(ship.invuln * rate) % 2 === 0) return;
  }
  const img = s.ship[shipFrame(ship.angle)];
  if (img) blitWrapped(ctx, img, ship.x, ship.y);
}

export function drawBullets(ctx: CanvasRenderingContext2D, s: Sprites, bullets: readonly Bullet[]): void {
  for (const b of bullets) blitWrapped(ctx, b.friendly ? s.bullet : s.enemyBullet, b.x, b.y);
}

export function drawScrap(ctx: CanvasRenderingContext2D, s: Sprites, scraps: readonly Scrap[], time: number): void {
  for (const c of scraps) {
    // Blink out during the final seconds so the player knows it is about to vanish.
    if (c.life < SCRAP.blinkAt && Math.floor(c.life * 8) % 2 === 0) continue;
    const img = s.scrap[Math.floor(time * 6 + c.x) % 2];
    if (img) blitWrapped(ctx, img, c.x, c.y);
  }
}

export function drawRaider(ctx: CanvasRenderingContext2D, s: Sprites, r: Raider, time: number): void {
  const img = s.raider[Math.floor(time * 5) % 2];
  if (img) blit(ctx, img, r.x, r.y);
}
