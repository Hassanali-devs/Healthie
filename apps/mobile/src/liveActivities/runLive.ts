import { formatDuration, formatKm, formatPace, paceSecPerKm } from '../run/metrics';
import type { RunGoal, RunKind, RunStatus } from '../run/types';
import { liveActivities } from './manager';
import type { OutdoorRunLiveProps } from './types';
import { withLiveBrand } from './withBrand';

export type RunLiveInput = {
  status: RunStatus | 'idle' | 'finished';
  distanceM: number;
  durationMs: number;
  calories: number;
  currentPaceSecPerKm?: number | null;
  goal?: RunGoal | null;
  /** Epoch ms of the moment the elapsed clock reads zero (start + paused time). */
  timerStartMs?: number;
  kind?: RunKind;
};

function goalProgress(goal: RunGoal | null | undefined, distanceM: number, durationMs: number): number {
  if (!goal || goal.kind === 'open' || !goal.value) return -1;
  const ratio = goal.kind === 'distance' ? distanceM / (goal.value * 1000) : durationMs / (goal.value * 60_000);
  return Math.max(0, Math.min(1, Math.round(ratio * 100) / 100));
}

function goalText(goal: RunGoal | null | undefined): string {
  if (!goal || goal.kind === 'open' || !goal.value) return 'Open run';
  return goal.kind === 'distance' ? `${goal.value} km goal` : `${Math.round(goal.value)} min goal`;
}

export function runLiveProps(input: RunLiveInput): OutdoorRunLiveProps | null {
  if (input.status === 'idle') return null;
  const status = (
    input.status === 'paused' ? 'paused' : input.status === 'finished' ? 'finished' : 'active'
  ) as OutdoorRunLiveProps['status'];
  const avg = paceSecPerKm(input.distanceM, input.durationMs);
  const now = Date.now();
  // Rounded to the second so the anchor stays stable and doesn't churn updates.
  const timerStartMs = Math.round((input.timerStartMs ?? now - input.durationMs) / 1000) * 1000;
  return withLiveBrand({
    status,
    timeLabel: formatDuration(input.durationMs),
    timerStartMs,
    timerPausedMs: status === 'paused' ? timerStartMs + Math.floor(input.durationMs / 1000) * 1000 : 0,
    distanceValue: formatKm(input.distanceM),
    distanceLabel: `${formatKm(input.distanceM)} km`,
    paceValue: formatPace(input.currentPaceSecPerKm ?? avg),
    avgPaceValue: formatPace(avg),
    caloriesValue: String(Math.round(input.calories)),
    caloriesLabel: `${Math.round(input.calories)} kcal`,
    goalLabel: goalText(input.goal),
    goalProgress: goalProgress(input.goal, input.distanceM, input.durationMs),
    detail: status === 'paused' ? 'Paused' : status === 'finished' ? 'Run complete' : input.kind === 'indoor' ? 'Indoor run' : 'Outdoor run',
    kindLabel: input.kind === 'indoor' ? 'INDOOR RUN' : 'OUTDOOR RUN',
  });
}

export function syncRunLiveActivity(input: RunLiveInput, throttleMs = 5_000): void {
  const props = runLiveProps(input);
  if (!props) return;
  void liveActivities.updateRun(props, throttleMs);
}

export function endRunLiveActivity(immediate = false, final?: Partial<OutdoorRunLiveProps>): void {
  void liveActivities.endRun(final, immediate);
}
