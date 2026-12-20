import { SUPPLEMENTS, addDays, checkSupplement, dietDayForWeekday, roundTo, type CoachMove } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { addManualRun, discardRunSession } from '@/src/run/db';
import { undoCoachChange, type CoachNo } from './coachChanges';
import { undoCoachDecision } from './coachCare';
import { messageDay, type CoachUndo } from './coachChat';
import { addCoachReminder, cancelCoachReminder } from './coachReminders';
import { todayISO, weekdayIndex } from './dates';
import {
  addBpLog,
  addCompletedSession,
  addGlucoseLog,
  addMeal,
  addMeasurement,
  addMedCheckIn,
  addSleepLog,
  addWater,
  addWeight,
  deleteLogs,
  discardSession,
  getCurrentDietPlan,
  getProfile,
  latestMedCheckIn,
  listMeals,
  logDietSlotAsMeals,
  refreshDietFollowUps,
  saveCheckIn,
  upsertSnapFood,
  type LogRef,
} from './db';
import { supplementInputFor } from './labs';

type Db = SQLite.SQLiteDatabase;
export type CoachMoveResult = { ok: true; undo: CoachUndo } | CoachNo;

const saved = (log: LogRef['log'], id: string): CoachMoveResult => ({ ok: true, undo: { logs: [{ log, id }] } });

/**
 * Does exactly what a card says once it's been tapped. `offeredAt` is when the coach sent it: "log your lunch"
 * from last night belongs to yesterday, whenever it gets tapped. Plan changes go through their own screen.
 */
export async function doCoachMove(db: Db, userId: string, move: CoachMove, offeredAt: string): Promise<CoachMoveResult> {
  const day = messageDay({ createdAt: offeredAt });
  switch (move.type) {
    case 'log-food':
      return logFood(db, userId, move, addDays(day, -move.daysAgo));
    case 'log-planned-meal':
      return logPlannedMeal(db, userId, move, day);
    case 'log-water':
      return saved('water', await addWater(db, userId, day, move.ml));
    case 'log-weight': {
      const result = await addWeight(db, userId, move.kg, offeredAt, day);
      return result.ok ? saved('weight', result.id) : result;
    }
    case 'log-sleep':
      return saved('sleep', await addSleepLog(db, userId, { hours: move.hours, quality: move.quality, localDate: day, loggedAt: offeredAt }));
    case 'log-check-in':
      return saved('check-in', await saveCheckIn(db, userId, { localDate: day, energy: move.energy, soreness: move.soreness, stress: move.stress, note: '' }));
    case 'log-measurements':
      return saved('measurements', await addMeasurement(db, userId, day, { waistCm: move.waistCm, chestCm: move.chestCm, hipsCm: move.hipsCm }));
    case 'log-bp':
      return saved('bp', await addBpLog(db, userId, { systolic: move.systolic, diastolic: move.diastolic, context: 'home', localDate: day, loggedAt: offeredAt }));
    case 'log-glucose': {
      // The glucose screen calls anything else a fingerstick.
      const context = move.context === 'other' ? 'fingerstick' : move.context;
      return saved('glucose', await addGlucoseLog(db, userId, { mgDl: move.mgDl, context, localDate: day, loggedAt: offeredAt }));
    }
    case 'log-meds': {
      const last = await latestMedCheckIn(db, userId);
      if (last?.localDate === day && last.status === 'taken') return { ok: false, reason: 'You’ve already ticked these off.' };
      return saved('meds', await addMedCheckIn(db, userId, { status: 'taken', localDate: day, loggedAt: offeredAt }));
    }
    case 'log-workout': {
      const at = earlier(offeredAt, move.daysAgo);
      const workoutId = await addCompletedSession(db, userId, { label: move.label, localDate: addDays(day, -move.daysAgo), at, exercises: move.exercises });
      return { ok: true, undo: { workoutId } };
    }
    case 'log-run': {
      const at = earlier(offeredAt, move.daysAgo);
      const runId = await addManualRun(db, userId, { meters: move.meters, durationMs: move.minutes * 60_000, title: 'Run', localDate: addDays(day, -move.daysAgo), at });
      return { ok: true, undo: { runId } };
    }
    case 'set-reminder': {
      const result = await addCoachReminder(userId, move);
      return result.ok ? { ok: true, undo: { reminderId: result.id } } : result;
    }
    case 'suggest-supplement': {
      // Checked again on tap: their answers or reports may have changed since the card was sent.
      const profile = await getProfile(db, userId);
      if (!profile) return { ok: false, reason: 'Finish your profile first.' };
      const check = checkSupplement(move.supplement, await supplementInputFor(db, userId, profile));
      if (!check.ok) return { ok: false, reason: check.reason };
      const def = SUPPLEMENTS[move.supplement];
      const result = await addCoachReminder(userId, { text: `${def.name}: ${def.amount.charAt(0).toLowerCase()}${def.amount.slice(1)}`, hour: move.hour, minute: move.minute, date: null });
      return result.ok ? { ok: true, undo: { reminderId: result.id } } : result;
    }
    default:
      return { ok: false, reason: 'That one needs its own screen.' };
  }
}

/** Takes back what a card did. */
export async function undoCoachMove(db: Db, userId: string, undo: CoachUndo): Promise<{ ok: true } | CoachNo> {
  const result = await undoOnly(db, userId, undo);
  if (result.ok && undo.decisionId) await undoCoachDecision(db, userId, undo.decisionId);
  return result;
}

async function undoOnly(db: Db, userId: string, undo: CoachUndo): Promise<{ ok: true } | CoachNo> {
  if (undo.change) return undoCoachChange(db, userId, undo.change);
  if (undo.workoutId) await discardSession(db, undo.workoutId);
  if (undo.runId) await discardRunSession(db, undo.runId);
  if (undo.reminderId) await cancelCoachReminder(undo.reminderId);
  // Always, because this is also what brings their streak back in line.
  await deleteLogs(db, userId, undo.logs ?? []);
  if (undo.logs?.some((ref) => ref.log === 'meal')) await refreshDietFollowUps(db, userId);
  return { ok: true };
}

async function logFood(db: Db, userId: string, move: Extract<CoachMove, { type: 'log-food' }>, localDate: string): Promise<CoachMoveResult> {
  const logs: LogRef[] = [];
  try {
    for (const { name, grams, ...nutrients } of move.items) {
      const per100 = (value: number) => roundTo((value * 100) / grams, 1);
      const per100g = { kcal: per100(nutrients.kcal), proteinG: per100(nutrients.proteinG), carbsG: per100(nutrients.carbsG), fatG: per100(nutrients.fatG) };
      const food = await upsertSnapFood(db, userId, { name, per100g, allergens: [] }, 'coach');
      logs.push({ log: 'food', id: food.id });
      logs.push({ log: 'meal', id: await addMeal(db, userId, { localDate, mealType: move.mealType, food, grams, nutrients }) });
    }
    return { ok: true, undo: { logs } };
  } catch (cause) {
    // Half a meal in the diary is worse than none.
    await deleteLogs(db, userId, logs);
    throw cause;
  }
}

async function logPlannedMeal(db: Db, userId: string, move: Extract<CoachMove, { type: 'log-planned-meal' }>, localDate: string): Promise<CoachMoveResult> {
  const { mealType } = move;
  const diet = await getCurrentDietPlan(db, userId);
  const slot = diet && dietDayForWeekday(diet.plan, weekdayIndex(localDate))?.slots.find((item) => item.mealType === mealType);
  const recipeId = move.recipeId ?? slot?.recipeId;
  if (!recipeId) return { ok: false, reason: `There’s no ${mealType.toLowerCase()} on your plan for that day.` };
  const diary = await listMeals(db, userId, localDate, localDate);
  if (diary.some((meal) => meal.mealType === mealType && meal.plannedRecipeId === recipeId)) return { ok: false, reason: 'That’s already in your diary.' };
  const ids = await logDietSlotAsMeals(db, userId, { localDate, mealType, recipeId, servings: move.servings ?? slot?.servings ?? 1 });
  return { ok: true, undo: { logs: ids.map((id) => ({ log: 'meal' as const, id })) } };
}

/** The same time of day, some days before. */
function earlier(at: string, days: number): string {
  const date = new Date(at);
  date.setDate(date.getDate() - days);
  return date.toISOString();
}
