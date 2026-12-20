/**
 * What the runner is doing right now, from GPS speed and step cadence: running, walking, stopped, or
 * riding in a vehicle. A label only changes after the new reading has held for a while, so one bad
 * GPS fix or a pause at a crossing doesn't flip it.
 */
export type Movement = 'running' | 'walking' | 'stopped' | 'vehicle';

export type MoveSample = {
  /** Epoch or monotonic ms. */
  t: number;
  /** GPS speed in m/s; null when there's no usable fix (indoors, or GPS lost). */
  speedMps: number | null;
  accuracyM?: number | null;
  /** Total steps since the run started; null when the step counter isn't available. */
  steps: number | null;
};

/** Below this a person is standing still, GPS jitter included. */
export const STOP_MPS = 0.6;
/** Faster than anyone keeps up on foot for 20 s with no steps: 25 km/h. */
export const VEHICLE_MPS = 7;
/** Faster than any human at all: 43 km/h. */
export const CAR_ONLY_MPS = 12;
/** Jogging starts around here (about 8 km/h) when there's no cadence to go by. */
const RUN_MPS = 2.2;
const RUN_SPM = 140;
const STILL_SPM = 20;
const NO_STEPS_SPM = 30;

/** How long a new reading must hold before the label changes. */
export const HOLD_MS: Record<Movement, number> = {
  stopped: 8_000,
  vehicle: 20_000,
  walking: 10_000,
  running: 6_000,
};
/** Out of a stop, moving again counts quickly so auto-resume feels instant. */
const RESUME_MS = 3_000;
const CAR_ONLY_HOLD_MS = 3_000;
const CADENCE_WINDOW_MS = 10_000;
const SPEED_WINDOW_MS = 5_000;
const MAX_ACCURACY_M = 35;

type Tracker = {
  current: Movement;
  candidate: Movement | null;
  since: number;
  samples: MoveSample[];
};

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Steps per minute over the last 10 s, or null without a step counter. */
export function cadenceOf(samples: MoveSample[], now: number): number | null {
  const withSteps = samples.filter((sample) => sample.steps != null && now - sample.t <= CADENCE_WINDOW_MS);
  if (withSteps.length < 2) return null;
  const first = withSteps[0]!;
  const last = withSteps[withSteps.length - 1]!;
  const span = last.t - first.t;
  if (span < 3_000) return null;
  return Math.max(0, ((last.steps! - first.steps!) / span) * 60_000);
}

/** Median GPS speed over the last 5 s, ignoring loose fixes. */
export function speedOf(samples: MoveSample[], now: number): number | null {
  const speeds = samples
    .filter((sample) => now - sample.t <= SPEED_WINDOW_MS && sample.speedMps != null && sample.speedMps >= 0 && (sample.accuracyM == null || sample.accuracyM <= MAX_ACCURACY_M))
    .map((sample) => sample.speedMps!);
  return median(speeds);
}

/** The label the latest readings point to, before any hold time. Null when there's nothing to go by. */
export function rawMovement(speed: number | null, cadence: number | null): Movement | null {
  if (speed == null && cadence == null) return null;
  if (speed != null && speed >= CAR_ONLY_MPS) return 'vehicle';
  if (speed != null && speed >= VEHICLE_MPS && (cadence == null || cadence < NO_STEPS_SPM)) return 'vehicle';
  const still = cadence == null || cadence < STILL_SPM;
  if (speed != null && speed < STOP_MPS && still) return 'stopped';
  if (speed == null && cadence != null && cadence < STILL_SPM) return 'stopped';
  if ((cadence != null && cadence >= RUN_SPM) || (speed != null && speed >= RUN_MPS)) return 'running';
  return 'walking';
}

export type MovementTracker = {
  push: (sample: MoveSample) => Movement;
  readonly current: Movement;
  /** When the readings behind the current label began (before the hold time ran). */
  readonly since: number;
  reset: (to?: Movement, at?: number) => void;
};

export function createMovementTracker(start: Movement = 'running', at = 0): MovementTracker {
  const state: Tracker = { current: start, candidate: null, since: at, samples: [] };
  let currentSince = at;
  return {
    get current() {
      return state.current;
    },
    get since() {
      return currentSince;
    },
    reset(to: Movement = 'running', time = 0) {
      state.current = to;
      state.candidate = null;
      state.since = time;
      state.samples = [];
      currentSince = time;
    },
    push(sample: MoveSample) {
      const now = sample.t;
      state.samples.push(sample);
      state.samples = state.samples.filter((item) => now - item.t <= CADENCE_WINDOW_MS);
      const speed = speedOf(state.samples, now);
      const raw = rawMovement(speed, cadenceOf(state.samples, now));
      if (raw == null || raw === state.current) {
        state.candidate = null;
        return state.current;
      }
      if (raw !== state.candidate) {
        state.candidate = raw;
        state.since = now;
      }
      let hold = HOLD_MS[raw];
      if (raw === 'vehicle' && speed != null && speed >= CAR_ONLY_MPS) hold = CAR_ONLY_HOLD_MS;
      if (state.current === 'stopped' && (raw === 'running' || raw === 'walking')) hold = RESUME_MS;
      if (now - state.since >= hold) {
        state.current = raw;
        state.candidate = null;
        currentSince = state.since;
      }
      return state.current;
    },
  };
}

/** Index of the last point recorded on foot before `vehicleSince`, so car distance can be cut. */
export function lastOnFootIndex(points: { recordedAt: string; speed: number | null }[], vehicleSince: number): number {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index]!;
    const at = Date.parse(point.recordedAt);
    if (at <= vehicleSince && (point.speed == null || point.speed < VEHICLE_MPS)) return index;
  }
  return -1;
}
