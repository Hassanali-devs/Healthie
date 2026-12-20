import { bodyCare, type BodyCare } from '@flex/fitness-engine';
import type { Db, Profile } from './db';

/** The latest weigh-in, which is newer than the weight typed in at signup. */
export async function latestWeightKg(db: Db, userId: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ weight_kg: number }>('SELECT weight_kg FROM weight_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT 1', userId);
  return row?.weight_kg ?? null;
}

export function bodyCareOf(profile: Pick<Profile, 'weightKg' | 'heightCm' | 'ageYears' | 'conditionIds' | 'medications' | 'limitationTags' | 'experience'>, weightKg?: number | null): BodyCare {
  return bodyCare({
    weightKg: weightKg ?? profile.weightKg,
    heightCm: profile.heightCm,
    ageYears: profile.ageYears,
    conditionIds: profile.conditionIds,
    medicationIds: profile.medications.map((item) => item.id),
    limitationTags: profile.limitationTags,
    experience: profile.experience,
  });
}

/** Body check for a person right now, from their latest weigh-in. */
export async function currentBodyCare(db: Db, profile: Profile): Promise<BodyCare> {
  return bodyCareOf(profile, await latestWeightKg(db, profile.userId));
}
