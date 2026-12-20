import { displaySpeed, paceSecForUnit } from '@flex/fitness-engine';
import { currentPaceSecPerKm } from '../run/metrics';
import { bandFor, bandKindFor, createPaceCoach, type PaceBand, type PaceCue, type PaceTick } from '../run/paceZones';
import { useRunStore } from '../run/store';
import { phaseAt } from '../run/workouts/engine';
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
  paceCoach: ReturnType<typeof createPaceCoach>;
  lastPaceEvalAt: number;
};

let tracker: Tracker | null = null;

/** A heart-rate reading counts as live for this long. */
export const HEART_FRESH_MS = 15_000;

const PACE_EVENTS: Record<PaceCue, Parameters<typeof voiceCoach.cue>[0]> = {
  paceTooFast: 'runPaceFast',
  paceTooSlow: 'runPaceSlow',
  paceOnTarget: 'runPaceOn',
  hrHigh: 'runHrHigh',
  walkingInRun: 'runWalking',
  runningInWalk: 'runWalkNow',
};

/** Free runs with a pace goal are coached to within 4% of it. */
function goalBand(secPerKm: number | null | undefined): PaceBand | null {
  if (!secPerKm || secPerKm <= 0) return null;
  return { fastSecPerKm: Math.round(secPerKm * 0.96), slowSecPerKm: Math.round(secPerKm * 1.04) };
}

/** Everything the pace coach needs for this moment of the run. */
export function paceTick(state: RunState, now = Date.now()): PaceTick {
  const coach = state.setup?.coach ?? null;
  const fresh = state.heartAt != null && now - state.heartAt <= HEART_FRESH_MS ? state.heartBpm : null;
  const belt = state.kind === 'indoor' && state.indoorSource === 'treadmill';
  const pace = state.kind === 'outdoor' ? currentPaceSecPerKm(state.points, 30) : state.currentPaceSecPerKm;
  const base = {
    t: state.durationMs,
    paceSecPerKm: pace,
    movement: state.movement,
    bpm: fresh,
    maxHr: coach?.maxHr ?? 185,
    hrCapPct: coach?.hrCapPct ?? 0.9,
    belt,
  };
  if (state.workout) {
    const at = phaseAt(state.workout, state.durationMs);
    const phase = at.phase;
    const phaseStartMs = state.workout.phases.slice(0, at.index).reduce((sum, item) => sum + item.seconds * 1000, 0);
    const kind = phase ? bandKindFor(phase) : null;
    return {
      ...base,
      phaseIndex: at.index,
      phaseStartMs,
      phaseSeconds: phase?.seconds ?? 0,
      band: kind && coach?.easyPaceSecPerKm ? bandFor(kind, coach.easyPaceSecPerKm) : null,
      bandKind: kind,
      walkPhase: phase?.effort === 'walk' || phase?.cue === 'walk',
      allOut: phase?.effort === 'max',
    };
  }
  const band = goalBand(state.setup?.paceGoalSecPerKm);
  return { ...base, phaseIndex: 0, phaseStartMs: 0, phaseSeconds: 24 * 3600, band, bandKind: band ? 'steady' : null, walkPhase: false, allOut: false };
}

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
    paceCoach: createPaceCoach(),
    lastPaceEvalAt: -Infinity,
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
      if (state.setup?.coach?.safetyLine) voiceCoach.cue('runSafety');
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
    voiceCoach.cue(state.pausedBy === 'vehicle' ? 'runVehicle' : state.pausedBy === 'auto' ? 'runAutoPause' : 'runPause');
    return;
  }
  if (state.status === 'paused' && prev.pausedBy === 'auto' && state.pausedBy === 'vehicle') {
    voiceCoach.cue('runVehicle');
    return;
  }
  if (prev.status === 'paused' && state.status === 'active') {
    voiceCoach.cue(prev.pausedBy === 'auto' ? 'runAutoResume' : 'runResumed');
    return;
  }
  if (state.askTreadmill && !prev.askTreadmill) {
    voiceCoach.cue('runStillThere');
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

  // Pace targets, heart rate and walking checks, once a second.
  if (state.durationMs - t.lastPaceEvalAt >= 1000) {
    t.lastPaceEvalAt = state.durationMs;
    const cue = t.paceCoach(paceTick(state));
    if (cue) {
      voiceCoach.cue(PACE_EVENTS[cue]);
      if (cue !== 'paceOnTarget') t.lastPaceCueAt = state.durationMs;
      return;
    }
  }

  const treadmill = state.kind === 'indoor' && state.indoorSource === 'treadmill';
  // Guided runs change pace on purpose, and a pace goal has its own cues above.
  if (!treadmill && !state.workout && !state.setup?.paceGoalSecPerKm && t.lastSplit >= 1 && state.durationMs - t.lastPaceCueAt > PACE_CUE_MS) {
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
