/** A change the coach offered, worked out in full before anything is saved, and saved only when they say so. */
import {
  COACH_WEEKDAYS,
  applyDietPlanPatch,
  describeCoachMove,
  dietAfterSessionMove,
  dietDayForWeekday,
  exerciseById,
  planAfterCoachMove,
  readCoachMove,
  recipeAllergens,
  recipeById,
  scaleRecipe,
  targetsAfterCoachMove,
  type CoachMove,
  type MealType,
  type PlanDay,
  type WeeklyDietPlan,
  type WeeklyPlan,
} from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';
import { energyInput, guardrailParts, listOf } from '@/src/ui/cinematic/narrative';
import { unitsOf } from '@/src/units/prefs';
import type { CoachChangeUndo, CoachUndo } from './coachChat';
import { todayISO, weekdayIndex } from './dates';
import {
  acceptDietPlan,
  acceptPlan,
  getCurrentDietPlan,
  getCurrentPlan,
  getProfile,
  getTargets,
  listFinishedWorkouts,
  listWeights,
  planVersion,
  refreshDietFollowUps,
  regenDietPlanForJourneyWeek,
  saveProfile,
  saveTargets,
  type Profile,
  type StoredDietPlan,
  type Targets,
} from './db';
import { bodyCareOf } from './bodyCare';
import { firstDietPlan } from './firstWeek';

type Db = SQLite.SQLiteDatabase;
type Move<Type extends CoachMove['type']> = Extract<CoachMove, { type: Type }>;

export type CoachChangeRow = { label: string; before: string; after: string; detail?: string };

export type CoachChange = {
  ok: true;
  title: string;
  subtitle: string;
  /** What the photo at the top shows. */
  about: { kind: 'exercise'; id: string } | { kind: 'session'; label: string; exerciseIds: string[] } | { kind: 'meal'; recipeId: string } | { kind: 'food' };
  /** The exercise or dish that makes way, when the change is one for another. */
  out?: { kind: 'exercise'; id: string } | { kind: 'meal'; mealType: MealType; recipeId: string; servings: number };
  rows: CoachChangeRow[];
  /** Training days, Monday first, when those move. */
  week?: { before: boolean[]; after: boolean[] };
  notes: string[];
  /** The same session, shorter, for someone who only means today. */
  once?: { label: string; exerciseIds: string[] };
  apply: () => Promise<CoachUndo>;
};

export type CoachNo = { ok: false; reason: string };

const no = (reason: string): CoachNo => ({ ok: false, reason });

const EVERY_WEEK = 'Your plan repeats every week, so it stays like this until you change it.';
const NEW_MEALS = 'Your meals get planned again to match. Anything you’ve logged stays.';

/** What a change would do, or why it can't be done any more. Nothing is saved until `apply`. */
export async function previewCoachChange(db: Db, userId: string, kind: string, payload: Record<string, unknown>): Promise<CoachChange | CoachNo> {
  // Reviews from older versions of the app called a shorter week "weekly".
  const move = kind === 'weekly' ? readCoachMove('adjust-session', { maxExercises: 2, maxMinutes: 30, ...payload }) : readCoachMove(kind, payload);
  const [profile, training, diet, targets, weights] = await Promise.all([
    getProfile(db, userId),
    getCurrentPlan(db, userId),
    getCurrentDietPlan(db, userId),
    getTargets(db, userId),
    listWeights(db, userId),
  ]);
  if (!move || !profile) return no('This one can’t be read any more. Ask for it again in the chat.');
  const hideCalories = !!(profile.hideCalorieTargets || targets?.hideCalories);
  const card = describeCoachMove(move, { units: unitsOf(profile), hideCalories });
  const base = { title: card.title, subtitle: card.lines[0] ?? '' };

  /** Saves a training week, and remembers the one it replaces. */
  const savePlan = async (next: WeeklyPlan): Promise<CoachChangeUndo> => {
    const stored = await acceptPlan(db, userId, { ...next, rationale: card.title }, card.title);
    return training ? { plan: { was: training.id, now: stored.id } } : {};
  };
  const swapped = (next: StoredDietPlan): CoachChangeUndo => (diet ? { diet: { was: diet.id, now: next.id } } : {});
  const saveDiet = async (next: WeeklyDietPlan) => swapped(await acceptDietPlan(db, userId, next, card.title));
  /** The week's meals from scratch, around what they train and need now. */
  const planMeals = async (who: Profile, plan: WeeklyPlan | null, goal: { kcal: number | null; proteinG: number | null }) =>
    swapped((await regenDietPlanForJourneyWeek(db, userId, { rationale: card.title })) ?? (await acceptDietPlan(db, userId, firstDietPlan(who, plan, goal), card.title)));
  const done = async (change: CoachChangeUndo): Promise<CoachUndo> => {
    await refreshDietFollowUps(db, userId);
    return { change };
  };

  if (move.type === 'set-targets') {
    const current = { kcal: targets?.kcal ?? null, proteinG: targets?.proteinG ?? null };
    const next = targetsAfterCoachMove(move, energyInput({ ...profile, weightKg: weights.at(-1)?.weightKg ?? profile.weightKg }), current, hideCalories);
    if (!next.ok) return next;
    if (next.kcal === (hideCalories ? next.kcal : current.kcal) && next.proteinG === current.proteinG) return no('Your targets are already there.');
    const was: Targets = targets ?? { ...current, carbsG: null, fatG: null, hideCalories, source: 'none' };
    const now: Targets = { kcal: next.kcal, proteinG: next.proteinG, carbsG: null, fatG: null, hideCalories, source: 'coach-confirmed' };
    const amount = (value: number | null, unit: string) => (value ? `${value.toLocaleString('en-US')} ${unit}` : 'No target');
    return {
      ok: true,
      ...base,
      subtitle: 'Every day, starting today',
      about: { kind: 'food' },
      rows: [
        ...(hideCalories ? [] : [{ label: 'Calories', before: amount(current.kcal, 'kcal'), after: amount(next.kcal, 'kcal') }]),
        { label: 'Protein', before: amount(current.proteinG, 'g'), after: amount(next.proteinG, 'g') },
      ],
      notes: diet ? [NEW_MEALS] : [],
      apply: async () => {
        await saveTargets(db, userId, now);
        return done({ targets: { was, now }, ...(diet ? await planMeals(profile, training?.plan ?? null, next) : {}) });
      },
    };
  }

  if (move.type === 'adjust-diet') {
    const day = COACH_WEEKDAYS[move.weekday]!;
    const meal = move.mealType.toLowerCase();
    const slot = diet && dietDayForWeekday(diet.plan, move.weekday)?.slots.find((item) => item.mealType === move.mealType);
    const before = slot && recipeById(slot.recipeId);
    const after = recipeById(move.recipeId);
    if (!diet || !slot || !before || !after) return no(diet ? `There’s no ${meal} on ${day} to switch.` : 'You don’t have a diet plan yet.');
    const avoid = new Set([...profile.allergens, ...diet.plan.constraints.allergens].map((item) => item.toLowerCase()));
    const clash = recipeAllergens(after).find((item) => avoid.has(item.toLowerCase()));
    if (clash) return no(`${after.name} has ${clash} in it, and you told FLEX to leave that out.`);
    if (before.id === after.id && slot.servings === move.servings) return no(`${after.name} is already ${day}’s ${meal}.`);
    const [old, fresh] = [scaleRecipe(before, slot.servings).nutrients, scaleRecipe(after, move.servings).nutrients];
    const grams = (value: number) => `${Math.round(value)} g`;
    return {
      ok: true,
      ...base,
      subtitle: `${after.name}, instead of ${before.name.toLowerCase()}`,
      about: { kind: 'meal', recipeId: after.id },
      ...(before.id === after.id ? {} : { out: { kind: 'meal', mealType: move.mealType, recipeId: before.id, servings: slot.servings } }),
      rows: [
        ...(hideCalories ? [] : [{ label: 'Calories', before: `${Math.round(old.kcal)} kcal`, after: `${Math.round(fresh.kcal)} kcal` }]),
        { label: 'Protein', before: grams(old.proteinG), after: grams(fresh.proteinG) },
      ],
      notes: ['Your grocery list changes with it. Anything you’ve logged stays.'],
      apply: async () => done(await saveDiet(applyDietPlanPatch(diet.plan, move))),
    };
  }

  if (!isTrainingChange(move)) return no('This one doesn’t change your plan.');
  if (!profile.goal || !profile.experience) return no('Finish setting up your plan first.');
  if (!training && move.type !== 'rebuild-plan') return no('You don’t have a training plan yet.');
  const current: WeeklyPlan = training?.plan ?? { version: 1, days: [], rationale: '' };
  const next = planAfterCoachMove(current, move, {
    goal: profile.goal,
    experience: profile.experience,
    equipment: profile.equipment,
    limitationTags: profile.limitationTags,
    lowImpact: bodyCareOf(profile, weights.at(-1)?.weightKg).lowImpact,
  });
  if (!next.ok) return next;
  const pairs = next.changed.map((weekday) => ({ weekday, day: COACH_WEEKDAYS[weekday]!, before: dayOf(current, weekday), after: dayOf(next.plan, weekday) }));
  const session = pairs.find((pair) => pair.after.kind === 'training')?.after ?? pairs[0]!.after;
  const about = { kind: 'session' as const, label: session.label, exerciseIds: session.exerciseIds };
  const week = { before: trainingDays(current), after: trainingDays(next.plan) };

  if (move.type === 'swap-exercise') {
    const exercise = exerciseById(move.to)!;
    const reps = exercise.repLow === exercise.repHigh ? `${exercise.repLow}` : `${exercise.repLow}–${exercise.repHigh}`;
    return {
      ok: true,
      ...base,
      about: { kind: 'exercise', id: move.to },
      out: { kind: 'exercise', id: move.from },
      rows: [],
      notes: [
        `${exercise.sets} sets of ${reps}${exercise.measure === 'seconds' ? ' seconds' : ''}, ${listOf(pairs.map((pair) => pair.day))}. The rest of the session stays the same.`,
        EVERY_WEEK,
      ],
      apply: async () => done(await savePlan(next.plan)),
    };
  }

  if (move.type === 'move-session') {
    const moved = dayOf(current, move.from);
    const meals = diet && dietAfterSessionMove(diet.plan, move.from, move.to);
    const newMeals = meals && meals !== diet.plan ? meals : null;
    return {
      ok: true,
      ...base,
      subtitle: sessionLine(moved),
      about: { kind: 'session', label: moved.label, exerciseIds: moved.exerciseIds },
      week,
      rows: pairs.map((pair) => ({ label: pair.day, before: sessionLine(pair.before), after: sessionLine(pair.after) })),
      notes: [...(newMeals ? ['The meals for those two days trade places too.'] : []), EVERY_WEEK],
      apply: async () => done({ ...(await savePlan(next.plan)), ...(newMeals ? await saveDiet(newMeals) : {}) }),
    };
  }

  if (move.type === 'adjust-session') {
    const today = weekdayIndex();
    const only = move.weekday === today && !(await listFinishedWorkouts(db, userId, todayISO())).length ? pairs[0]! : null;
    return {
      ok: true,
      ...base,
      about,
      rows: pairs.map((pair) => {
        const dropped = pair.before.exerciseIds.slice(pair.after.exerciseIds.length).map(nameOf);
        return {
          label: pair.day,
          before: lengthLine(pair.before),
          after: lengthLine(pair.after),
          ...(dropped.length ? { detail: `Leaves out ${listOf(dropped)}` } : {}),
        };
      }),
      notes: [EVERY_WEEK],
      ...(only ? { once: { label: only.after.label, exerciseIds: only.after.exerciseIds } } : {}),
      apply: async () => done(await savePlan(next.plan)),
    };
  }

  const setup = { daysPerWeek: move.daysPerWeek, sessionMinutes: move.sessionMinutes, equipment: move.equipment, limitationTags: move.limitationTags };
  const was = { daysPerWeek: profile.daysPerWeek, sessionMinutes: profile.sessionMinutes, equipment: profile.equipment, limitationTags: profile.limitationTags };
  const around = (from: typeof was): Record<string, string> => ({
    'Days a week': from.daysPerWeek ? String(from.daysPerWeek) : 'Not set',
    'Each session': from.sessionMinutes ? `${from.sessionMinutes} min` : 'Not set',
    'Your kit': sentence([...from.equipment].sort().join(', ')) || 'Not set',
    'Going easy on': sentence(guardrailParts([...from.limitationTags].sort())) || 'Nothing',
  });
  const [oldSetup, newSetup] = [around(was), around(setup)];
  return {
    ok: true,
    ...base,
    about,
    week,
    rows: [
      ...Object.keys(newSetup).filter((label) => oldSetup[label] !== newSetup[label]).map((label) => ({ label, before: oldSetup[label]!, after: newSetup[label]! })),
      ...pairs
        .filter((pair) => pair.before.kind === 'training' || pair.after.kind === 'training')
        .map((pair) => ({
          label: pair.day,
          before: sessionLine(pair.before),
          after: sessionLine(pair.after),
          ...(pair.after.kind === 'training' ? { detail: listOf(pair.after.exerciseIds.map(nameOf)) } : {}),
        })),
    ],
    notes: ['The exercises are picked fresh, so any swaps you made start over.', ...(diet ? [NEW_MEALS] : [])],
    apply: async () => {
      const after: Profile = { ...profile, ...setup };
      await saveProfile(db, after);
      const change = await savePlan(next.plan);
      return done({ setup: was, ...change, ...(diet ? await planMeals(after, next.plan, { kcal: targets?.kcal ?? null, proteinG: targets?.proteinG ?? null }) : {}) });
    },
  };
}

/** Puts back what a change replaced, as long as nothing has been changed on top of it. */
export async function undoCoachChange(db: Db, userId: string, change: CoachChangeUndo): Promise<{ ok: true } | CoachNo> {
  const [profile, training, diet, targets, oldPlan, oldDiet] = await Promise.all([
    getProfile(db, userId),
    getCurrentPlan(db, userId),
    getCurrentDietPlan(db, userId),
    getTargets(db, userId),
    change.plan ? planVersion<WeeklyPlan>(db, userId, 'plans', change.plan.was) : null,
    change.diet ? planVersion<WeeklyDietPlan>(db, userId, 'diet_plans', change.diet.was) : null,
  ]);
  const untouched =
    (!change.plan || (oldPlan && training?.id === change.plan.now)) &&
    (!change.diet || (oldDiet && diet?.id === change.diet.now)) &&
    (!change.targets || (targets?.kcal === change.targets.now.kcal && targets?.proteinG === change.targets.now.proteinG));
  if (!untouched) return no('Your plan has changed again since then, so this can’t be put back on its own.');
  if (change.setup && profile) await saveProfile(db, { ...profile, ...change.setup });
  if (change.targets) await saveTargets(db, userId, change.targets.was);
  if (oldPlan) await acceptPlan(db, userId, oldPlan, oldPlan.rationale);
  if (oldDiet) await acceptDietPlan(db, userId, oldDiet, oldDiet.rationale);
  await refreshDietFollowUps(db, userId);
  return { ok: true };
}

function isTrainingChange(move: CoachMove): move is Move<'swap-exercise' | 'move-session' | 'adjust-session' | 'rebuild-plan'> {
  return move.type === 'swap-exercise' || move.type === 'move-session' || move.type === 'adjust-session' || move.type === 'rebuild-plan';
}

function dayOf(plan: WeeklyPlan, weekday: number): PlanDay {
  return plan.days.find((day) => day.weekday === weekday) ?? { weekday, label: 'Rest', kind: 'rest', minutes: 0, exerciseIds: [] };
}

function trainingDays(plan: WeeklyPlan): boolean[] {
  return COACH_WEEKDAYS.map((_, weekday) => dayOf(plan, weekday).kind === 'training');
}

function sessionLine(day: PlanDay): string {
  return day.kind === 'training' ? `${day.label}, ${day.minutes} min` : 'Rest';
}

function lengthLine(day: PlanDay): string {
  const count = day.exerciseIds.length;
  return `${count} exercise${count === 1 ? '' : 's'}, ${day.minutes} min`;
}

function nameOf(exerciseId: string): string {
  return exerciseById(exerciseId)?.name ?? exerciseId;
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
