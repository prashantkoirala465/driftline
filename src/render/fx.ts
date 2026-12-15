import { H, TAU, W, clamp, wrap } from '../core/math';
import { C } from './palette';

/**
 * Presentation-only effects. These use Math.random freely: they never feed back into the
 * simulation, so determinism of the sim (NFR-03) is unaffected.
 */
const rnd = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; ramp: readonly string[]; size: number; drag: number;
}

export class Particles {
  private list: Particle[] = [];
  private static readonly CAP = 600;

  get count(): number {
    return this.list.length;
  }

  burst(x: number, y: number, n: number, ramp: readonly string[], speed: number, life = 0.6, size = 1): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      const s = speed * rnd(0.25, 1);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rnd(0.6, 1.2), max: life, ramp, size, drag: 2.2 });
    }
  }

  /** Exhaust: emitted behind the nozzle, inherits ship velocity, cools amber -> magenta -> indigo. */
  exhaust(x: number, y: number, dirX: number, dirY: number, shipVx: number, shipVy: number): void {
    const spread = rnd(-0.35, 0.35);
    const c = Math.cos(spread), s = Math.sin(spread);
    const bx = -(dirX * c - dirY * s), by = -(dirX * s + dirY * c);
    const sp = rnd(40, 80);
    this.add({
      x, y, vx: shipVx * 0.4 + bx * sp, vy: shipVy * 0.4 + by * sp,
      life: rnd(0.18, 0.34), max: 0.34, ramp: [C.white, C.yellow, C.amber, C.magenta, C.indigo], size: sp > 62 ? 2 : 1, drag: 3,
    });
  }

  ring(x: number, y: number, n: number, ramp: readonly string[], speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.add({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.5, max: 0.5, ramp, size: 1, drag: 4 });
    }
  }

  private add(p: Particle): void {
    if (this.list.length >= Particles.CAP) this.list.shift();
    this.list.push(p);
  }

  update(dt: number): void {
    for (const p of this.list) {
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x = wrap(p.x + p.vx * dt, W);
      p.y = wrap(p.y + p.vy * dt, H);
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const t = 1 - p.life / p.max; // 0 fresh .. 1 dead
      const i = Math.min(p.ramp.length - 1, Math.floor(clamp(t, 0, 1) * p.ramp.length));
      ctx.fillStyle = p.ramp[i] ?? C.white;
      const s = p.size;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
    }
  }
}

/** "Trauma" screen shake: offset scales with trauma squared, so small hits are subtle. */
export class Shake {
  trauma = 0;
  constructor(private readonly reduced: boolean) {}
  add(t: number): void {
    if (!this.reduced) this.trauma = Math.min(1, this.trauma + t);
  }
  update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - 1.6 * dt);
  }
  /** Integer pixel offset for this frame. */
  offset(time: number): { x: number; y: number } {
    const m = this.trauma * this.trauma * 6;
    return { x: Math.round(Math.sin(time * 91) * m), y: Math.round(Math.sin(time * 77 + 2) * m) };
  }
}

export interface Floater { x: number; y: number; text: string; life: number; color: string }

export class Floaters {
  list: Floater[] = [];
  add(x: number, y: number, text: string, color: string): void {
    this.list.push({ x, y: clamp(y, 14, H - 12), text, life: 0.9, color });
  }
  update(dt: number): void {
    for (const f of this.list) {
      f.life -= dt;
      f.y -= 16 * dt;
    }
    this.list = this.list.filter((f) => f.life > 0);
  }
}

interface Star { x: number; y: number; depth: number; phase: number }

/** Three-layer parallax field. Layers drift with the camera "wind" opposite the ship's motion. */
export class Starfield {
  private stars: Star[] = [];
  private ox = 0;
  private oy = 0;
  constructor(count = 110) {
    for (let i = 0; i < count; i++) {
      this.stars.push({ x: rnd(0, W), y: rnd(0, H), depth: i % 3, phase: rnd(0, TAU) });
    }
  }
  update(dt: number, vx: number, vy: number): void {
    this.ox -= (vx + 4) * dt;
    this.oy -= vy * dt;
  }
  draw(ctx: CanvasRenderingContext2D, time: number): void {
    const colors: string[] = [C.steel3, C.steel2, C.white];
    for (const s of this.stars) {
      const f = 0.06 + s.depth * 0.12;
      const x = wrap(s.x + this.ox * f, W);
      const y = wrap(s.y + this.oy * f, H);
      let col = colors[s.depth] ?? C.white;
      if (s.depth === 2 && Math.sin(time * 2.4 + s.phase) > 0.8) col = C.cyan;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
}
