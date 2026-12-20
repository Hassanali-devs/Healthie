import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useApp } from '@/src/state/app';
import { listRuns } from '../db';
import type { PastRun, Runner } from './recommend';

/** The athlete's profile and recent runs, in the shape the recommendations need. */
export function useRunner(): { runner: Runner; runs: PastRun[]; now: number } {
  const { db, account, profile } = useApp();
  const [recent, setRecent] = useState<{ runs: PastRun[]; now: number }>(() => ({ runs: [], now: Date.now() }));

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      let alive = true;
      void listRuns(db, account.id, 60).then((runs) => {
        if (alive) setRecent({ runs, now: Date.now() });
      });
      return () => {
        alive = false;
      };
    }, [db, account]),
  );

  const runner = useMemo<Runner>(
    () => ({
      goal: profile?.goal ?? null,
      experience: profile?.experience ?? null,
      conditionIds: profile?.conditionIds ?? [],
      medicationIds: (profile?.medications ?? []).map((item) => item.id),
      limitationTags: profile?.limitationTags ?? [],
    }),
    [profile],
  );

  return { runner, ...recent };
}
