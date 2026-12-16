import type { SnapResult } from '@flex/contracts';
import { nutrientsForGrams, sumSnapNutrients } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { applyCoachMemoryUpdates } from './coachMemory';
import {
  addMeal,
  addMessage,
  addSnap,
  deleteMealsForSnap,
  getHealthPrefs,
  setHealthPref,
  updateSnapLogged,
  upsertSnapFood,
  type Profile,
} from './db';
import { todayISO } from './dates';
import { persistSnapPhoto } from './snapPhotos';

export const SNAP_CONSENT_KEY = 'snap_vision_consent';
export const SNAP_AUTOLOG_KEY = 'snap_autolog';

export async function hasSnapConsent(db: SQLite.SQLiteDatabase, userId: string): Promise<boolean> {
  const prefs = await getHealthPrefs(db, userId);
  return !!prefs[SNAP_CONSENT_KEY];
}

export async function setSnapConsent(db: SQLite.SQLiteDatabase, userId: string, value: boolean): Promise<void> {
  await setHealthPref(db, userId, SNAP_CONSENT_KEY, value);
}

export async function isSnapAutoLogEnabled(db: SQLite.SQLiteDatabase, userId: string): Promise<boolean> {
  const prefs = await getHealthPrefs(db, userId);
  // Default on when unset.
  if (prefs[SNAP_AUTOLOG_KEY] === undefined) return true;
  return !!prefs[SNAP_AUTOLOG_KEY];
}

export async function setSnapAutoLog(db: SQLite.SQLiteDatabase, userId: string, value: boolean): Promise<void> {
  await setHealthPref(db, userId, SNAP_AUTOLOG_KEY, value);
}

function finiteNumber(value: number | null | undefined): number | null | undefined {
  if (value == null) return value;
  return Number.isFinite(value) ? value : undefined;
}

function clipStrings(values: unknown[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((value) => (typeof value === 'string' ? value.trim() : String(value ?? '').trim()))
    .filter(Boolean)
    .map((value) => value.slice(0, maxLen))
    .slice(0, maxItems);
}

/** Keep Snap profile context inside the API contract so analysis is not rejected. */
export function buildSnapProfile(profile: Profile | null, macros: {
  loggedKcalToday: number;
  targetKcal: number | null;
  proteinGToday: number;
  proteinTarget: number | null;
  carbsGToday: number;
  memoryNotes?: string[];
}) {
  return {
    conditions: clipStrings(profile?.conditionIds, 12, 40),
    medicationNames: clipStrings(
      (profile?.medications ?? []).map((m) => m.name),
      12,
      60,
    ),
    allergens: clipStrings(profile?.allergens, 12, 40),
    dietPattern: (profile?.dietPattern ?? '').slice(0, 80),
    goalLabel: profile?.goal ? String(profile.goal).slice(0, 40) : undefined,
    loggedKcalToday: finiteNumber(macros.loggedKcalToday) ?? 0,
    targetKcal: finiteNumber(macros.targetKcal) ?? null,
    proteinGToday: finiteNumber(macros.proteinGToday) ?? 0,
    proteinTarget: finiteNumber(macros.proteinTarget) ?? null,
    carbsGToday: finiteNumber(macros.carbsGToday) ?? 0,
    memoryNotes: clipStrings(macros.memoryNotes, 12, 200),
  };
}

export function decideLogNow(result: SnapResult, autoLogEnabled: boolean): boolean {
  if (!autoLogEnabled) return false;
  if (result.shouldAutoLog === false) return false;
  if (result.requiresConfirm) return false;
  if (result.kind !== 'meal' && result.kind !== 'drink') return false;
  if (result.verdict.rating === 'avoid') return false;
  if (result.confidence === 'low') return false;
  return result.logEligible !== false && result.items.length > 0;
}

export async function persistAndMaybeLogSnap(input: {
  db: SQLite.SQLiteDatabase;
  userId: string;
  photoUri: string;
  result: SnapResult;
  logNow: boolean;
}): Promise<{ snapId: string; logged: boolean }> {
  const { db, userId, photoUri, result, logNow } = input;
  const snapId = await addSnap(db, userId, {
    localUri: photoUri,
    localDate: todayISO(),
    kind: result.kind,
    title: result.title,
    confidence: result.confidence,
    verdict: result.verdict.rating,
    resultJson: JSON.stringify(result),
    logged: false,
    coachRemark: result.coachRemark,
  });

  if (photoUri && photoUri !== 'sample') {
    const durableUri = await persistSnapPhoto(photoUri, snapId);
    if (durableUri !== photoUri) {
      await db.runAsync('UPDATE snaps SET local_uri = ? WHERE id = ? AND user_id = ?', durableUri, snapId, userId);
    }
  }

  await addMessage(db, userId, 'user', `Snap: ${result.title} (${result.kind})`);
  await addMessage(db, userId, 'coach', result.coachRemark);
  await applyCoachMemoryUpdates(db, userId, result.memoryUpdates);

  if (logNow) {
    await logSnapItems(db, userId, snapId, result);
    return { snapId, logged: true };
  }
  return { snapId, logged: false };
}

export async function logSnapItems(
  db: SQLite.SQLiteDatabase,
  userId: string,
  snapId: string,
  result: SnapResult,
): Promise<void> {
  for (const item of result.items) {
    const food = await upsertSnapFood(db, userId, {
      name: item.name,
      per100g: item.per100g,
      allergens: result.allergensLikely ?? [],
    });
    const nutrients = nutrientsForGrams(food.per100g, item.grams);
    await addMeal(db, userId, {
      localDate: todayISO(),
      mealType: 'snap',
      food,
      grams: item.grams,
      nutrients,
      snapId,
    });
  }
  await updateSnapLogged(db, userId, snapId, true);
}

export async function undoSnapLog(db: SQLite.SQLiteDatabase, userId: string, snapId: string): Promise<void> {
  await deleteMealsForSnap(db, userId, snapId);
  await updateSnapLogged(db, userId, snapId, false);
}

export function snapTotals(result: SnapResult) {
  return sumSnapNutrients(result.items);
}
