import { haversineM } from './metrics';
import { bandFor, bandKindFor, paceVerdict } from './paceZones';
import type { RunPoint } from './types';
import type { RunWorkout } from './workouts/types';

/** Gaps between fixes longer than this were pauses or stops. */
const GAP_MS = 15_000;

/** Running (pause-free) time and distance at each route point. */
export function activeTimeline(points: readonly RunPoint[]): { ms: number; m: number }[] {
  const out: { ms: number; m: number }[] = [];
  let ms = 0;
  let m = 0;
  points.forEach((point, index) => {
    if (index > 0) {
      const prev = points[index - 1]!;
      const gap = Date.parse(point.recordedAt) - Date.parse(prev.recordedAt);
      if (Number.isFinite(gap) && gap > 0 && gap <= GAP_MS) ms += gap;
      m += haversineM(prev, point);
    }
    out.push({ ms, m });
  });
  return out;
}

/** Pace over distance, smoothed over `stepM` stretches, for the pace chart. */
export function paceSeries(points: readonly RunPoint[], stepM = 200): { distanceM: number; paceSecPerKm: number }[] {
  const line = activeTimeline(points);
  const out: { distanceM: number; paceSecPerKm: number }[] = [];
  let from = 0;
  for (let i = 1; i < line.length; i += 1) {
    const span = line[i]!.m - line[from]!.m;
    if (span < stepM) continue;
    const ms = line[i]!.ms - line[from]!.ms;
    if (ms > 0) {
      const pace = ms / span;
      if (pace >= 120 && pace <= 1200) out.push({ distanceM: line[i]!.m, paceSecPerKm: pace });
    }
    from = i;
  }
  return out;
}

/** Distance covered between two points on the run clock. */
function distanceBetween(line: { ms: number; m: number }[], fromMs: number, toMs: number): number | null {
  const at = (target: number): number | null => {
    for (let i = 1; i < line.length; i += 1) {
      const a = line[i - 1]!;
      const b = line[i]!;
      if (b.ms >= target) {
        const span = b.ms - a.ms;
        return span > 0 ? a.m + ((target - a.ms) / span) * (b.m - a.m) : b.m;
      }
    }
    return null;
  };
  const start = at(fromMs);
  const end = at(toMs);
  return start == null || end == null ? null : end - start;
}

/** How many of a guided run's paced parts were run inside their pace range. */
export function phasesOnTarget(workout: RunWorkout, points: readonly RunPoint[], easyPaceSecPerKm: number | null): { hit: number; total: number } | null {
  if (!easyPaceSecPerKm || points.length < 2) return null;
  const line = activeTimeline(points);
  let hit = 0;
  let total = 0;
  let startMs = 0;
  for (const phase of workout.phases) {
    const endMs = startMs + phase.seconds * 1000;
    const kind = bandKindFor(phase);
    if (kind && phase.seconds >= 60) {
      // Skip the first 20 s of each part: everyone takes a moment to change pace.
      const meters = distanceBetween(line, startMs + 20_000, endMs);
      if (meters != null && meters > 50) {
        total += 1;
        const pace = (endMs - startMs - 20_000) / meters;
        if (paceVerdict(pace, bandFor(kind, easyPaceSecPerKm)) === 'on') hit += 1;
      }
    }
    startMs = endMs;
  }
  return total ? { hit, total } : null;
}
