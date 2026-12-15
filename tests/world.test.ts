import { describe, expect, it } from 'vitest';
import { H, W } from '../src/core/math';
import { STEP } from '../src/core/loop';
import { overlaps, World } from '../src/game/world';
import { ROCK, SHIP, SCORE, waveConfig } from '../src/game/tuning';
import type { GameEvent, SimInput } from '../src/game/types';

const idle: SimInput = { left: false, right: false, thrust: false, fire: false, surge: false };
const run = (w: World, secs: number, input: SimInput = idle): GameEvent[] => {
  const ev: GameEvent[] = [];
  for (let i = 0; i < Math.round(secs / STEP); i++) ev.push(...w.step(input, STEP));
  return ev;
};
/** A world past the intro interlude, with the field cleared so tests control the cast. */
const started = (seed = 1): World => {
  const w = new World(seed);
  run(w, 1.4);
  w.rocks = [];
  w.phase = 'playing';
  return w;
};
/** Fire exactly one shot, then let it fly. */
const shootOnce = (w: World, secs = 0.4): GameEvent[] => [...run(w, STEP, { ...idle, fire: true }), ...run(w, secs)];
const rockAt = (x: number, y: number, size: 0 | 1 | 2, vx = 0, vy = 0) => ({
  x, y, vx, vy, r: ROCK.radius[size] ?? 5, size, variant: 0, rot: 0, spin: 0,
});

describe('wave flow', () => {
  it('starts wave 1 after the first interlude with the configured rock count', () => {
    const w = new World(7);
    expect(w.phase).toBe('interlude');
    const ev = run(w, 1.4);
    expect(w.wave).toBe(1);
    expect(w.rocks).toHaveLength(waveConfig(1).rocks);
    expect(ev.some((e) => e.t === 'waveStart')).toBe(true);
  });
  it('queues the next wave once the field is clear', () => {
    const w = started();
    w.ship!.invuln = 99;
    run(w, 0.1);
    expect(w.phase).toBe('interlude');
    run(w, 2.2);
    expect(w.wave).toBe(2);
    expect(w.phase).toBe('playing');
  });
  it('spawns rocks away from the ship', () => {
    const w = new World(3);
    run(w, 1.4);
    for (const r of w.rocks) expect(Math.hypot(r.x - W / 2, r.y - H / 2)).toBeGreaterThan(ROCK.spawnSafeRadius * 0.99);
  });
});

describe('rocks & bullets', () => {
  it('splits large -> 2 medium -> 2 small -> nothing', () => {
    const w = started();
    w.ship!.invuln = 99;
    const s = w.ship!;
    const target = (size: 0 | 1 | 2) => {
      w.rocks = [rockAt(s.x, s.y - 40, size)];
      s.angle = -Math.PI / 2;
      s.cooldown = 0;
      shootOnce(w);
    };
    target(2);
    expect(w.rocks.map((r) => r.size)).toEqual([1, 1]);
    target(1);
    expect(w.rocks.map((r) => r.size)).toEqual([0, 0]);
    target(0);
    expect(w.rocks.filter((r) => r.size === 0 && Math.abs(r.x - s.x) < 40).length).toBe(0);
  });
  it('awards points scaled by multiplier and emits rockDestroyed', () => {
    const w = started();
    const s = w.ship!;
    s.invuln = 99;
    w.rocks = [rockAt(s.x, s.y - 40, 2)];
    const ev = shootOnce(w);
    expect(w.score).toBe(ROCK.points[2]);
    expect(ev.filter((e) => e.t === 'rockDestroyed')).toHaveLength(1);
  });
  it('caps simultaneous player bullets', () => {
    const w = started();
    w.ship!.invuln = 99;
    run(w, 3, { ...idle, fire: true });
    expect(w.bullets.filter((b) => b.friendly).length).toBeLessThanOrEqual(SHIP.maxPlayerBullets);
  });
  it('wraps bullets across the edge', () => {
    const w = started();
    const s = w.ship!;
    s.x = 4; s.y = H / 2; s.angle = Math.PI; // facing left, toward the seam
    run(w, 0.1, { ...idle, fire: true });
    run(w, 0.1);
    expect(w.bullets.some((b) => b.x > W / 2)).toBe(true);
  });
});

describe('ship', () => {
  it('dies on rock contact, loses a life, and respawns invulnerable', () => {
    const w = started();
    w.ship!.invuln = 0;
    w.rocks = [rockAt(w.ship!.x, w.ship!.y, 2)];
    const ev = run(w, 0.05);
    expect(ev.some((e) => e.t === 'shipDestroyed')).toBe(true);
    expect(w.ship).toBeNull();
    expect(w.lives).toBe(SHIP.startLives - 1);
    w.rocks = [rockAt(10, 10, 2)];
    run(w, SHIP.respawnDelay + 0.2);
    expect(w.ship).not.toBeNull();
    expect(w.ship!.invuln).toBeGreaterThan(1);
  });
  it('does not respawn into a rock; waits for the centre to clear (FR-06)', () => {
    const w = started();
    w.ship!.invuln = 0;
    w.rocks = [rockAt(W / 2 + 8, H / 2, 2, 0, 0)]; // overlaps the ship: it dies...
    run(w, 0.05);
    expect(w.ship).toBeNull();
    w.rocks = [rockAt(W / 2 + 30, H / 2, 2, 0, 0)]; // ...and a nearby rock blocks respawn
    run(w, SHIP.respawnDelay + 1.5);
    expect(w.ship).toBeNull(); // still blocked (rock is stationary)
    w.rocks = [rockAt(10, 10, 2)];
    run(w, 0.1);
    expect(w.ship).not.toBeNull();
  });
  it('is immune while invulnerable', () => {
    const w = started();
    w.ship!.invuln = 5;
    w.rocks = [rockAt(w.ship!.x, w.ship!.y, 2)];
    run(w, 0.5);
    expect(w.ship).not.toBeNull();
  });
  it('reaches game over after the last life', () => {
    const w = started();
    w.lives = 1;
    w.ship!.invuln = 0;
    w.rocks = [rockAt(w.ship!.x, w.ship!.y, 2, 0, 0)];
    const ev = run(w, SHIP.gameOverDelay + 0.5);
    expect(w.phase).toBe('gameover');
    expect(ev.some((e) => e.t === 'gameOver')).toBe(true);
  });
  it('conserves inertia (keeps drifting) and respects max speed', () => {
    const w = started();
    w.ship!.invuln = 99;
    run(w, 3, { ...idle, thrust: true });
    const sp = Math.hypot(w.ship!.vx, w.ship!.vy);
    expect(sp).toBeLessThanOrEqual(SHIP.maxSpeed + 0.001);
    run(w, 0.3);
    expect(Math.hypot(w.ship!.vx, w.ship!.vy)).toBeGreaterThan(20);
  });
});

describe('scoring', () => {
  it('builds a combo multiplier and decays it when idle', () => {
    const w = started();
    w.ship!.invuln = 99;
    for (let i = 0; i < SCORE.killsPerStep; i++) {
      w.rocks = [rockAt(w.ship!.x, w.ship!.y - 30, 0)];
      w.ship!.cooldown = 0;
      run(w, 0.25, { ...idle, fire: true });
    }
    expect(w.multiplier).toBeGreaterThan(1);
    w.rocks = [rockAt(5, 5, 2)];
    run(w, SCORE.comboWindow + 0.3);
    expect(w.multiplier).toBe(1);
  });
  it('grants an extra life at the score milestone', () => {
    const w = started();
    const s = w.ship!;
    s.invuln = 99;
    w.score = SCORE.extraLifeEvery - 10;
    w.rocks = [rockAt(s.x, s.y - 40, 0)];
    const ev = run(w, 0.4, { ...idle, fire: true });
    expect(ev.some((e) => e.t === 'extraLife')).toBe(true);
    expect(w.lives).toBe(SHIP.startLives + 1);
  });
});

describe('salvage & surge', () => {
  it('collects scrap and fires a piercing ring when full', () => {
    const w = started();
    const s = w.ship!;
    s.invuln = 99;
    for (let i = 0; i < 12; i++) w.scraps.push({ x: s.x, y: s.y, vx: 0, vy: 0, r: 3, life: 5 });
    run(w, 0.1);
    expect(w.surgeMeter).toBe(1);
    const ev = run(w, STEP, { ...idle, surge: true });
    expect(ev.some((e) => e.t === 'surge')).toBe(true);
    expect(w.surgeMeter).toBe(0);
    expect(w.bullets.filter((b) => b.pierce > 0).length).toBe(24);
  });
  it('ignores surge while the meter is not full', () => {
    const w = started();
    w.ship!.invuln = 99;
    w.surgeMeter = 0.5;
    run(w, STEP, { ...idle, surge: true });
    expect(w.bullets).toHaveLength(0);
  });
});

describe('geometry', () => {
  it('overlaps across the world seam', () => {
    expect(overlaps({ x: 1, y: 5, r: 3 }, { x: W - 1, y: 5, r: 3 })).toBe(true);
    expect(overlaps({ x: 100, y: 5, r: 3 }, { x: 200, y: 5, r: 3 })).toBe(false);
  });
});

describe('determinism (NFR-03)', () => {
  const script = (i: number): SimInput => ({
    left: i % 90 < 20, right: i % 90 > 50 && i % 90 < 70, thrust: i % 120 < 70, fire: i % 7 < 4, surge: i % 600 === 599,
  });
  const play = (seed: number): string[] => {
    const w = new World(seed);
    const out: string[] = [];
    for (let i = 0; i < 1800; i++) {
      w.step(script(i), STEP);
      if (i % 300 === 0) out.push(w.hash());
    }
    return out;
  };
  it('replays identically for the same seed and input log', () => {
    expect(play(1234)).toEqual(play(1234));
  });
  it('diverges for a different seed', () => {
    expect(play(1)).not.toEqual(play(2));
  });
});
