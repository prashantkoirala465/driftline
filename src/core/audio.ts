import { getNumber, setNumber } from './storage';

/**
 * Synthesised sound effects (FR-42): no audio files. Every method is a safe no-op while the
 * context is locked (before the first key press), muted, or unsupported.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private thrustGain: GainNode | null = null;
  muted = getNumber('driftline.muted', 0) === 1;

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);

    // One second of white noise, reused by every noise-based effect.
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startThrustLoop();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    setNumber('driftline.muted', this.muted ? 1 : 0);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  // --- building blocks ---------------------------------------------------------

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const { ctx, master } = this;
    if (!ctx || !master || this.muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, fromHz: number, toHz: number, delay = 0): void {
    const { ctx, master, noiseBuf } = this;
    if (!ctx || !master || !noiseBuf || this.muted) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(fromHz, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(toHz, 40), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private startThrustLoop(): void {
    const { ctx, master, noiseBuf } = this;
    if (!ctx || !master || !noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    this.thrustGain = ctx.createGain();
    this.thrustGain.gain.value = 0;
    src.connect(f).connect(this.thrustGain).connect(master);
    src.start();
  }

  // --- game sounds -------------------------------------------------------------

  /** 0..1 engine level, smoothed so it never clicks. */
  thrust(level: number): void {
    if (this.ctx && this.thrustGain) this.thrustGain.gain.setTargetAtTime(level * 0.16, this.ctx.currentTime, 0.04);
  }
  shoot(): void { this.tone('square', 920, 240, 0.09, 0.12); }
  rockExplode(size: 0 | 1 | 2): void {
    const big = size + 1; // 1..3
    this.noise(0.18 + big * 0.08, 0.34, 1400 - big * 250, 120);
    this.tone('triangle', 150 - big * 25, 40, 0.16 + big * 0.05, 0.2);
  }
  shipExplode(): void {
    this.noise(0.8, 0.5, 2200, 80);
    this.tone('sawtooth', 340, 35, 0.7, 0.22);
  }
  pickup(meter: number): void {
    const base = 520 + meter * 520;
    this.tone('triangle', base, base, 0.06, 0.18);
    this.tone('triangle', base * 1.5, base * 1.5, 0.09, 0.18, 0.06);
  }
  surgeReady(): void {
    [0, 0.07, 0.14].forEach((d, i) => this.tone('triangle', 660 * 2 ** (i * 0.25), 660 * 2 ** (i * 0.25), 0.1, 0.2, d));
  }
  surge(): void {
    this.tone('sawtooth', 120, 1100, 0.35, 0.22);
    this.noise(0.5, 0.35, 600, 4000);
  }
  raiderAppear(): void {
    for (let i = 0; i < 4; i++) this.tone('square', i % 2 ? 420 : 520, i % 2 ? 420 : 520, 0.07, 0.07, i * 0.07);
  }
  raiderShoot(): void { this.tone('sawtooth', 300, 120, 0.14, 0.12); }
  raiderDown(): void {
    this.noise(0.4, 0.3, 3000, 200);
    this.tone('square', 600, 90, 0.3, 0.14);
  }
  extraLife(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.1, 0.12, i * 0.08));
  }
  waveStart(): void {
    this.tone('triangle', 196, 196, 0.12, 0.2);
    this.tone('triangle', 294, 294, 0.2, 0.2, 0.12);
  }
  menuMove(): void { this.tone('square', 440, 440, 0.04, 0.08); }
  confirm(): void {
    this.tone('square', 392, 392, 0.07, 0.12);
    this.tone('square', 784, 784, 0.12, 0.12, 0.07);
  }
  gameOver(): void {
    [330, 262, 196, 131].forEach((f, i) => this.tone('triangle', f, f * 0.97, 0.32, 0.22, i * 0.22));
  }
}
