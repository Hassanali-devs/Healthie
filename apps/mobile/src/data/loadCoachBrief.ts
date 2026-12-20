import { buildCoachBrief, dietDayForWeekday, scheduledDay, trainingTally, weekdayOf, weekOf, type CoachBrief } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { loadTrainingCalendar } from './calendar';
import {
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
  refreshDietFollowUps,
  type Profile,
} from './db';
import { formatGlucoseLabel, unitsOf } from '@/src/units/prefs';
import { todayISO } from './dates';

export async function loadCoachBrief(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  profile: Profile | null;
}): Promise<CoachBrief> {
  const { db, userId, profile } = input;
  const today = todayISO();
  await refreshDietFollowUps(db, userId);
  const [
    calendar,
    meals,
    targets,
    dietPlan,
    adherence,
    glucose,
    sleep,
    medCheck,
    commitments,
    followUpsDue,
    stepsAgg,
    sleepAgg,
    glucoseAgg,
  ] = await Promise.all([
    loadTrainingCalendar(db, userId),
    listMeals(db, userId, today, today),
    getTargets(db, userId),
    getCurrentDietPlan(db, userId),
    getDietPlanAdherence(db, userId, today),
    latestGlucose(db, userId),
    latestSleep(db, userId),
    latestMedCheckIn(db, userId),
    listCoachCommitments(db, userId),
    listCoachFollowUpsDue(db, userId),
    getDailyAggregate(db, userId, today, 'steps'),
    getDailyAggregate(db, userId, today, 'sleep'),
    getDailyAggregate(db, userId, today, 'blood_glucose'),
  ]);

  const training = trainingTally(calendar, weekOf(today));
  const sessionsDueBeforeToday = weekOf(today).filter((date) => date < today && scheduledDay(calendar, date)?.kind === 'training').length;
  const proteinG = meals.reduce((sum, meal) => sum + meal.proteinG, 0);
  const dayPlan = dietPlan ? dietDayForWeekday(dietPlan.plan, weekdayOf(today)) : null;
  const planned = dayPlan?.slots.length ?? adherence.plannedSlots;

  return buildCoachBrief({
    hasDietPlan: !!dietPlan,
    hasTrainingPlan: calendar.plans.length > 0,
    todayTraining: scheduledDay(calendar, today)?.kind === 'training',
    todaySessionStarted: !!calendar.live || calendar.workouts.some((workout) => workout.date === today),
    mealsLoggedToday: meals.length,
    plannedMealSlotsToday: planned,
    matchedMealSlotsToday: adherence.matchedSlots,
    proteinG,
    proteinTarget: targets?.proteinG ?? null,
    hideCalories: !!(profile?.hideCalorieTargets || targets?.hideCalories),
    completedSessionsThisWeek: training.workouts,
    plannedSessionsThisWeek: training.planned,
    runsThisWeek: training.runs,
    sessionsDueBeforeToday,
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
        ? `${Math.round(sleepAgg.value * 10) / 10} h last night`
        : sleep?.localDate === today
          ? `${sleep.hours} h last night`
          : null,
    latestStepsLabel:
      stepsAgg && stepsAgg.value > 0 ? Math.round(stepsAgg.value).toLocaleString() : null,
    commitments,
    followUpsDue,
  });
}
