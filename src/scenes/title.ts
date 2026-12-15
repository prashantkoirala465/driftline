import type { InputState } from '../core/input';
import { H, TAU, W, wrap } from '../core/math';
import { getNumber } from '../core/storage';
import type { Rock } from '../game/types';
import { drawRocks } from '../render/draw';
import { drawText } from '../render/font';
import { Starfield } from '../render/fx';
import { C } from '../render/palette';
import type { Scene, Services } from './scene';

/** Attract-mode title screen: drifting rocks, a slowly turning ship, layered logo. */
export class TitleScene implements Scene {
  private readonly stars = new Starfield(130);
  private readonly rocks: Rock[];
  private readonly best = getNumber('driftline.best', 0);
  private time = 0;
  private help = false;

  constructor(private readonly svc: Services) {
    // Decorative only, so Math.random is fine here (never touches the seeded sim).
    this.rocks = Array.from({ length: 7 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
      r: 0, size: (i % 3) as 0 | 1 | 2, variant: i % 3, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 1.2,
    }));
  }

  update(dt: number, input: InputState): void {
    this.time += dt;
    this.stars.update(dt, 0, 0);
    for (const r of this.rocks) {
      r.x = wrap(r.x + r.vx * dt, W);
      r.y = wrap(r.y + r.vy * dt, H);
      r.rot += r.spin * dt;
    }
    if (input.pressed.help) {
      this.help = !this.help;
      this.svc.audio.menuMove();
    }
    if (input.pressed.confirm) {
      if (this.help) this.help = false;
      else {
        this.svc.audio.confirm();
        this.svc.go('play');
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.svc.backdrop, 0, 0);
    this.stars.draw(ctx, this.time);
    drawRocks(ctx, this.svc.sprites, this.rocks);
    ctx.drawImage(this.svc.vignette, 0, 0);

    if (this.help) {
      this.renderHelp(ctx);
      return;
    }
    // Logo: a stepped extrusion in the palette's cool->warm ramp, then the face on top.
    const logo = 'DRIFTLINE';
    const ramp = [C.ink2, C.indigo, C.violet, C.plum, C.magenta];
    const bob = Math.round(Math.sin(this.time * 1.4) * 2);
    const y = 38 + bob;
    for (let i = ramp.length; i >= 1; i--) {
      drawText(ctx, logo, W / 2 + i, y + i, { color: ramp[ramp.length - i] ?? C.ink, scale: 6, align: 'center' });
    }
    drawText(ctx, logo, W / 2, y, { color: C.white, scale: 6, align: 'center' });
    // amber underlay on the lower half of the face gives a two-tone "chrome" band
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y + 24, W, 20);
    ctx.clip();
    drawText(ctx, logo, W / 2, y, { color: C.amber, scale: 6, align: 'center' });
    ctx.restore();
    drawText(ctx, 'A SALVAGE ARCADE', W / 2, 98, { color: C.steel2, align: 'center', shadow: C.ink });

    this.renderMenu(ctx);
  }

  private renderMenu(ctx: CanvasRenderingContext2D): void {
    // Hold the ship upright at 3x (rotation is for gameplay): idle bob plus a flickering flame.
    const icon = this.svc.sprites.shipIcon;
    const bob = Math.round(Math.sin(this.time * 2) * 2);
    const cx = Math.round(W / 2 - (icon.width * 3) / 2);
    const cy = 124 + bob;
    const flame = Math.floor(this.time * 14) % 3;
    ctx.fillStyle = C.amber;
    ctx.fillRect(Math.round(W / 2) - 3, cy + icon.height * 3 - 6, 6, 6 + flame * 3);
    ctx.fillStyle = C.yellow;
    ctx.fillRect(Math.round(W / 2) - 1, cy + icon.height * 3 - 6, 3, 4 + flame * 2);
    ctx.drawImage(icon, cx, cy, icon.width * 3, icon.height * 3);
    if (Math.floor(this.time * 2) % 2 === 0) {
      drawText(ctx, 'PRESS ENTER TO LAUNCH', W / 2, 192, { color: C.white, scale: 2, align: 'center', shadow: C.ink });
    }
    drawText(ctx, `BEST ${String(this.best).padStart(6, '0')}`, W / 2, 218, { color: C.pink, align: 'center', shadow: C.ink });
    drawText(ctx, 'H  HOW TO PLAY      M  SOUND', W / 2, H - 14, { color: C.steel1, align: 'center', shadow: C.ink });
  }

  private renderHelp(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.svc.dim, 0, 0);
    drawText(ctx, 'HOW TO PLAY', W / 2, 34, { color: C.cyan, scale: 3, align: 'center', shadow: C.ink });
    const x = 120;
    let y = 114;
    const row = (keys: string, what: string): void => {
      drawText(ctx, keys, x, y, { color: C.amber, shadow: C.ink });
      drawText(ctx, what, x + 130, y, { color: C.white, shadow: C.ink });
      y += 13;
    };
    y = 84;
    row('LEFT/RIGHT  A/D', 'ROTATE');
    row('UP  W', 'THRUST (YOU KEEP DRIFTING)');
    row('SPACE', 'FIRE');
    row('SHIFT  E', 'SURGE WHEN METER IS FULL');
    row('ESC  P', 'PAUSE');
    y += 6;
    drawText(ctx, 'SHOOT ROCKS, COLLECT SCRAP TO CHARGE SURGE,', W / 2, y, { color: C.steel1, align: 'center', shadow: C.ink });
    drawText(ctx, 'CHAIN KILLS FOR A SCORE MULTIPLIER.', W / 2, y + 11, { color: C.steel1, align: 'center', shadow: C.ink });
    drawText(ctx, 'H  BACK', W / 2, H - 20, { color: C.steel2, align: 'center' });
  }
}
