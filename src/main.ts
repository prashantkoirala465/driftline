import { Audio } from './core/audio';
import { Input } from './core/input';
import { FixedLoop } from './core/loop';
import { H, W } from './core/math';
import { buildBackground, buildVignette } from './render/background';
import { drawText } from './render/font';
import { C } from './render/palette';
import { buildSprites } from './render/sprites';
import { PlayScene } from './scenes/play';
import type { Scene, Services } from './scenes/scene';
import { TitleScene } from './scenes/title';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');
const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) throw new Error('2D canvas unavailable');

/** Integer scaling keeps every logical pixel the same size on screen (NFR-05). */
function fit(): void {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
  canvas!.style.width = `${W * scale}px`;
  canvas!.style.height = `${H * scale}px`;
  // Resizing a canvas resets context state, so smoothing is re-disabled here, not just once.
  ctx!.imageSmoothingEnabled = false;
}
window.addEventListener('resize', fit);
fit();

function makeDim(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  g.fillStyle = C.ink;
  for (let y = 0; y < H; y++) for (let x = (y & 1) ^ 1; x < W; x += 2) g.fillRect(x, y, 1, 1);
  return cv;
}

const audio = new Audio();
const input = new Input(window);
input.onFirstGesture(() => audio.unlock());

// Debug/repro switches: ?seed=123 fixes the rock layout, ?debug shows a frame-time readout.
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const debug = params.has('debug');
const num = (k: string): number | undefined => (params.has(k) ? Number(params.get(k)) : undefined);

let scene: Scene;
const svc: Services = {
  audio,
  sprites: buildSprites(),
  backdrop: buildBackground(),
  vignette: buildVignette(),
  dim: makeDim(),
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  go(next) {
    scene = next === 'play' ? new PlayScene(svc, seedParam ? Number(seedParam) >>> 0 : undefined, { startWave: num('wave'), lives: num('lives') }) : new TitleScene(svc);
  },
};
svc.go('title');

let lastFrame = performance.now();
let frameMs = 16.7;

const loop = new FixedLoop(
  (dt) => {
    const snap = input.poll();
    if (snap.pressed.mute) audio.toggleMute();
    scene.update(dt, snap);
  },
  () => {
    const now = performance.now();
    frameMs += (now - lastFrame - frameMs) * 0.05; // smoothed
    lastFrame = now;
    scene.render(ctx);
    if (debug) {
      drawText(ctx, `${Math.round(1000 / Math.max(frameMs, 1))} FPS  ${frameMs.toFixed(1)} MS`, 8, 52, { color: C.mint, shadow: C.ink });
    }
    if (audio.muted) drawText(ctx, 'MUTED', W - 8, H - 12, { color: C.steel3, align: 'right' });
  },
);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) scene.onHidden?.();
  else loop.resetClock();
});
canvas.focus();
loop.start();
