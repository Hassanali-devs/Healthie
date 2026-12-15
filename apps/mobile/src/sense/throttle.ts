const lastAt = new Map<string, number>();

/** Returns true when enough time has passed since the last fire for this key. */
export function allow(key: string, minMs: number): boolean {
  const now = Date.now();
  const prev = lastAt.get(key) ?? 0;
  if (now - prev < minMs) return false;
  lastAt.set(key, now);
  return true;
}
