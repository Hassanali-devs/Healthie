import type { BodyCareLevel, Experience, Goal, RunNudge } from '@flex/fitness-engine';
import type { RunKind } from '../types';
import { runTypeById } from './catalog';
import { buildWorkout, workoutSeconds } from './engine';
import type { RunLength, RunType, RunTypeId } from './types';

const DAY_MS = 86_400_000;
const HARD_GAP_MS = 2 * DAY_MS;
/** Injury risk rose once a run passed the longest of the last 30 days by 10% (BJSM 2025). */
const SPIKE = 1.1;

export type Runner = {
  goal: Goal | null;
  experience: Experience | null;
  conditionIds: string[];
  medicationIds: string[];
  limitationTags: string[];
  /** From the body check: `gentle` and `careful` lean on walking, steady efforts and low impact. */
  care?: BodyCareLevel;
  /** How Flex Coach is steering runs right now, and its reason. */
  coach?: { nudge: RunNudge; until: string | null; reason: string } | null;
};

export type RunPick = { typeId: RunTypeId; reason: string; /** The length the pick should open at, when it matters. */ length?: RunLength };

/** The next step up from each easier run. */
const STEP_UP: Partial<Record<RunTypeId, RunTypeId>> = {
  'power-walk': 'walk-run',
  'incline-walk': 'walk-run',
  'walk-run': 'easy-run',
  'recovery-run': 'easy-run',
  'easy-run': 'build-up',
};

export type PastRun = { runType: string | null; startedAt: string; durationMs: number };

const CARE_CONDITIONS = ['type2_diabetes', 'hypertension', 'asthma'];
const CARE_MEDICATIONS = ['blood_pressure', 'insulin'];

function needsCare(runner: Runner): boolean {
  return runner.conditionIds.some((id) => CARE_CONDITIONS.includes(id)) || runner.medicationIds.some((id) => CARE_MEDICATIONS.includes(id));
}

export function isBeginner(runner: Pick<Runner, 'experience'>): boolean {
  return runner.experience == null || runner.experience === 'beginner';
}

/** Hard, bouncy sessions that a gentle start leaves out of suggestions. */
export const HIGH_IMPACT_RUNS: readonly RunTypeId[] = ['ten-twenty-thirty', 'four-by-four', 'hill-sprints', 'speed-play'];
/** Sessions in the last 4 weeks before a gentle start moves on from walk-based runs. */
const GENTLE_BASE_SESSIONS = 8;

export function isGentle(runner: Pick<Runner, 'care'>): boolean {
  return runner.care === 'gentle' || runner.care === 'careful';
}

function within(runs: PastRun[], now: number, ms: number): PastRun[] {
  return runs.filter((run) => {
    const age = now - Date.parse(run.startedAt);
    return age >= 0 && age <= ms;
  });
}

function hardLately(runs: PastRun[], now: number): boolean {
  return within(runs, now, HARD_GAP_MS).some((run) => runTypeById(run.runType)?.vigorous);
}

const ROTATION: Record<Goal, RunTypeId[]> = {
  composition: ['steady-burn', 'ten-twenty-thirty', 'incline-walk', 'easy-run', 'build-up'],
  fitness: ['speed-play', 'easy-run', 'tempo', 'build-up'],
  strength: ['hill-repeats', 'easy-run', 'rolling-hills', 'strides'],
  consistency: ['easy-run', 'build-up', 'steady-burn', 'power-walk'],
};

const GOAL_REASON: Record<Goal, string> = {
  composition: 'Fits your weight goal',
  fitness: 'Builds your fitness',
  strength: 'Supports your strength goal',
  consistency: 'Easy to keep up',
};

function localDay(now: number): string {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** The pick, with Flex Coach's steer on top when there is one. The coach's reason replaces the usual one. */
export function recommendRun(runner: Runner, runs: PastRun[], kind: RunKind, now: number): RunPick {
  const base = basePick(runner, runs, kind, now);
  const coach = runner.coach;
  if (!coach || (coach.until && coach.until < localDay(now))) return base;
  const fits = (id: RunTypeId) => !!runTypeById(id)?.kinds.includes(kind);
  if (coach.nudge === 'easy-today') {
    const typeId: RunTypeId = runTypeById(base.typeId)?.vigorous ? (fits('recovery-run') ? 'recovery-run' : 'easy-run') : base.typeId;
    return { typeId, reason: coach.reason, length: 'short' };
  }
  if (coach.nudge === 'easier') {
    const walks: RunTypeId[] = kind === 'indoor' ? ['incline-walk', 'walk-run'] : ['walk-run', 'power-walk'];
    const typeId = runTypeById(base.typeId)?.walking ? base.typeId : walks.find(fits)!;
    return { typeId, reason: coach.reason, length: 'short' };
  }
  if (coach.nudge === 'shorter') return { ...base, reason: coach.reason, length: 'short' };
  // A step up never skips the gentle start or the care group's limits.
  const next = STEP_UP[base.typeId];
  const typeId = next && fits(next) && !(isGentle(runner) && HIGH_IMPACT_RUNS.includes(next)) && !(runner.care === 'careful' && runTypeById(next)?.vigorous) ? next : base.typeId;
  return { typeId, reason: coach.reason, length: typeId === base.typeId ? 'long' : 'standard' };
}

function basePick(runner: Runner, runs: PastRun[], kind: RunKind, now: number): RunPick {
  if (isGentle(runner)) {
    const base = within(runs, now, 28 * DAY_MS).length;
    if (isBeginner(runner) || base < GENTLE_BASE_SESSIONS) {
      const walks: RunTypeId[] = kind === 'indoor' ? ['incline-walk', 'walk-run', 'power-walk'] : ['walk-run', 'power-walk'];
      const doneThisWeek = new Set(within(runs, now, 7 * DAY_MS).map((run) => run.runType));
      const typeId = walks.find((id) => !doneThisWeek.has(id)) ?? walks[0]!;
      return { typeId, reason: 'Easy on your joints while your body adapts' };
    }
  }
  if (isBeginner(runner)) {
    const recent = within(runs, now, 30 * DAY_MS).length;
    if (recent < 6) return { typeId: 'walk-run', reason: 'A gentle way to start' };
    return runner.goal === 'composition'
      ? { typeId: 'steady-burn', reason: GOAL_REASON.composition }
      : { typeId: 'easy-run', reason: 'Builds your base' };
  }
  if (hardLately(runs, now)) return { typeId: 'recovery-run', reason: 'You ran hard in the last 2 days' };

  const goal = runner.goal ?? 'fitness';
  const care = needsCare(runner);
  const knee = runner.limitationTags.includes('knee');
  const doneThisWeek = new Set(within(runs, now, 7 * DAY_MS).map((run) => run.runType));
  const options = ROTATION[goal].filter((id) => {
    const type = runTypeById(id);
    return (
      !!type &&
      type.kinds.includes(kind) &&
      !(care && type.vigorous) &&
      !(knee && type.hills) &&
      !(isGentle(runner) && HIGH_IMPACT_RUNS.includes(id)) &&
      !(runner.care === 'careful' && type.vigorous)
    );
  });
  const typeId = options.find((id) => !doneThisWeek.has(id)) ?? options[0] ?? 'easy-run';
  return { typeId, reason: GOAL_REASON[goal] };
}

export type RunNote = { id: 'health' | 'knee' | 'rest' | 'new' | 'spike' | 'break' | 'gentle'; text: string };

/** Things worth knowing before starting. These inform; they never block the run. */
export function runNotes(type: RunType, length: RunLength, runner: Runner, runs: PastRun[], now: number): RunNote[] {
  const notes: RunNote[] = [];
  if (type.vigorous && needsCare(runner)) {
    notes.push({ id: 'health', text: 'This is a hard session. With the health details in your profile, check with your doctor first.' });
  }
  if (isGentle(runner) && HIGH_IMPACT_RUNS.includes(type.id)) {
    notes.push({ id: 'gentle', text: 'This one has hard, bouncy efforts. Walk & Run or Steady Burn build fitness with less strain on your joints. If you go ahead, pick the shortest version.' });
  }
  if (type.hills && runner.limitationTags.includes('knee')) {
    notes.push({ id: 'knee', text: 'Hills can irritate sore knees. Pick a gentle slope and stop if it hurts.' });
  }
  if (type.vigorous && hardLately(runs, now)) {
    notes.push({ id: 'rest', text: 'You did a hard run in the last 2 days. An easy run may suit you better today.' });
  }
  if (type.vigorous && !type.walking && isBeginner(runner)) {
    notes.push({ id: 'new', text: 'Best after a few weeks of easy running. Start with the shortest version.' });
  }
  if (!type.walking) {
    const month = within(runs, now, 30 * DAY_MS);
    const longestMs = Math.max(0, ...month.map((run) => run.durationMs));
    const plannedMs = workoutSeconds(buildWorkout(type, length, { beginner: isBeginner(runner), gentle: isGentle(runner) })) * 1000;
    if (longestMs >= 5 * 60_000) {
      if (plannedMs > longestMs * SPIKE) {
        notes.push({
          id: 'spike',
          text: `This is ${Math.round(plannedMs / 60_000)} min. Your longest run in the last 30 days was ${Math.round(longestMs / 60_000)} min. Big jumps raise injury risk.`,
        });
      }
    } else if (type.id === 'long-run') {
      notes.push({ id: 'break', text: 'No runs logged in the last 30 days. Build up with Easy Runs first.' });
    }
  }
  return notes;
}
