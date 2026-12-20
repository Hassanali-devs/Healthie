import { displaySpeed, paceSecForUnit } from '@flex/fitness-engine';
import { useRunStore } from '../run/store';
import { voiceCoach } from './coach';
import type { VoiceFlag } from './lines';

type RunState = ReturnType<typeof useRunStore.getState>;

/** Pace nudges at most this often, and only once the first split gives us a baseline. */
const PACE_CUE_MS = 3 * 60_000;
const MILESTONE_MS = 10 * 60_000;

type Tracker = {
  runId: string;
  lastSplit: number;
  lastSplitAtMs: number;
  lastSplitPace: number | null;
  lastMilestone: number;
  lastPaceCueAt: number;
  halfway: boolean;
  reached: boolean;
  phaseIndex: number;
};

let tracker: Tracker | null = null;

function goalOf(state: RunState): { kind: 'distance' | 'time'; value: number } | null {
  const goal = state.setup?.goal;
  if (!goal || goal.kind === 'open' || !goal.value || goal.value <= 0) return null;
  return { kind: goal.kind, value: goal.value };
}

function track(state: RunState, fresh: boolean): Tracker {
  return {
    runId: state.runId!,
    lastSplit: fresh ? 0 : state.splitsCompleted,
    lastSplitAtMs: fresh ? 0 : state.durationMs,
    lastSplitPace: null,
    lastMilestone: Math.floor(state.durationMs / MILESTONE_MS),
    lastPaceCueAt: state.durationMs,
    halfway: false,
    reached: false,
    phaseIndex: state.phaseIndex,
  };
}

function coached(state: RunState): boolean {
  return state.setup?.audioCues !== false;
}

function distanceUnit(state: RunState): 'km' | 'mi' {
  return state.setup?.distanceUnit === 'mi' ? 'mi' : 'km';
}

function spokenPace(secPerKm: number | null | undefined, unit: 'km' | 'mi'): number | null {
  if (secPerKm == null) return null;
  return paceSecForUnit(secPerKm, unit);
}

/** "Uphill! Drive your knees. 45 seconds." plus the belt settings on a treadmill. */
function cuePhase(state: RunState) {
  const phase = state.workout?.phases[state.phaseIndex];
  if (!phase) {
    voiceCoach.cue('runWorkoutDone');
    return;
  }
  const flags: VoiceFlag[] = [`phase:${phase.cue}`];
  if (phase.brief) flags.push('brief');
  const belt = state.indoorSource === 'treadmill';
  voiceCoach.cue('runPhase', {
    flags,
    vars: {
      phaseSec: phase.seconds,
      ...(belt ? { beltSpeed: displaySpeed(phase.kmh, distanceUnit(state)), beltIncline: phase.inclinePct } : null),
    },
  });
}

function onChange(state: RunState, prev: RunState) {
  if (!state.runId) {
    if (prev.runId && prev.status !== 'finished') voiceCoach.stop();
    tracker = null;
    return;
  }
  if (!coached(state)) return;

  if (!tracker || tracker.runId !== state.runId) {
    if (state.status !== 'active' && state.status !== 'paused') return;
    const fresh = state.durationMs < 3_000;
    tracker = track(state, fresh);
    const goal = goalOf(state);
    if (fresh && state.workout) {
      cuePhase(state);
    } else if (fresh) {
      const flags: VoiceFlag[] = [];
      if (goal?.kind === 'distance') flags.push('goalDistance');
      if (goal?.kind === 'time') flags.push('goalTime');
      if (state.kind === 'indoor') flags.push('indoor');
      flags.push(distanceUnit(state));
      voiceCoach.cue('runStart', { flags, vars: { goalKind: goal?.kind, goalValue: goal?.value, distanceUnit: distanceUnit(state) } });
    } else {
      voiceCoach.cue('runResume', { vars: { distanceM: state.distanceM, timeMs: state.durationMs, distanceUnit: distanceUnit(state) } });
    }
    return;
  }

  if (prev.status === 'active' && state.status === 'paused') {
    voiceCoach.cue('runPause');
    return;
  }
  if (prev.status === 'paused' && state.status === 'active') {
    voiceCoach.cue('runResumed');
    return;
  }
  if (state.status === 'finished' && prev.status !== 'finished') {
    voiceCoach.cue('runFinish', {
      vars: { distanceM: state.distanceM, timeMs: state.durationMs, avgPace: spokenPace(state.avgPaceSecPerKm, distanceUnit(state)), distanceUnit: distanceUnit(state) },
    });
    tracker = null;
    return;
  }
  if (state.status !== 'active') return;

  const t = tracker;
  if (state.workout && state.phaseIndex !== t.phaseIndex) {
    t.phaseIndex = state.phaseIndex;
    cuePhase(state);
  }
  if (state.splitsCompleted > t.lastSplit) {
    const km = state.splitsCompleted;
    const kms = km - t.lastSplit;
    const splitPace = (state.durationMs - t.lastSplitAtMs) / 1000 / kms;
    const flags: VoiceFlag[] = [];
    if (km === 1) flags.push('firstKm');
    else if (t.lastSplitPace != null && splitPace < t.lastSplitPace - 5) flags.push('fasterSplit');
    else if (t.lastSplitPace != null && splitPace > t.lastSplitPace + 10) flags.push('slowerSplit');
    voiceCoach.cue('kmSplit', {
      flags,
      vars: { km, splitPace, timeMs: state.durationMs, distanceUnit: distanceUnit(state) },
    });
    t.lastSplit = km;
    t.lastSplitAtMs = state.durationMs;
    t.lastSplitPace = splitPace;
    t.lastPaceCueAt = state.durationMs;
  }

  const goal = goalOf(state);
  if (goal) {
    const done = goal.kind === 'distance' ? state.distanceM / (goal.value * 1000) : state.durationMs / (goal.value * 60_000);
    if (!t.reached && done >= 1) {
      t.reached = true;
      t.halfway = true;
      voiceCoach.cue('goalReached', { vars: { goalKind: goal.kind, goalValue: goal.value } });
    } else if (!t.halfway && done >= 0.5) {
      t.halfway = true;
      voiceCoach.cue('goalHalfway', {
        vars:
          goal.kind === 'distance'
            ? { leftM: Math.max(0, goal.value * 1000 - state.distanceM), distanceUnit: distanceUnit(state) }
            : { leftMs: Math.max(0, goal.value * 60_000 - state.durationMs), distanceUnit: distanceUnit(state) },
      });
    }
  }

  const milestone = Math.floor(state.durationMs / MILESTONE_MS);
  if (milestone > t.lastMilestone) {
    t.lastMilestone = milestone;
    voiceCoach.cue('timeMilestone', {
      vars: { timeMs: milestone * MILESTONE_MS, distanceM: state.distanceM, distanceUnit: distanceUnit(state) },
    });
  }

  const treadmill = state.kind === 'indoor' && state.indoorSource === 'treadmill';
  // Guided runs change pace on purpose; a "you're slowing" nudge would contradict the plan.
  if (!treadmill && !state.workout && t.lastSplit >= 1 && state.durationMs - t.lastPaceCueAt > PACE_CUE_MS) {
    const now = state.currentPaceSecPerKm;
    const avg = state.avgPaceSecPerKm;
    if (now && avg) {
      if (now > avg * 1.12) {
        t.lastPaceCueAt = state.durationMs;
        voiceCoach.cue('paceDrop');
      } else if (now < avg * 0.9) {
        t.lastPaceCueAt = state.durationMs;
        voiceCoach.cue('paceUp');
      }
    }
  }
}

/** Coaches every run (outdoor and indoor) from the live run store. Returns an unsubscribe. */
export function startRunVoice(): () => void {
  return useRunStore.subscribe(onChange);
}
