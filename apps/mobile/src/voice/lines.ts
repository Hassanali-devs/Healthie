/**
 * FLEX Voice rotation: types and the no-repeat picker shared by the pack spec, composer and tests.
 * Pure TypeScript (no React Native imports) so the generator script and Vitest can load it.
 */

import type { PhaseCue } from '../run/workouts/types';

/** One per guided-run cue (`PhaseCue`), so each phase gets its own lines. */
export type PhaseFlag = `phase:${PhaseCue}`;

export type VoiceFlag =
  | 'firstSet'
  | 'lastSet'
  | 'hold'
  | 'bodyweight'
  | 'beatTarget'
  | 'hitTarget'
  | 'missedTarget'
  | 'weightUp'
  | 'repsUp'
  | 'exerciseDone'
  | 'nextExercise'
  | 'fasterSplit'
  | 'slowerSplit'
  | 'firstKm'
  | 'goalDistance'
  | 'goalTime'
  | 'indoor'
  | 'km'
  | 'mi'
  | PhaseFlag
  /** Phase too short for a sentence. */
  | 'brief';

export type VoiceEvent =
  | 'sessionStart'
  | 'introGo'
  | 'resume'
  | 'setStart'
  | 'holdHalfway'
  | 'holdFinal'
  | 'workLong'
  | 'setDoneConfirm'
  | 'setLogged'
  | 'restStart'
  | 'rest10s'
  | 'restGo'
  | 'restSkipped'
  | 'exerciseChange'
  | 'exerciseSwapped'
  | 'allSetsDone'
  | 'sessionFinish'
  | 'unmuted'
  | 'runCountdown'
  | 'runStart'
  | 'runResume'
  | 'kmSplit'
  | 'paceDrop'
  | 'paceUp'
  | 'timeMilestone'
  | 'goalHalfway'
  | 'goalReached'
  | 'runPause'
  | 'runResumed'
  | 'runFinish'
  | 'runPhase'
  | 'runWorkoutDone'
  | 'runPaceFast'
  | 'runPaceSlow'
  | 'runPaceOn'
  | 'runHrHigh'
  | 'runWalking'
  | 'runWalkNow'
  | 'runAutoPause'
  | 'runAutoResume'
  | 'runVehicle'
  | 'runStillThere'
  | 'runSafety';

export type VoicePriority = 'critical' | 'normal' | 'hype';

/** Raw values for a cue; the composer turns them into recorded clips. */
export type VoiceVars = {
  exerciseId?: string;
  nextExerciseId?: string;
  set?: number;
  total?: number;
  repLow?: number;
  repHigh?: number;
  /** Hold length in seconds for timed sets. */
  hold?: number;
  /** Rest length in seconds. */
  rest?: number;
  /** Reps (or seconds for holds) just logged. */
  reps?: number;
  measure?: 'reps' | 'seconds';
  /** Weight in the athlete's display unit. */
  weight?: number;
  unit?: 'metric' | 'imperial';
  distanceUnit?: 'km' | 'mi';
  /** Total sets logged in the session. */
  sets?: number;
  elapsedMs?: number;
  km?: number;
  splitPace?: number | null;
  avgPace?: number | null;
  distanceM?: number;
  timeMs?: number;
  goalKind?: 'distance' | 'time';
  /** Distance goal in km or time goal in minutes. */
  goalValue?: number;
  leftM?: number;
  leftMs?: number;
  /** Guided phase length in seconds. */
  phaseSec?: number;
  /** Treadmill settings in the athlete's display unit. */
  beltSpeed?: number;
  beltIncline?: number;
};

export type VoiceContext = { vars?: VoiceVars; flags?: VoiceFlag[] };

/** A static, pre-recorded sentence. `id` is also its clip id in every voice pack. */
export type Template = { id: string; t: string; if?: VoiceFlag[]; not?: VoiceFlag[] };

export type History = Record<string, string[]>;

export function eligible(template: Template, ctx: VoiceContext): boolean {
  const flags = ctx.flags ?? [];
  if (template.if?.some((flag) => !flags.includes(flag))) return false;
  if (template.not?.some((flag) => flags.includes(flag))) return false;
  return true;
}

/**
 * Picks the most specific eligible template that was not spoken recently.
 * Within that tier, every template is used once before any repeats; then the least recent one wins.
 */
export function pickTemplate(templates: Template[], ctx: VoiceContext, recent: string[], rand: () => number = Math.random): Template | null {
  const pool = templates.filter((template) => eligible(template, ctx));
  if (!pool.length) return null;
  const top = Math.max(...pool.map((template) => template.if?.length ?? 0));
  const tier = pool.filter((template) => (template.if?.length ?? 0) === top);
  const fresh = tier.filter((template) => !recent.includes(template.id));
  if (fresh.length) return fresh[Math.floor(rand() * fresh.length)] ?? fresh[0]!;
  return tier.reduce((oldest, template) => (recent.indexOf(template.id) > recent.indexOf(oldest.id) ? template : oldest));
}

export function remember(recent: string[], id: string, cap: number): string[] {
  return [id, ...recent.filter((item) => item !== id)].slice(0, Math.max(1, cap));
}
