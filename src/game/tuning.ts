/**
 * Every gameplay number lives here (AGENTS.md A3). Units: pixels, seconds, radians.
 * The playfield is 480x270 logical pixels.
 */
export const SHIP = {
  hitRadius: 4.5,        // smaller than the 15px sprite: forgiving by design
  turnRate: 4.4,         // rad/s
  thrust: 170,           // px/s^2
  drag: 0.55,            // velocity retained after 1 s of coasting (exponential)
  maxSpeed: 170,         // px/s
  brakeTurn: 0.35,       // sideways velocity retained /s while turning without thrust (drift assist)
  fireCooldown: 0.17,    // s
  maxPlayerBullets: 6,
  respawnDelay: 1.4,     // s after death before respawn is attempted
  invulnerable: 2.5,     // s
  respawnClearRadius: 50,
  gameOverDelay: 1.8,    // s between last death and game-over screen
  startLives: 3,
} as const;

export const BULLET = {
  speed: 250,
  life: 0.85,
  radius: 1.5,
  enemySpeed: 105,
  enemyLife: 3.2,
} as const;

export type RockSize = 0 | 1 | 2; // 0 = small, 1 = medium, 2 = large
export const ROCK = {
  radius: [5, 9, 14] as readonly number[],
  hitScale: 0.86,                      // collision radius = radius * hitScale
  speed: [46, 34, 24] as readonly number[], // base speed, small rocks are quicker
  points: [100, 50, 20] as readonly number[],
  scrapChance: [0.55, 0.4, 0.25] as readonly number[],
  splitKick: 22,                       // px/s perpendicular kick to children
  maxSpin: 1.6,                        // rad/s
  spawnSafeRadius: 90,
} as const;

export const SCRAP = {
  radius: 3,
  life: 8,
  blinkAt: 2,
  magnetRadius: 44,
  magnetAccel: 380,
  pickupRadius: 7,
  perPickup: 1 / 12,   // surge meter fraction
  drift: 14,
} as const;

export const SURGE = {
  bullets: 24,
  speed: 220,
  life: 0.7,
  pierce: 3,
} as const;

export const RAIDER = {
  radius: 6,
  speed: 52,
  waveAmp: 22,
  waveFreq: 1.3,
  points: 250,
  fireMin: 1.4,
  fireMax: 2.4,
  firstWave: 3,
  aimErrorStart: 0.55,  // rad of aim error at first appearance
  aimErrorMin: 0.12,
} as const;

export const SCORE = {
  comboWindow: 1.5,     // s to land the next kill and keep the chain alive
  killsPerStep: 3,      // kills per +1 multiplier
  maxMultiplier: 4,
  extraLifeEvery: 5000,
} as const;

export const WAVE = {
  interlude: 2.0,
  firstInterlude: 1.2,
} as const;

export interface WaveConfig {
  /** Number of large rocks at wave start. */
  rocks: number;
  /** Multiplier on rock speed. */
  speedMul: number;
  /** Seconds between raider appearances (0 = none). */
  raiderEvery: number;
}

/**
 * Difficulty curve. This is the single most important tuning function in the game:
 * it decides how fast pressure ramps. Wave 1 is a gentle on-ramp, wave 3 introduces
 * the raider, and the curve flattens so late waves are hard but not unfair.
 */
export function waveConfig(wave: number): WaveConfig {
  return {
    rocks: Math.min(2 + wave, 9),
    speedMul: Math.min(1 + 0.07 * (wave - 1), 1.8),
    raiderEvery: wave >= RAIDER.firstWave ? Math.max(8, 20 - wave * 1.2) : 0,
  };
}
