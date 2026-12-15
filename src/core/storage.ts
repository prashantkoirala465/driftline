/** localStorage with graceful in-memory fallback (private mode / blocked storage). FR-21 */
const mem = new Map<string, string>();

export function getNumber(key: string, fallback = 0): number {
  let raw: string | null | undefined;
  try {
    raw = localStorage.getItem(key);
  } catch {
    raw = mem.get(key);
  }
  const n = raw == null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function setNumber(key: string, value: number): void {
  const s = String(value);
  mem.set(key, s);
  try {
    localStorage.setItem(key, s);
  } catch {
    /* in-memory copy already stored */
  }
}
