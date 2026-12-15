import type { Audio } from '../core/audio';
import type { InputState } from '../core/input';
import type { Sprites } from '../render/sprites';

/** Shared, immutable-after-boot resources handed to every scene. */
export interface Services {
  audio: Audio;
  sprites: Sprites;
  backdrop: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
  /** Checkerboard of ink pixels: a pixel-art-friendly "dim" for overlays. */
  dim: HTMLCanvasElement;
  reducedMotion: boolean;
  go(next: 'title' | 'play'): void;
}

export interface Scene {
  update(dt: number, input: InputState): void;
  render(ctx: CanvasRenderingContext2D): void;
  /** Called when the tab is hidden; scenes with a clock should pause. */
  onHidden?(): void;
}
