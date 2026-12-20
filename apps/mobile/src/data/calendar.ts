import {
  addDays,
  dietDayForWeekday,
  dietSlotLogged,
  exerciseById,
  recipeById,
  versionOn,
  weekdayOf,
  type PlannedWorkout,
  type ScheduledDay,
  type TrainingCalendar,
  type WeeklyDietPlan,
  type WeeklyPlan,
} from '@flex/fitness-engine';
import { listRunsBetween } from '../run/db';
import { formatKm } from '../run/metrics';
import type { RunSession } from '../run/types';
import { todayISO } from './dates';
import { listPlanChanges, listPlannedRuns } from './planChanges';
import { getProfile, listDailyAggregates, listMeals, listSessions, type DailyMetricRow, type Db, type MealItem, type MedCheckInRow, type WorkoutTemplate } from './db';

export const WATER_GOAL_ML = 3000;

/** Timestamps are stored in UTC. Plans and journeys follow the member's own calendar days. */
const localDay = (instant: string) => todayISO(new Date(instant));

function versions<T extends { days: unknown[] }>(rows: { accepted: string; schedule_json: string }[]): (T & { acceptedOn: string })[] {
  return rows
    .map((row) => ({ ...(JSON.parse(row.schedule_json) as T), acceptedOn: localDay(row.accepted) }))
    .filter((version) => Array.isArray(version.days));
}

/** Every accepted diet plan, oldest first. The last one is the active plan. */
export async function loadDietVersions(db: Db, userId: string): Promise<(WeeklyDietPlan & { acceptedOn: string })[]> {
  const rows = await db.getAllAsync<{ accepted: string; schedule_json: string }>(
    `SELECT COALESCE(accepted_at, created_at) AS accepted, schedule_json FROM diet_plans WHERE user_id = ? ORDER BY status = 'active', accepted`,
    userId,
  );
  return versions<WeeklyDietPlan>(rows);
}

/** The plan and everything trained so far. Every screen, the coach and the widget read the week from this. */
export async function loadTrainingCalendar(db: Db, userId: string): Promise<TrainingCalendar> {
  const today = todayISO();
  const [profile, plans, journeys, sessions, runs, changes, plannedRuns] = await Promise.all([
    getProfile(db, userId),
    db.getAllAsync<{ accepted: string; schedule_json: string }>(
      `SELECT COALESCE(accepted_at, created_at) AS accepted, schedule_json FROM plans WHERE user_id = ? ORDER BY status = 'active', accepted`,
      userId,
    ),
    db.getAllAsync<{ journey_id: string; started_at: string; current_week: number; status: string; updated_at: string }>(
      'SELECT journey_id, started_at, current_week, status, updated_at FROM journey_enrollments WHERE user_id = ? ORDER BY started_at',
      userId,
    ),
    listSessions(db, userId),
    listRunsBetween(db, userId, '0000-01-01', today),
    listPlanChanges(db, userId),
    listPlannedRuns(db, userId),
  ]);
  const logged = sessions.map((session) => ({ id: session.id, date: session.localDate, label: session.label, status: session.status }));
  return {
    today,
    plans: versions<WeeklyPlan>(plans),
    journeys: journeys.map((row) => ({
      journeyId: row.journey_id,
      startedOn: localDay(row.started_at),
      endedOn: row.status === 'active' ? null : localDay(row.updated_at),
      currentWeek: row.current_week,
    })),
    changes,
    plannedRuns,
    avoid: profile?.limitationTags ?? [],
    workouts: logged.filter((session) => session.status === 'completed'),
    runs: runs.map((run) => ({ id: run.id, date: run.localDate, label: `Run · ${formatKm(run.distanceM, 1)} km` })),
    live: logged.find((session) => session.status === 'active') ?? null,
  };
}

/** Workouts and runs per day. Apple Health can hold the same ones, so the larger count of the two stands. */
export async function listSessionCounts(db: Db, userId: string, from: string, to: string): Promise<DailyMetricRow[]> {
  const [{ workouts, runs }, imported] = await Promise.all([loadTrainingCalendar(db, userId), listDailyAggregates(db, userId, from, to, 'workouts')]);
  const rows: DailyMetricRow[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const health = imported.find((row) => row.localDate === date);
    const value = [...workouts, ...runs].filter((session) => session.date === date).length;
    if (value > (health?.value ?? 0)) {
      rows.push({ localDate: date, metric: 'workouts', value, unit: 'count', source: 'FLEX', provider: 'FLEX', quality: 'measured', updatedAt: '' });
    } else if (health) rows.push(health);
  }
  return rows;
}

/** A workout the member built, ready to plan. A set is about 40 seconds of work plus the rest after it. */
export function templateWorkout({ name, items }: WorkoutTemplate): PlannedWorkout {
  const seconds = items.reduce((sum, item) => sum + item.sets * (40 + (exerciseById(item.exerciseId)?.restSeconds ?? 60)), 0);
  const minutes = Math.max(5, Math.round(seconds / 300) * 5);
  return { label: name, minutes, exerciseIds: items.map((item) => item.exerciseId), kcal: minutes * 8, journey: null };
}

/** The page for the workout planned on this day. */
export function workoutHref(day: ScheduledDay): `/${string}` {
  return `/workout/template/${day.date}`;
}

export type PlannedMeal = { mealType: string; name: string; logged: boolean };

/** Everything about one day that is not a workout. */
export type DayLog = {
  runs: RunSession[];
  meals: MealItem[];
  plannedMeals: PlannedMeal[];
  waterMl: number;
  sleepHours: number | null;
  checkIn: { energy: number; soreness: number; stress: number } | null;
  weightKg: number | null;
  bp: string | null;
  glucoseMgDl: number | null;
  meds: MedCheckInRow['status'] | null;
  measured: boolean;
  photos: number;
  steps: number | null;
  /** The member wrote down something about their health. Apple Health imports do not count. */
  healthLogged: boolean;
};

/** One entry per day from `from` to `to`, so that tapping around the calendar never waits for the database. */
export async function loadDayLogs(db: Db, userId: string, from: string, to: string): Promise<Map<string, DayLog>> {
  const today = todayISO();
  /** Rows of one log table by day. When a day has several, the last one wins. */
  const latest = async <T>(table: string, columns: string, order: 'created_at' | 'logged_at') => {
    const rows = await db.getAllAsync<T & { date: string }>(
      `SELECT local_date AS date, ${columns} FROM ${table} WHERE user_id = ? AND local_date >= ? AND local_date <= ? ORDER BY ${order}`,
      userId,
      from,
      to,
    );
    return new Map(rows.map((row) => [row.date, row]));
  };
  const [runs, meals, dietPlans, water, sleepImports, sleepLogs, checkIns, weights, bp, glucose, meds, measurements, photos, steps] = await Promise.all([
    listRunsBetween(db, userId, from, to),
    listMeals(db, userId, from, to),
    loadDietVersions(db, userId),
    db.getAllAsync<{ date: string; ml: number }>(
      'SELECT local_date AS date, SUM(milliliters) AS ml FROM hydration_logs WHERE user_id = ? AND local_date >= ? AND local_date <= ? GROUP BY local_date',
      userId,
      from,
      to,
    ),
    listDailyAggregates(db, userId, from, to, 'sleep'),
    latest<{ hours: number }>('sleep_logs', 'hours', 'logged_at'),
    latest<{ energy: number; soreness: number; stress: number }>('recovery_checkins', 'energy, soreness, stress', 'created_at'),
    latest<{ weight_kg: number }>('weight_logs', 'weight_kg', 'logged_at'),
    latest<{ systolic: number; diastolic: number }>('bp_logs', 'systolic, diastolic', 'logged_at'),
    latest<{ mg_dl: number }>('glucose_logs', 'mg_dl', 'logged_at'),
    latest<{ status: MedCheckInRow['status'] }>('med_checkins', 'status', 'logged_at'),
    latest<object>('measurements', 'id', 'created_at'),
    db.getAllAsync<{ date: string; count: number }>(
      'SELECT local_date AS date, COUNT(*) AS count FROM progress_photos WHERE user_id = ? AND local_date >= ? AND local_date <= ? GROUP BY local_date',
      userId,
      from,
      to,
    ),
    listDailyAggregates(db, userId, from, to, 'steps'),
  ]);
  const logs = new Map<string, DayLog>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const eaten = meals.filter((meal) => meal.localDate === date);
    const foodIds = eaten.map((meal) => meal.foodId);
    const recipeIds = eaten.flatMap((meal) => meal.plannedRecipeId ?? []);
    const dietPlan = versionOn(dietPlans, date, today);
    const slots = (dietPlan && dietDayForWeekday(dietPlan, weekdayOf(date))?.slots) ?? [];
    const checkIn = checkIns.get(date);
    const pressure = bp.get(date);
    const logged = {
      checkIn: checkIn ? { energy: checkIn.energy, soreness: checkIn.soreness, stress: checkIn.stress } : null,
      weightKg: weights.get(date)?.weight_kg ?? null,
      bp: pressure ? `${pressure.systolic}/${pressure.diastolic}` : null,
      glucoseMgDl: glucose.get(date)?.mg_dl ?? null,
      meds: meds.get(date)?.status ?? null,
      measured: measurements.has(date),
      photos: photos.find((row) => row.date === date)?.count ?? 0,
    };
    logs.set(date, {
      ...logged,
      healthLogged: sleepLogs.has(date) || Object.values(logged).some(Boolean),
      runs: runs.filter((run) => run.localDate === date),
      meals: eaten,
      plannedMeals: slots.map((slot) => ({
        mealType: slot.mealType,
        name: recipeById(slot.recipeId)?.name ?? slot.mealType,
        logged: dietSlotLogged(slot, foodIds, recipeIds),
      })),
      waterMl: water.find((row) => row.date === date)?.ml ?? 0,
      sleepHours: sleepImports.find((row) => row.localDate === date && row.value > 0)?.value ?? sleepLogs.get(date)?.hours ?? null,
      steps: steps.find((row) => row.localDate === date && row.value > 0)?.value ?? null,
    });
  }
  return logs;
}
