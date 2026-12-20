import { addDays, easyRunKmCap, weekdayOf, type BodyCare, type WeeklyPlan } from '@flex/fitness-engine';
import { runTypeById } from '@/src/run/workouts/catalog';
import { isBeginner, isGentle, recommendRun, type Runner } from '@/src/run/workouts/recommend';
import type { RunTypeId } from '@/src/run/workouts/types';
import { createId } from './auth';
import { bodyCareOf } from './bodyCare';
import { addDecision, setCoachSetting } from './coachCare';
import { todayISO } from './dates';
import type { Db, Profile } from './db';
import { listPlannedRuns, setPlannedRun } from './planChanges';

/*
 * The starting package the coach builds at signup, on top of the training week and meals:
 * a week of guided runs in the calendar, what the plan is fitted to, and one line of "why" for each part.
 */

export type PlannedCoachRun = { date: string; runType: RunTypeId; km: number };

/** Usual distance for each run, before the body check's cap. */
const RUN_KM: Partial<Record<RunTypeId, number>> = {
  'walk-run': 3,
  'power-walk': 3,
  'incline-walk': 2,
  'recovery-run': 3,
  'easy-run': 4,
  'steady-burn': 4,
  'build-up': 5,
  'long-run': 8,
};

function runnerOf(profile: Profile, care: BodyCare): Runner {
  return {
    goal: profile.goal,
    experience: profile.experience,
    conditionIds: profile.conditionIds,
    medicationIds: profile.medications.map((item) => item.id),
    limitationTags: profile.limitationTags,
    care: care.level,
  };
}

/** How many runs a week suits this person to start with. */
export function startingRunsPerWeek(profile: Pick<Profile, 'goal' | 'experience' | 'daysPerWeek'>, care: Pick<BodyCare, 'level'>): number {
  const beginner = isBeginner(profile);
  const gentle = care.level !== 'standard';
  if (beginner || gentle) return 2;
  // Busy lifters get fewer runs, so the week still has rest in it.
  if ((profile.daysPerWeek ?? 3) >= 5) return 2;
  return profile.goal === 'composition' || profile.goal === 'fitness' ? 3 : 2;
}

/**
 * Runs for the next 7 days on rest days in the plan, never two days running when it can be helped,
 * with a hard run never within 48 hours of another hard one.
 */
export function planRunWeek(profile: Profile, care: BodyCare, plan: WeeklyPlan | null, today = todayISO()): PlannedCoachRun[] {
  const runner = runnerOf(profile, care);
  const count = startingRunsPerWeek(profile, care);
  const training = new Set((plan?.days ?? []).filter((day) => day.kind === 'training').map((day) => day.weekday));
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index + 1));
  const free = days.filter((date) => !training.has(weekdayOf(date)));
  const pool = free.length >= count ? free : days;
  const chosen: string[] = [];
  for (const date of pool) {
    if (chosen.length >= count) break;
    if (chosen.some((other) => Math.abs(Date.parse(other) - Date.parse(date)) < 2 * 86_400_000)) continue;
    chosen.push(date);
  }
  for (const date of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(date)) chosen.push(date);
  }
  chosen.sort();

  const pick = recommendRun(runner, [], 'outdoor', Date.now()).typeId;
  const easy: RunTypeId = isGentle(runner) || isBeginner(runner) ? (pick === 'walk-run' ? 'power-walk' : 'walk-run') : 'easy-run';
  const cap = easyRunKmCap(care, isBeginner(runner));
  return chosen.map((date, index) => {
    // The coach's pick leads the week; the others are easy, so effort is spread out.
    const runType = index === 0 ? pick : index === 2 && !isBeginner(runner) && !isGentle(runner) ? 'long-run' : easy;
    const usual = RUN_KM[runType] ?? 4;
    const km = cap === null ? usual : Math.min(usual, cap);
    return { date, runType, km };
  });
}

/** Puts the run week in the calendar, leaving any run the person already planned. */
export async function saveRunWeek(db: Db, userId: string, runs: PlannedCoachRun[]): Promise<PlannedCoachRun[]> {
  const existing = new Set((await listPlannedRuns(db, userId)).map((run) => run.date));
  const added = runs.filter((run) => !existing.has(run.date));
  for (const run of added) await setPlannedRun(db, userId, run.date, run.km, run.runType);
  return added;
}

export type StartingPackage = {
  care: BodyCare;
  runs: PlannedCoachRun[];
  /** One line of "why" for each part, for the assessment and the welcome. */
  why: { training: string; food: string; runs: string | null };
};

/** Builds the coach's starting package around a training week that's already saved. */
export async function coachStartingPackage(
  db: Db,
  userId: string,
  profile: Profile,
  plan: WeeklyPlan | null,
  targets: { kcal: number | null; proteinG: number | null },
): Promise<StartingPackage> {
  const care = bodyCareOf(profile);
  const runs = await saveRunWeek(db, userId, planRunWeek(profile, care, plan));
  await setCoachSetting(db, userId, 'fittedTo', { signature: care.signature, conditionIds: profile.conditionIds });
  const why = startingWhy(profile, care, plan, targets, runs);
  await addDecision(db, userId, {
    id: createId(),
    rule: 'setup',
    area: 'training',
    key: `setup:${todayISO()}`,
    reason: [why.training, why.food, why.runs].filter(Boolean).join(' '),
    seen: { level: care.level, lowImpact: care.lowImpact, runs: runs.length },
    change: null,
    status: 'applied',
  });
  return { care, runs, why };
}

export function startingWhy(
  profile: Pick<Profile, 'experience' | 'sessionMinutes' | 'hideCalorieTargets' | 'conditionIds' | 'limitationTags'>,
  care: Pick<BodyCare, 'level' | 'lowImpact'>,
  plan: WeeklyPlan | null,
  targets: { kcal: number | null; proteinG: number | null },
  runs: PlannedCoachRun[],
): StartingPackage['why'] {
  const sessions = plan?.days.filter((day) => day.kind === 'training').length ?? 0;
  const beginner = isBeginner(profile);
  const training = care.lowImpact
    ? `${sessions} sessions a week with low-impact moves, kinder on your joints while your body adapts.`
    : beginner
      ? `${sessions} sessions a week, starting light so the habit sticks before the weights go up.`
      : `${sessions} sessions a week, about ${profile.sessionMinutes ?? 45} minutes each, built around your equipment.`;
  const carbAware = profile.conditionIds.some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const food =
    targets.kcal && !profile.hideCalorieTargets
      ? `Meals around ${targets.kcal} kcal and ${targets.proteinG ?? 0} g protein a day${carbAware ? ', carb-aware' : ''}, enough to fuel training.`
      : `Meals that fit your training and your tastes${carbAware ? ', carb-aware' : ''}, with protein in every one.`;
  const names = runs.map((run) => runTypeById(run.runType)?.name ?? 'Run');
  const runsWhy = runs.length
    ? `${runs.length} runs this week (${[...new Set(names)].join(', ')}) on your rest days, ${care.level === 'standard' ? 'with easy days between the harder ones' : 'walk-based to start, so your body can adapt'}.`
    : null;
  return { training, food, runs: runsWhy };
}
