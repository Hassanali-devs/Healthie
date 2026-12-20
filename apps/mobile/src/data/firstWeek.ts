import { buildWeeklyDietPlan, buildWeeklyPlan, type WeeklyDietPlan, type WeeklyPlan } from '@flex/fitness-engine';
import { bodyCareOf } from './bodyCare';
import { currentWeek } from './dates';
import type { Profile } from './db';

/** The training week these answers produce, the reason it can't be built, or null while answers are missing. */
export function firstTrainingPlan(profile: Profile | null | undefined): WeeklyPlan | string | null {
  if (!profile?.goal || !profile.daysPerWeek || !profile.sessionMinutes || !profile.experience) return null;
  try {
    return buildWeeklyPlan({
      goal: profile.goal,
      daysPerWeek: profile.daysPerWeek,
      equipment: profile.equipment,
      experience: profile.experience === 'advanced' ? 'intermediate' : profile.experience,
      sessionMinutes: profile.sessionMinutes,
      limitationTags: profile.limitationTags,
      lowImpact: bodyCareOf(profile).lowImpact,
    });
  } catch (cause) {
    return cause instanceof Error ? cause.message : 'Plan failed';
  }
}

/** The meals that go with that training week. */
export function firstDietPlan(
  profile: Profile,
  trainingPlan: WeeklyPlan | null,
  targets: { kcal: number | null; proteinG: number | null } = { kcal: null, proteinG: null },
): WeeklyDietPlan {
  const week = currentWeek();
  return buildWeeklyDietPlan({
    allergens: profile.allergens,
    dietPattern: profile.dietPattern,
    goal: profile.goal ?? 'fitness',
    conditionIds: profile.conditionIds,
    targetKcal: targets.kcal,
    proteinG: targets.proteinG,
    hideCalories: profile.hideCalorieTargets,
    trainingPlan,
    weekKey: `${week.from}_${week.to}`,
    mealsPerDay: 4,
  });
}
