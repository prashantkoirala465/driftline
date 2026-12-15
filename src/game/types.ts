import type { RockSize } from './tuning';

/** Everything the sim needs from a player, decoupled from physical keys. */
export interface SimInput {
  left: boolean;
  right: boolean;
  thrust: boolean;
  fire: boolean;
  /** Edge-triggered: true only on the step the surge key went down. */
  surge: boolean;
}

export interface Body { x: number; y: number; vx: number; vy: number; r: number }

export interface Ship extends Body {
  angle: number;
  invuln: number;
  cooldown: number;
  thrusting: boolean;
}
export interface Rock extends Body { size: RockSize; variant: number; rot: number; spin: number }
export interface Bullet extends Body { life: number; friendly: boolean; pierce: number }
export interface Scrap extends Body { life: number }
export interface Raider extends Body { baseY: number; t: number; dir: 1 | -1; fireTimer: number }

export type Phase = 'interlude' | 'playing' | 'gameover';

export type GameEvent =
  | { t: 'shoot'; x: number; y: number }
  | { t: 'rockHit'; x: number; y: number }
  | { t: 'rockDestroyed'; x: number; y: number; size: RockSize; points: number }
  | { t: 'shipDestroyed'; x: number; y: number }
  | { t: 'shipSpawned' }
  | { t: 'raiderSpawned' }
  | { t: 'raiderShoot'; x: number; y: number }
  | { t: 'raiderDestroyed'; x: number; y: number; points: number }
  | { t: 'scrapPickup'; x: number; y: number; meter: number }
  | { t: 'surgeReady' }
  | { t: 'surge'; x: number; y: number }
  | { t: 'waveStart'; wave: number }
  | { t: 'extraLife' }
  | { t: 'gameOver' };
