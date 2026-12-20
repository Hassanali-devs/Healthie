import {
  addDays,
  buildGoalPath,
  buildWeeklyInsight,
  goalHabits,
  type Goal,
  type GoalPath,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import {
  firstPlanAcceptedAt,
  getCurrentDietPlan,
  getTargets,
  listCheckIns,
  listDailyAggregates,
  listMeals,
  listSessions,
  listSleepLogs,
  listWeights,
  type Profile,
  type StoredDietPlan,
  type StoredPlan,
} from './db';
import { currentWeek, todayISO, weekdayIndex } from './dates';

/** Home's look past today: where the goal stands and how this week is going against the plan. */
export type WeekScore = {
  workouts: { done: number; planned: number };
  food: { days: number; of: number };
  /** Nights of 7 h or more, out of the nights that came in. */
  sleep: { good: number; nights: number };
  checkIns: { days: number; of: number };
  verdict: string;
};

export type HomeOverview = {
  path: GoalPath;
  week: WeekScore;
  dietPlan: StoredDietPlan | null;
};

const GOOD_NIGHT_HOURS = 7;
const WEIGHT_DAYS = 90;

/** One reading per night: the phone's import when there is one, the person's own log otherwise. */
function nightsByDate(imported: { localDate: string; value: number }[], logged: { localDate: string; hours: number }[]) {
  const nights = new Map<string, number>();
  for (const row of logged) if (row.hours > 0 && !nights.has(row.localDate)) nights.set(row.localDate, row.hours);
  for (const row of imported) if (row.value > 0) nights.set(row.localDate, row.value);
  return nights;
}

export async function loadHomeOverview(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  profile: Profile | null;
  plan: StoredPlan | null;
}): Promise<HomeOverview> {
  const { db, userId, profile, plan } = input;
  const today = todayISO();
  const week = currentWeek();
  const from = addDays(today, -14);
  const weekFrom = week.from < from ? week.from : from;

  const [sessions, meals, sleepLogs, sleepImported, checkIns, targets, dietPlan, startedAt, manualWeights] = await Promise.all([
    listSessions(db, userId),
    listMeals(db, userId, weekFrom, today),
    listSleepLogs(db, userId, 30),
    listDailyAggregates(db, userId, weekFrom, today, 'sleep'),
    listCheckIns(db, userId, 14),
    getTargets(db, userId),
    getCurrentDietPlan(db, userId),
    firstPlanAcceptedAt(db, userId),
    listWeights(db, userId),
  ]);
  // No weigh-ins of their own: the phone's body-mass import, as Progress does.
  const weights = manualWeights.length
    ? manualWeights
    : (await listDailyAggregates(db, userId, addDays(today, -WEIGHT_DAYS), today, 'weight')).map((row) => ({ localDate: row.localDate, weightKg: row.value }));

  const finished = sessions.filter((row) => row.status === 'completed');
  const nights = nightsByDate(sleepImported, sleepLogs);
  const hideCalories = !!(profile?.hideCalorieTargets || targets?.hideCalories);
  const startedOn = startedAt ? todayISO(new Date(startedAt)) : null;

  const path = buildGoalPath({
    goal: (profile?.goal as Goal | null | undefined) ?? null,
    today,
    profileWeightKg: profile?.weightKg ?? null,
    targetWeightKg: profile?.targetWeightKg ?? null,
    timelineWeeks: profile?.timelineWeeks ?? null,
    startedOn,
    weights,
    habits: goalHabits({
      today,
      startedOn,
      plan: plan?.plan ?? null,
      sessions: finished,
      meals,
      sleeps: [...nights].map(([localDate, hours]) => ({ localDate, hours })),
      targets: { kcal: targets?.kcal ?? null, proteinG: targets?.proteinG ?? null },
      hideCalories,
    }),
  });

  // This week, Monday to today.
  const inWeek = (date: string) => date >= week.from && date <= today;
  const daysSoFar = weekdayIndex(today) + 1;
  const weekNights = [...nights].filter(([date]) => inWeek(date));
  const foodDays = new Set(meals.filter((meal) => inWeek(meal.localDate)).map((meal) => meal.localDate)).size;
  const checkInDays = new Set(checkIns.filter((row) => inWeek(row.localDate)).map((row) => row.localDate)).size;
  const workoutsDone = finished.filter((row) => row.localDate >= week.from && row.localDate <= week.to).length;
  const workoutsPlanned = plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0;
  const insight = buildWeeklyInsight({
    from: week.from,
    to: today,
    plannedSessions: workoutsPlanned,
    completedSessions: workoutsDone,
    mealDaysLogged: foodDays,
    daysInRange: daysSoFar,
    checkIns: checkInDays,
    sleepHours: null,
    sleepSource: null,
    steps: null,
    stepsSource: null,
  });

  return {
    path,
    week: {
      workouts: { done: workoutsDone, planned: workoutsPlanned },
      food: { days: foodDays, of: daysSoFar },
      sleep: { good: weekNights.filter(([, hours]) => hours >= GOOD_NIGHT_HOURS).length, nights: weekNights.length },
      checkIns: { days: checkInDays, of: daysSoFar },
      verdict: insight.proposal?.title ?? (workoutsPlanned && workoutsDone >= workoutsPlanned ? 'Training covered for the week' : 'On plan so far'),
    },
    dietPlan,
  };
}
