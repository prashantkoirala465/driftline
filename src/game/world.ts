import { H, W, TAU, clamp, torusDist2, wrap, wrapDelta } from '../core/math';
import { Rng } from '../core/rng';
import { BULLET, RAIDER, ROCK, SCORE, SCRAP, SHIP, SURGE, WAVE, waveConfig, type RockSize } from './tuning';
import type { Bullet, GameEvent, Phase, Raider, Rock, Scrap, Ship, SimInput } from './types';

const ROCK_VARIANTS = 3;

/** True if two circles overlap on the wrapping playfield. */
export function overlaps(a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }): boolean {
  const rr = a.r + b.r;
  return torusDist2(a.x, a.y, b.x, b.y) <= rr * rr;
}

/**
 * Pure game simulation. No DOM, no wall clock, no Math.random (AGENTS.md A1).
 * `step` consumes one input snapshot and returns the events that happened.
 */
export class World {
  readonly rng: Rng;
  ship: Ship | null = null;
  rocks: Rock[] = [];
  bullets: Bullet[] = [];
  scraps: Scrap[] = [];
  raider: Raider | null = null;

  phase: Phase = 'interlude';
  wave = 0;
  lives: number = SHIP.startLives;
  score = 0;
  multiplier = 1;
  surgeMeter = 0;
  /** Seconds of simulated time since the game began. */
  time = 0;

  private interludeTimer: number = WAVE.firstInterlude;
  private respawnTimer = 0;
  private gameOverTimer = 0;
  private comboTimer = 0;
  private comboKills = 0;
  private nextLifeAt: number = SCORE.extraLifeEvery;
  private raiderTimer = 0;
  private events: GameEvent[] = [];

  /** `startWave` and `lives` exist for QA/debug (`?wave=3&lives=1`); defaults give a normal game. */
  constructor(seed: number, opts: { startWave?: number; lives?: number } = {}) {
    this.rng = new Rng(seed);
    this.wave = Math.max(0, (opts.startWave ?? 1) - 1);
    this.lives = opts.lives ?? SHIP.startLives;
    this.spawnShip();
    this.events = [];
    this.queueWave(WAVE.firstInterlude);
  }

  step(input: SimInput, dt: number): GameEvent[] {
    this.events = [];
    if (this.phase === 'gameover') return this.events;
    this.time += dt;

    this.tickCombo(dt);
    if (this.ship) this.updateShip(this.ship, input, dt);
    else this.updateRespawn(dt);

    for (const r of this.rocks) {
      r.x = wrap(r.x + r.vx * dt, W);
      r.y = wrap(r.y + r.vy * dt, H);
      r.rot += r.spin * dt;
    }
    this.updateBullets(dt);
    this.updateScrap(dt);
    this.updateRaider(dt);
    this.resolveCollisions();
    this.updateWaves(dt);
    return this.events;
  }

  /** Cheap state fingerprint used by the determinism test (NFR-03). */
  hash(): string {
    const s = this.ship;
    const parts = [
      this.rng.state, this.score, this.lives, this.wave, this.rocks.length, this.bullets.length,
      s ? Math.round(s.x * 100) : -1, s ? Math.round(s.y * 100) : -1,
      ...this.rocks.map((r) => Math.round(r.x * 100) + ':' + Math.round(r.y * 100)),
    ];
    return parts.join('|');
  }

  // --- ship ---------------------------------------------------------------------

  private spawnShip(): void {
    this.ship = {
      x: W / 2, y: H / 2, vx: 0, vy: 0, r: SHIP.hitRadius,
      angle: -Math.PI / 2, invuln: SHIP.invulnerable, cooldown: 0, thrusting: false,
    };
    this.events.push({ t: 'shipSpawned' });
  }

  private updateShip(s: Ship, input: SimInput, dt: number): void {
    const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    s.angle = wrap(s.angle + turn * SHIP.turnRate * dt, TAU);
    s.thrusting = input.thrust;
    const fx = Math.cos(s.angle);
    const fy = Math.sin(s.angle);

    if (input.thrust) {
      s.vx += fx * SHIP.thrust * dt;
      s.vy += fy * SHIP.thrust * dt;
    } else if (turn !== 0) {
      // Drift assist [D2]: bleed velocity perpendicular to facing so turns feel controlled.
      const along = s.vx * fx + s.vy * fy;
      const px = s.vx - fx * along;
      const py = s.vy - fy * along;
      const k = Math.pow(SHIP.brakeTurn, dt);
      s.vx = fx * along + px * k;
      s.vy = fy * along + py * k;
    }
    const drag = Math.pow(SHIP.drag, dt);
    s.vx *= drag;
    s.vy *= drag;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > SHIP.maxSpeed) {
      s.vx *= SHIP.maxSpeed / sp;
      s.vy *= SHIP.maxSpeed / sp;
    }
    s.x = wrap(s.x + s.vx * dt, W);
    s.y = wrap(s.y + s.vy * dt, H);
    s.invuln = Math.max(0, s.invuln - dt);
    s.cooldown = Math.max(0, s.cooldown - dt);

    if (input.fire && s.cooldown === 0 && this.bullets.filter((b) => b.friendly).length < SHIP.maxPlayerBullets) {
      s.cooldown = SHIP.fireCooldown;
      const nose = 8;
      this.bullets.push({
        x: wrap(s.x + fx * nose, W), y: wrap(s.y + fy * nose, H),
        vx: s.vx * 0.5 + fx * BULLET.speed, vy: s.vy * 0.5 + fy * BULLET.speed,
        r: BULLET.radius, life: BULLET.life, friendly: true, pierce: 0,
      });
      this.events.push({ t: 'shoot', x: s.x + fx * nose, y: s.y + fy * nose });
    }

    if (input.surge && this.surgeMeter >= 1) {
      this.surgeMeter = 0;
      for (let i = 0; i < SURGE.bullets; i++) {
        const a = (i / SURGE.bullets) * TAU;
        this.bullets.push({
          x: s.x, y: s.y, vx: Math.cos(a) * SURGE.speed, vy: Math.sin(a) * SURGE.speed,
          r: BULLET.radius + 0.5, life: SURGE.life, friendly: true, pierce: SURGE.pierce,
        });
      }
      this.events.push({ t: 'surge', x: s.x, y: s.y });
    }
  }

  private updateRespawn(dt: number): void {
    if (this.lives <= 0) {
      this.gameOverTimer -= dt;
      if (this.gameOverTimer <= 0) {
        this.phase = 'gameover';
        this.events.push({ t: 'gameOver' });
      }
      return;
    }
    this.respawnTimer -= dt;
    if (this.respawnTimer > 0) return;
    // Never spawn into a rock: wait for the centre to clear (FR-06).
    const centre = { x: W / 2, y: H / 2, r: SHIP.respawnClearRadius };
    const blocked =
      this.rocks.some((r) => overlaps(r, centre)) ||
      this.bullets.some((b) => !b.friendly && overlaps(b, centre)) ||
      (this.raider !== null && overlaps(this.raider, centre));
    if (!blocked) this.spawnShip();
  }

  private killShip(s: Ship): void {
    this.events.push({ t: 'shipDestroyed', x: s.x, y: s.y });
    this.ship = null;
    this.lives--;
    this.multiplier = 1;
    this.comboKills = 0;
    this.comboTimer = 0;
    if (this.lives <= 0) this.gameOverTimer = SHIP.gameOverDelay;
    else this.respawnTimer = SHIP.respawnDelay;
  }

  // --- projectiles & pickups ----------------------------------------------------

  private updateBullets(dt: number): void {
    for (const b of this.bullets) {
      b.x = wrap(b.x + b.vx * dt, W);
      b.y = wrap(b.y + b.vy * dt, H);
      b.life -= dt;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  private updateScrap(dt: number): void {
    const s = this.ship;
    for (const c of this.scraps) {
      c.life -= dt;
      if (s) {
        const dx = wrapDelta(c.x, s.x, W);
        const dy = wrapDelta(c.y, s.y, H);
        const d = Math.hypot(dx, dy);
        if (d < SCRAP.magnetRadius && d > 0.001) {
          c.vx += (dx / d) * SCRAP.magnetAccel * dt;
          c.vy += (dy / d) * SCRAP.magnetAccel * dt;
          const sp = Math.hypot(c.vx, c.vy);
          const max = 150;
          if (sp > max) { c.vx *= max / sp; c.vy *= max / sp; }
        }
      }
      c.x = wrap(c.x + c.vx * dt, W);
      c.y = wrap(c.y + c.vy * dt, H);
    }
    this.scraps = this.scraps.filter((c) => c.life > 0);
  }

  // --- raider -------------------------------------------------------------------

  private updateRaider(dt: number): void {
    const cfg = waveConfig(this.wave);
    if (!this.raider) {
      if (cfg.raiderEvery > 0 && this.phase === 'playing') {
        this.raiderTimer -= dt;
        if (this.raiderTimer <= 0) this.spawnRaider();
      }
      return;
    }
    const rd = this.raider;
    rd.t += dt;
    rd.x += rd.dir * RAIDER.speed * dt;
    rd.y = wrap(rd.baseY + Math.sin(rd.t * RAIDER.waveFreq) * RAIDER.waveAmp, H);
    if (rd.x < -20 || rd.x > W + 20) {
      this.raider = null;
      this.raiderTimer = cfg.raiderEvery;
      return;
    }
    rd.fireTimer -= dt;
    if (rd.fireTimer <= 0 && this.ship) {
      rd.fireTimer = this.rng.range(RAIDER.fireMin, RAIDER.fireMax);
      const aim = Math.atan2(wrapDelta(rd.y, this.ship.y, H), wrapDelta(rd.x, this.ship.x, W));
      const err = Math.max(RAIDER.aimErrorMin, RAIDER.aimErrorStart - 0.04 * (this.wave - RAIDER.firstWave));
      const a = aim + this.rng.range(-err, err);
      this.bullets.push({
        x: rd.x, y: rd.y, vx: Math.cos(a) * BULLET.enemySpeed, vy: Math.sin(a) * BULLET.enemySpeed,
        r: BULLET.radius + 0.5, life: BULLET.enemyLife, friendly: false, pierce: 0,
      });
      this.events.push({ t: 'raiderShoot', x: rd.x, y: rd.y });
    }
  }

  private spawnRaider(): void {
    const dir: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
    const baseY = this.rng.range(50, H - 50);
    this.raider = {
      x: dir === 1 ? -14 : W + 14, y: baseY, baseY, vx: dir * RAIDER.speed, vy: 0,
      r: RAIDER.radius, t: 0, dir, fireTimer: this.rng.range(0.8, 1.4),
    };
    this.events.push({ t: 'raiderSpawned' });
  }

  // --- collisions ---------------------------------------------------------------

  private resolveCollisions(): void {
    const newRocks: Rock[] = [];
    const deadRocks = new Set<Rock>();
    const spent = new Set<Bullet>();

    for (const b of this.bullets) {
      if (!b.friendly) continue;
      for (const r of this.rocks) {
        if (deadRocks.has(r)) continue;
        if (!overlaps(b, { x: r.x, y: r.y, r: r.r * ROCK.hitScale })) continue;
        deadRocks.add(r);
        this.destroyRock(r, b, newRocks);
        if (b.pierce > 0) b.pierce--;
        else spent.add(b);
        break;
      }
      if (!spent.has(b) && this.raider && overlaps(b, this.raider)) {
        const rd = this.raider;
        this.raider = null;
        this.raiderTimer = waveConfig(this.wave).raiderEvery;
        this.addScore(RAIDER.points);
        this.events.push({ t: 'raiderDestroyed', x: rd.x, y: rd.y, points: RAIDER.points * this.multiplier });
        this.dropScrap(rd.x, rd.y, 1);
        this.bumpCombo();
        if (b.pierce > 0) b.pierce--;
        else spent.add(b);
      }
    }
    if (deadRocks.size) this.rocks = this.rocks.filter((r) => !deadRocks.has(r)).concat(newRocks);
    if (spent.size) this.bullets = this.bullets.filter((b) => !spent.has(b));

    const s = this.ship;
    if (s) {
      // scrap pickup (always allowed, even while invulnerable)
      this.scraps = this.scraps.filter((c) => {
        if (!overlaps(c, { x: s.x, y: s.y, r: SCRAP.pickupRadius })) return true;
        const wasFull = this.surgeMeter >= 1;
        this.surgeMeter = Math.min(1, this.surgeMeter + SCRAP.perPickup);
        this.events.push({ t: 'scrapPickup', x: c.x, y: c.y, meter: this.surgeMeter });
        if (!wasFull && this.surgeMeter >= 1) this.events.push({ t: 'surgeReady' });
        return false;
      });
      if (s.invuln <= 0) {
        const hit =
          this.rocks.some((r) => overlaps(s, { x: r.x, y: r.y, r: r.r * ROCK.hitScale })) ||
          this.bullets.some((b) => !b.friendly && overlaps(s, b)) ||
          (this.raider !== null && overlaps(s, this.raider));
        if (hit) this.killShip(s);
      }
    }
  }

  private destroyRock(r: Rock, by: Bullet, out: Rock[]): void {
    const points = ROCK.points[r.size] ?? 0;
    this.addScore(points);
    this.events.push({ t: 'rockHit', x: r.x, y: r.y });
    this.events.push({ t: 'rockDestroyed', x: r.x, y: r.y, size: r.size, points: points * this.multiplier });
    this.bumpCombo();
    if (this.rng.chance(ROCK.scrapChance[r.size] ?? 0)) this.dropScrap(r.x, r.y, 1);
    if (r.size > 0) {
      const child = (r.size - 1) as RockSize;
      // Kick children perpendicular to the bullet's travel so splits fan out readably.
      const bl = Math.hypot(by.vx, by.vy) || 1;
      const nx = -by.vy / bl;
      const ny = by.vx / bl;
      for (const sgn of [-1, 1]) {
        out.push(this.makeRock(child, r.x, r.y, r.vx + nx * ROCK.splitKick * sgn, r.vy + ny * ROCK.splitKick * sgn));
      }
    }
  }

  private makeRock(size: RockSize, x: number, y: number, vx: number, vy: number): Rock {
    return {
      x, y, vx, vy, r: ROCK.radius[size] ?? 5, size,
      variant: this.rng.int(0, ROCK_VARIANTS), rot: this.rng.range(0, TAU),
      spin: this.rng.range(-ROCK.maxSpin, ROCK.maxSpin),
    };
  }

  private dropScrap(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, TAU);
      this.scraps.push({
        x, y, vx: Math.cos(a) * SCRAP.drift, vy: Math.sin(a) * SCRAP.drift, r: SCRAP.radius, life: SCRAP.life,
      });
    }
  }

  // --- scoring ------------------------------------------------------------------

  private addScore(base: number): void {
    this.score += base * this.multiplier;
    while (this.score >= this.nextLifeAt) {
      this.nextLifeAt += SCORE.extraLifeEvery;
      this.lives++;
      this.events.push({ t: 'extraLife' });
    }
  }

  private bumpCombo(): void {
    this.comboKills++;
    this.comboTimer = SCORE.comboWindow;
    this.multiplier = clamp(1 + Math.floor(this.comboKills / SCORE.killsPerStep), 1, SCORE.maxMultiplier);
  }

  private tickCombo(dt: number): void {
    if (this.comboTimer <= 0) return;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.comboKills = 0;
      this.multiplier = 1;
    }
  }

  /** 0..1 fraction of the combo window left, for HUD display. */
  get comboFraction(): number {
    return clamp(this.comboTimer / SCORE.comboWindow, 0, 1);
  }

  // --- waves --------------------------------------------------------------------

  private queueWave(delay: number): void {
    this.phase = 'interlude';
    this.interludeTimer = delay;
  }

  private updateWaves(dt: number): void {
    if (this.phase === 'interlude') {
      this.interludeTimer -= dt;
      if (this.interludeTimer <= 0) this.startWave(this.wave + 1);
    } else if (this.phase === 'playing' && this.rocks.length === 0) {
      this.queueWave(WAVE.interlude);
    }
  }

  private startWave(n: number): void {
    this.wave = n;
    this.phase = 'playing';
    const cfg = waveConfig(n);
    this.raiderTimer = cfg.raiderEvery * 0.6;
    for (let i = 0; i < cfg.rocks; i++) {
      // Spawn on an edge, away from the ship, drifting roughly inward.
      let x = 0, y = 0;
      for (let tries = 0; tries < 12; tries++) {
        const edgeX = this.rng.chance(0.5);
        x = edgeX ? (this.rng.chance(0.5) ? 0 : W) : this.rng.range(0, W);
        y = edgeX ? this.rng.range(0, H) : this.rng.chance(0.5) ? 0 : H;
        const sh = this.ship;
        if (!sh || torusDist2(x, y, sh.x, sh.y) > ROCK.spawnSafeRadius ** 2) break;
      }
      const a = Math.atan2(H / 2 - y, W / 2 - x) + this.rng.range(-1.1, 1.1);
      const sp = (ROCK.speed[2] ?? 24) * cfg.speedMul * this.rng.range(0.8, 1.25);
      this.rocks.push(this.makeRock(2, x, y, Math.cos(a) * sp, Math.sin(a) * sp));
    }
    this.events.push({ t: 'waveStart', wave: n });
  }

  /** Remaining interlude time (for banner animation). */
  get interludeLeft(): number {
    return this.phase === 'interlude' ? Math.max(0, this.interludeTimer) : 0;
  }
}
