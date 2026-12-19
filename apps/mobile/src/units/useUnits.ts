import { useMemo } from 'react';
import { saveProfile } from '../data/db';
import { useApp } from '../state/app';
import { unitsOf, withUnitPrefs, type UnitPrefs } from './prefs';

export function useUnits() {
  const { db, profile, refresh } = useApp();
  const prefs = useMemo(() => unitsOf(profile), [profile]);

  async function saveUnits(next: UnitPrefs) {
    if (!db || !profile) return;
    await saveProfile(db, withUnitPrefs(profile, next));
    await refresh();
  }

  async function patchUnits(patch: Partial<UnitPrefs>) {
    await saveUnits({ ...prefs, ...patch });
  }

  return { ...prefs, prefs, saveUnits, patchUnits };
}
