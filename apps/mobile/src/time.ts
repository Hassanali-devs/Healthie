/** Wall-clock ms. Kept outside components so React purity rules allow event/effect use. */
export function wallClockMs(): number {
  return Date.now();
}
