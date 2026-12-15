import type { InputState } from '../core/input';
import { H, W } from '../core/math';
import { getNumber, setNumber } from '../core/storage';
import { SCORE } from '../game/tuning';
import type { GameEvent, SimInput } from '../game/types';
import { World } from '../game/world';
import { drawBullets, drawRaider, drawRocks, drawScrap, drawShip } from '../render/draw';
import { drawText } from '../render/font';
import { Floaters, Particles, Shake, Starfield } from '../render/fx';
import { drawBanner, drawHud } from '../render/hud';
import { C } from '../render/palette';
import type { Scene, Services } from './scene';

type Mode = 'playing' | 'paused' | 'gameover';

const ROCK_DEBRIS = [
  [C.rock1, C.rock2, C.rock3, C.rock4],
  [C.rock1, C.rock2, C.rock3, C.rock4],
  [C.white, C.rock1, C.rock2, C.rock3],
] as const;
const BLAST = [C.white, C.yellow, C.amber, C.pink, C.magenta, C.indigo] as const;
const SPARK = [C.white, C.yellow, C.amber] as const;
const SURGE_RAMP = [C.white, C.cyan, C.teal, C.violet] as const;

/** Owns one run: the simulation plus everything that reacts to it (FX, audio, HUD). */
export class PlayScene implements Scene {
  private readonly world: World;
  private readonly particles = new Particles();
  private readonly floaters = new Floaters();
  private readonly shake: Shake;
  private readonly stars = new Starfield();
  private mode: Mode = 'playing';
  private time = 0;
  private hitstop = 0;
  private flash = 0;
  private displayScore = 0;
  private best = getNumber('driftline.best', 0);
  private newBest = false;
  private hintTime = 0;
  private readonly seed: number;

  constructor(
    private readonly svc: Services,
    seed = (Date.now() & 0xffffff) >>> 0,
    opts: { startWave?: number; lives?: number } = {},
  ) {
    this.seed = seed;
    this.world = new World(this.seed, opts);
    this.shake = new Shake(svc.reducedMotion);
  }

  onHidden(): void {
    if (this.mode === 'playing') this.setPaused(true);
  }

  private setPaused(p: boolean): void {
    this.mode = p ? 'paused' : 'playing';
    this.svc.audio.thrust(0);
  }

  private commitBest(): void {
    if (this.world.score > this.best) {
      this.best = this.world.score;
      this.newBest = true;
      setNumber('driftline.best', this.best);
    }
  }

  update(dt: number, input: InputState): void {
    const { pressed, held } = input;
    this.time += dt;
    this.particles.update(dt);
    this.floaters.update(dt);
    this.shake.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.displayScore += (this.world.score - this.displayScore) * Math.min(1, dt * 9);
    if (Math.abs(this.world.score - this.displayScore) < 1) this.displayScore = this.world.score;

    if (this.mode === 'paused') {
      if (pressed.pause || pressed.confirm) this.setPaused(false);
      if (pressed.quit) {
        this.commitBest();
        this.svc.go('title');
      }
      return;
    }
    if (this.mode === 'gameover') {
      if (pressed.confirm) this.svc.go('play');
      if (pressed.quit || pressed.pause) this.svc.go('title');
      return;
    }
    if (pressed.pause) {
      this.setPaused(true);
      return;
    }

    this.hintTime += dt;
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }

    const sim: SimInput = { left: held.left, right: held.right, thrust: held.thrust, fire: held.fire, surge: pressed.surge };
    const events = this.world.step(sim, dt);
    for (const e of events) this.onEvent(e);

    const s = this.world.ship;
    this.svc.audio.thrust(s?.thrusting ? 1 : 0);
    if (s) {
      const fx = Math.cos(s.angle), fy = Math.sin(s.angle);
      if (s.thrusting) {
        // Two puffs per step reads as a continuous flame at 60 Hz.
        this.particles.exhaust(s.x - fx * 6, s.y - fy * 6, fx, fy, s.vx, s.vy);
        this.particles.exhaust(s.x - fx * 7, s.y - fy * 7, fx, fy, s.vx, s.vy);
      }
      this.stars.update(dt, s.vx, s.vy);
    } else {
      this.stars.update(dt, 0, 0);
    }
  }

  private onEvent(e: GameEvent): void {
    const { audio } = this.svc;
    const p = this.particles;
    switch (e.t) {
      case 'shoot':
        audio.shoot();
        p.burst(e.x, e.y, 3, SPARK, 40, 0.12);
        break;
      case 'rockHit':
        break;
      case 'rockDestroyed': {
        const size = e.size;
        p.burst(e.x, e.y, 6 + size * 5, ROCK_DEBRIS[size], 38 + size * 14, 0.55 + size * 0.15);
        p.burst(e.x, e.y, 4 + size * 2, SPARK, 70, 0.25);
        this.shake.add([0.1, 0.2, 0.34][size] ?? 0.1);
        this.hitstop = [0, 1, 2][size] ?? 0;
        audio.rockExplode(size);
        this.floaters.add(e.x, e.y - 6, `+${e.points}`, this.world.multiplier > 1 ? C.amber : C.white);
        break;
      }
      case 'shipDestroyed':
        p.burst(e.x, e.y, 36, BLAST, 110, 1.0);
        p.burst(e.x, e.y, 14, [C.steel1, C.steel2, C.steel3], 80, 0.9);
        p.ring(e.x, e.y, 20, SPARK, 120);
        this.shake.add(0.9);
        this.hitstop = 7;
        this.flash = this.svc.reducedMotion ? 0 : 1;
        audio.shipExplode();
        break;
      case 'shipSpawned':
        p.ring(this.world.ship?.x ?? W / 2, this.world.ship?.y ?? H / 2, 16, SURGE_RAMP, 60);
        break;
      case 'raiderSpawned':
        audio.raiderAppear();
        break;
      case 'raiderShoot':
        audio.raiderShoot();
        break;
      case 'raiderDestroyed':
        p.burst(e.x, e.y, 24, BLAST, 100, 0.8);
        this.shake.add(0.45);
        this.hitstop = 3;
        audio.raiderDown();
        this.floaters.add(e.x, e.y - 8, `+${e.points}`, C.pink);
        break;
      case 'scrapPickup':
        audio.pickup(e.meter);
        p.burst(e.x, e.y, 4, [C.white, C.yellow, C.amber], 40, 0.25);
        break;
      case 'surgeReady':
        audio.surgeReady();
        break;
      case 'surge':
        p.ring(e.x, e.y, 40, SURGE_RAMP, 200);
        this.shake.add(0.5);
        audio.surge();
        break;
      case 'waveStart':
        audio.waveStart();
        break;
      case 'extraLife':
        audio.extraLife();
        this.floaters.add(this.world.ship?.x ?? W / 2, (this.world.ship?.y ?? H / 2) - 14, '1UP', C.mint);
        break;
      case 'gameOver':
        this.mode = 'gameover';
        this.commitBest();
        audio.thrust(0);
        audio.gameOver();
        break;
    }
  }

  // --- rendering ------------------------------------------------------------------

  render(ctx: CanvasRenderingContext2D): void {
    const w = this.world;
    const off = this.shake.offset(this.time);
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(off.x, off.y);
    ctx.drawImage(this.svc.backdrop, 0, 0);
    this.stars.draw(ctx, this.time);
    drawScrap(ctx, this.svc.sprites, w.scraps, this.time);
    drawRocks(ctx, this.svc.sprites, w.rocks);
    if (w.raider) drawRaider(ctx, this.svc.sprites, w.raider, this.time);
    drawBullets(ctx, this.svc.sprites, w.bullets);
    if (w.ship) drawShip(ctx, this.svc.sprites, w.ship);
    this.particles.draw(ctx);
    for (const f of this.floaters.list) drawText(ctx, f.text, f.x, f.y, { color: f.color, align: 'center', shadow: C.ink });
    ctx.restore();

    ctx.drawImage(this.svc.vignette, 0, 0);
    drawHud(ctx, this.svc.sprites, w, { displayScore: this.displayScore, best: this.best, flash: this.flash, time: this.time });
    this.renderBanners(ctx);
    if (this.mode === 'paused') this.renderPause(ctx);
    if (this.mode === 'gameover') this.renderGameOver(ctx);
  }

  private renderBanners(ctx: CanvasRenderingContext2D): void {
    const w = this.world;
    if (this.mode !== 'playing') return;
    if (w.phase === 'interlude' && w.interludeLeft > 0) {
      drawBanner(ctx, `WAVE ${w.wave + 1}`, 92, C.amber);
      if (w.wave === 0) {
        drawText(ctx, 'GET READY', W / 2, 128, { color: C.steel1, align: 'center', shadow: C.ink });
      } else {
        drawText(ctx, 'SECTOR CLEAR', W / 2, 128, { color: C.mint, align: 'center', shadow: C.ink });
      }
    }
    // Controls hint for the first few seconds of a run (FR-32).
    if (this.hintTime < 7 && w.wave <= 1) {
      const a = this.hintTime > 5.5 ? Math.floor((7 - this.hintTime) * 6) % 2 === 0 : true;
      if (a) {
        drawText(ctx, 'ARROWS/WASD: FLY    SPACE: FIRE    SHIFT: SURGE', W / 2, H - 38, {
          color: C.steel2, align: 'center', shadow: C.ink,
        });
      }
    }
  }

  private renderPause(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.svc.dim, 0, 0);
    drawBanner(ctx, 'PAUSED', 86, C.cyan, 4);
    drawText(ctx, 'ESC  RESUME', W / 2, 138, { color: C.white, align: 'center', shadow: C.ink });
    drawText(ctx, 'M  SOUND', W / 2, 152, { color: C.steel2, align: 'center', shadow: C.ink });
    drawText(ctx, 'Q  QUIT TO TITLE', W / 2, 166, { color: C.steel2, align: 'center', shadow: C.ink });
  }

  private renderGameOver(ctx: CanvasRenderingContext2D): void {
    const w = this.world;
    ctx.drawImage(this.svc.dim, 0, 0);
    drawBanner(ctx, 'SIGNAL LOST', 62, C.red, 4);
    drawText(ctx, 'FINAL SCORE', W / 2, 112, { color: C.steel2, align: 'center' });
    drawText(ctx, String(w.score).padStart(6, '0'), W / 2, 124, { color: C.white, scale: 3, align: 'center', shadow: C.ink });
    drawText(ctx, `REACHED WAVE ${w.wave}`, W / 2, 156, { color: C.steel1, align: 'center', shadow: C.ink });
    if (this.newBest) {
      if (Math.floor(this.time * 4) % 2 === 0) drawText(ctx, '* NEW BEST *', W / 2, 172, { color: C.amber, scale: 2, align: 'center', shadow: C.ink });
    } else {
      drawText(ctx, `BEST ${String(this.best).padStart(6, '0')}`, W / 2, 172, { color: C.pink, align: 'center', shadow: C.ink });
    }
    drawText(ctx, 'ENTER  RETRY       Q  TITLE', W / 2, 206, { color: C.white, align: 'center', shadow: C.ink });
    drawText(ctx, `EXTRA SHIP EVERY ${SCORE.extraLifeEvery} POINTS`, W / 2, 226, { color: C.steel3, align: 'center' });
  }
}
