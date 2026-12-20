import { maxHeartRate } from '@flex/fitness-engine';
import { currentBodyCare } from '@/src/data/bodyCare';
import type { Db, Profile } from '@/src/data/db';
import { getRunPrefs, listRuns } from './db';
import { easyPaceFrom } from './paceZones';
import type { RunCoaching } from './types';
import { runTypeById } from './workouts/catalog';
import type { RunTypeId } from './workouts/types';

/** The personal numbers a run is coached by: easy pace from history, max heart rate, and the safety cap. */
export async function runCoaching(db: Db, profile: Profile, runType: RunTypeId | null): Promise<RunCoaching> {
  const [runs, prefs, care] = await Promise.all([listRuns(db, profile.userId, 30), getRunPrefs(db, profile.userId), currentBodyCare(db, profile)]);
  const seenMax = runs.reduce((max, run) => Math.max(max, run.maxHr ?? 0), 0);
  return {
    easyPaceSecPerKm: easyPaceFrom(runs, prefs.easyKmh),
    maxHr: maxHeartRate(profile.ageYears, seenMax || null),
    hrCapPct: care.hrCapPct,
    safetyLine: care.level !== 'standard' && !!runTypeById(runType)?.vigorous,
  };
}
