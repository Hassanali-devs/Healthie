import type * as SQLite from 'expo-sqlite';
import { todayISO } from '../data/dates';
import { refreshGamification } from './evaluate';
import { recordGamificationEvent } from './store';
import type { GamificationEventKind, UnlockResult } from './types';

type Db = SQLite.SQLiteDatabase;

/** Record an idempotent gamification event, then recompute unlocks. */
export async function trackGamificationEvent(
  db: Db,
  userId: string,
  kind: GamificationEventKind,
  opts?: { localDate?: string; sourceId?: string; payload?: Record<string, unknown> },
): Promise<UnlockResult[]> {
  await recordGamificationEvent(db, userId, {
    kind,
    localDate: opts?.localDate ?? todayISO(),
    sourceId: opts?.sourceId ?? null,
    payload: opts?.payload,
  });
  const result = await refreshGamification(db, userId);
  return result.newlyUnlocked;
}

export async function confirmRestDay(db: Db, userId: string, localDate = todayISO()): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'rest_day_confirmed', {
    localDate,
    sourceId: `rest:${localDate}`,
  });
}

export async function logMovementDay(db: Db, userId: string, localDate = todayISO()): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'movement_logged', {
    localDate,
    sourceId: `move:${localDate}`,
  });
}

export async function saveRecipeEvent(db: Db, userId: string, recipeId: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'recipe_saved', {
    sourceId: `recipe:${recipeId}`,
    payload: { recipeId },
  });
}

export async function completeBehaviorGoal(db: Db, userId: string, goalId: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'behavior_goal_completed', {
    sourceId: `goal:${goalId}`,
    payload: { goalId },
  });
}

export async function confirmMealPlanWeek(db: Db, userId: string, weekKey: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'meal_plan_confirmed', {
    sourceId: `mealplan:${weekKey}`,
    payload: { weekKey },
  });
}

export async function markWeeklyReportViewed(db: Db, userId: string, weekKey: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'weekly_report_viewed', {
    sourceId: `weekly:${weekKey}`,
    payload: { weekKey },
  });
}

export async function markWeekPlanCompleted(db: Db, userId: string, weekKey: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'week_plan_completed', {
    sourceId: `weekplan:${weekKey}`,
    payload: { weekKey },
  });
}

export async function markProgramCompleted(db: Db, userId: string, programId: string): Promise<UnlockResult[]> {
  return trackGamificationEvent(db, userId, 'program_completed', {
    sourceId: `program:${programId}`,
    payload: { programId },
  });
}
