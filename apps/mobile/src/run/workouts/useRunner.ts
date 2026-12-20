import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { BodyCare } from '@flex/fitness-engine';
import { bodyCareOf, latestWeightKg } from '@/src/data/bodyCare';
import { getCoachSettings } from '@/src/data/coachCare';
import { useApp } from '@/src/state/app';
import { listRuns } from '../db';
import type { PastRun, Runner } from './recommend';

/** The athlete's profile, body check and recent runs, in the shape the recommendations need. */
export function useRunner(): { runner: Runner; runs: PastRun[]; now: number; care: BodyCare | null } {
  const { db, account, profile } = useApp();
  const [recent, setRecent] = useState<{ runs: PastRun[]; now: number; weightKg: number | null; coach: Runner['coach'] }>(() => ({ runs: [], now: Date.now(), weightKg: null, coach: null }));

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      let alive = true;
      void Promise.all([listRuns(db, account.id, 60), latestWeightKg(db, account.id), getCoachSettings(db, account.id)]).then(([runs, weightKg, settings]) => {
        if (alive) setRecent({ runs, now: Date.now(), weightKg, coach: settings.runNudge });
      });
      return () => {
        alive = false;
      };
    }, [db, account]),
  );

  const care = useMemo(() => (profile ? bodyCareOf(profile, recent.weightKg) : null), [profile, recent.weightKg]);

  const runner = useMemo<Runner>(
    () => ({
      goal: profile?.goal ?? null,
      experience: profile?.experience ?? null,
      conditionIds: profile?.conditionIds ?? [],
      medicationIds: (profile?.medications ?? []).map((item) => item.id),
      limitationTags: profile?.limitationTags ?? [],
      care: care?.level ?? 'standard',
      coach: recent.coach,
    }),
    [profile, care, recent.coach],
  );

  return { runner, runs: recent.runs, now: recent.now, care };
}
