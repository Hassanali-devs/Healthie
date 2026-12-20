import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { BodyCare } from '@flex/fitness-engine';
import { bodyCareOf, latestWeightKg } from '@/src/data/bodyCare';
import { useApp } from './app';

/** The body check from the profile and the latest weigh-in, refreshed each time the screen is shown. */
export function useBodyCare(): BodyCare | null {
  const { db, account, profile } = useApp();
  const [weightKg, setWeightKg] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      let alive = true;
      void latestWeightKg(db, account.id).then((kg) => {
        if (alive) setWeightKg(kg);
      });
      return () => {
        alive = false;
      };
    }, [db, account]),
  );
  return useMemo(() => (profile ? bodyCareOf(profile, weightKg) : null), [profile, weightKg]);
}
