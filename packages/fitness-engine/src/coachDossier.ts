import { exerciseById, EXERCISES } from './catalog';
import { COACH_WEEKDAYS } from './coachActions';
import { dietDayForWeekday, recipeById, type WeeklyDietPlan } from './dietPlan';
import { addDays, buildGoalPath, dayNumber, type GoalHabits, type GoalPath } from './goalPath';
import { weekdayOf } from './units';

export { weekdayOf };
import { scaleRecipe } from './nutrition';
import { epley1Rm, suggestLoadChange, type Goal, type PlanDay, type WeeklyPlan } from './training';
import {
  displayDistance,
  displayGlucose,
  displayLength,
  displayVolume,
  displayWeight,
  glucoseUnitLabel,
  paceSecForUnit,
  roundTo,
  type UnitPrefs,
} from './units';

/** Everything the phone knows that a coach would want to know, straight from the local logs. */
export type CoachFacts = {
  today: string;
  units: UnitPrefs;
  person: {
    name: string | null;
    sex: 'female' | 'male' | null;
    ageYears: number | null;
    heightCm: number | null;
    weightKg: number | null;
    targetWeightKg: number | null;
    timelineWeeks: number | null;
    goal: Goal | null;
    goalLabel: string | null;
    experience: string | null;
    daysPerWeek: number | null;
    sessionMinutes: number | null;
    equipment: string[];
    limitationTags: string[];
    conditionHints: string[];
    medications: string[];
    allergens: string[];
    dietPattern: string;
    hideCalories: boolean;
    /** What they wrote to the coach while signing up. */
    note: string | null;
  };
  /** Local date of the first plan they accepted. */
  startedOn: string | null;
  plan: WeeklyPlan | null;
  diet: WeeklyDietPlan | null;
  targets: { kcal: number | null; proteinG: number | null };
  /** What the app would suggest from today's weight. */
  estimate: { kcal: number | null; proteinG: number | null } | null;
  activeSessionLabel: string | null;
  /** Finished workouts, newest first. */
  sessions: {
    localDate: string;
    label: string;
    exercises: { exerciseId: string; sets: { kg: number; reps: number }[] }[];
  }[];
  meals: {
    localDate: string;
    mealType: string;
    name: string;
    grams: number;
    kcal: number;
    proteinG: number;
    plannedRecipeId?: string | null;
  }[];
  /** Planned meals already in the diary today, as the app counts them. */
  plannedMealsDone: number;
  water: { todayMl: number; averageMl: number | null };
  runs: { localDate: string; title: string; meters: number; ms: number }[];
  checkIns: { localDate: string; energy: number; soreness: number; stress: number; note: string }[];
  sleeps: { localDate: string; hours: number; quality: number }[];
  /** Last night, from whichever source the app shows. */
  sleepLabel: string | null;
  bp: { localDate: string; systolic: number; diastolic: number } | null;
  glucose: { localDate: string; mgDl: number; context: string } | null;
  medsCheckedToday: boolean;
  /** Numbers the phone has but never sends: steps and the like. */
  keptOnPhone: string[];
  weights: { localDate: string; weightKg: number }[];
  measurements: { localDate: string; waistCm: number | null; chestCm: number | null; hipsCm: number | null }[];
  streak: { current: number; longest: number } | null;
  challenges: string[];
  journey: { id: string; title: string; week: number; durationWeeks: number; phase: string | null; focus: string | null } | null;
  snaps: { localDate: string; title: string; verdict: string; logged: boolean }[];
  memories: { key: string; value: string; kind: string; savedOn: string }[];
  reminders: string[];
  /** Cards the coach put up lately, newest first. */
  cards: { localDate: string; title: string; tapped: boolean }[];
  /** Where facts in the coach's own recent messages came from. */
  sources: { said: string; from: string[] }[];
  /** Changes the coach made or offered on its own, newest first, so it can explain any of them. */
  coachChanges?: { localDate: string; reason: string; status: 'applied' | 'suggested' | 'undone' | 'declined' }[];
  /** Values from blood test reports they sent, in plain words. */
  labs?: string[];
  /** Supplements the rules allow for them right now, and whether the health questions are still unanswered. */
  supplements?: { allowed: string[]; askFirst: boolean };
};

export type CoachDossierSection = { title: string; lines: string[] };
export type CoachDossier = { sections: CoachDossierSection[]; path: GoalPath };

/** The server refuses anything larger. */
export const COACH_DOSSIER_LIMITS = { sections: 16, lines: 40, line: 420 } as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];


function shortDate(iso: string): string {
  const [, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]}`;
}

/** "today", "yesterday", "Thu 17 Dec (3 days ago)" */
export function whenLabel(iso: string, today: string): string {
  const ago = dayNumber(today) - dayNumber(iso);
  if (ago === 0) return 'today';
  if (ago === 1) return 'yesterday';
  const name = `${COACH_WEEKDAYS[weekdayOf(iso)]!.slice(0, 3)} ${shortDate(iso)}`;
  return ago > 0 && ago < 60 ? `${name} (${ago} days ago)` : name;
}

function joined(parts: (string | null | undefined | false)[], separator = ', '): string {
  return parts.filter(Boolean).join(separator);
}

function average(values: number[], places = 0): number | null {
  return values.length ? roundTo(values.reduce((sum, value) => sum + value, 0) / values.length, places) : null;
}

/** What the goal-path habits are counted from. CoachFacts fits it, and so does what Home loads. */
export type GoalHabitsInput = {
  today: string;
  startedOn: string | null;
  plan: { days: { kind: string; weekday: number }[] } | null;
  /** Finished workouts. */
  sessions: { localDate: string }[];
  meals: { localDate: string; mealType: string; kcal: number; proteinG: number }[];
  sleeps: { localDate: string; hours: number }[];
  targets: { kcal: number | null; proteinG: number | null };
  hideCalories: boolean;
};

type HabitMeal = GoalHabitsInput['meals'][number];

/** Full days before today that count, back to the day they started, at most two weeks. */
function countedDays(facts: Pick<GoalHabitsInput, 'today' | 'startedOn'>): string[] {
  const days: string[] = [];
  for (let back = 1; back <= 14; back += 1) {
    const date = addDays(facts.today, -back);
    if (facts.startedOn && date < facts.startedOn) break;
    days.push(date);
  }
  return days;
}

type FoodDay<Meal extends HabitMeal> = { date: string; kcal: number; proteinG: number; meals: Meal[]; /** Enough logged to judge the day by. */ full: boolean };

function foodDays<Meal extends HabitMeal>(allMeals: Meal[], dates: string[]): FoodDay<Meal>[] {
  return dates
    .map((date) => {
      const meals = allMeals.filter((meal) => meal.localDate === date);
      return {
        date,
        meals,
        kcal: meals.reduce((sum, meal) => sum + meal.kcal, 0),
        proteinG: meals.reduce((sum, meal) => sum + meal.proteinG, 0),
        full: new Set(meals.map((meal) => meal.mealType).filter((type) => type !== 'Snack')).size >= 2,
      };
    })
    .filter((day) => day.meals.length);
}

/** The habits the goal path weighs, over the last two weeks. The coach and Home both count them this way. */
export function goalHabits(input: GoalHabitsInput): GoalHabits {
  const days = new Set(countedDays(input));
  const trainingDays = new Set((input.plan?.days ?? []).filter((day) => day.kind === 'training').map((day) => day.weekday));
  const doneToday = input.sessions.some((session) => session.localDate === input.today);
  const planned = [...days].filter((date) => trainingDays.has(weekdayOf(date))).length;
  // Today only counts once it's done, so nobody is behind at breakfast.
  const done = input.sessions.filter((session) => days.has(session.localDate)).length + (doneToday ? 1 : 0);
  const food = foodDays(input.meals, [...days]);
  const full = food.filter((day) => day.full);
  const nights = input.sleeps.filter((night) => days.has(night.localDate) || night.localDate === input.today);
  const sessionsPlanned = planned + (doneToday ? 1 : 0);
  return {
    days: days.size,
    sessionsDone: Math.min(done, sessionsPlanned),
    sessionsPlanned,
    foodDays: food.length,
    fullFoodDays: full.length,
    avgKcal: average(full.map((day) => day.kcal)),
    avgProteinG: average(full.map((day) => day.proteinG)),
    targetKcal: input.hideCalories ? null : input.targets.kcal,
    targetProteinG: input.targets.proteinG,
    sleepNights: nights.length,
    avgSleepHours: average(nights.map((night) => night.hours), 1),
  };
}

function habitsFrom(facts: CoachFacts): GoalHabits {
  return goalHabits({ ...facts, hideCalories: facts.person.hideCalories });
}

type Words = { weight: (kg: number) => string; length: (cm: number) => string };

function wordsFor(units: UnitPrefs): Words {
  return {
    weight: (kg) => `${displayWeight(kg, units.weightUnit)} ${units.weightUnit}`,
    length: (cm) => `${displayLength(cm, units.lengthUnit)} ${units.lengthUnit}`,
  };
}

function personLines(facts: CoachFacts, say: Words): string[] {
  const { person, units } = facts;
  return [
    joined([
      person.name ? `Name: ${person.name}` : 'They haven’t given a name',
      person.sex === 'female' ? 'woman' : person.sex === 'male' ? 'man' : null,
      person.ageYears ? `${person.ageYears} years old` : null,
      person.heightCm ? `${say.length(person.heightCm)} tall` : null,
    ]),
    joined([
      person.goalLabel ? `Goal they picked: ${person.goalLabel}` : null,
      person.experience ? `experience: ${person.experience}` : null,
      person.daysPerWeek ? `wants ${person.daysPerWeek} days a week` : null,
      person.sessionMinutes ? `${person.sessionMinutes} min a session` : null,
    ]),
    person.equipment.length ? `Has: ${person.equipment.join(', ')}` : '',
    person.limitationTags.length ? `Asked to protect their ${person.limitationTags.join(', ')}` : 'No body areas flagged to protect',
    person.allergens.length ? `Never suggest food with: ${person.allergens.join(', ')}` : 'No allergies noted',
    person.dietPattern ? `Eating pattern: ${person.dietPattern}` : '',
    ...person.conditionHints.map((hint) => `Health: ${hint}`),
    person.medications.length ? `Takes: ${person.medications.join(', ')}. Their doctor’s business, not yours to change` : '',
    person.hideCalories ? 'They chose to hide calorie numbers. Never mention calories or kcal to them' : '',
    units.weightUnit === 'lb' || units.lengthUnit === 'in' || units.distanceUnit === 'mi'
      ? `Talk in ${units.weightUnit}, ${units.lengthUnit === 'in' ? 'inches' : 'cm'} and ${units.distanceUnit === 'mi' ? 'miles' : 'km'}`
      : '',
    person.note ? `In their own words at sign-up: “${person.note}”` : '',
  ];
}

const STATUS_WORDS: Record<GoalPath['status'], string> = {
  'no-target': 'No target weight set, so progress shows in training, habits and how they feel',
  reached: 'They’ve reached their target weight. Now it’s about holding it',
  'no-trend': 'Not enough weigh-ins yet to see a direction',
  'on-pace': 'On pace',
  ahead: 'Ahead of pace',
  behind: 'Moving the right way, but slower than their date needs',
  stalled: 'Stalled: weight has been flat for about four weeks',
  'wrong-way': 'Going the wrong way',
};

function pathLines(facts: CoachFacts, path: GoalPath, say: Words): string[] {
  const lines: string[] = [];
  // Two decimals for kg, so a 0.75 limit doesn't read as 0.8.
  const pace = (kg: number) =>
    facts.units.weightUnit === 'kg' ? `${roundTo(Math.abs(kg), 2)} kg a week` : `${say.weight(Math.abs(kg))} a week`;
  if (path.direction && path.currentKg && path.targetKg && path.startKg) {
    lines.push(`${path.direction === 'lose' ? 'Losing' : 'Gaining'} weight: started at ${say.weight(path.startKg)}, now ${say.weight(path.currentKg)}, aiming for ${say.weight(path.targetKg)} (${say.weight(path.remainingKg ?? 0)} to go)`);
  } else if (path.currentKg) {
    lines.push(`Weight now: ${say.weight(path.currentKg)}${path.targetKg ? `, target ${say.weight(path.targetKg)}` : ''}`);
  }
  if (path.startedOn) {
    lines.push(
      joined([
        `Started ${shortDate(path.startedOn)}${path.weeksIn ? `, ${path.weeksIn} weeks in` : ''}`,
        facts.person.timelineWeeks
          ? path.weeksLeft === 0
            ? `their ${facts.person.timelineWeeks}-week timeline is over`
            : `${path.weeksLeft} of ${facts.person.timelineWeeks} weeks left`
          : 'no end date, it’s ongoing',
      ]),
    );
  }
  lines.push(STATUS_WORDS[path.status]);
  if (path.trendKgPerWeek !== null) {
    const flat = Math.abs(path.trendKgPerWeek) < 0.1;
    lines.push(`Trend over four weeks: ${flat ? 'flat' : `${path.trendKgPerWeek < 0 ? 'down' : 'up'} ${pace(path.trendKgPerWeek)}`}, from ${path.weighIns} weigh-ins`);
  }
  if (path.lastWeighInDaysAgo !== null && path.lastWeighInDaysAgo > 7) lines.push(`Last weigh-in was ${path.lastWeighInDaysAgo} days ago`);
  if (path.direction && path.status !== 'reached') {
    if (path.neededKgPerWeek && path.safeKgPerWeek) {
      lines.push(
        path.neededKgPerWeek > path.safeKgPerWeek
          ? `Making their date would take ${pace(path.neededKgPerWeek)}, faster than is safe. The most FLEX plans for is ${pace(path.safeKgPerWeek)}, which lands around ${shortDate(path.etaAtSafePace!)}. Be straight about this`
          : `Making their date takes ${pace(path.neededKgPerWeek)}. The most FLEX plans for is ${pace(path.safeKgPerWeek)}`,
      );
    }
    if (path.etaAtTrend) lines.push(`At the current trend they get there around ${shortDate(path.etaAtTrend)} ${path.etaAtTrend.slice(0, 4)}`);
    if (path.checkpointKg) lines.push(`A fair checkpoint four weeks from now: ${say.weight(path.checkpointKg)}`);
  }
  if (path.losingTooFast) lines.push('They’re losing faster than is healthy. Ask how they’re eating before anything else');
  if (path.levers.length) {
    lines.push(`What’s holding them back, biggest first: ${path.levers.map((lever, index) => `${index + 1}) ${lever.fact}`).join('; ')}`);
  } else if (countedDays(facts).length >= 7) {
    lines.push('Nothing obvious is holding them back. Training, food and sleep all look steady');
  }
  const numbers = (from: { kcal: number | null; proteinG: number | null }) =>
    joined([!facts.person.hideCalories && from.kcal ? `${from.kcal} kcal` : null, from.proteinG ? `${from.proteinG} g protein` : null]);
  const targets = numbers(facts.targets);
  const fresh = facts.estimate ? numbers(facts.estimate) : '';
  lines.push(targets ? `Daily targets: ${targets}` : 'No daily targets set');
  if (fresh && fresh !== targets) lines.push(`From today’s weight FLEX would set: ${fresh}`);
  return lines;
}

function dayPlan(day: PlanDay): string {
  if (day.kind === 'rest') return 'Rest';
  return `${day.label}, ${day.minutes} min: ${day.exerciseIds.map((id) => exerciseById(id)?.name ?? id).join(', ')}`;
}

function weekLines(facts: CoachFacts): string[] {
  if (!facts.plan) return [];
  const todayIndex = weekdayOf(facts.today);
  const monday = addDays(facts.today, -todayIndex);
  const done = facts.sessions.filter((session) => session.localDate >= monday && session.localDate <= facts.today);
  const training = facts.plan.days.filter((day) => day.kind === 'training');
  const due = training.filter((day) => day.weekday < todayIndex && addDays(monday, day.weekday) >= (facts.startedOn ?? monday));
  const behind = due.length - done.filter((session) => session.localDate < facts.today).length;
  return [
    `This week so far: ${done.length} of ${training.length} sessions done${behind > 0 ? `, ${behind} behind schedule` : due.length ? ', on schedule' : ''}`,
    ...facts.plan.days.map((day) => `${COACH_WEEKDAYS[day.weekday]}: ${dayPlan(day)}`),
  ];
}

function plannedMeals(facts: CoachFacts, date: string): string {
  const day = facts.diet ? dietDayForWeekday(facts.diet, weekdayOf(date)) : null;
  if (!day) return '';
  return day.slots
    .map((slot) => {
      const recipe = recipeById(slot.recipeId);
      if (!recipe) return '';
      const { kcal, proteinG } = scaleRecipe(recipe, slot.servings).nutrients;
      return `${slot.mealType}: ${recipe.name} (${facts.person.hideCalories ? '' : `${kcal} kcal, `}${Math.round(proteinG)} g protein)`;
    })
    .filter(Boolean)
    .join('; ');
}

function todayLines(facts: CoachFacts, say: Words): string[] {
  const hide = facts.person.hideCalories;
  const planned = facts.plan?.days.find((day) => day.weekday === weekdayOf(facts.today)) ?? null;
  const tomorrow = facts.plan?.days.find((day) => day.weekday === weekdayOf(addDays(facts.today, 1))) ?? null;
  const done = facts.sessions.filter((session) => session.localDate === facts.today);
  const meals = facts.meals.filter((meal) => meal.localDate === facts.today);
  const total = meals.reduce((sum, meal) => ({ kcal: sum.kcal + meal.kcal, proteinG: sum.proteinG + meal.proteinG }), { kcal: 0, proteinG: 0 });
  const slots = facts.diet ? (dietDayForWeekday(facts.diet, weekdayOf(facts.today))?.slots.length ?? 0) : 0;
  const water = (ml: number) => {
    const shown = displayVolume(ml, facts.units.volumeUnit);
    return `${shown.value} ${shown.unit}`;
  };
  const eaten = joined(
    meals.map((meal) => `${meal.mealType}: ${meal.name} ${Math.round(meal.grams)} g`).slice(0, 14),
    '; ',
  );
  const check = facts.checkIns.find((entry) => entry.localDate === facts.today);
  const toward = (value: number, target: number | null, unit: string) => `${Math.round(value)}${target ? ` of ${target}` : ''} ${unit}`;
  return [
    facts.activeSessionLabel
      ? `In the middle of a workout right now: ${facts.activeSessionLabel}`
      : done.length
        ? `Trained today: ${done.map((session) => session.label).join(', ')}`
        : planned
          ? `Plan for today: ${dayPlan(planned)}${planned.kind === 'training' ? ' (not started yet)' : ''}`
          : 'No training plan accepted yet',
    tomorrow ? `Tomorrow: ${dayPlan(tomorrow)}` : '',
    meals.length ? `Eaten so far: ${eaten}` : 'No food logged yet today',
    meals.length || facts.targets.proteinG
      ? `Running total: ${joined([hide ? null : toward(total.kcal, facts.targets.kcal, 'kcal'), toward(total.proteinG, facts.targets.proteinG, 'g protein')])}`
      : '',
    facts.diet ? `Planned meals today (${facts.plannedMealsDone} of ${slots} logged): ${plannedMeals(facts, facts.today)}` : 'No diet plan accepted yet',
    facts.diet ? `Planned meals tomorrow: ${plannedMeals(facts, addDays(facts.today, 1))}` : '',
    `Water today: ${water(facts.water.todayMl)}${facts.water.averageMl ? `, usually ${water(facts.water.averageMl)}` : ''}`,
    check ? `Checked in today: energy ${check.energy}/5, soreness ${check.soreness}/5, stress ${check.stress}/5${check.note ? `, “${check.note}”` : ''}` : '',
    facts.person.medications.length ? (facts.medsCheckedToday ? 'Ticked off their meds today' : 'Hasn’t ticked off their meds today') : '',
    ...facts.weights.filter((row) => row.localDate === facts.today).slice(-1).map((row) => `Weighed in today: ${say.weight(row.weightKg)}`),
  ];
}

function setWords(sets: { kg: number; reps: number }[], seconds: boolean, say: Words): string {
  if (!sets.length) return 'no sets finished';
  const load = sets.every((set) => set.kg === sets[0]!.kg);
  const reps = (set: { reps: number }) => `${set.reps}${seconds ? ' s' : ''}`;
  if (load) return `${sets.map(reps).join(', ')}${sets[0]!.kg > 0 ? ` at ${say.weight(sets[0]!.kg)}` : ''}`;
  return sets.map((set) => `${reps(set)} at ${set.kg > 0 ? say.weight(set.kg) : 'bodyweight'}`).join(', ');
}

type LiftEntry = { localDate: string; sets: { kg: number; reps: number }[] };

/** Newest first, one entry per session that had finished sets. */
function liftHistory(facts: CoachFacts): Map<string, LiftEntry[]> {
  const history = new Map<string, LiftEntry[]>();
  for (const session of facts.sessions) {
    for (const exercise of session.exercises) {
      if (!exercise.sets.length) continue;
      const entries = history.get(exercise.exerciseId) ?? [];
      entries.push({ localDate: session.localDate, sets: exercise.sets });
      history.set(exercise.exerciseId, entries);
    }
  }
  return history;
}

function bestMax(sets: { kg: number; reps: number }[]): number | null {
  const maxes = sets.map((set) => epley1Rm(set.kg, set.reps).estimateKg).filter((kg): kg is number => kg !== null);
  return maxes.length ? Math.max(...maxes) : null;
}

function liftLine(id: string, entries: LiftEntry[], today: string, say: Words): string {
  const exercise = exerciseById(id);
  const last = entries[0]!;
  const seconds = exercise?.measure === 'seconds';
  const all = entries.flatMap((entry) => entry.sets);
  const heaviest = all.reduce((best, set) => (set.kg > best.kg || (set.kg === best.kg && set.reps > best.reps) ? set : best), all[0]!);
  const before = entries.length > 1 ? bestMax(entries.at(-1)!.sets) : null;
  const now = bestMax(last.sets);
  const gained = before !== null && now !== null ? roundTo(now - before, 1) : null;
  const parts = [
    `${exercise?.name ?? id}: last did ${setWords(last.sets, seconds, say)} (${whenLabel(last.localDate, today)})`,
    heaviest.kg > 0 ? `best ${say.weight(heaviest.kg)} × ${heaviest.reps}` : `best ${heaviest.reps}${seconds ? ' s' : ' reps'}`,
    gained ? `estimated max ${gained > 0 ? 'up' : 'down'} ${say.weight(Math.abs(gained))} since ${shortDate(entries.at(-1)!.localDate)}` : null,
  ];
  if (exercise && !seconds) {
    const step = suggestLoadChange({
      prescribedRepRange: [exercise.repLow, exercise.repHigh],
      workingSets: last.sets.map((set) => ({ reps: set.reps, rir: null })),
      painReported: false,
    });
    const load = last.sets[0]!.kg;
    parts.push(
      step.action === 'increase'
        ? load > 0
          ? `next time: ${say.weight(load + step.incrementKg)} (hit the top of ${exercise.repLow}–${exercise.repHigh} on every set)`
          : 'next time: more reps or a harder version'
        : step.action === 'reduce' && load > 0
          ? `next time: drop to ${say.weight(Math.max(0, load + step.incrementKg))} (a set fell under ${exercise.repLow} reps)`
          : `next time: same load until every set reaches ${exercise.repHigh}`,
    );
  }
  return joined(parts, '; ');
}

/** Exercises the message is about: "squats" finds every squat they've done, "goblet squat" only that one. */
export function exercisesNamed(message: string): string[] {
  const said = ` ${message.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const has = (phrase: string) => said.includes(` ${phrase} `) || said.includes(` ${phrase}s `) || said.includes(` ${phrase}es `);
  const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const full = EXERCISES.filter((exercise) => has(plain(exercise.name)) || has(plain(exercise.id)));
  if (full.length) return full.map((exercise) => exercise.id);
  const words: [RegExp, string][] = [
    [/ (squat|squats|squatting) /, 'squat'],
    [/ (bench|benching|bench press) /, 'bench'],
    [/ (deadlift|deadlifts|rdl|rdls) /, 'rdl'],
    [/ (row|rows) /, 'row'],
    [/ (push ?ups?|press ?ups?) /, 'push-up'],
    [/ (shoulder press|overhead press|ohp) /, 'shoulder-press'],
    [/ (lunge|lunges) /, 'lunge'],
    [/ (curl|curls) /, 'curl'],
    [/ (planks?) /, 'plank'],
    [/ (hip thrusts?|glute bridges?) /, 'hip-thrust'],
    [/ (pull ?downs?|lat pull) /, 'pulldown'],
  ];
  const found = words.filter(([pattern]) => pattern.test(said)).map(([, part]) => part);
  return EXERCISES.filter((exercise) => found.some((part) => exercise.id.includes(part))).map((exercise) => exercise.id);
}

function trainingLines(facts: CoachFacts, say: Words, message: string): string[] {
  const history = liftHistory(facts);
  const lines = facts.sessions.slice(0, 5).map((session) => {
    const work = session.exercises
      .filter((exercise) => exercise.sets.length)
      .map((exercise) => `${exerciseById(exercise.exerciseId)?.name ?? exercise.exerciseId} ${setWords(exercise.sets, exerciseById(exercise.exerciseId)?.measure === 'seconds', say)}`);
    return `${whenLabel(session.localDate, facts.today)}, ${session.label}: ${work.join('; ') || 'finished without logging sets'}`;
  });
  const asked = exercisesNamed(message).filter((id) => history.has(id));
  for (const id of asked.slice(0, 4)) {
    const entries = history.get(id)!.slice(0, 6);
    lines.push(`All recent ${exerciseById(id)?.name ?? id}: ${entries.map((entry) => `${shortDate(entry.localDate)} ${setWords(entry.sets, exerciseById(id)?.measure === 'seconds', say)}`).join(' | ')}`);
  }
  const recent = [...history].sort((a, b) => b[1][0]!.localDate.localeCompare(a[1][0]!.localDate)).slice(0, 12);
  lines.push(...recent.map(([id, entries]) => liftLine(id, entries, facts.today, say)));
  return lines.length ? lines : ['No finished workouts yet'];
}

function foodLines(facts: CoachFacts): string[] {
  const hide = facts.person.hideCalories;
  const days = countedDays(facts).slice(0, 7);
  if (!days.length) return [];
  const logged = foodDays(facts.meals, days);
  const full = logged.filter((day) => day.full);
  const lines = [`Logged food on ${logged.length} of the last ${days.length} days before today`];
  if (full.length >= 2) {
    lines.push(`Average over the ${full.length} fully logged days: ${joined([hide ? null : `${average(full.map((day) => day.kcal))} kcal`, `${average(full.map((day) => day.proteinG))} g protein`])}`);
  } else if (logged.length) {
    lines.push('Too few days logged in full to know how they really eat. Don’t read low totals as under-eating');
  }
  if (logged.length) {
    lines.push(
      `Day by day: ${logged
        .map((day) => `${COACH_WEEKDAYS[weekdayOf(day.date)]!.slice(0, 3)} ${joined([hide ? null : `${Math.round(day.kcal)} kcal`, `${Math.round(day.proteinG)} g protein`])}${day.full ? '' : ' (only partly logged)'}`)
        .join('; ')}`,
    );
  }
  const yesterday = logged.find((day) => day.date === addDays(facts.today, -1));
  if (yesterday) lines.push(`Yesterday they ate: ${yesterday.meals.map((meal) => `${meal.name} ${Math.round(meal.grams)} g`).slice(0, 14).join(', ')}`);
  const counts = new Map<string, number>();
  for (const meal of facts.meals) counts.set(meal.name, (counts.get(meal.name) ?? 0) + 1);
  const usual = [...counts].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (usual.length) lines.push(`Eats often: ${usual.map(([name]) => name).join(', ')}`);
  return lines;
}

function runLines(facts: CoachFacts): string[] {
  const unit = facts.units.distanceUnit;
  return facts.runs.slice(0, 6).map((run) => {
    const pace = run.meters > 0 ? Math.round(paceSecForUnit(run.ms / 1000 / (run.meters / 1000), unit)) : 0;
    return `${whenLabel(run.localDate, facts.today)}: ${run.title}, ${displayDistance(run.meters, unit)} ${unit} in ${Math.round(run.ms / 60_000)} min${pace ? ` (${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, '0')} per ${unit})` : ''}`;
  });
}

function recoveryLines(facts: CoachFacts): string[] {
  const { glucoseUnit } = facts.units;
  const nights = facts.sleeps.slice(0, 7);
  return [
    facts.sleepLabel ? `Last sleep on record: ${facts.sleepLabel}` : 'No sleep logged',
    nights.length > 1 ? `Logged nights: ${nights.map((night) => `${COACH_WEEKDAYS[weekdayOf(night.localDate)]!.slice(0, 3)} ${night.hours} h`).join(', ')}` : '',
    ...facts.checkIns
      .filter((entry) => entry.localDate !== facts.today)
      .slice(0, 4)
      .map((entry) => `Check-in ${whenLabel(entry.localDate, facts.today)}: energy ${entry.energy}/5, soreness ${entry.soreness}/5, stress ${entry.stress}/5${entry.note ? `, “${entry.note}”` : ''}`),
    facts.bp ? `Last blood pressure: ${facts.bp.systolic}/${facts.bp.diastolic} (${whenLabel(facts.bp.localDate, facts.today)})` : '',
    facts.glucose ? `Last glucose: ${displayGlucose(facts.glucose.mgDl, glucoseUnit)} ${glucoseUnitLabel(glucoseUnit)}, ${facts.glucose.context.replace(/_/g, ' ')} (${whenLabel(facts.glucose.localDate, facts.today)})` : '',
    facts.keptOnPhone.length
      ? `${facts.keptOnPhone.join(' and ')} from their phone or watch show in the app but never reach you. Don’t say they aren’t tracking these; ask if you need the number`
      : '',
  ];
}

function bodyLines(facts: CoachFacts, say: Words): string[] {
  const byDay = new Map(facts.weights.map((row) => [row.localDate, row.weightKg]));
  const weighIns = [...byDay].slice(-8).reverse();
  const tape = facts.measurements.slice(0, 3).map((row) =>
    `${whenLabel(row.localDate, facts.today)}: ${joined([row.waistCm ? `waist ${say.length(row.waistCm)}` : null, row.chestCm ? `chest ${say.length(row.chestCm)}` : null, row.hipsCm ? `hips ${say.length(row.hipsCm)}` : null])}`,
  );
  return [
    weighIns.length ? `Weigh-ins: ${weighIns.map(([date, kg]) => `${shortDate(date)} ${say.weight(kg)}`).join(', ')}` : '',
    ...tape.map((line) => `Measured ${line}`),
  ];
}

function momentumLines(facts: CoachFacts): string[] {
  return [
    facts.streak?.current ? `Streak: ${facts.streak.current} days${facts.streak.longest > facts.streak.current ? `, best ever ${facts.streak.longest}` : ', their best yet'}` : '',
    facts.journey
      ? `On the “${facts.journey.title}” program, week ${facts.journey.week} of ${facts.journey.durationWeeks}${facts.journey.phase ? `, ${facts.journey.phase} phase` : ''}${facts.journey.focus ? `: ${facts.journey.focus}` : ''}`
      : '',
    ...facts.challenges.map((line) => `Challenge: ${line}`),
    facts.snaps.length
      ? `Recent food photos: ${facts.snaps.slice(0, 5).map((snap) => `${snap.title} (${whenLabel(snap.localDate, facts.today)}, rated ${snap.verdict}${snap.logged ? '' : ', not logged'})`).join('; ')}`
      : '',
  ];
}

function memoryLines(facts: CoachFacts, wanted: (kind: string) => boolean): string[] {
  return facts.memories
    .filter((memory) => wanted(memory.kind))
    .slice(0, 36)
    .map((memory) => `[${memory.key}] ${memory.value} (saved ${whenLabel(memory.savedOn, facts.today)})`);
}

const PROMISE_KINDS = new Set(['commitment', 'follow_up']);

/** Turns the local logs into the notes a coach would keep on one person. `message` pulls in extra lift history. */
const CHANGE_STATUS = {
  applied: 'made; they can undo it from the chat',
  suggested: 'offered, waiting for them',
  undone: 'they undid it, so don’t make it again',
  declined: 'they said no, so don’t offer it again',
} as const;

export function buildCoachDossier(facts: CoachFacts, message = ''): CoachDossier {
  const say = wordsFor(facts.units);
  const path = buildGoalPath({
    goal: facts.person.goal,
    today: facts.today,
    profileWeightKg: facts.person.weightKg,
    targetWeightKg: facts.person.targetWeightKg,
    timelineWeeks: facts.person.timelineWeeks,
    startedOn: facts.startedOn,
    weights: facts.weights,
    habits: habitsFrom(facts),
  });
  const sections: CoachDossierSection[] = [
    { title: 'Who they are', lines: personLines(facts, say) },
    { title: 'Where they are on the way to their goal', lines: pathLines(facts, path, say) },
    { title: 'Today', lines: todayLines(facts, say) },
    { title: 'Training week', lines: weekLines(facts) },
    { title: 'Recent workouts and lifts', lines: trainingLines(facts, say, message) },
    { title: 'Food lately', lines: foodLines(facts) },
    { title: 'Runs', lines: runLines(facts) },
    { title: 'Sleep and recovery', lines: recoveryLines(facts) },
    { title: 'Body', lines: bodyLines(facts, say) },
    { title: 'Momentum', lines: momentumLines(facts) },
    { title: 'What you remember about them', lines: memoryLines(facts, (kind) => !PROMISE_KINDS.has(kind)) },
    { title: 'Promises and things to follow up', lines: memoryLines(facts, (kind) => PROMISE_KINDS.has(kind)) },
    { title: 'Reminders already set', lines: facts.reminders },
    {
      title: 'Cards you put up lately',
      lines: facts.cards.slice(0, 8).map((card) => `“${card.title}” (${whenLabel(card.localDate, facts.today)}): ${card.tapped ? 'they tapped it' : 'not tapped, so nothing was done'}`),
    },
    {
      title: 'Changes you made to their plans on your own',
      lines: (facts.coachChanges ?? []).slice(0, 10).map((change) => `${whenLabel(change.localDate, facts.today)}: ${change.reason} (${CHANGE_STATUS[change.status]})`),
    },
    { title: 'Blood test results they sent', lines: facts.labs ?? [] },
    { title: 'Supplements', lines: supplementLines(facts.supplements) },
    { title: 'Where facts in your own recent messages came from', lines: facts.sources.map((source) => `“${source.said}”: ${source.from.join(', ')}`) },
  ];
  return {
    path,
    sections: sections
      .map((section) => ({
        title: section.title,
        lines: section.lines.filter(Boolean).map((line) => (line.length > COACH_DOSSIER_LIMITS.line ? `${line.slice(0, COACH_DOSSIER_LIMITS.line - 1)}…` : line)).slice(0, COACH_DOSSIER_LIMITS.lines),
      }))
      .filter((section) => section.lines.length),
  };
}

function supplementLines(supplements: CoachFacts['supplements']): string[] {
  if (!supplements) return [];
  const rule = 'Never suggest any other supplement, herb or remedy, and never a prescription medicine or a dose of one. Low iron is always for their doctor.';
  if (supplements.askFirst) {
    return [
      'They haven’t answered the health questions yet, so don’t suggest any supplement. If they ask, offer open-screen report, where they answer them.',
      rule,
    ];
  }
  if (!supplements.allowed.length) return ['Nothing in their reports or habits points to a supplement right now. Food first.', rule];
  return [
    `You may offer only these, each as a suggest-supplement card: ${supplements.allowed.join(', ')}. Say why it fits them and that a pharmacist or doctor should check it first.`,
    rule,
  ];
}
