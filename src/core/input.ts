/** Logical actions the game understands; decoupled from physical keys. */
export type Action = 'left' | 'right' | 'thrust' | 'fire' | 'surge' | 'confirm' | 'pause' | 'mute' | 'help' | 'quit';

export interface InputState {
  /** True while the action is held. */
  held: Readonly<Record<Action, boolean>>;
  /** True only on the step where the action went down. */
  pressed: Readonly<Record<Action, boolean>>;
}

const BINDINGS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  Space: 'fire', KeyJ: 'fire',
  ShiftLeft: 'surge', ShiftRight: 'surge', KeyE: 'surge',
  Enter: 'confirm',
  Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute',
  KeyH: 'help', Slash: 'help',
  KeyQ: 'quit',
};

const ACTIONS: Action[] = ['left', 'right', 'thrust', 'fire', 'surge', 'confirm', 'pause', 'mute', 'help', 'quit'];
const blank = (): Record<Action, boolean> =>
  Object.fromEntries(ACTIONS.map((a) => [a, false])) as Record<Action, boolean>;

export class Input {
  private down = new Set<string>();
  private edge = blank();
  private heldNow = blank();
  private snapshotPressed = blank();
  private firstGesture: (() => void) | null = null;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      const a = BINDINGS[e.code];
      if (a) e.preventDefault(); // stop Space/arrows scrolling the page
      if (e.repeat) return;
      this.firstGesture?.();
      if (!a) return;
      if (!this.down.has(e.code)) this.edge[a] = true;
      this.down.add(e.code);
    });
    target.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
    target.addEventListener('blur', () => this.down.clear());
  }

  /** Callback fired on the first key press (used to unlock audio). */
  onFirstGesture(fn: () => void): void {
    this.firstGesture = () => {
      this.firstGesture = null;
      fn();
    };
  }

  /** Capture a consistent snapshot for this sim step and clear edges. */
  poll(): InputState {
    const held = blank();
    for (const code of this.down) {
      const a = BINDINGS[code];
      if (a) held[a] = true;
    }
    this.heldNow = held;
    this.snapshotPressed = this.edge;
    this.edge = blank();
    return { held: this.heldNow, pressed: this.snapshotPressed };
  }
}
