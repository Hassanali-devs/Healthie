import type { Experience, Goal } from '@flex/fitness-engine';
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

export function recommendRun(runner: Runner, runs: PastRun[], kind: RunKind, now: number): { typeId: RunTypeId; reason: string } {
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
    return !!type && type.kinds.includes(kind) && !(care && type.vigorous) && !(knee && type.hills);
  });
  const typeId = options.find((id) => !doneThisWeek.has(id)) ?? options[0] ?? 'easy-run';
  return { typeId, reason: GOAL_REASON[goal] };
}

export type RunNote = { id: 'health' | 'knee' | 'rest' | 'new' | 'spike' | 'break'; text: string };

/** Things worth knowing before starting. These inform; they never block the run. */
export function runNotes(type: RunType, length: RunLength, runner: Runner, runs: PastRun[], now: number): RunNote[] {
  const notes: RunNote[] = [];
  if (type.vigorous && needsCare(runner)) {
    notes.push({ id: 'health', text: 'This is a hard session. With the health details in your profile, check with your doctor first.' });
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
    const plannedMs = workoutSeconds(buildWorkout(type, length, { beginner: isBeginner(runner) })) * 1000;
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
