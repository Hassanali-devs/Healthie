import { buildCoachBrief, dietDayForWeekday, type CoachBrief } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import {
  countCompletedSessions,
  getActiveSession,
  getCurrentDietPlan,
  getDailyAggregate,
  getDietPlanAdherence,
  getTargets,
  latestGlucose,
  latestMedCheckIn,
  latestSleep,
  listCoachCommitments,
  listCoachFollowUpsDue,
  listMeals,
  listSessions,
  refreshDietFollowUps,
  type Profile,
  type StoredPlan,
} from './db';
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';
import { currentWeek, todayISO } from './dates';

export async function loadCoachBrief(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  profile: Profile | null;
  plan: StoredPlan | null;
}): Promise<CoachBrief> {
  const { db, userId, profile, plan } = input;
  const today = todayISO();
  const week = currentWeek();
  await refreshDietFollowUps(db, userId, today);
  const [
    completed,
    meals,
    targets,
    dietPlan,
    adherence,
    active,
    sessions,
    glucose,
    sleep,
    medCheck,
    commitments,
    followUpsDue,
    stepsAgg,
    sleepAgg,
    glucoseAgg,
  ] = await Promise.all([
    countCompletedSessions(db, userId, week.from, week.to),
    listMeals(db, userId, today, today),
    getTargets(db, userId),
    getCurrentDietPlan(db, userId),
    getDietPlanAdherence(db, userId, today),
    getActiveSession(db, userId),
    listSessions(db, userId),
    latestGlucose(db, userId),
    latestSleep(db, userId),
    latestMedCheckIn(db, userId),
    listCoachCommitments(db, userId),
    listCoachFollowUpsDue(db, userId),
    getDailyAggregate(db, userId, today, 'steps'),
    getDailyAggregate(db, userId, today, 'sleep'),
    getDailyAggregate(db, userId, today, 'blood_glucose'),
  ]);

  const jsDay = new Date(`${today}T12:00:00`).getDay();
  const weekday = jsDay === 0 ? 6 : jsDay - 1;
  const todayTraining = plan?.plan.days.find((day) => day.weekday === weekday)?.kind === 'training';
  const proteinG = meals.reduce((sum, meal) => sum + meal.proteinG, 0);
  const dayPlan = dietPlan ? dietDayForWeekday(dietPlan.plan, weekday) : null;
  const planned = dayPlan?.slots.length ?? adherence.plannedSlots;
  const todaySessionStarted =
    !!active || sessions.some((session) => session.localDate === today && session.status !== 'discarded');

  return buildCoachBrief({
    hasDietPlan: !!dietPlan,
    hasTrainingPlan: !!plan,
    todayTraining: !!todayTraining,
    todaySessionStarted,
    mealsLoggedToday: meals.length,
    plannedMealSlotsToday: planned,
    matchedMealSlotsToday: adherence.matchedSlots,
    proteinG,
    proteinTarget: targets?.proteinG ?? null,
    hideCalories: !!(profile?.hideCalorieTargets || targets?.hideCalories),
    completedSessionsThisWeek: completed,
    plannedSessionsThisWeek: plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0,
    conditionIds: profile?.conditionIds,
    medRhythmToday: !!medCheck && medCheck.localDate === today,
    medicationNames: (profile?.medications ?? []).map((item) => item.name),
    latestGlucoseLabel:
      glucoseAgg && glucoseAgg.value > 0
        ? formatGlucoseLabel(glucoseAgg.value, unitsOf(profile).glucoseUnit)
        : glucose
          ? formatGlucoseLabel(glucose.mgDl, unitsOf(profile).glucoseUnit)
          : null,
    latestSleepLabel:
      sleepAgg && sleepAgg.value > 0
        ? `${Math.round(sleepAgg.value * 10) / 10}h`
        : sleep
          ? `${sleep.hours}h`
          : null,
    latestStepsLabel:
      stepsAgg && stepsAgg.value > 0 ? `${Math.round(stepsAgg.value).toLocaleString()} today` : null,
    commitments,
    followUpsDue,
  });
}
