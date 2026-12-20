import type { Block, BuildOptions, RunLength, RunType, RunWorkout, Step, WorkoutPhase } from './types';

const DEFAULT_SPEED_X = { easy: 1, steady: 1.1, hard: 1.2, max: 1.35 } as const;
export const DEFAULT_EASY_KMH = 8;
const MAX_KMH = 18;

const round1 = (value: number) => Math.round(value * 10) / 10;

function stepKmh(step: Step, easyKmh: number): number {
  if (step.kmh != null) return step.kmh;
  if (step.effort === 'walk') return round1(Math.min(5, easyKmh * 0.8));
  return round1(Math.min(MAX_KMH, easyKmh * (step.speedX ?? DEFAULT_SPEED_X[step.effort])));
}

function expand(blocks: Block[], easyKmh: number): WorkoutPhase[] {
  const phases: WorkoutPhase[] = [];
  for (const block of blocks) {
    const reps = block.repeat * block.steps.filter((step) => step.work).length;
    let rep = 0;
    for (let round = 0; round < block.repeat; round += 1) {
      const last = round === block.repeat - 1;
      block.steps.forEach((step, i) => {
        if (step.work) rep += 1;
        if (last && block.dropLastStep && i === block.steps.length - 1) return;
        phases.push({
          cue: step.cue,
          label: step.label,
          effort: step.effort,
          seconds: step.seconds,
          kmh: stepKmh(step, easyKmh),
          inclinePct: step.inclinePct ?? 1,
          ...(step.work ? { work: true } : null),
          ...(step.brief ? { brief: true } : null),
          ...(reps > 1 && rep > 0 ? { rep, reps } : null),
        });
      });
    }
  }
  return phases;
}

export function buildWorkout(type: RunType, length: RunLength, options: BuildOptions & { easyKmh?: number } = {}): RunWorkout {
  const easyKmh = options.easyKmh && options.easyKmh >= 4 ? options.easyKmh : DEFAULT_EASY_KMH;
  return { typeId: type.id, name: type.name, length, phases: expand(type.blocks(length, options), easyKmh) };
}

export function workoutSeconds(workout: Pick<RunWorkout, 'phases'>): number {
  return workout.phases.reduce((sum, phase) => sum + phase.seconds, 0);
}

export type PhasePosition = {
  /** Equals `phases.length` once every phase is over. */
  index: number;
  phase: WorkoutPhase | null;
  next: WorkoutPhase | null;
  remainingMs: number;
  done: boolean;
  /** 0..1 through the whole workout. */
  progress: number;
};

/** Where the athlete is, from the pause-free run clock alone, so pauses and restarts cannot drift it. */
export function phaseAt(workout: Pick<RunWorkout, 'phases'>, activeMs: number): PhasePosition {
  const { phases } = workout;
  const totalMs = workoutSeconds(workout) * 1000;
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, activeMs / totalMs)) : 1;
  let endMs = 0;
  for (let index = 0; index < phases.length; index += 1) {
    endMs += phases[index]!.seconds * 1000;
    if (activeMs < endMs) {
      return { index, phase: phases[index]!, next: phases[index + 1] ?? null, remainingMs: endMs - activeMs, done: false, progress };
    }
  }
  return { index: phases.length, phase: null, next: null, remainingMs: 0, done: true, progress: 1 };
}

/** Ends the current phase now. The phase keeps the time actually spent in it. */
export function skipPhaseAt(workout: RunWorkout, activeMs: number): RunWorkout {
  const at = phaseAt(workout, activeMs);
  if (at.done || !at.phase) return workout;
  const spent = at.phase.seconds - at.remainingMs / 1000;
  return {
    ...workout,
    phases: workout.phases.map((phase, i) => (i === at.index ? { ...phase, seconds: Math.max(0, spent), skipped: true } : phase)),
  };
}

/** A belt change sticks for this phase and every later one of the same kind. */
export function retargetPhases(workout: RunWorkout, index: number, patch: { kmh?: number; inclinePct?: number }): RunWorkout {
  const current = workout.phases[index];
  if (!current) return workout;
  return {
    ...workout,
    phases: workout.phases.map((phase, i) =>
      i >= index && phase.label === current.label
        ? { ...phase, kmh: patch.kmh ?? phase.kmh, inclinePct: patch.inclinePct ?? phase.inclinePct }
        : phase,
    ),
  };
}

export type WorkoutResult = { done: number; total: number; finished: boolean };

/** Honest result: only work phases that ran their full time count. */
export function workoutResult(workout: RunWorkout, activeMs: number): WorkoutResult {
  let endMs = 0;
  let done = 0;
  let total = 0;
  let skipped = false;
  for (const phase of workout.phases) {
    endMs += phase.seconds * 1000;
    if (phase.skipped) skipped = true;
    if (!phase.work) continue;
    total += 1;
    if (!phase.skipped && activeMs >= endMs) done += 1;
  }
  return { done, total, finished: !skipped && activeMs >= endMs };
}

export function resultLabel(workout: RunWorkout, activeMs: number): string {
  const { done, total, finished } = workoutResult(workout, activeMs);
  if (finished) return 'Full workout done';
  if (total > 1) return `${done} of ${total} efforts done`;
  if (total === 1 && done === 1) return 'Main part done';
  return 'Ended early';
}

export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Plain steps for the run page: "8 × Uphill 0:45 + Walk down 1:30". */
export function describeBlocks(type: RunType, length: RunLength, options: BuildOptions = {}): { title: string; detail: string; effort: Step['effort'] }[] {
  return type.blocks(length, options).flatMap((block) => {
    if (block.repeat === 1 && block.steps.length <= 3) {
      return block.steps.map((step) => ({ title: step.label, detail: clock(step.seconds), effort: step.effort }));
    }
    const main = block.steps.find((step) => step.work) ?? block.steps[0]!;
    if (type.id === 'ten-twenty-thirty') {
      return [{ title: `${block.repeat} blocks of 5 rounds`, detail: '30s easy, 20s steady, 10s fast. 2:00 recovery between blocks', effort: main.effort }];
    }
    const detail =
      type.id === 'speed-play'
        ? `${block.steps.filter((step) => step.work).map((step) => step.seconds / 60).join('-')} min, same time easy after each`
        : block.steps.map((step) => `${step.label} ${clock(step.seconds)}`).join(' + ');
    const title =
      type.id === 'speed-play' ? (block.repeat > 1 ? `${block.repeat} rounds of fast runs` : 'Fast runs') : block.repeat > 1 ? `Repeat ${block.repeat} times` : main.label;
    return [{ title, detail, effort: main.effort }];
  });
}
