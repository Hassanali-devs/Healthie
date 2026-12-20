import { useEffect, useRef } from 'react';
import { FlexWatch, type WatchMessage, type WatchOut } from '@/modules/flex-watch';
import { startWatchRun } from '@/src/health/healthkit';
import { formatDistance, formatPaceFor, paceSecPerKm, paceUnit } from './metrics';
import { useRunStore } from './store';
import { clock, phaseAt } from './workouts/engine';

type RunState = ReturnType<typeof useRunStore.getState>;

export type WatchControls = {
  pause: () => void;
  resume: () => void;
  skip: () => void;
  finish: () => void;
  /** "Keep going" on a question the phone asked. */
  keep: () => void;
};

const SEND_EVERY_MS = 5_000;
/** Runs the Watch app was already opened for, so a remount doesn't open it again. */
const opened = new Set<string>();

/** What the phone is asking, in the words the run screen uses. */
function promptOf(state: RunState): string {
  if (state.askTreadmill) return 'Still on the treadmill?';
  if (state.status !== 'paused') return '';
  if (state.pausedBy === 'vehicle') return 'Looks like you’re in a vehicle. Your run is paused.';
  if (state.pausedBy === 'auto') return 'Paused while you’re stopped. Still running?';
  return '';
}

/** The run as the Watch shows it. Plain values only. */
export function watchState(state: RunState): WatchOut {
  const unit = state.setup?.distanceUnit ?? 'km';
  const guided = state.workout ? phaseAt(state.workout, state.durationMs) : null;
  const rep = guided?.phase?.rep && guided.phase.reps ? ` ${guided.phase.rep}/${guided.phase.reps}` : '';
  const pace = state.currentPaceSecPerKm ?? paceSecPerKm(state.distanceM, state.durationMs);
  return {
    type: 'state',
    status: state.status === 'paused' ? 'paused' : state.status === 'active' ? 'active' : 'finished',
    elapsedMs: state.durationMs,
    distance: formatDistance(state.distanceM, unit),
    distanceUnit: unit,
    pace: formatPaceFor(pace, unit),
    paceUnit: paceUnit(unit),
    part: guided?.phase ? `${guided.phase.label}${rep}` : '',
    next: guided?.next ? `Next: ${guided.next.label} ${clock(guided.next.seconds)}` : '',
    partKey: state.workout ? String(state.phaseIndex) : '',
    canSkip: !!guided?.phase && state.status === 'active',
    prompt: promptOf(state),
  };
}

/** Tells the Watch the run is over, so it saves the workout to Apple Health. */
export function endWatchRun(): void {
  if (!FlexWatch) return;
  FlexWatch.send({ type: 'state', status: 'finished', elapsedMs: 0, distance: '', distanceUnit: '', pace: '', paceUnit: '', part: '', next: '', partKey: '', canSkip: false, prompt: '' });
  FlexWatch.send({ type: 'end' });
}

/**
 * Links a live run to the FLEX Watch app: opens it once per run, passes its heart rate into the run,
 * sends the run back every few seconds (and at once when a part changes), and takes its button taps.
 */
export function useWatchLink(controls: WatchControls): void {
  const latest = useRef(controls);
  useEffect(() => {
    latest.current = controls;
  });
  const runId = useRunStore((state) => state.runId);
  const kind = useRunStore((state) => state.kind);

  useEffect(() => {
    if (!FlexWatch || !runId) return;
    const watch = FlexWatch;
    watch.activate();
    if (!opened.has(runId) && watch.status().installed) {
      opened.add(runId);
      void startWatchRun(kind === 'indoor');
    }

    const subscription = watch.addListener('onWatchMessage', (message: WatchMessage) => {
      if (message.type === 'heart') {
        useRunStore.getState().recordHeart(message.bpm, message.at);
        return;
      }
      if (message.type === 'ready') {
        watch.send(watchState(useRunStore.getState()));
        return;
      }
      if (message.type === 'command') latest.current[message.action]?.();
    });

    let last = '';
    const send = () => {
      const state = useRunStore.getState();
      if (state.status !== 'active' && state.status !== 'paused') return;
      const next = watchState(state);
      last = `${next.status}|${next.partKey}|${next.prompt}`;
      watch.send(next);
    };
    send();
    const timer = setInterval(send, SEND_EVERY_MS);
    // A new part, a pause or a question goes over at once, so the wrist tap lands on time.
    const unsubscribe = useRunStore.subscribe((state) => {
      if (state.status !== 'active' && state.status !== 'paused') return;
      const key = `${state.status === 'paused' ? 'paused' : 'active'}|${state.workout ? String(state.phaseIndex) : ''}|${promptOf(state)}`;
      if (key !== last) send();
    });

    return () => {
      subscription.remove();
      clearInterval(timer);
      unsubscribe();
    };
  }, [runId, kind]);
}
