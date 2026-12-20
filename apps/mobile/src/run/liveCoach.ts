import { HEART_FRESH_MS, paceTick } from '@/src/voice/runVoice';
import { paceVerdict, type PaceBand, type PaceVerdict } from './paceZones';
import type { useRunStore } from './store';

type RunState = ReturnType<typeof useRunStore.getState>;

/** Heart rate to show, or null when there's no live reading (no Watch, or the last one is stale). */
export function liveHeart(state: Pick<RunState, 'heartBpm' | 'heartAt'>, now = Date.now()): number | null {
  return state.heartAt != null && now - state.heartAt <= HEART_FRESH_MS ? state.heartBpm : null;
}

/** The current part's pace range and how the runner is doing against it. */
export function liveTarget(state: RunState): { band: PaceBand; verdict: PaceVerdict | null } | null {
  if (state.status !== 'active' && state.status !== 'paused') return null;
  const tick = paceTick(state);
  if (!tick.band || tick.belt) return null;
  return { band: tick.band, verdict: tick.paceSecPerKm != null && state.status === 'active' ? paceVerdict(tick.paceSecPerKm, tick.band) : null };
}
