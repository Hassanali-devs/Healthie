import { displayWeight, exerciseById } from '@flex/fitness-engine';
import { router } from 'expo-router';
import type { LoggedSet, SessionBlock, SessionRecord } from '../../data/db';
import {
  exerciseStillKey,
  hasExercisePhoto,
  resolveExerciseMediaId,
  themedExerciseFallback,
  type PhotoKey,
} from '../photos';

export type Units = 'metric' | 'imperial';

/** Starting or resuming a workout lands straight in the player: a fresh session opens on its 3-2-1 lead-in. */
export function openSession(sessionId: string) {
  router.push(`/workout/active/${sessionId}`);
}

/** The exercise being worked: the first one with an open set, otherwise the last. */
export function currentBlock(session: SessionRecord | null | undefined): SessionBlock | undefined {
  return session?.exercises.find((exercise) => exercise.sets.some((set) => !set.completedAt)) ?? session?.exercises.at(-1);
}

/** The most recently completed set — its exercise owns the rest that is running. */
export function lastCompleted(session: SessionRecord | null | undefined): { block: SessionBlock; set: LoggedSet } | null {
  let latest: { block: SessionBlock; set: LoggedSet } | null = null;
  for (const block of session?.exercises ?? []) {
    for (const set of block.sets) {
      if (set.completedAt && (!latest || set.completedAt > (latest.set.completedAt ?? ''))) latest = { block, set };
    }
  }
  return latest;
}

export function blockMuscle(block: SessionBlock | undefined): string | undefined {
  return block ? exerciseById(block.exerciseId)?.primaryMuscle : undefined;
}

/** Photo key for Stage/Backdrop — prefers a FLEX exercise still id when available. */
export function blockPhoto(block: SessionBlock | undefined, fallback: PhotoKey = 'woman_lift'): string {
  if (!block) return fallback;
  const resolved = resolveExerciseMediaId(block.exerciseId);
  if (hasExercisePhoto(resolved)) return resolved;
  const exercise = exerciseById(block.exerciseId);
  const themed = themedExerciseFallback(
    block.exerciseId,
    exercise?.primaryMuscle ?? blockMuscle(block),
    exercise?.pattern,
  );
  if (themed) return themed;
  return exerciseStillKey(block.name, exercise?.primaryMuscle ?? blockMuscle(block), exercise?.pattern);
}

export function isBodyweight(block: SessionBlock | undefined): boolean {
  const equipment = block ? exerciseById(block.exerciseId)?.equipment : undefined;
  return !!equipment?.length && equipment.every((item) => item === 'bodyweight');
}

export function unitLabel(unit: Units): string {
  return unit === 'imperial' ? 'lb' : 'kg';
}

export function targetRange(block: SessionBlock): string {
  return block.repLow === block.repHigh ? String(block.repLow) : `${block.repLow}–${block.repHigh}`;
}

/** Weight as the scorecard prints it; unloaded bodyweight moves read "BW" instead of 0. */
export function weightFigure(weightKg: number | null, unit: Units, bodyweight: boolean): string {
  const shown = displayWeight(weightKg ?? 0, unit);
  return shown === 0 && bodyweight ? 'BW' : String(shown);
}

export function effortText(value: number | string, measure: 'reps' | 'seconds'): string {
  return measure === 'seconds' ? `${value} s` : `× ${value}`;
}

export function spokenClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts = [minutes ? `${minutes} minute${minutes === 1 ? '' : 's'}` : null, seconds || !minutes ? `${seconds} second${seconds === 1 ? '' : 's'}` : null];
  return parts.filter(Boolean).join(' ');
}
