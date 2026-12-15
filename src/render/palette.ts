/**
 * "Dusk" palette. The only colours the game is allowed to draw with (AGENTS.md A4).
 * Cool indigo shadows, warm magenta/amber light: a deliberate complementary split.
 */
export const C = {
  ink: '#0d0b1e',
  ink2: '#1b1440',
  indigo: '#2a1f5e',
  violet: '#4b2f8a',
  plum: '#7a3a9a',
  magenta: '#b5459b',
  pink: '#ff6ba8',
  amber: '#ffb347',
  yellow: '#ffe08a',
  white: '#fff6e5',
  cyan: '#5ee7ff',
  teal: '#2aa5c9',
  steel1: '#d4d8f0',
  steel2: '#8f95c4',
  steel3: '#545a90',
  rock1: '#c2b0d6',
  rock2: '#8573a8',
  rock3: '#55457a',
  rock4: '#30244f',
  red: '#ff4d5e',
  mint: '#7dffb0',
} as const;

export type ColorName = keyof typeof C;
