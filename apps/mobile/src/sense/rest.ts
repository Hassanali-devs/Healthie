import { useEffect, useRef } from 'react';
import { playSense } from './play';

/**
 * Rest-timer Sense: soft ticks for the last 5s, and a single `restGo` when the
 * countdown first reaches zero.
 */
export function useRestSense(remaining: number, options?: { ticks?: boolean; go?: boolean }) {
  const ticks = options?.ticks ?? true;
  const go = options?.go ?? false;
  const lastTick = useRef<number | null>(null);
  const goFired = useRef(false);

  useEffect(() => {
    if (remaining <= 0) {
      lastTick.current = null;
      if (go && !goFired.current) {
        goFired.current = true;
        void playSense('restGo');
      }
      return;
    }
    goFired.current = false;
    if (!ticks) return;
    if (remaining <= 5 && remaining >= 1 && lastTick.current !== remaining) {
      lastTick.current = remaining;
      void playSense('restTick');
    }
  }, [remaining, ticks, go]);
}

/** Fire `restGo` once when the Go beat mounts. */
export function useRestGoCue(): void {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    void playSense('restGo');
  }, []);
}
