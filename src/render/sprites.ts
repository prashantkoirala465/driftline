import { TAU } from '../core/math';
import { ROCK } from '../game/tuning';
import { C } from './palette';
import { parse, rockPixels, rotate, type Pixels } from './spritegen';

/**
 * All art is authored here as text grids and baked once at boot (ADR-003).
 * Legend letters map to palette colours; '.' is transparent.
 */
const LEGEND: Record<string, string> = {
  o: C.ink2, H: C.steel1, M: C.steel2, D: C.steel3, C: C.cyan, A: C.pink,
  L: C.rock1, W: C.white, Y: C.yellow, R: C.amber, P: C.magenta, V: C.violet, K: C.red,
};

// Ship: 15x15, nose up. Symmetric hull, cyan canopy, pink wing-tips.
export const SHIP_ROWS = [
  '.......o.......',
  '......oHo......',
  '......oHo......',
  '.....oHHHo.....',
  '.....oHCHo.....',
  '.....oMCMo.....',
  '....oHMMMHo....',
  '....oMMMMMo....',
  '...oHMMDMMHo...',
  '..oHMMoDoMMHo..',
  '.oHMMo.D.oMMHo.',
  '.oAMo..D..oMAo.',
  '.oAo...o...oAo.',
  '..o.........o..',
  '...............',
] as const;

// Raider: 15x8 saucer. Two frames alternate the running lights.
export const RAIDER_ROWS = [
  '....ooooooo....',
  '...oLLCCCLLo...',
  '..oLLLCCCLLLo..',
  '.oMMMMMMMMMMMo.',
  'oMMAMMAMMAMMAMo',
  '.oDDDDDDDDDDDo.',
  '..ooDDoooDDoo..',
  '....o.....o....',
] as const;

export const SCRAP_ROWS = ['..R..', '.RYR.', 'RYWYR', '.RYR.', '..R..'] as const;
export const BULLET_ROWS = ['.Y.', 'YWY', '.Y.'] as const;
export const ENEMY_BULLET_ROWS = ['.K.', 'KWK', '.K.'] as const;

export const SHIP_FRAMES = 32;
export const SHIP_SPRITE = 21; // 15px sprite rotated inside a square that fits any angle
export const ROCK_FRAMES = 16;

export interface Sprites {
  ship: HTMLCanvasElement[];
  shipIcon: HTMLCanvasElement;
  raider: HTMLCanvasElement[];
  scrap: HTMLCanvasElement[];
  bullet: HTMLCanvasElement;
  enemyBullet: HTMLCanvasElement;
  /** rocks[size][variant][frame] */
  rocks: HTMLCanvasElement[][][];
}

export const ROCK_VARIANT_COUNT = 3;

function toCanvas(px: Pixels): HTMLCanvasElement {
  const h = px.length;
  const w = px[0]?.length ?? 0;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  px.forEach((row, y) =>
    row.forEach((col, x) => {
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }),
  );
  return cv;
}

export function buildSprites(): Sprites {
  const ship = parse(SHIP_ROWS, LEGEND);
  const raider = parse(RAIDER_ROWS, LEGEND);
  const blink = parse(RAIDER_ROWS.map((r) => r.replaceAll('A', 'Y')), LEGEND);
  const scrap = parse(SCRAP_ROWS, LEGEND);
  const scrapDim = parse(SCRAP_ROWS.map((r) => r.replaceAll('W', 'R').replaceAll('Y', 'R')), LEGEND);

  const rocks = [0, 1, 2].map((size) =>
    Array.from({ length: ROCK_VARIANT_COUNT }, (_, v) =>
      Array.from({ length: ROCK_FRAMES }, (_, f) => toCanvas(rockPixels(ROCK.radius[size] ?? 5, v, (f / ROCK_FRAMES) * TAU))),
    ),
  );

  return {
    ship: Array.from({ length: SHIP_FRAMES }, (_, f) => toCanvas(rotate(ship, (f / SHIP_FRAMES) * TAU, SHIP_SPRITE))),
    shipIcon: toCanvas(ship),
    raider: [toCanvas(raider), toCanvas(blink)],
    scrap: [toCanvas(scrap), toCanvas(scrapDim)],
    bullet: toCanvas(parse(BULLET_ROWS, LEGEND)),
    enemyBullet: toCanvas(parse(ENEMY_BULLET_ROWS, LEGEND)),
    rocks,
  };
}

/** Draw a sprite centred on (x, y), snapped to whole pixels to avoid shimmer. */
export function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
}

/** Map a ship angle (0 = +x, sprite faces up) to a baked frame index. */
export function shipFrame(angle: number): number {
  const turns = (angle + Math.PI / 2) / TAU;
  return (((Math.round(turns * SHIP_FRAMES) % SHIP_FRAMES) + SHIP_FRAMES) % SHIP_FRAMES);
}

export function rockFrame(rot: number): number {
  const turns = rot / TAU;
  return (((Math.round(turns * ROCK_FRAMES) % ROCK_FRAMES) + ROCK_FRAMES) % ROCK_FRAMES);
}
