/**
 * Fixed-timestep loop (NFR-04). The sim advances in exact STEP increments no matter the
 * display refresh rate; the accumulator is capped so a stalled tab cannot cause a
 * burst of catch-up steps.
 */
export const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

export class FixedLoop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: () => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Discard accumulated time (e.g. after tab becomes visible again). */
  resetClock(): void {
    this.acc = 0;
    this.last = performance.now();
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.acc += Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS_PER_FRAME) {
      this.update(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.acc = 0;
    this.render();
    this.raf = requestAnimationFrame(this.frame);
  };
}
