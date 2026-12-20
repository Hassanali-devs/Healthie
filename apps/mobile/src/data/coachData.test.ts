import { randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { coachRequestSchema } from '@flex/contracts';
import { addDays, exerciseById, readCoachMove, type CoachMove } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCoachContext } from './buildCoachContext';
import { previewCoachChange, type CoachChange } from './coachChanges';
import { coachWirePayload, settleCards } from './coachChat';
import { applyCoachMemoryUpdates } from './coachMemory';
import { doCoachMove, undoCoachMove, type CoachMoveResult } from './coachMoves';
import { addCoachReminder, listCoachReminders } from './coachReminders';
import { todayISO, weekdayIndex } from './dates';
import {
  acceptDietPlan,
  acceptPlan,
  acceptProposal,
  addCoachTexts,
  addMeal,
  addMessage,
  addProposal,
  addWeight,
  getCurrentDietPlan,
  getCurrentPlan,
  getProfile,
  getProposal,
  getTargets,
  latestBp,
  listCoachMemories,
  listFinishedWorkouts,
  listMeals,
  listMessages,
  listProposals,
  listSleepLogs,
  openDatabase,
  saveProfile,
  saveTargets,
  setDailyAggregate,
  setMessageMeta,
  upsertCoachMemory,
  waterByDay,
  type Profile,
} from './db';
import { firstDietPlan, firstTrainingPlan } from './firstWeek';
import { listRuns } from '../run/db';

const scheduled = vi.hoisted(() => new Map<string, unknown>());

vi.mock('expo-crypto', () => ({ randomUUID }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => phoneDatabase() }));
vi.mock('expo-notifications', () => ({
  AndroidImportance: {},
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  setNotificationHandler: () => undefined,
  getPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  scheduleNotificationAsync: async (request: { identifier: string }) => void scheduled.set(request.identifier, request),
  getAllScheduledNotificationsAsync: async () => [...scheduled.values()],
  cancelScheduledNotificationAsync: async (id: string) => void scheduled.delete(id),
}));
vi.mock('./cloudSync', () => ({ pushProfile: async () => undefined, pushPlan: async () => undefined, pushDietPlan: async () => undefined }));
vi.mock('../ui/photos', () => ({ goalStillKey: () => '' }));
vi.mock('../gamification', () => ({
  ensureGamificationSchema: async () => undefined,
  refreshGamification: async () => undefined,
  getStreakSnapshot: async () => ({ current: 3, longest: 9 }),
  listChallengeViews: async () => [],
}));

/** SQLite itself, behind the few calls the app makes to expo-sqlite. */
function phoneDatabase() {
  const db = new DatabaseSync(':memory:');
  const bound = (params: unknown[]) => params.map((value) => (typeof value === 'boolean' ? Number(value) : (value ?? null))) as SQLInputValue[];
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).run(...bound(params)),
    getAllAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).all(...bound(params)),
    getFirstAsync: async (sql: string, ...params: unknown[]) => db.prepare(sql).get(...bound(params)) ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (cause) {
        db.exec('ROLLBACK');
        throw cause;
      }
    },
  };
}

const USER = 'u1';
const TODAY = todayISO();
const now = new Date();

const PERSON: Profile = {
  userId: USER,
  displayName: 'Sara Khan',
  goal: 'composition',
  sex: 'female',
  ageYears: 29,
  heightCm: 165,
  weightKg: 74,
  targetWeightKg: 65,
  timelineWeeks: 20,
  timelineChosen: true,
  unitSystem: 'metric',
  weightUnit: 'kg',
  lengthUnit: 'cm',
  distanceUnit: 'km',
  volumeUnit: 'ml',
  massUnit: 'g',
  glucoseUnit: 'mgdl',
  experience: 'beginner',
  daysPerWeek: 4,
  sessionMinutes: 45,
  equipment: ['bodyweight', 'dumbbells', 'machines'],
  limitationTags: ['knee'],
  conditionIds: [],
  medications: [],
  allergens: ['fish'],
  dietPattern: 'halal',
  onboardingComplete: true,
  hideCalorieTargets: false,
};

let db: SQLite.SQLiteDatabase;

beforeEach(async () => {
  scheduled.clear();
  db = await openDatabase();
  await saveProfile(db, PERSON);
  const plan = firstTrainingPlan(PERSON);
  if (!plan || typeof plan === 'string') throw new Error('No plan');
  await saveTargets(db, USER, { kcal: 1800, proteinG: 120, carbsG: null, fatG: null, hideCalories: false, source: 'test' });
  await acceptPlan(db, USER, plan, 'First week');
  await acceptDietPlan(db, USER, firstDietPlan(PERSON, plan, { kcal: 1800, proteinG: 120 }));
});

const move = (type: string, payload: Record<string, unknown> = {}): CoachMove => {
  const read = readCoachMove(type, payload);
  if (!read) throw new Error(`Unreadable ${type}`);
  return read;
};

const undoOf = (result: CoachMoveResult) => {
  if (!result.ok) throw new Error(result.reason);
  return result.undo;
};

/** Noon some days ago, so a test near midnight doesn't change its mind. */
const noon = (daysBack = 0) => {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack, 12);
  return date.toISOString();
};

async function contextFor(message: string) {
  const [profile, plan, messages] = await Promise.all([getProfile(db, USER), getCurrentPlan(db, USER), listMessages(db, USER)]);
  return buildCoachContext({ db, userId: USER, message, profile, plan, messages });
}

describe('what the coach knows', () => {
  it('reads the whole person from the phone’s own logs, and the server accepts it', async () => {
    await addWeight(db, USER, 73.2, noon(1), addDays(TODAY, -1));
    await doCoachMove(db, USER, move('log-workout', { label: 'Upper body A', exercises: [{ exerciseId: 'dumbbell-press', sets: 3, reps: 10, kg: 14 }] }), noon(2));
    await doCoachMove(db, USER, move('log-run', { distance: 3, unit: 'km', minutes: 24 }), noon(1));
    await doCoachMove(db, USER, move('log-food', { meal: 'Lunch', items: [{ name: 'Chicken karahi', grams: 250, kcal: 430, protein_g: 38, carbs_g: 8, fat_g: 27 }] }), noon());
    await upsertCoachMemory(db, USER, { kind: 'note', key: 'city', value: 'Lives in Lahore', source: 'llm' });
    await upsertCoachMemory(db, USER, { kind: 'note', key: 'intake_brief', value: 'My sister’s wedding is in April', source: 'intake' });
    await addCoachReminder(USER, { text: 'Evening walk', hour: 19, minute: 0, date: null });
    await addMessage(db, USER, 'user', 'I’ll drink more water this week', { createdAt: noon(1) });

    const { context, diet } = await contextFor('how am I doing?');
    expect(diet?.days).toHaveLength(7);
    const notes = (context.dossier ?? []).map((section) => `${section.title}\n${section.lines.join('\n')}`).join('\n\n');
    for (const fact of ['Sara Khan', '73.2 kg', 'Chicken karahi', 'Lives in Lahore', 'wedding is in April', 'Evening walk', 'fish', 'knee']) expect(notes).toContain(fact);
    expect(notes).toMatch(/Dumbbell.*14 kg/i);
    expect(notes).toContain('Run, 3.00 km in 24 min');
    expect(context.history?.at(-1)?.body).toBe('I’ll drink more water this week');

    const sent = coachRequestSchema.safeParse(JSON.parse(JSON.stringify(coachWirePayload(context))));
    expect(sent.error?.issues ?? []).toEqual([]);
  });

  it('never sends steps or device glucose, only that they exist', async () => {
    const imported = { localDate: TODAY, source: 'import', provider: 'healthkit', quality: 'measured' };
    await setDailyAggregate(db, USER, { ...imported, metric: 'steps', value: 8417, unit: 'count' });
    await setDailyAggregate(db, USER, { ...imported, metric: 'blood_glucose', value: 173, unit: 'mg/dL' });
    await setDailyAggregate(db, USER, { ...imported, metric: 'sleep', value: 6.4, unit: 'h' });
    const { context } = await contextFor('how did I sleep?');
    expect(context.latestStepsLabel).toMatch(/8,?417/);
    expect(context.importedGlucoseLabel).toContain('173');
    const sent = JSON.stringify(coachWirePayload(context));
    expect(sent).not.toMatch(/8,?417|173/);
    expect(sent).toContain('Steps');
    expect(sent).toContain('6.4 h last night');
  });

  it('files a snapped meal under the meal it was', async () => {
    await addMeal(db, USER, {
      localDate: TODAY,
      mealType: 'snap',
      food: { id: 'snap-1', name: 'Paratha', source: 'snap-estimate', per100g: { kcal: 300, proteinG: 6, carbsG: 40, fatG: 12 }, allergens: [], note: '', userId: USER },
      grams: 100,
      nutrients: { kcal: 300, proteinG: 6, carbsG: 40, fatG: 12 },
    });
    await db.runAsync('UPDATE meal_items SET created_at = ?', new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 30).toISOString());
    const { context } = await contextFor('what now?');
    const food = context.dossier?.find((section) => section.title === 'Today')?.lines.join('\n') ?? '';
    expect(food).toMatch(/Breakfast.*Paratha/i);
    expect(food).not.toMatch(/snap:/i);
  });

  it('works for someone who hasn’t logged anything', async () => {
    const { context } = await contextFor('hi');
    expect(coachRequestSchema.safeParse(JSON.parse(JSON.stringify(coachWirePayload(context)))).success).toBe(true);
    expect(context.nextMeal === null || context.nextMeal!.name.length > 0).toBe(true);
  });
});

describe('what a tap does', () => {
  const food = () => move('log-food', { meal: 'Dinner', day: 'yesterday', items: [{ name: 'Daal', grams: 300, kcal: 350, protein_g: 21, carbs_g: 48, fat_g: 8 }, { name: 'Roti', grams: 70, kcal: 208, protein_g: 6.4, carbs_g: 40, fat_g: 2.5 }] });

  it('logs exactly what the card says, on the day it was said, and takes it all back', async () => {
    const undo = undoOf(await doCoachMove(db, USER, food(), noon(1)));
    const day = addDays(TODAY, -2);
    const meals = await listMeals(db, USER, day, day);
    expect(meals.map(({ foodName, grams, kcal, proteinG, mealType }) => ({ foodName, grams, kcal, proteinG, mealType }))).toEqual([
      { foodName: 'Daal', grams: 300, kcal: 350, proteinG: 21, mealType: 'Dinner' },
      { foodName: 'Roti', grams: 70, kcal: 208, proteinG: 6.4, mealType: 'Dinner' },
    ]);
    await undoCoachMove(db, USER, undo);
    expect(await listMeals(db, USER, day, day)).toEqual([]);
    expect(await db.getAllAsync("SELECT id FROM foods WHERE source = 'coach-estimate'")).toEqual([]);
  });

  it('logs a planned meal once', async () => {
    const lunch = move('log-planned-meal', { meal: 'Lunch' });
    const undo = undoOf(await doCoachMove(db, USER, lunch, noon()));
    expect((await listMeals(db, USER, TODAY, TODAY)).every((meal) => meal.mealType === 'Lunch' && meal.plannedRecipeId)).toBe(true);
    expect(await doCoachMove(db, USER, lunch, noon())).toEqual({ ok: false, reason: 'That’s already in your diary.' });
    await undoCoachMove(db, USER, undo);
    expect(await listMeals(db, USER, TODAY, TODAY)).toEqual([]);
    expect((await doCoachMove(db, USER, lunch, noon())).ok).toBe(true);
  });

  it('logs workouts, runs, water, sleep and readings, and undoes them', async () => {
    const at = noon(1);
    const day = addDays(TODAY, -1);
    const undos = [
      undoOf(await doCoachMove(db, USER, move('log-workout', { label: 'Gym', exercises: [{ exerciseId: 'barbell-bench', sets: 2, reps: 8, kg: 60 }, { exerciseId: 'barbell-bench', sets: 1, reps: 5, kg: 70 }] }), at)),
      undoOf(await doCoachMove(db, USER, move('log-run', { distance: 2, unit: 'mi', minutes: 20 }), at)),
      undoOf(await doCoachMove(db, USER, move('log-water', { ml: 500 }), at)),
      undoOf(await doCoachMove(db, USER, move('log-sleep', { hours: 7 }), at)),
      undoOf(await doCoachMove(db, USER, move('log-bp', { systolic: 121, diastolic: 79 }), at)),
    ];
    const [workout] = await listFinishedWorkouts(db, USER, day);
    expect(workout).toMatchObject({ localDate: day, label: 'Gym', exercises: [{ exerciseId: 'barbell-bench', sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 70, reps: 5 }] }] });
    expect((await listRuns(db, USER, 5)).map((run) => [run.localDate, run.distanceM])).toEqual([[day, 3219]]);
    expect(await waterByDay(db, USER, day, TODAY)).toEqual([{ localDate: day, ml: 500 }]);
    expect((await listSleepLogs(db, USER, 5)).map((row) => [row.localDate, row.hours])).toEqual([[day, 7]]);
    expect(await latestBp(db, USER)).toMatchObject({ systolic: 121, diastolic: 79, localDate: day });

    for (const undo of undos) await undoCoachMove(db, USER, undo);
    expect(await listFinishedWorkouts(db, USER, day)).toEqual([]);
    expect(await listRuns(db, USER, 5)).toEqual([]);
    expect(await waterByDay(db, USER, day, TODAY)).toEqual([]);
    expect(await listSleepLogs(db, USER, 5)).toEqual([]);
    expect(await latestBp(db, USER)).toBeNull();
  });

  it('won’t tick off meds twice, or set a reminder in the past', async () => {
    const undo = undoOf(await doCoachMove(db, USER, move('log-meds'), noon()));
    expect((await doCoachMove(db, USER, move('log-meds'), noon())).ok).toBe(false);
    await undoCoachMove(db, USER, undo);
    expect((await doCoachMove(db, USER, move('log-meds'), noon())).ok).toBe(true);
    expect(await doCoachMove(db, USER, move('set-reminder', { text: 'Stretch', time: '09:00', date: addDays(TODAY, -1) }), noon())).toMatchObject({ ok: false });
  });

  it('sets a reminder and cancels it', async () => {
    const undo = undoOf(await doCoachMove(db, USER, move('set-reminder', { text: 'Stretch', time: '21:30' }), noon()));
    expect(await listCoachReminders(USER)).toEqual([{ id: undo.reminderId, text: 'Stretch', hour: 21, minute: 30, date: null }]);
    expect(await listCoachReminders('someone-else')).toEqual([]);
    await undoCoachMove(db, USER, undo);
    expect(await listCoachReminders(USER)).toEqual([]);
  });
});

describe('a change to the plan', () => {
  const change = async (kind: string, payload: Record<string, unknown>): Promise<CoachChange> => {
    const preview = await previewCoachChange(db, USER, kind, payload);
    if (!preview.ok) throw new Error(preview.reason);
    return preview;
  };
  const why = async (kind: string, payload: Record<string, unknown>) => {
    const preview = await previewCoachChange(db, USER, kind, payload);
    return preview.ok ? null : preview.reason;
  };
  const days = async () => (await getCurrentPlan(db, USER))!.plan.days;
  const meals = async () => (await getCurrentDietPlan(db, USER))!.plan;
  /** Everything a change can touch, without the ids and dates. */
  const everything = async () => {
    const { daysPerWeek, sessionMinutes, equipment, limitationTags } = (await getProfile(db, USER))!;
    return { days: await days(), meals: (await meals()).days, targets: await getTargets(db, USER), setup: { daysPerWeek, sessionMinutes, equipment, limitationTags } };
  };

  it('moves a session with its meals, shows both days, and goes back', async () => {
    const before = await everything();
    const move = await change('move-session', { from: 0, to: 2 });
    expect(move.rows.map(({ label, before: was, after }) => [label, was, after])).toEqual([
      ['Monday', `${before.days[0]!.label}, 45 min`, 'Rest'],
      ['Wednesday', 'Rest', `${before.days[0]!.label}, 45 min`],
    ]);
    expect(move.week).toEqual({ before: [true, true, false, true, true, false, false], after: [false, true, true, true, true, false, false] });
    expect(await everything()).toEqual(before);

    const undo = await move.apply();
    expect((await days())[2]?.exerciseIds).toEqual(before.days[0]!.exerciseIds);
    expect((await meals()).days.find((day) => day.weekday === 2)?.kind).toBe('training');
    expect(await undoCoachMove(db, USER, undo)).toEqual({ ok: true });
    expect(await everything()).toEqual(before);
  });

  it('shortens one day, names what’s left out, and offers it for today only', async () => {
    const weekday = weekdayIndex();
    const before = await days();
    // Today has to be a training day for this one.
    if (before[weekday]!.kind === 'rest') await (await change('move-session', { from: 0, to: weekday })).apply();
    const today = (await days())[weekday]!;
    const shorter = await change('adjust-session', { weekday, maxExercises: 2, maxMinutes: 20 });
    expect(shorter.rows).toHaveLength(1);
    expect(shorter.rows[0]).toMatchObject({ before: `${today.exerciseIds.length} exercises, 45 min`, after: '2 exercises, 20 min' });
    expect(shorter.rows[0]!.detail).toContain(exerciseById(today.exerciseIds.at(-1)!)!.name);
    expect(shorter.once?.exerciseIds).toEqual(today.exerciseIds.slice(0, 2));
    await shorter.apply();
    const after = await days();
    expect(after.filter((day) => day.minutes === 20).map((day) => day.weekday)).toEqual([weekday]);
    expect(await why('adjust-session', { weekday, maxExercises: 2, maxMinutes: 20 })).toMatch(/already that short/);
  });

  it('swaps an exercise and won’t pick one they can’t do', async () => {
    const monday = (await days())[0]!;
    const from = monday.exerciseIds[0]!;
    const to = 'dumbbell-press' === from ? 'one-arm-row' : 'dumbbell-press';
    const free = monday.exerciseIds.includes(to) ? 'lateral-raise' : to;
    const swap = await change('swap-exercise', { weekday: 0, from, to: free });
    expect(swap).toMatchObject({ about: { kind: 'exercise', id: free }, out: { kind: 'exercise', id: from } });
    await swap.apply();
    expect((await days())[0]!.exerciseIds[0]).toBe(free);
    expect(await why('swap-exercise', { weekday: 0, from: free, to: 'goblet-squat' })).toMatch(/knee/);
    expect(await why('swap-exercise', { weekday: 0, from: free, to: 'barbell-bench' })).toMatch(/equipment/);
  });

  it('rebuilds the week with its meals and their settings, and goes back', async () => {
    const before = await everything();
    const rebuild = await change('rebuild-plan', { daysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], limitationTags: ['knee', 'shoulder'] });
    expect(rebuild.rows.slice(0, 4)).toEqual([
      { label: 'Days a week', before: '4', after: '3' },
      { label: 'Each session', before: '45 min', after: '30 min' },
      { label: 'Your kit', before: 'Bodyweight, dumbbells, machines', after: 'Dumbbells' },
      { label: 'Going easy on', before: 'Knees', after: 'Knees and shoulders' },
    ]);
    const undo = await rebuild.apply();
    const after = await everything();
    expect(after.setup).toEqual({ daysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], limitationTags: ['knee', 'shoulder'] });
    expect(after.days.filter((day) => day.kind === 'training').map((day) => [day.weekday, day.minutes])).toEqual([[0, 30], [2, 30], [4, 30]]);
    expect(after.meals.filter((day) => day.kind === 'training').map((day) => day.weekday)).toEqual([0, 2, 4]);
    expect(await undoCoachMove(db, USER, undo)).toEqual({ ok: true });
    expect(await everything()).toEqual(before);
  });

  it('sets targets from the latest weight, never under the floor, and plans the meals again', async () => {
    await addWeight(db, USER, 70, noon(1), addDays(TODAY, -1));
    const before = await everything();
    const raise = await change('set-targets', { kcal: 0, protein_g: 130 });
    expect(raise.rows.map((row) => row.label)).toEqual(['Calories', 'Protein']);
    expect(raise.rows[1]).toEqual({ label: 'Protein', before: '120 g', after: '130 g' });
    const undo = await raise.apply();
    const after = await everything();
    expect(after.targets).toMatchObject({ proteinG: 130, source: 'coach-confirmed' });
    expect((await meals()).targetsSnapshot).toMatchObject({ proteinG: 130, kcal: after.targets?.kcal });
    await undoCoachMove(db, USER, undo);
    expect(await everything()).toEqual(before);
    expect(await why('set-targets', { kcal: 1250, protein_g: 100 })).toMatch(/lowest FLEX will set/);
    expect(await why('set-targets', { kcal: 1800, protein_g: 120 })).toMatch(/already there/);
  });

  it('keeps calories out of sight for someone who hid them', async () => {
    await saveProfile(db, { ...PERSON, hideCalorieTargets: true });
    expect((await change('set-targets', { kcal: 1900, protein_g: 130 })).rows.map((row) => row.label)).toEqual(['Protein']);
    const lunch = (await meals()).days[0]!.slots.find((slot) => slot.mealType === 'Lunch')!;
    const other = lunch.recipeId === 'dal-roti' ? 'chickpea-salad' : 'dal-roti';
    expect((await change('adjust-diet', { weekday: 0, meal: 'Lunch', recipe: other })).rows.map((row) => row.label)).toEqual(['Protein']);
  });

  it('switches a meal, but never to one with something they’re allergic to', async () => {
    const lunch = (await meals()).days[3]!.slots.find((slot) => slot.mealType === 'Lunch')!;
    const other = lunch.recipeId === 'dal-roti' ? 'chickpea-salad' : 'dal-roti';
    const swap = await change('adjust-diet', { weekday: 3, meal: 'Lunch', recipe: other });
    expect(swap).toMatchObject({ about: { kind: 'meal', recipeId: other }, out: { kind: 'meal', recipeId: lunch.recipeId } });
    await swap.apply();
    expect((await meals()).days[3]!.slots.find((slot) => slot.mealType === 'Lunch')?.recipeId).toBe(other);
    expect(await why('adjust-diet', { weekday: 3, meal: 'Dinner', recipe: 'salmon-plate' })).toMatch(/fish/);
  });

  it('won’t undo on top of a newer change', async () => {
    const undo = await (await change('move-session', { from: 0, to: 2 })).apply();
    await (await change('adjust-session', { weekday: null, maxExercises: 3, maxMinutes: 30 })).apply();
    const now = await everything();
    expect(await undoCoachMove(db, USER, undo)).toMatchObject({ ok: false });
    expect(await everything()).toEqual(now);
  });

  it('reads reviews from older versions of the app', async () => {
    expect((await change('weekly', { mode: 'shorten' })).rows).toHaveLength(4);
    expect(await why('something-else', {})).toMatch(/can’t be read/);
  });

  it('lets the card in the chat undo what its review did', async () => {
    const payload = { from: 0, to: 2 };
    const proposalId = await addProposal(db, USER, { kind: 'move-session', title: 'Move it', rationale: '', payload });
    await addCoachTexts(db, USER, ['Want me to move it?'], { cards: [{ id: 'c', type: 'move-session', title: 'Move it', payload, status: 'open', proposalId }] });
    const undo = await (await change('move-session', payload)).apply();
    await acceptProposal(db, USER, (await getProposal(db, USER, proposalId))!, undo);
    const [row] = settleCards(await listMessages(db, USER), await listProposals(db, USER));
    expect(row?.meta?.cards?.[0]).toMatchObject({ status: 'done', undo });
  });
});

describe('the chat’s own storage', () => {
  it('keeps texts in order, with the cards on the last one', async () => {
    const ids = await addCoachTexts(db, USER, ['One.', 'Two.'], { cards: [{ id: 'c', type: 'log-water', title: 'Log water', payload: { ml: 500 }, status: 'open' }] });
    const rows = await listMessages(db, USER);
    expect(rows.map((row) => row.body)).toEqual(['One.', 'Two.']);
    expect(rows.map((row) => row.meta?.cards?.length ?? 0)).toEqual([0, 1]);
    await setMessageMeta(db, USER, ids[1]!, { ...rows[1]!.meta, cards: [{ ...rows[1]!.meta!.cards![0]!, status: 'done' }] });
    expect((await listMessages(db, USER, 1))[0]?.meta?.cards?.[0]?.status).toBe('done');
  });

  it('forgets what it’s asked to, but never the profile', async () => {
    await upsertCoachMemory(db, USER, { kind: 'limits', key: 'allergens', value: 'fish', source: 'profile' });
    await applyCoachMemoryUpdates(db, USER, [{ key: 'city', value: 'Lahore' }, { key: 'allergens', value: 'none' }]);
    await applyCoachMemoryUpdates(db, USER, [], ['city', 'allergens']);
    const left = await listCoachMemories(db, USER, 100);
    expect(left.find((row) => row.key === 'city')).toBeUndefined();
    expect(left.find((row) => row.key === 'allergens')?.value).toBe('fish');
  });
});
