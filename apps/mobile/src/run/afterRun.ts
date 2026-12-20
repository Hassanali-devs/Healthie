import { readHeartRateWindow, saveRunToHealth } from '@/src/health/healthkit';
import { appendRunHeart, listRunHeart, saveRunHeart, type RunHeartSample } from './db';
import { hrSummary } from './paceZones';
import type { RunSessionDetail } from './types';

/** Enough heart-rate readings to describe a run: at least 5, and about one every 2 minutes. */
export function heartCoverageOk(samples: readonly RunHeartSample[], durationMs: number): boolean {
  return samples.length >= 5 && samples.length >= durationMs / 120_000;
}

function windowOf(run: Pick<RunSessionDetail, 'startedAt' | 'finishedAt' | 'durationMs' | 'pausedMs'>): { start: Date; end: Date } {
  const start = new Date(run.startedAt);
  const end = run.finishedAt ? new Date(run.finishedAt) : new Date(start.getTime() + run.durationMs + run.pausedMs);
  return { start, end };
}

/**
 * Heart rate for a finished run. Watch readings saved during the run come first; otherwise Apple Health
 * is asked for the run's window (Apple's Workout app, or another Watch app). Late Watch syncs are why a
 * run's page asks again each time it opens.
 */
export async function runHeart(db: Parameters<typeof listRunHeart>[0], run: RunSessionDetail): Promise<{ run: RunSessionDetail; samples: RunHeartSample[] }> {
  const saved = await listRunHeart(db, run.id);
  if (saved.length) return { run, samples: saved };
  if (run.kind == null || run.status !== 'finished') return { run, samples: [] };
  const { start, end } = windowOf(run);
  const fromHealth = await readHeartRateWindow(start, end);
  if (!heartCoverageOk(fromHealth, run.durationMs)) return { run, samples: [] };
  const summary = hrSummary(fromHealth)!;
  await appendRunHeart(db, run.id, fromHealth);
  await saveRunHeart(db, run.id, { avgHr: summary.avg, maxHr: summary.max, source: 'health' });
  return { run: { ...run, avgHr: summary.avg, maxHr: summary.max, hrSource: 'health' }, samples: fromHealth };
}

/** Saves a phone-recorded run to Apple Health; runs the FLEX Watch app recorded are saved by the Watch. */
export async function saveFinishedRunToHealth(run: RunSessionDetail, watchRecorded: boolean): Promise<void> {
  if (watchRecorded) return;
  const { start, end } = windowOf(run);
  await saveRunToHealth({ startedAt: start, finishedAt: end, distanceM: run.distanceM, kcal: run.calories, indoor: run.kind === 'indoor', route: run.points });
}
