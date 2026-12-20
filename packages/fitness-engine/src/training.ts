import { exerciseById, EXERCISES, isHighImpact, lowImpactSwap, type Equipment, type Exercise } from './catalog';
import { roundTo } from './units';

export type Goal = 'strength' | 'fitness' | 'composition' | 'consistency';
export type Experience = 'beginner' | 'intermediate' | 'advanced';

export type PlanDay = {
  weekday: number;
  label: string;
  kind: 'training' | 'rest';
  minutes: number;
  exerciseIds: string[];
  /** Low-impact move → the move it replaced, so the swap can be undone when it is no longer needed. */
  swappedFrom?: Record<string, string>;
};

export type WeeklyPlan = {
  version: 1;
  days: PlanDay[];
  rationale: string;
};

export type PlanInput = {
  goal: Goal;
  daysPerWeek: number;
  equipment: Equipment[];
  experience: Experience;
  sessionMinutes: number;
  limitationTags: string[];
  /** Leave out jumping and other high-impact moves (from `bodyCare`). */
  lowImpact?: boolean;
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function canUseExercise(exercise: Exercise, owned: Equipment[]): boolean {
  return exercise.equipment.every((item) => item === 'bodyweight' || owned.includes(item));
}

export function eligibleExercises(input: Pick<PlanInput, 'equipment' | 'experience' | 'limitationTags' | 'lowImpact'>): Exercise[] {
  const blocked = new Set(input.limitationTags);
  return EXERCISES.filter((exercise) => {
    if (!canUseExercise(exercise, input.equipment)) return false;
    if (input.lowImpact && isHighImpact(exercise.id)) return false;
    if (input.experience === 'beginner' && exercise.difficulty !== 'beginner') return false;
    if (exercise.contraindicationTags.some((tag) => blocked.has(tag))) return false;
    return true;
  }).sort((a, b) => a.id.localeCompare(b.id));
}

function trainingWeekdays(daysPerWeek: number): number[] {
  const count = Math.min(6, Math.max(2, Math.round(daysPerWeek)));
  const patterns: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 4, 5],
    6: [0, 1, 2, 3, 4, 5],
  };
  return patterns[count] ?? patterns[3]!;
}

function sessionTitle(split: 'full' | 'upper-lower', index: number, weekday: number): string {
  if (split === 'full') return `Full body ${String.fromCharCode(65 + index)}`;
  const upper = index % 2 === 0;
  const letter = String.fromCharCode(65 + Math.floor(index / 2));
  return `${upper ? 'Upper body' : 'Lower body'} ${letter}`;
}

function pickExercises(pool: Exercise[], split: 'full' | 'upper-lower', upper: boolean, count: number, offset: number): string[] {
  const preferred = pool.filter((exercise) => {
    if (split === 'full') return true;
    const upperPatterns = new Set(['push', 'pull']);
    return upper ? upperPatterns.has(exercise.pattern) || exercise.pattern === 'core' : !upperPatterns.has(exercise.pattern);
  });
  const source = preferred.length >= 3 ? preferred : pool;
  const chosen: Exercise[] = [];
  const usedPatterns = new Set<string>();
  for (let pass = 0; pass < 2 && chosen.length < count; pass += 1) {
    for (let index = 0; index < source.length && chosen.length < count; index += 1) {
      const exercise = source[(index + offset) % source.length]!;
      if (chosen.some((item) => item.id === exercise.id)) continue;
      if (pass === 0 && usedPatterns.has(exercise.pattern)) continue;
      chosen.push(exercise);
      usedPatterns.add(exercise.pattern);
    }
  }
  return chosen.map((exercise) => exercise.id);
}

export function buildWeeklyPlan(input: PlanInput): WeeklyPlan {
  const days = trainingWeekdays(input.daysPerWeek);
  const pool = eligibleExercises(input);
  if (pool.length < 3) {
    throw new Error('Not enough exercises match this equipment and the movements you asked to avoid.');
  }
  const split: 'full' | 'upper-lower' = days.length >= 4 && pool.some((exercise) => exercise.pattern === 'push') ? 'upper-lower' : 'full';
  const perSession = input.sessionMinutes >= 50 ? 5 : 4;
  const training = new Map<number, PlanDay>();
  days.forEach((weekday, index) => {
    const upper = index % 2 === 0;
    training.set(weekday, {
      weekday,
      label: sessionTitle(split, index, weekday),
      kind: 'training',
      minutes: input.sessionMinutes,
      exerciseIds: pickExercises(pool, split, upper, perSession, index),
    });
  });
  const schedule: PlanDay[] = WEEKDAYS.map((_, weekday) => {
    return (
      training.get(weekday) ?? {
        weekday,
        label: 'Rest',
        kind: 'rest' as const,
        minutes: 0,
        exerciseIds: [],
      }
    );
  });
  const names = days.map((weekday) => WEEKDAYS[weekday]).join(', ');
  return {
    version: 1,
    days: schedule,
    rationale: `${days.length} training days (${names}) from the equipment you have. Movements you flagged are left out. Rest days are part of the plan. Confirm before this replaces your current plan.`,
  };
}

export type BodySwap = { weekday: number; from: string; to: string };

/**
 * Swaps high-impact moves for low-impact ones when `lowImpact` is on, and puts the originals back
 * when it is off again. Returns the same plan object when nothing changes.
 */
export function adaptPlanForBody(plan: WeeklyPlan, lowImpact: boolean, limitationTags: readonly string[] = []): { plan: WeeklyPlan; swaps: BodySwap[] } {
  const swaps: BodySwap[] = [];
  const days = plan.days.map((day) => {
    if (day.kind !== 'training') return day;
    const from = { ...(day.swappedFrom ?? {}) };
    let changed = false;
    const exerciseIds = day.exerciseIds.map((id) => {
      if (lowImpact && isHighImpact(id)) {
        const to = lowImpactSwap(id, limitationTags, day.exerciseIds);
        if (!to) return id;
        from[to] = id;
        swaps.push({ weekday: day.weekday, from: id, to });
        changed = true;
        return to;
      }
      const original = from[id];
      if (!lowImpact && original && !day.exerciseIds.includes(original)) {
        delete from[id];
        swaps.push({ weekday: day.weekday, from: id, to: original });
        changed = true;
        return original;
      }
      return id;
    });
    if (!changed) return day;
    const next: PlanDay = { ...day, exerciseIds };
    if (Object.keys(from).length) next.swappedFrom = from;
    else delete next.swappedFrom;
    return next;
  });
  return swaps.length ? { plan: { ...plan, days }, swaps } : { plan, swaps };
}

export function planExercise(id: string): Exercise {
  const exercise = exerciseById(id);
  if (!exercise) throw new Error(`Unknown exercise ${id}.`);
  return exercise;
}

export type WorkingSet = { weightKg: number; reps: number; isWarmup: boolean };

export function sessionVolumeKg(sets: WorkingSet[]): number {
  return roundTo(
    sets.filter((set) => !set.isWarmup && set.weightKg > 0 && set.reps > 0).reduce((total, set) => total + set.weightKg * set.reps, 0),
    1,
  );
}

export function epley1Rm(weightKg: number, reps: number): { estimateKg: number | null; formula: string; reason?: string } {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isInteger(reps) || reps < 1 || reps > 10) {
    return { estimateKg: null, formula: 'Epley', reason: 'Estimated 1RM is only shown for 1–10 reps with a load above zero.' };
  }
  return { estimateKg: roundTo(weightKg * (1 + reps / 30), 1), formula: 'Epley' };
}

export type ProgressionInput = {
  prescribedRepRange: [number, number];
  workingSets: { reps: number; rir: number | null }[];
  painReported: boolean;
};

export function suggestLoadChange(input: ProgressionInput): { action: 'increase' | 'hold' | 'reduce'; incrementKg: number; reason: string } {
  if (input.workingSets.length === 0) {
    return { action: 'hold', incrementKg: 0, reason: 'No completed working sets, so the load stays the same.' };
  }
  if (input.painReported) {
    return { action: 'hold', incrementKg: 0, reason: 'Pain was reported. Keep the load and consider a different movement. This is not a diagnosis.' };
  }
  const [low, high] = input.prescribedRepRange;
  const missed = input.workingSets.some((set) => set.reps < low);
  if (missed) {
    return { action: 'reduce', incrementKg: -2.5, reason: 'A working set finished under the rep range. A 2.5 kg reduction is suggested, not applied.' };
  }
  const ready = input.workingSets.every((set) => set.reps >= high && (set.rir === null || set.rir >= 2));
  if (ready) {
    return { action: 'increase', incrementKg: 2.5, reason: 'Every working set reached the top of the rep range with about 2 reps in reserve. A 2.5 kg increase is suggested, not applied.' };
  }
  return { action: 'hold', incrementKg: 0, reason: 'Keep this load until every working set reaches the top of the range.' };
}

export function comparableRecord(candidate: { exerciseId: string; reps: number; weightKg: number }, current: { exerciseId: string; reps: number; weightKg: number } | null): boolean {
  if (!current) return candidate.weightKg > 0 && candidate.reps > 0;
  if (candidate.exerciseId !== current.exerciseId || candidate.reps !== current.reps) return false;
  return candidate.weightKg > current.weightKg;
}

export function restDeadline(startedAtMs: number, restSeconds: number): number {
  if (restSeconds < 0 || restSeconds > 600) throw new Error('Rest must be between 0 and 600 seconds.');
  return startedAtMs + restSeconds * 1000;
}

export function restRemaining(deadlineMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}
