import type { SessionRecord } from '../data/db';
import { currentBlock, lastCompleted } from '../ui/workout/session';
import { formatElapsedSeconds } from './format';
import { liveActivities } from './manager';
import type { WorkoutSessionLiveProps } from './types';
import { withLiveBrand } from './withBrand';

function setProgress(session: SessionRecord): { done: number; total: number; setLabel: string } {
  let done = 0;
  let total = 0;
  for (const block of session.exercises) {
    for (const set of block.sets) {
      total += 1;
      if (set.completedAt) done += 1;
    }
  }
  return {
    done,
    total,
    setLabel: total > 0 ? `Set ${Math.min(done + 1, total)}/${total}` : 'Set —',
  };
}

function restSecondsLeft(deadline: number | null | undefined, nowMs: number): number {
  if (deadline == null || !Number.isFinite(deadline)) return 0;
  return Math.max(0, Math.ceil((deadline - nowMs) / 1000));
}

export function workoutLiveProps(
  session: SessionRecord,
  nowMs = Date.now(),
): WorkoutSessionLiveProps {
  const started = Date.parse(session.startedAt);
  const elapsedSec = Number.isFinite(started) ? Math.max(0, Math.floor((nowMs - started) / 1000)) : 0;
  const progress = setProgress(session);
  const block = currentBlock(session);
  const resting = restSecondsLeft(session.restDeadline, nowMs);
  const last = lastCompleted(session);
  const journey = session.label.toLowerCase().includes('week') || session.label.toLowerCase().includes('day');

  if (resting > 0 && last) {
    return withLiveBrand({
      sessionId: session.id,
      label: session.label,
      exerciseName: last.block.name,
      setLabel: progress.setLabel,
      mode: 'resting' as const,
      elapsedLabel: formatElapsedSeconds(elapsedSec),
      restLabel: formatElapsedSeconds(resting),
      detail: journey ? session.label : 'Rest',
    });
  }

  return withLiveBrand({
    sessionId: session.id,
    label: session.label,
    exerciseName: block?.name ?? 'Workout',
    setLabel: progress.setLabel,
    mode: 'working' as const,
    elapsedLabel: formatElapsedSeconds(elapsedSec),
    restLabel: '',
    detail: journey ? session.label : progress.done > 0 ? `${progress.done} logged` : 'In progress',
  });
}

export function syncWorkoutLiveActivity(session: SessionRecord | null | undefined, throttleMs = 12_000): void {
  if (!session || session.finishedAt || session.status === 'discarded') return;
  const props = workoutLiveProps(session);
  void liveActivities.updateWorkout(props, throttleMs);
}

export function endWorkoutLiveActivity(immediate = false): void {
  void liveActivities.endWorkout(undefined, immediate);
}
