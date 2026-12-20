import { EXERCISES, exerciseById, type Equipment, type Exercise } from './catalog';
import { applyDietSlotPatch, dietDayForWeekday, recipeById, type WeeklyDietPlan } from './dietPlan';
import { journeyById } from './journeys';
import {
  estimateAdultEnergy,
  macroEnergyKcal,
  scaleRecipe,
  validateNutritionGoal,
  type EnergyInput,
  type MealType,
  type Nutrients,
} from './nutrition';
import { programById } from './programs';
import { SUPPLEMENTS, SUPPLEMENT_CAUTION, isSupplementId, type SupplementId } from './supplements';
import { buildWeeklyPlan, canUseExercise, type Experience, type Goal, type PlanDay, type WeeklyPlan } from './training';
import {
  METRIC_PREFS,
  displayDistance,
  displayGlucose,
  displayLength,
  displayMass,
  displayVolume,
  displayWeight,
  glucoseUnitLabel,
  roundTo,
  type UnitPrefs,
} from './units';

/** The actions app versions from before the coach could log things understand. */
export const LEGACY_COACH_ACTIONS = [
  'log-meal',
  'open-train',
  'adjust-session',
  'open-health',
  'open-recovery',
  'weekly',
  'adjust-diet',
  'open-diet',
] as const;

/** Everything the coach can offer to do. Nothing happens until the person taps it. */
export const COACH_ACTION_TYPES = [
  ...LEGACY_COACH_ACTIONS,
  'log-food',
  'log-planned-meal',
  'log-water',
  'log-weight',
  'log-sleep',
  'log-check-in',
  'log-measurements',
  'log-bp',
  'log-glucose',
  'log-meds',
  'log-workout',
  'log-run',
  'open-screen',
  'swap-exercise',
  'move-session',
  'rebuild-plan',
  'set-targets',
  'set-reminder',
  'suggest-supplement',
] as const;

export type CoachActionType = (typeof COACH_ACTION_TYPES)[number];

export const COACH_WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const COACH_MEALS: readonly MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
export const COACH_EQUIPMENT: readonly Equipment[] = ['bodyweight', 'dumbbells', 'barbell', 'kettlebell', 'machines', 'bands'];
/** Body areas an exercise can be left out for. */
export const COACH_LIMITATIONS = ['knee', 'back', 'shoulder', 'wrist'] as const;

/** Screens the coach can send someone to. The app opens these and nothing else. */
export const COACH_SCREENS = {
  today: { href: '/(tabs)/today', label: 'Home' },
  train: { href: '/(tabs)/train', label: 'Train' },
  snap: { href: '/snap', label: 'Snap' },
  'diet-plan': { href: '/nutrition/meal-plan', label: 'your diet plan' },
  groceries: { href: '/nutrition/groceries', label: 'your grocery list' },
  'food-diary': { href: '/nutrition/diary', label: 'your food diary' },
  'food-search': { href: '/nutrition/search', label: 'food search' },
  barcode: { href: '/nutrition/barcode', label: 'the barcode scanner' },
  water: { href: '/nutrition/water', label: 'water' },
  targets: { href: '/nutrition/goals', label: 'your targets' },
  weight: { href: '/progress/weight/new', label: 'weigh-in' },
  measurements: { href: '/progress/measurements', label: 'measurements' },
  'progress-photos': { href: '/progress/photos', label: 'progress photos' },
  activity: { href: '/progress/activity', label: 'your activity' },
  'weekly-review': { href: '/progress/weekly', label: 'your week' },
  recovery: { href: '/recovery', label: 'recovery' },
  'check-in': { href: '/recovery/check-in', label: 'check-in' },
  sleep: { href: '/health/sleep', label: 'sleep log' },
  'blood-pressure': { href: '/health/bp', label: 'blood pressure log' },
  glucose: { href: '/health/glucose', label: 'glucose log' },
  meds: { href: '/health/meds', label: 'meds check-in' },
  'health-sources': { href: '/settings/health', label: 'health connections' },
  run: { href: '/run', label: 'Run' },
  'run-library': { href: '/run/library', label: 'guided runs' },
  'run-history': { href: '/run/log', label: 'your runs' },
  'workout-history': { href: '/workout/history', label: 'your workouts' },
  records: { href: '/workout/records', label: 'your records' },
  'workout-builder': { href: '/workout/builder', label: 'the workout builder' },
  'exercise-library': { href: '/exercise/library', label: 'exercises' },
  achievements: { href: '/achievements', label: 'achievements' },
  challenges: { href: '/challenges', label: 'challenges' },
  reminders: { href: '/settings/reminders', label: 'reminders' },
  units: { href: '/settings/units', label: 'units' },
  report: { href: '/coach/report', label: 'Send a report' },
} as const;

export type CoachScreen = keyof typeof COACH_SCREENS;

/** The guided runs in the app's run library, by id. The app's own tests keep the two lists equal. */
export const COACH_RUNS: Record<string, { name: string; about: string }> = {
  'walk-run': { name: 'Walk & Run', about: 'short jogs with walking breaks, for new or returning runners' },
  'power-walk': { name: 'Power Walk', about: 'brisk walk, low impact' },
  'easy-run': { name: 'Easy Run', about: 'relaxed zone 2, can chat the whole way' },
  'recovery-run': { name: 'Recovery Run', about: 'very slow, the day after something hard' },
  'steady-burn': { name: 'Steady Burn', about: 'one steady pace, good calorie burn' },
  'ten-twenty-thirty': { name: '10-20-30', about: '30s easy, 20s steady, 10s fast on repeat' },
  'incline-walk': { name: 'Incline Walk', about: 'steep treadmill walk, no running' },
  'long-run': { name: 'Long Run', about: 'longest run of the week, kept easy' },
  'build-up': { name: 'Build-Up Run', about: 'start easy, finish strong' },
  'hill-repeats': { name: 'Hill Repeats', about: 'run up, walk down, repeat' },
  'hill-sprints': { name: 'Hill Sprints', about: '10 seconds all-out uphill, full rest' },
  'rolling-hills': { name: 'Rolling Hills', about: 'treadmill incline goes up and down' },
  'speed-play': { name: 'Speed Play', about: 'fast and slow bursts of mixed length' },
  tempo: { name: 'Tempo Run', about: 'comfortably hard, held steady' },
  'cruise-intervals': { name: 'Cruise Intervals', about: 'a tempo run split into pieces' },
  'four-by-four': { name: '4×4 Intervals', about: '4 minutes hard, 3 minutes easy, four times' },
  strides: { name: 'Strides', about: 'an easy run with quick 20s pick-ups' },
};

export type CoachFoodItem = { name: string; grams: number } & Nutrients;
export type CoachSetGroup = { exerciseId: string; sets: number; reps: number; kg: number };

/** One checked, ready-to-run action. Weights are kg, lengths cm, distance metres, whatever the person typed. */
export type CoachMove =
  | { type: 'log-food'; mealType: MealType; daysAgo: number; items: CoachFoodItem[] }
  /** The phone fills in the dish, from the plan it has for that day. */
  | { type: 'log-planned-meal'; mealType: MealType; recipeId?: string; servings?: number }
  | { type: 'log-water'; ml: number }
  | { type: 'log-weight'; kg: number }
  | { type: 'log-sleep'; hours: number; quality: number }
  | { type: 'log-check-in'; energy: number; soreness: number; stress: number }
  | { type: 'log-measurements'; waistCm: number | null; chestCm: number | null; hipsCm: number | null }
  | { type: 'log-bp'; systolic: number; diastolic: number }
  | { type: 'log-glucose'; mgDl: number; context: 'fasting' | 'after_meal' | 'other' }
  | { type: 'log-meds' }
  | { type: 'log-workout'; daysAgo: number; label: string; exercises: CoachSetGroup[] }
  | { type: 'log-run'; daysAgo: number; meters: number; minutes: number }
  | { type: 'open-screen'; href: string; label: string }
  | { type: 'adjust-session'; weekday: number | null; maxExercises: number; maxMinutes: number }
  | { type: 'swap-exercise'; weekday: number | null; from: string; to: string }
  | { type: 'move-session'; from: number; to: number }
  | { type: 'rebuild-plan'; daysPerWeek: number; sessionMinutes: number; equipment: Equipment[]; limitationTags: string[] }
  | { type: 'set-targets'; kcal: number | null; proteinG: number | null }
  | { type: 'adjust-diet'; weekday: number; mealType: MealType; recipeId: string; servings: number }
  | { type: 'set-reminder'; text: string; hour: number; minute: number; date: string | null }
  /** Only from the fixed list, and the phone checks it against their health answers before showing it. */
  | { type: 'suggest-supplement'; supplement: SupplementId; hour: number; minute: number };

type Fields = Record<string, unknown>;

function number(value: unknown, low: number, high: number, places = 1): number | null {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return null;
  const rounded = roundTo(parsed, places);
  return rounded >= low && rounded <= high ? rounded : null;
}

/** Like `number`, but 0 or nothing means the person didn't give one. Out of range is still an error. */
function optionalNumber(value: unknown, low: number, high: number, places = 1): number | null | undefined {
  if (value === undefined || value === null || value === 0 || value === '') return null;
  return number(value, low, high, places) ?? undefined;
}

function choice<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  if (typeof value !== 'string') return null;
  const wanted = value.trim().toLowerCase();
  return allowed.find((item) => item.toLowerCase() === wanted) ?? null;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function weekday(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 && value <= 6 ? value : null;
  const name = choice(value, COACH_WEEKDAYS);
  return name ? COACH_WEEKDAYS.indexOf(name) : null;
}

/** A weekday, or null when the change is for every day. Undefined when it's neither. */
function weekdayOrAll(value: unknown): number | null | undefined {
  if (value === undefined || value === null || (typeof value === 'string' && /^(every day|all)$/i.test(value.trim()))) return null;
  return weekday(value) ?? undefined;
}

function daysAgo(value: unknown): number | null {
  if (value === undefined || value === null || value === 'today') return 0;
  if (value === 'yesterday') return 1;
  return number(value, 0, 7, 0);
}

function list(value: unknown): Fields[] {
  return Array.isArray(value) ? value.filter((item): item is Fields => !!item && typeof item === 'object') : [];
}

function foodItem(raw: Fields): CoachFoodItem | null {
  const name = text(raw.name, 80);
  const grams = number(raw.grams, 1, 2000, 0);
  const kcal = number(raw.kcal, 0, 6000, 0);
  const proteinG = number(raw.proteinG ?? raw.protein_g, 0, 400);
  const carbsG = number(raw.carbsG ?? raw.carbs_g, 0, 800);
  const fatG = number(raw.fatG ?? raw.fat_g, 0, 400);
  if (!name || grams === null || kcal === null || proteinG === null || carbsG === null || fatG === null) return null;
  // Nothing edible holds more than its own weight in nutrients.
  if (proteinG + carbsG + fatG > grams * 1.05 + 1) return null;
  const fromMacros = macroEnergyKcal({ proteinG, carbsG, fatG });
  const agrees = Math.abs(kcal - fromMacros) <= Math.max(40, fromMacros * 0.25);
  return { name, grams, kcal: agrees || fromMacros === 0 ? Math.min(kcal, grams * 9) : fromMacros, proteinG, carbsG, fatG };
}

function screenMove(raw: Fields): CoachMove | null {
  const href = typeof raw.href === 'string' ? raw.href : '';
  const known = href
    ? Object.values(COACH_SCREENS).find((entry) => entry.href === href)
    : COACH_SCREENS[raw.screen as CoachScreen];
  if (known) return { type: 'open-screen', href: known.href, label: known.label };

  const [kind, id] = href ? readItemHref(href) : [String(raw.screen ?? ''), text(raw.item, 64)];
  if (!id) return null;
  if (kind === 'exercise') {
    const exercise = exerciseById(id);
    return exercise ? { type: 'open-screen', href: `/exercise/${id}`, label: exercise.name } : null;
  }
  if (kind === 'recipe') {
    const recipe = recipeById(id);
    return recipe ? { type: 'open-screen', href: `/nutrition/recipes/${id}`, label: recipe.name } : null;
  }
  if (kind === 'guided-run') {
    const run = Object.hasOwn(COACH_RUNS, id) ? COACH_RUNS[id] : null;
    return run ? { type: 'open-screen', href: `/run/workout?type=${id}`, label: run.name } : null;
  }
  if (kind === 'journey') {
    const journey = journeyById(id);
    return journey ? { type: 'open-screen', href: `/workout/journey/${id}`, label: journey.title } : null;
  }
  if (kind === 'program') {
    const program = programById(id);
    return program ? { type: 'open-screen', href: `/workout/program/${id}`, label: program.title } : null;
  }
  return null;
}

function readItemHref(href: string): [string, string] {
  const match = /^\/(exercise|nutrition\/recipes|workout\/journey|workout\/program|run\/workout\?type=)\/?([a-z0-9-]+)$/.exec(href);
  if (!match) return ['', ''];
  const kinds: Record<string, string> = {
    exercise: 'exercise',
    'nutrition/recipes': 'recipe',
    'workout/journey': 'journey',
    'workout/program': 'program',
    'run/workout?type=': 'guided-run',
  };
  return [kinds[match[1]!] ?? '', match[2]!];
}

function unique<T>(items: (T | null)[]): T[] {
  return [...new Set(items.filter((item): item is T => item !== null))];
}

/**
 * Checks one proposed action and puts it in the app's own units. Returns null for anything the app
 * could not do exactly as described, so a wrong card is never shown. Safe to run on its own output.
 */
export function readCoachMove(type: string, raw: Fields | null | undefined): CoachMove | null {
  const input = raw ?? {};
  switch (type) {
    case 'log-food': {
      const mealType = choice(input.mealType ?? input.meal, COACH_MEALS);
      const when = daysAgo(input.daysAgo ?? input.day);
      const given = list(input.items);
      const items = given.map(foodItem).filter((item): item is CoachFoodItem => item !== null);
      if (!mealType || when === null || !items.length || items.length !== given.length || items.length > 10) return null;
      return { type, mealType, daysAgo: when, items };
    }
    case 'log-planned-meal': {
      const mealType = choice(input.mealType ?? input.meal, COACH_MEALS);
      const recipeId = text(input.recipeId, 64);
      const servings = number(input.servings || 1, 0.5, 4, 2) ?? 1;
      if (!mealType) return null;
      return recipeById(recipeId) ? { type, mealType, recipeId, servings } : { type, mealType };
    }
    case 'log-water': {
      const ml = number(input.ml, 30, 5000, 0);
      return ml === null ? null : { type, ml };
    }
    case 'log-weight': {
      const kg = input.kg !== undefined ? number(input.kg, 30, 300) : massKg(input.weight, input.unit, 30, 300);
      return kg === null ? null : { type, kg };
    }
    case 'log-sleep': {
      const hours = number(input.hours, 0.5, 16);
      const quality = number(input.quality || 3, 1, 5, 0);
      return hours === null || quality === null ? null : { type, hours, quality };
    }
    case 'log-check-in': {
      const energy = number(input.energy, 1, 5, 0);
      const soreness = number(input.soreness, 1, 5, 0);
      const stress = number(input.stress, 1, 5, 0);
      return energy === null || soreness === null || stress === null ? null : { type, energy, soreness, stress };
    }
    case 'log-measurements': {
      const waistCm = lengthCm(input, 'waist');
      const chestCm = lengthCm(input, 'chest');
      const hipsCm = lengthCm(input, 'hips');
      if (waistCm === undefined || chestCm === undefined || hipsCm === undefined) return null;
      return waistCm === null && chestCm === null && hipsCm === null ? null : { type, waistCm, chestCm, hipsCm };
    }
    case 'log-bp': {
      const systolic = number(input.systolic, 60, 260, 0);
      const diastolic = number(input.diastolic, 30, 160, 0);
      return systolic === null || diastolic === null || systolic <= diastolic ? null : { type, systolic, diastolic };
    }
    case 'log-glucose': {
      const mgDl =
        input.mgDl !== undefined
          ? number(input.mgDl, 20, 600, 0)
          : input.unit === 'mmol/L'
            ? number(Number(input.value) * 18, 20, 600, 0)
            : number(input.value, 20, 600, 0);
      const context = choice(input.context, ['fasting', 'after_meal', 'other'] as const) ?? 'other';
      return mgDl === null ? null : { type, mgDl, context };
    }
    case 'log-meds':
      return { type };
    case 'log-workout': {
      const when = daysAgo(input.daysAgo ?? input.day);
      const given = list(input.exercises);
      const exercises = given.map(setGroup).filter((item): item is CoachSetGroup => item !== null);
      if (when === null || !exercises.length || exercises.length !== given.length || exercises.length > 12) return null;
      return { type, daysAgo: when, label: text(input.label, 60) || 'Workout', exercises };
    }
    case 'log-run': {
      const when = daysAgo(input.daysAgo ?? input.day);
      const meters =
        input.meters !== undefined
          ? number(input.meters, 50, 200_000, 0)
          : number(Number(input.distance) * (input.unit === 'mi' ? 1609.344 : 1000), 50, 200_000, 0);
      const minutes = number(input.minutes, 1, 1440);
      return when === null || meters === null || minutes === null ? null : { type, daysAgo: when, meters, minutes };
    }
    case 'open-screen':
      return screenMove(input);
    case 'adjust-session': {
      const day = weekdayOrAll(input.weekday);
      const maxExercises = number(input.maxExercises ?? 3, 1, 6, 0);
      const maxMinutes = number(input.maxMinutes ?? 30, 10, 90, 0);
      return day === undefined || maxExercises === null || maxMinutes === null ? null : { type, weekday: day, maxExercises, maxMinutes };
    }
    case 'swap-exercise': {
      const day = weekdayOrAll(input.weekday);
      const from = text(input.from, 64);
      const to = text(input.to, 64);
      return day === undefined || !exerciseById(from) || !exerciseById(to) || from === to ? null : { type, weekday: day, from, to };
    }
    case 'move-session': {
      const from = weekday(input.from);
      const to = weekday(input.to);
      return from === null || to === null || from === to ? null : { type, from, to };
    }
    case 'rebuild-plan': {
      const daysPerWeek = number(input.daysPerWeek ?? input.days_per_week, 2, 6, 0);
      const sessionMinutes = number(input.sessionMinutes ?? input.session_minutes, 15, 120, 0);
      const equipment = unique((Array.isArray(input.equipment) ? input.equipment : []).map((item) => choice(item, COACH_EQUIPMENT)));
      const avoid = input.limitationTags ?? input.limitations;
      const limitationTags = unique((Array.isArray(avoid) ? avoid : []).map((item) => choice(item, COACH_LIMITATIONS)));
      if (daysPerWeek === null || sessionMinutes === null || !equipment.length) return null;
      return { type, daysPerWeek, sessionMinutes, equipment, limitationTags };
    }
    case 'set-targets': {
      const kcal = optionalNumber(input.kcal, 1200, 4500, 0);
      const proteinG = optionalNumber(input.proteinG ?? input.protein_g, 20, 300, 0);
      return kcal === undefined || proteinG === undefined ? null : { type, kcal, proteinG };
    }
    case 'adjust-diet': {
      const day = weekday(input.weekday);
      const mealType = choice(input.mealType ?? input.meal, COACH_MEALS);
      const recipeId = text(input.recipeId ?? input.recipe, 64);
      const servings = number(input.servings || 1, 0.5, 4, 2);
      return day === null || !mealType || !recipeById(recipeId) || servings === null ? null : { type, weekday: day, mealType, recipeId, servings };
    }
    case 'set-reminder': {
      const body = text(input.text, 140);
      const [hour, minute] = typeof input.hour === 'number' ? [input.hour, Number(input.minute ?? 0)] : clockTime(input.time);
      const date = typeof input.date === 'string' && input.date ? input.date : null;
      if (!body || hour === null || minute === null || !Number.isInteger(hour) || !Number.isInteger(minute)) return null;
      if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
      if (date !== null && !isRealDate(date)) return null;
      return { type, text: body, hour, minute, date };
    }
    case 'suggest-supplement': {
      const supplement = input.supplement ?? input.id;
      if (!isSupplementId(supplement)) return null;
      const [hour, minute] = typeof input.hour === 'number' ? [input.hour, Number(input.minute ?? 0)] : input.time ? clockTime(input.time) : [9, 0];
      if (hour === null || minute === null || !Number.isInteger(hour) || !Number.isInteger(minute)) return null;
      if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
      return { type, supplement, hour, minute };
    }
    default:
      return null;
  }
}

function massKg(value: unknown, unit: unknown, low: number, high: number): number | null {
  const given = number(value, 0, 1000, 2);
  if (given === null) return null;
  return number(unit === 'lb' ? given * 0.45359237 : given, low, high);
}

function lengthCm(input: Fields, part: 'waist' | 'chest' | 'hips'): number | null | undefined {
  const already = input[`${part}Cm`];
  if (already !== undefined) return optionalNumber(already, 30, 250);
  const given = input[part];
  if (typeof given !== 'number' || given === 0) return null;
  return optionalNumber(input.unit === 'in' ? given * 2.54 : given, 30, 250);
}

function setGroup(raw: Fields): CoachSetGroup | null {
  const exerciseId = text(raw.exerciseId ?? raw.exercise, 64);
  const sets = number(raw.sets, 1, 12, 0);
  const reps = number(raw.reps, 1, 600, 0);
  const kg = raw.kg !== undefined ? number(raw.kg, 0, 500) : massKg(raw.weight ?? 0, raw.unit, 0, 500);
  return !exerciseById(exerciseId) || sets === null || reps === null || kg === null ? null : { exerciseId, sets, reps, kg };
}

function clockTime(value: unknown): [number | null, number | null] {
  const match = typeof value === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(value.trim()) : null;
  return match ? [Number(match[1]), Number(match[2])] : [null, null];
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** What gets stored with a message, sent over the wire, and read back by `readCoachMove`. */
export function coachMovePayload(move: CoachMove): Record<string, unknown> {
  const { type: _type, ...payload } = move;
  return payload;
}

export type CoachMoveCard = {
  title: string;
  /** Exactly what will be saved or changed, one fact a line. */
  lines: string[];
  cta: string;
  /** The title once it has been done: "Logged 500 ml of water". */
  done: string;
  kind: 'log' | 'open' | 'change' | 'reminder';
};

/** "7:30 pm" */
export function coachClock(hour: number, minute: number): string {
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}

function whenWord(days: number): string {
  return days === 0 ? '' : days === 1 ? ' from yesterday' : ` from ${days} days ago`;
}

function exerciseName(id: string): string {
  return exerciseById(id)?.name ?? id;
}

function foodTotals(items: CoachFoodItem[]): Nutrients {
  return items.reduce(
    (sum, item) => ({
      kcal: sum.kcal + item.kcal,
      proteinG: roundTo(sum.proteinG + item.proteinG, 1),
      carbsG: roundTo(sum.carbsG + item.carbsG, 1),
      fatG: roundTo(sum.fatG + item.fatG, 1),
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

const DONE: Record<string, string> = {
  Log: 'Logged',
  Save: 'Saved',
  Mark: 'Marked',
  Shorten: 'Shortened',
  Swap: 'Swapped',
  Move: 'Moved',
  Rebuild: 'Rebuilt',
  Update: 'Updated',
  Switch: 'Switched',
};

/** The words on an action card. Built from the checked values, never from what the model said about them. */
export function describeCoachMove(move: CoachMove, options: { units?: UnitPrefs; hideCalories?: boolean } = {}): CoachMoveCard {
  const units = options.units ?? METRIC_PREFS;
  const weight = (kg: number) => `${displayWeight(kg, units.weightUnit)} ${units.weightUnit}`;
  const length = (cm: number) => `${displayLength(cm, units.lengthUnit)} ${units.lengthUnit}`;
  const done = (title: string) => title.replace(/^\w+/, (verb) => DONE[verb] ?? verb);
  const log = (title: string, lines: string[] = [], cta = 'Log it'): CoachMoveCard => ({ title, lines, cta, done: done(title), kind: 'log' });
  const change = (title: string, lines: string[] = []): CoachMoveCard => ({ title, lines, cta: 'See the change', done: done(title), kind: 'change' });

  switch (move.type) {
    case 'log-food': {
      const total = foodTotals(move.items);
      const line = (item: CoachFoodItem) =>
        `${item.name} · ${displayMass(item.grams, units.massUnit)} ${units.massUnit}${options.hideCalories ? '' : ` · ${item.kcal} kcal`}`;
      const sum = options.hideCalories
        ? `About ${Math.round(total.proteinG)} g protein`
        : `About ${total.kcal} kcal, ${Math.round(total.proteinG)} g protein`;
      return log(`Log ${move.mealType.toLowerCase()}${whenWord(move.daysAgo)}`, [...move.items.map(line), sum]);
    }
    case 'log-planned-meal': {
      const recipe = move.recipeId ? recipeById(move.recipeId) : null;
      const eaten = recipe ? scaleRecipe(recipe, move.servings ?? 1).nutrients : null;
      return log(
        `Log your planned ${move.mealType.toLowerCase()}`,
        recipe && eaten ? [recipe.name, `${options.hideCalories ? '' : `${Math.round(eaten.kcal)} kcal, `}${Math.round(eaten.proteinG)} g protein`] : [],
      );
    }
    case 'log-water': {
      const shown = displayVolume(move.ml, units.volumeUnit);
      return log(`Log ${shown.value} ${shown.unit} of water`);
    }
    case 'log-weight':
      return log(`Log ${weight(move.kg)}`);
    case 'log-sleep':
      return log(`Log ${move.hours} h of sleep`, [`Quality ${move.quality} of 5`]);
    case 'log-check-in':
      return log('Save your check-in', [`Energy ${move.energy}, soreness ${move.soreness}, stress ${move.stress}, out of 5`], 'Save it');
    case 'log-measurements':
      return log(
        'Log your measurements',
        ([['Waist', move.waistCm], ['Chest', move.chestCm], ['Hips', move.hipsCm]] as const).flatMap(([name, cm]) => (cm === null ? [] : [`${name} ${length(cm)}`])),
      );
    case 'log-bp':
      return log(`Log ${move.systolic}/${move.diastolic}`, ['Blood pressure']);
    case 'log-glucose':
      return log(`Log ${displayGlucose(move.mgDl, units.glucoseUnit)} ${glucoseUnitLabel(units.glucoseUnit)}`, [
        move.context === 'fasting' ? 'Glucose, fasting' : move.context === 'after_meal' ? 'Glucose, after a meal' : 'Glucose',
      ]);
    case 'log-meds':
      return log('Mark today’s meds as taken', [], 'Mark taken');
    case 'log-workout':
      return log(`Log ${move.label}${whenWord(move.daysAgo)}`, move.exercises.map((group) => {
        const seconds = exerciseById(group.exerciseId)?.measure === 'seconds';
        return `${exerciseName(group.exerciseId)} · ${group.sets} × ${group.reps}${seconds ? ' s' : ''}${group.kg > 0 ? ` · ${weight(group.kg)}` : ''}`;
      }));
    case 'log-run':
      return log(`Log your run${whenWord(move.daysAgo)}`, [`${displayDistance(move.meters, units.distanceUnit)} ${units.distanceUnit} in ${move.minutes} min`]);
    case 'open-screen':
      return { title: `Open ${move.label}`, lines: [], cta: 'Open', done: 'Opened', kind: 'open' };
    case 'adjust-session':
      return change(move.weekday === null ? 'Shorten every session' : `Shorten ${COACH_WEEKDAYS[move.weekday]}’s session`, [
        `Up to ${move.maxExercises} exercise${move.maxExercises === 1 ? '' : 's'}, ${move.maxMinutes} minutes`,
      ]);
    case 'swap-exercise':
      return change(`Swap in ${exerciseName(move.to)}`, [
        `Instead of ${exerciseName(move.from)}${move.weekday === null ? ', every day it’s planned' : ` on ${COACH_WEEKDAYS[move.weekday]}`}`,
      ]);
    case 'move-session':
      return change(`Move ${COACH_WEEKDAYS[move.from]}’s session to ${COACH_WEEKDAYS[move.to]}`);
    case 'rebuild-plan':
      return change('Rebuild your training week', [
        `${move.daysPerWeek} days a week, ${move.sessionMinutes} minutes`,
        `With ${move.equipment.map((item) => item).join(', ')}`,
        ...(move.limitationTags.length ? [`Easy on your ${move.limitationTags.join(', ')}`] : []),
      ]);
    case 'set-targets':
      return change('Update your daily targets', [
        ...(options.hideCalories ? [] : [move.kcal === null ? 'Calories worked out from your latest weight' : `${move.kcal} kcal`]),
        move.proteinG === null ? 'Protein worked out from your latest weight' : `${move.proteinG} g protein`,
      ]);
    case 'adjust-diet':
      return change(`Switch ${COACH_WEEKDAYS[move.weekday]}’s ${move.mealType.toLowerCase()}`, [`To ${recipeById(move.recipeId)?.name ?? move.recipeId}`]);
    case 'set-reminder':
      return {
        title: `Remind you at ${coachClock(move.hour, move.minute)}`,
        lines: [move.text, move.date === null ? 'Every day' : shortDate(move.date)],
        cta: 'Set reminder',
        done: `Reminder set for ${coachClock(move.hour, move.minute)}`,
        kind: 'reminder',
      };
    case 'suggest-supplement': {
      const def = SUPPLEMENTS[move.supplement];
      return {
        title: `Add ${def.name} to your day`,
        lines: [def.amount, `Reminder at ${coachClock(move.hour, move.minute)}`, SUPPLEMENT_CAUTION],
        cta: 'Add to my day',
        done: `Reminder set for ${def.name} at ${coachClock(move.hour, move.minute)}`,
        kind: 'reminder',
      };
    }
  }
}

function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00.000Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export type CoachPlanProfile = { goal: Goal; experience: Experience; equipment: Equipment[]; limitationTags: string[]; /** Leave jumping moves out of a rebuilt week (from the body check). */ lowImpact?: boolean };

export type CoachPlanChange =
  | { ok: true; plan: WeeklyPlan; /** Days that end up different, 0 = Monday. */ changed: number[] }
  | { ok: false; reason: string };

function whyNot(exercise: Exercise, profile: CoachPlanProfile): string | null {
  if (!canUseExercise(exercise, profile.equipment)) return `${exercise.name} needs equipment you haven’t said you have.`;
  const clash = exercise.contraindicationTags.find((tag) => profile.limitationTags.includes(tag));
  return clash ? `${exercise.name} loads your ${clash}, which you asked to protect.` : null;
}

/** The training week after the change, or the reason it can't be made. Never edits the plan passed in. */
export function planAfterCoachMove(plan: WeeklyPlan, move: CoachMove, profile: CoachPlanProfile): CoachPlanChange {
  const day = (index: number) => plan.days.find((entry) => entry.weekday === index);
  if (move.type === 'swap-exercise') {
    const next = exerciseById(move.to);
    if (!next) return { ok: false, reason: 'That exercise isn’t in FLEX.' };
    const blocked = whyNot(next, profile);
    if (blocked) return { ok: false, reason: blocked };
    const changed = plan.days
      .filter((entry) => (move.weekday === null || entry.weekday === move.weekday) && entry.exerciseIds.includes(move.from))
      .map((entry) => entry.weekday);
    if (!changed.length) return { ok: false, reason: `${exerciseName(move.from)} isn’t in your plan ${move.weekday === null ? 'right now' : `on ${COACH_WEEKDAYS[move.weekday]}`}.` };
    const doubled = changed.find((index) => day(index)?.exerciseIds.includes(move.to));
    if (doubled !== undefined) return { ok: false, reason: `${next.name} is already in ${COACH_WEEKDAYS[doubled]}’s session.` };
    return {
      ok: true,
      changed,
      plan: {
        ...plan,
        days: plan.days.map((entry) =>
          changed.includes(entry.weekday) ? { ...entry, exerciseIds: entry.exerciseIds.map((id) => (id === move.from ? move.to : id)) } : entry,
        ),
      },
    };
  }
  if (move.type === 'move-session') {
    const from = day(move.from);
    const to = day(move.to);
    if (!from || from.kind !== 'training') return { ok: false, reason: `There’s no session on ${COACH_WEEKDAYS[move.from]} to move.` };
    if (!to) return { ok: false, reason: 'That day isn’t in your plan.' };
    return {
      ok: true,
      changed: [move.from, move.to],
      plan: {
        ...plan,
        days: plan.days.map((entry) =>
          entry.weekday === move.from ? { ...to, weekday: move.from } : entry.weekday === move.to ? { ...from, weekday: move.to } : entry,
        ),
      },
    };
  }
  if (move.type === 'adjust-session') {
    const sessions = plan.days.filter((entry) => entry.kind === 'training' && (move.weekday === null || entry.weekday === move.weekday));
    if (!sessions.length) return { ok: false, reason: 'That’s a rest day, so there’s nothing to shorten.' };
    const changed = sessions.filter((entry) => isLonger(entry, move.maxExercises, move.maxMinutes)).map((entry) => entry.weekday);
    if (!changed.length) return { ok: false, reason: move.weekday === null ? 'Your sessions are already that short.' : `${COACH_WEEKDAYS[move.weekday]}’s session is already that short.` };
    return { ok: true, changed, plan: applyShortSessionPatch(plan, { maxExercises: move.maxExercises, maxMinutes: move.maxMinutes, weekday: move.weekday }) };
  }
  if (move.type === 'rebuild-plan') {
    try {
      const next = buildWeeklyPlan({
        goal: profile.goal,
        daysPerWeek: move.daysPerWeek,
        equipment: move.equipment,
        // The catalog has no advanced-only movements.
        experience: profile.experience === 'advanced' ? 'intermediate' : profile.experience,
        sessionMinutes: move.sessionMinutes,
        limitationTags: move.limitationTags,
        lowImpact: profile.lowImpact,
      });
      return { ok: true, plan: next, changed: next.days.map((entry) => entry.weekday) };
    } catch (cause) {
      return { ok: false, reason: cause instanceof Error ? cause.message : 'That week could not be built.' };
    }
  }
  return { ok: false, reason: 'That doesn’t change your training plan.' };
}

function isLonger(day: PlanDay, maxExercises: number, maxMinutes: number): boolean {
  return day.exerciseIds.length > maxExercises || day.minutes > maxMinutes;
}

/** Shortens one day, or every training day when no weekday is given. Days that are short enough stay as they are. */
export function applyShortSessionPatch(
  plan: WeeklyPlan,
  options?: { maxExercises?: number; maxMinutes?: number; labelSuffix?: string; weekday?: number | null },
): WeeklyPlan {
  const maxExercises = options?.maxExercises ?? 2;
  const maxMinutes = options?.maxMinutes ?? 30;
  const suffix = options?.labelSuffix ?? ' short';
  const only = options?.weekday ?? null;
  return {
    ...plan,
    days: plan.days.map((day) =>
      day.kind === 'training' && (only === null || day.weekday === only) && isLonger(day, maxExercises, maxMinutes)
        ? {
            ...day,
            exerciseIds: day.exerciseIds.slice(0, maxExercises),
            minutes: Math.min(day.minutes, maxMinutes),
            label: day.label.includes(suffix.trim()) ? day.label : `${day.label}${suffix}`,
          }
        : day,
    ),
    rationale: plan.rationale,
  };
}

/** Apply coach diet patch payload onto a weekly diet plan. */
export function applyDietPlanPatch(plan: WeeklyDietPlan, payload: Record<string, unknown>): WeeklyDietPlan {
  const weekdayIndex = typeof payload.weekday === 'number' ? payload.weekday : null;
  const mealType = typeof payload.mealType === 'string' ? (payload.mealType as MealType) : null;
  const recipeId = typeof payload.recipeId === 'string' ? payload.recipeId : null;
  const servings = typeof payload.servings === 'number' ? payload.servings : undefined;
  if (weekdayIndex == null || !mealType || !recipeId) {
    throw new Error('Diet patch needs weekday, mealType, and recipeId.');
  }
  return applyDietSlotPatch(plan, { weekday: weekdayIndex, mealType, recipeId, servings });
}

/** When two training days trade places, the meals planned around them go along. */
export function dietAfterSessionMove(plan: WeeklyDietPlan, from: number, to: number): WeeklyDietPlan {
  const first = dietDayForWeekday(plan, from);
  const second = dietDayForWeekday(plan, to);
  if (!first || !second || first.kind === second.kind) return plan;
  return {
    ...plan,
    days: plan.days.map((day) => (day.weekday === from ? { ...second, weekday: from } : day.weekday === to ? { ...first, weekday: to } : day)),
  };
}

export type CoachTargets = { ok: true; kcal: number | null; proteinG: number } | { ok: false; reason: string };

/**
 * The targets an approved change would save. Numbers the person didn't name come from the app's own
 * estimate, and a named number never goes under the floor that estimate uses.
 */
export function targetsAfterCoachMove(
  move: Extract<CoachMove, { type: 'set-targets' }>,
  body: EnergyInput | null,
  current: { kcal: number | null; proteinG: number | null },
  hideCalories: boolean,
): CoachTargets {
  const estimate = body ? estimateAdultEnergy(body) : null;
  if (estimate?.status === 'unavailable') return { ok: false, reason: estimate.reason };
  const floor = estimate ? Math.max(1200, roundTo(estimate.bmr * 1.2, 0)) : 1200;
  if (!estimate && (move.kcal === null || move.proteinG === null)) {
    return { ok: false, reason: 'Add your age, height, sex and weight first, so there’s something to work it out from.' };
  }
  const kcal = hideCalories ? null : (move.kcal ?? (estimate?.suggestedKcal != null ? Math.min(4500, Math.max(floor, estimate.suggestedKcal)) : current.kcal));
  const proteinG = move.proteinG ?? Math.min(300, estimate?.proteinG ?? current.proteinG ?? 0);
  if (kcal !== null && kcal < floor) return { ok: false, reason: `That’s under ${floor} kcal, the lowest FLEX will set for you.` };
  const check = validateNutritionGoal({ kcal, proteinG });
  return check.ok ? { ok: true, kcal, proteinG } : { ok: false, reason: check.reason };
}

/** Every exercise id, for the model's schema. */
export const COACH_EXERCISE_IDS: readonly string[] = EXERCISES.map((exercise) => exercise.id);
