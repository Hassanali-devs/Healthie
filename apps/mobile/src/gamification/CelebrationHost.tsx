import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/app';
import { consumeCelebrations } from './evaluate';
import { onUnlocked } from './signal';
import type { UnlockResult } from './types';
import { UnlockCelebration } from './UnlockCelebration';

/** Screens a badge must not interrupt: live sessions, signup, and the workout summary, which shows its own. */
const BUSY = /^\/(workout\/(active|rest|set|swap|summary)|run\/(active|countdown|complete)|welcome|login|signup|snap$)/;

/** Celebrates badges earned anywhere: meals, water, runs, check-ins, rest days. Waits for a calm screen. */
export function CelebrationHost() {
  const { db, account, profile } = useApp();
  const path = usePathname();
  const calm = !!profile?.onboardingComplete && !BUSY.test(path);
  // Starts true: a badge can be earned just before the app closes.
  const waiting = useRef(true);
  const [signal, setSignal] = useState(0);
  const [unlocks, setUnlocks] = useState<UnlockResult[]>([]);

  useEffect(
    () =>
      onUnlocked(() => {
        waiting.current = true;
        setSignal((count) => count + 1);
      }),
    [],
  );

  useEffect(() => {
    if (!db || !account || !calm || !waiting.current) return;
    // Lets the save's own screen change land first.
    const timer = setTimeout(() => {
      waiting.current = false;
      void consumeCelebrations(db, account.id).then((rows) => {
        if (rows.length) setUnlocks(rows);
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [db, account, calm, path, signal]);

  return <UnlockCelebration unlocks={unlocks} visible={unlocks.length > 0} onDismiss={() => setUnlocks([])} />;
}
