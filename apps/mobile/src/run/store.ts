import type { SQLiteDatabase } from 'expo-sqlite';
import { Vibration } from 'react-native';
import { create } from 'zustand';
import { fireHaptic } from '@/src/sense/haptics';
import { getCachedSensePrefs } from '@/src/sense/prefs';
import { appendRunHeart, appendRunPoint, deleteRunPointsAfter, discardRunSession, finishRunSession, saveRunHeart, saveRunPrefs, saveRunWorkout, startRunSession, updateRunLive, type RunHeartSample } from './db';
import { createMovementTracker, lastOnFootIndex, type Movement } from './movement';
import { armRunPrompts, cancelRunPrompts } from './prompts';
import { hrSummary } from './paceZones';
import { saveFinishedRunToHealth } from './afterRun';
import { requestMotionAccess, watchSteps, type MotionAccess } from './indoor';
import { isGpsLocked, requestRunLocationPermission, watchRunPoints } from './location';
import {
  currentPaceSecPerKm,
  elevationGainM,
  estimateCadenceSpm,
  defaultStrideM,
  estimateCalories,
  estimateSteps,
  formatDistance,
  formatDuration,
  formatPaceFor,
  paceUnit,
  fuseDistanceM,
  haversineM,
  paceSecPerKm,
  pathDistanceM,
  treadmillKcalPerMin,
  usableFix,
} from './metrics';
import { ensureRunHealthAccess, readActivityWindow } from '@/src/health/healthkit';
import { ensureLiveBrandAssets } from '@/src/liveActivities/brandAssets';
import { endRunLiveActivity, syncRunLiveActivity } from '@/src/liveActivities/runLive';
import { splitMeters, type DistanceUnit } from '@flex/fitness-engine';
import type { GpsLock, IndoorSource, RunKind, RunPoint, RunSessionDetail, RunSetupOptions, RunStatus } from './types';
import { runTypeById } from './workouts/catalog';
import { phaseAt, retargetPhases, skipPhaseAt } from './workouts/engine';
import type { RunWorkout } from './workouts/types';

type Db = SQLiteDatabase;

type LiveRunState = {
  runId: string | null;
  status: RunStatus | 'idle';
  gps: GpsLock;
  points: RunPoint[];
  /** Shown distance: GPS, or Apple Health once it is clearly ahead of GPS. */
  distanceM: number;
  gpsDistanceM: number;
  healthDistanceM: number | null;
  healthSteps: number | null;
  distanceSource: 'gps' | 'health';
  durationMs: number;
  pausedMs: number;
  calories: number;
  steps: number;
  elevGainM: number;
  altitudeM: number | null;
  accuracyM: number | null;
  currentSpeedMps: number | null;
  currentPaceSecPerKm: number | null;
  avgPaceSecPerKm: number | null;
  cadenceSpm: number | null;
  splitsCompleted: number;
  splitM: number;
  weightKg: number | null;
  setup: RunSetupOptions | null;
  lastError: string | null;
  tick: number;
  kind: RunKind;
  indoorSource: IndoorSource | null;
  speedKmh: number;
  inclinePct: number;
  strideM: number;
  motion: MotionAccess | null;
  /** Guided phases; null on a free run. */
  workout: RunWorkout | null;
  /** Current phase; equals `workout.phases.length` once the workout is over. */
  phaseIndex: number;
  /** Who paused the run: you, or FLEX because you stopped or got into a vehicle. Null while running. */
  pausedBy: 'you' | 'auto' | 'vehicle' | null;
  /** What the sensors say you're doing; null before the first reading. */
  movement: Movement | null;
  /** Pause when you stop and resume when you move. */
  autoPause: boolean;
  /** Phone on you on a treadmill, steps stopped for minutes: FLEX asks if you're done. */
  askTreadmill: boolean;
  /** Latest heart rate from the FLEX Watch app, and when it arrived (epoch ms). */
  heartBpm: number | null;
  heartAt: number | null;
  maxHrSeen: number | null;
  /** Elapsed (pause-free) time at which each split was completed. */
  splitTimesMs: number[];
  setAutoPause: (on: boolean) => void;
  /** A heart-rate reading from the Watch. */
  recordHeart: (bpm: number, atMs?: number) => void;
  /** Moves on to the next phase now. */
  skipPhase: (db: Db) => void;
  /** Live treadmill controls; distance re-anchors so earlier segments keep their speed. */
  setTreadmill: (db: Db, userId: string, patch: { speedKmh?: number; inclinePct?: number }) => void;
  configure: (setup: RunSetupOptions) => void;
  prepareGps: () => Promise<GpsLock>;
  begin: (db: Db, userId: string, weightKg?: number | null, opts?: { heightCm?: number | null; strideM?: number | null; distanceUnit?: DistanceUnit; lengthUnit?: 'cm' | 'in' }) => Promise<string>;
  pause: (db: Db) => Promise<void>;
  resume: (db: Db) => Promise<void>;
  lap: () => void;
  finish: (db: Db, weightKg: number | null) => Promise<RunSessionDetail | null>;
  discard: (db: Db) => Promise<void>;
  reset: () => void;
  /** Restore an in-progress session after process kill / cold start. */
  rehydrate: (
    db: Db,
    detail: RunSessionDetail,
    weightKg?: number | null,
    indoor?: { speedKmh: number; inclinePct: number; strideM: number | null; heightCm?: number | null },
    units?: { distanceUnit?: DistanceUnit; lengthUnit?: 'cm' | 'in' },
  ) => Promise<void>;
};

let watchSub: { remove: () => void } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let startedAtMs = 0;
let pauseStartedAtMs: number | null = null;
let accumulatedPauseMs = 0;
let seq = 0;
let lastPersistAt = 0;
let sessionWeightKg: number | null = null;
let runStartedAt: Date | null = null;
let lastHealthAt = 0;
let healthInFlight = false;
const HEALTH_POLL_MS = 15_000;

/* Sensing: what the runner is doing, for auto-pause, vehicle and "still running?". */
let senseTimer: ReturnType<typeof setInterval> | null = null;
const movement = createMovementTracker();
let lastFixAt = 0;
let lastFixSpeed: number | null = null;
let lastFixAccuracy: number | null = null;
/** Every step seen this run, paused or not; only the sensing reads it. */
let rawSteps = 0;
let lastSubSteps = 0;
/** Steps taken while auto-paused within the current step subscription; they don't count toward the run. */
let pausedSubSteps = 0;
let lastStepAt = 0;
let treadmillAsked = false;
let lastResumeAtMs = 0;
let liveDb: Db | null = null;
/** After this long auto-paused, the sensors go off to save battery and it becomes an ordinary pause. */
const AUTO_PAUSE_SENSE_MS = 30 * 60_000;
const TREADMILL_QUIET_MS = 3 * 60_000;

/* Heart rate from the Watch. */
let hrSamples: RunHeartSample[] = [];
let hrPending: RunHeartSample[] = [];
let hrFlushAt = 0;

/* Indoor engine — all distances/energy anchored on the active (pause-free) timeline. */
let stepSub: { remove: () => void } | null = null;
let stepBase = 0;
let stepsSinceSub = 0;
let indoorBaseM = 0;
let indoorBaseKcal = 0;
let indoorBaseMs = 0;
let paceWindow: { t: number; d: number }[] = [];

function clearSteps() {
  stepSub?.remove();
  stepSub = null;
  stepBase += stepsSinceSub;
  stepsSinceSub = 0;
  lastSubSteps = 0;
  pausedSubSteps = 0;
}

function indoorSteps(): number {
  return stepBase + stepsSinceSub;
}

type IndoorSnap = { distanceM: number; calories: number; steps: number; currentPaceSecPerKm: number | null };

function indoorSnapshot(state: Pick<LiveRunState, 'indoorSource' | 'speedKmh' | 'inclinePct' | 'strideM'>, activeMs: number): IndoorSnap {
  const steps = indoorSteps();
  if (state.indoorSource === 'sensor') {
    const distanceM = steps * state.strideM;
    paceWindow.push({ t: activeMs, d: distanceM });
    paceWindow = paceWindow.filter((sample) => activeMs - sample.t <= 30_000);
    const first = paceWindow[0];
    const dd = first ? distanceM - first.d : 0;
    const dt = first ? activeMs - first.t : 0;
    const currentPaceSecPerKm = dd > 8 && dt > 8_000 ? dt / 1000 / (dd / 1000) : null;
    return { distanceM, calories: estimateCalories(distanceM, sessionWeightKg), steps, currentPaceSecPerKm };
  }
  const segMs = Math.max(0, activeMs - indoorBaseMs);
  const distanceM = indoorBaseM + (state.speedKmh / 3.6) * (segMs / 1000);
  const calories = indoorBaseKcal + treadmillKcalPerMin(state.speedKmh, state.inclinePct, sessionWeightKg) * (segMs / 60_000);
  return {
    distanceM,
    calories,
    steps,
    currentPaceSecPerKm: state.speedKmh > 0 ? 3600 / state.speedKmh : null,
  };
}

type Setter = (partial: Partial<LiveRunState>) => void;

/** Changes belt speed/incline; distance re-anchors so earlier segments keep their speed. */
function applyBelt(get: () => LiveRunState, set: Setter, activeMs: number, speedKmh: number, inclinePct: number) {
  const state = get();
  const snap = indoorSnapshot(state, activeMs);
  indoorBaseM = snap.distanceM;
  indoorBaseKcal = snap.calories;
  indoorBaseMs = activeMs;
  set({
    speedKmh,
    inclinePct,
    currentPaceSecPerKm: speedKmh > 0 ? 3600 / speedKmh : null,
    setup: state.setup ? { ...state.setup, indoor: { source: 'treadmill', speedKmh, inclinePct } } : state.setup,
  });
}

let lastTickSecond = -1;

/** Strong enough to feel in a pocket. */
function buzz() {
  if (getCachedSensePrefs().haptics) Vibration.vibrate();
}

/** Moves the guided workout along the run clock. Late ticks land on the right phase and only announce that one. */
function advancePhase(get: () => LiveRunState, set: Setter, activeMs: number) {
  const { workout, phaseIndex, indoorSource } = get();
  if (!workout) return;
  const at = phaseAt(workout, activeMs);
  if (at.index === phaseIndex) {
    const second = Math.ceil(at.remainingMs / 1000);
    if (at.phase && at.phase.seconds >= 20 && second <= 3 && second > 0 && second !== lastTickSecond) void fireHaptic('tick');
    lastTickSecond = second;
    return;
  }
  lastTickSecond = -1;
  if (at.phase && indoorSource === 'treadmill') applyBelt(get, set, activeMs, at.phase.kmh, at.phase.inclinePct);
  set({ phaseIndex: at.index });
  buzz();
  const state = get();
  syncLive(state, 'active', state.distanceM, activeMs, state.calories, 0);
}

function attachSteps(get: () => LiveRunState) {
  clearSteps();
  if (get().motion !== 'granted') return;
  stepSub = watchSteps((n) => {
    const delta = n - lastSubSteps;
    lastSubSteps = n;
    if (delta > 0) {
      rawSteps += delta;
      lastStepAt = Date.now();
    }
    if (get().status === 'active') stepsSinceSub = n - pausedSubSteps;
    else if (delta > 0) pausedSubSteps += delta;
  });
}

function startIndoorTicker(db: Db, get: () => LiveRunState, set: (partial: Partial<LiveRunState>) => void) {
  clearTimer();
  timer = setInterval(() => {
    const state = get();
    if (state.status !== 'active' || !state.runId) return;
    const durationMs = elapsedNow();
    advancePhase(get, set, durationMs);
    const snap = indoorSnapshot(get(), durationMs);
    set({
      durationMs,
      distanceM: snap.distanceM,
      calories: snap.calories,
      steps: snap.steps,
      currentPaceSecPerKm: snap.currentPaceSecPerKm,
      avgPaceSecPerKm: paceSecPerKm(snap.distanceM, durationMs),
      cadenceSpm: snap.steps > 0 ? estimateCadenceSpm(snap.steps, durationMs) : null,
      splitsCompleted: Math.floor(snap.distanceM / (state.splitM || 1000)),
      splitTimesMs: withSplitTimes(state, Math.floor(snap.distanceM / (state.splitM || 1000)), durationMs),
      tick: state.tick + 1,
    });
    syncLive({ setup: state.setup, currentPaceSecPerKm: snap.currentPaceSecPerKm }, 'active', snap.distanceM, durationMs, snap.calories);
    if (Date.now() - lastPersistAt > 4000) {
      lastPersistAt = Date.now();
      void updateRunLive(db, state.runId, { distanceM: snap.distanceM, durationMs, calories: snap.calories, steps: snap.steps });
    }
  }, 500);
}

function clearTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function clearWatch() {
  watchSub?.remove();
  watchSub = null;
}

function elapsedNow(): number {
  if (!startedAtMs) return 0;
  const pauseExtra = pauseStartedAtMs != null ? Date.now() - pauseStartedAtMs : 0;
  return Math.max(0, Date.now() - startedAtMs - accumulatedPauseMs - pauseExtra);
}

function timerAnchorMs(): number {
  return startedAtMs + accumulatedPauseMs;
}

/** The Watch's reading while it's under 15 s old (the same rule as the live card). Inlined: the voice module imports this store. */
function freshHeart(state: Pick<LiveRunState, 'heartBpm' | 'heartAt'>): number | null {
  return state.heartAt != null && Date.now() - state.heartAt <= 15_000 ? state.heartBpm : null;
}

function syncLive(
  state: Pick<LiveRunState, 'setup' | 'currentPaceSecPerKm'>,
  status: 'active' | 'paused',
  distanceM: number,
  durationMs: number,
  calories: number,
  throttleMs?: number,
) {
  syncRunLiveActivity(
    {
      status,
      distanceM,
      durationMs,
      calories,
      currentPaceSecPerKm: state.currentPaceSecPerKm,
      goal: state.setup?.goal ?? null,
      timerStartMs: startedAtMs ? timerAnchorMs() : undefined,
      kind: state.setup?.kind ?? 'outdoor',
      distanceUnit: state.setup?.distanceUnit ?? 'km',
      workout: useRunStore.getState().workout,
      heartBpm: freshHeart(useRunStore.getState()),
    },
    throttleMs,
  );
}

function derivedFrom(points: RunPoint[], distanceM: number, durationMs: number, weightKg: number | null, healthSteps: number | null = null, splitM = 1000) {
  const counted = useRunStore.getState().motion === 'granted' ? indoorSteps() : 0;
  const steps = counted > 0 ? counted : healthSteps != null && healthSteps > 0 ? healthSteps : estimateSteps(distanceM);
  return {
    elevGainM: elevationGainM(points),
    calories: estimateCalories(distanceM, weightKg, runTypeById(useRunStore.getState().workout?.typeId)?.walking),
    steps,
    currentPaceSecPerKm: currentPaceSecPerKm(points),
    avgPaceSecPerKm: paceSecPerKm(distanceM, durationMs),
    cadenceSpm: estimateCadenceSpm(steps, durationMs),
    splitsCompleted: Math.floor(distanceM / splitM),
    altitudeM: points.length ? points[points.length - 1]!.altitude : null,
    accuracyM: points.length ? points[points.length - 1]!.accuracy : null,
  };
}

const idleSlice = {
  runId: null as string | null,
  status: 'idle' as const,
  gps: 'unknown' as GpsLock,
  points: [] as RunPoint[],
  distanceM: 0,
  gpsDistanceM: 0,
  healthDistanceM: null as number | null,
  healthSteps: null as number | null,
  distanceSource: 'gps' as 'gps' | 'health',
  durationMs: 0,
  pausedMs: 0,
  calories: 0,
  steps: 0,
  elevGainM: 0,
  altitudeM: null as number | null,
  accuracyM: null as number | null,
  currentSpeedMps: null as number | null,
  currentPaceSecPerKm: null as number | null,
  avgPaceSecPerKm: null as number | null,
  cadenceSpm: null as number | null,
  splitsCompleted: 0,
  splitM: 1000,
  weightKg: null as number | null,
  setup: null as RunSetupOptions | null,
  lastError: null as string | null,
  tick: 0,
  kind: 'outdoor' as RunKind,
  indoorSource: null as IndoorSource | null,
  speedKmh: 9,
  inclinePct: 1,
  strideM: 1,
  motion: null as MotionAccess | null,
  workout: null as RunWorkout | null,
  phaseIndex: 0,
  pausedBy: null as 'you' | 'auto' | 'vehicle' | null,
  movement: null as Movement | null,
  autoPause: true,
  askTreadmill: false,
  heartBpm: null as number | null,
  heartAt: null as number | null,
  maxHrSeen: null as number | null,
  splitTimesMs: [] as number[],
};

/** Adds the elapsed time for any splits completed since the last update. */
function withSplitTimes(state: Pick<LiveRunState, 'splitTimesMs'>, splitsCompleted: number, durationMs: number): number[] {
  if (splitsCompleted <= state.splitTimesMs.length) return state.splitTimesMs;
  const next = [...state.splitTimesMs];
  while (next.length < splitsCompleted) next.push(durationMs);
  return next;
}

function resetIndoorEngine() {
  clearSteps();
  stepBase = 0;
  stepsSinceSub = 0;
  indoorBaseM = 0;
  indoorBaseKcal = 0;
  indoorBaseMs = 0;
  paceWindow = [];
}

/** Pulls the run window from Apple Health and re-fuses the shown distance. */
async function pollHealth(get: () => LiveRunState, set: (partial: Partial<LiveRunState>) => void, force = false) {
  if (!runStartedAt || healthInFlight) return;
  if (!force && Date.now() - lastHealthAt < HEALTH_POLL_MS) return;
  healthInFlight = true;
  lastHealthAt = Date.now();
  try {
    const runId = get().runId;
    const window = await readActivityWindow(runStartedAt, new Date());
    const state = get();
    if (state.runId !== runId || state.status === 'idle') return;
    const fused = fuseDistanceM(state.gpsDistanceM, window.distanceM);
    set({ healthDistanceM: window.distanceM, healthSteps: window.steps, distanceM: fused.distanceM, distanceSource: fused.source });
  } finally {
    healthInFlight = false;
  }
}

async function attachWatch(
  db: Db,
  runId: string,
  get: () => LiveRunState,
  set: (partial: Partial<LiveRunState>) => void,
) {
  watchSub = await watchRunPoints((batch) => {
    const state = get();
    if (state.runId !== runId || !batch.length) return;
    const latest = batch[batch.length - 1]!;
    lastFixAt = Date.now();
    lastFixSpeed = latest.speed != null && latest.speed >= 0 ? latest.speed : null;
    lastFixAccuracy = latest.accuracy;
    // While auto-paused the GPS keeps running so FLEX can tell when you move again, but no route is drawn.
    if (state.status !== 'active') return;
    const point = latest;
    const locked = isGpsLocked(point);
    const added: RunPoint[] = [];
    for (const fix of batch) {
      if (!usableFix(fix)) continue;
      const prev = added[added.length - 1] ?? state.points[state.points.length - 1];
      if (prev && haversineM(prev, fix) < 2) continue;
      added.push(fix);
      seq += 1;
      void appendRunPoint(db, runId, fix, seq);
    }
    const nextPoints = added.length ? [...state.points, ...added] : state.points;
    const gpsDistanceM = added.length ? pathDistanceM(nextPoints) : state.gpsDistanceM;
    const fused = fuseDistanceM(gpsDistanceM, state.healthDistanceM);
    const distanceM = fused.distanceM;
    const durationMs = elapsedNow();
    const derived = derivedFrom(nextPoints, distanceM, durationMs, sessionWeightKg, state.healthSteps, state.splitM || 1000);
    set({
      points: nextPoints,
      distanceM,
      gpsDistanceM,
      distanceSource: fused.source,
      durationMs,
      ...derived,
      splitTimesMs: withSplitTimes(state, derived.splitsCompleted, durationMs),
      currentSpeedMps: point.speed,
      altitudeM: point.altitude,
      accuracyM: point.accuracy,
      gps: locked ? 'locked' : 'searching',
      tick: state.tick + 1,
    });
    syncLive({ setup: state.setup, currentPaceSecPerKm: derived.currentPaceSecPerKm }, 'active', distanceM, durationMs, derived.calories);
    if (Date.now() - lastPersistAt > 4000) {
      lastPersistAt = Date.now();
      void updateRunLive(db, runId, {
        distanceM,
        durationMs,
        calories: derived.calories,
        steps: derived.steps,
        elevGainM: derived.elevGainM,
      });
    }
  });
}

function startTicker(get: () => LiveRunState, set: (partial: Partial<LiveRunState>) => void) {
  clearTimer();
  timer = setInterval(() => {
    const state = get();
    if (state.status !== 'active') return;
    const durationMs = elapsedNow();
    const derived = derivedFrom(state.points, state.distanceM, durationMs, sessionWeightKg, state.healthSteps, state.splitM || 1000);
    set({
      durationMs,
      ...derived,
      splitTimesMs: withSplitTimes(state, derived.splitsCompleted, durationMs),
      tick: state.tick + 1,
    });
    advancePhase(get, set, durationMs);
    void pollHealth(get, set);
    syncLive(
      { setup: state.setup, currentPaceSecPerKm: derived.currentPaceSecPerKm },
      'active',
      state.distanceM,
      durationMs,
      derived.calories,
    );
  }, 250);
}

function stopSensing() {
  if (senseTimer) clearInterval(senseTimer);
  senseTimer = null;
}

/** Sends any buffered heart-rate readings to the database. */
function flushHeart(runId: string | null, force = false) {
  if (!liveDb || !runId || !hrPending.length) return;
  if (!force && Date.now() - hrFlushAt < 10_000) return;
  hrFlushAt = Date.now();
  const batch = hrPending;
  hrPending = [];
  void appendRunHeart(liveDb, runId, batch);
}

/**
 * FLEX paused the run: you stopped (`auto`) or you're in a vehicle. The clock is backdated to the moment
 * you stopped. On a vehicle pause the car stretch is cut from the route and the sensors go off, since it
 * only resumes when you say so; on an auto-pause they keep running so it can resume on its own.
 */
async function autoPauseRun(get: () => LiveRunState, set: Setter, by: 'auto' | 'vehicle', sinceMs: number) {
  const state = get();
  if (!state.runId || state.status !== 'active' || !liveDb) return;
  const db = liveDb;
  const runId = state.runId;
  pauseStartedAtMs = Math.min(Date.now(), Math.max(sinceMs, lastResumeAtMs, startedAtMs));
  const durationMs = elapsedNow();
  let patch: Partial<LiveRunState> = {};
  if (by === 'vehicle') {
    clearWatch();
    clearTimer();
    clearSteps();
    stopSensing();
    const keep = lastOnFootIndex(state.points, sinceMs);
    if (keep < state.points.length - 1) {
      const points = state.points.slice(0, keep + 1);
      const gpsDistanceM = pathDistanceM(points);
      const fused = fuseDistanceM(gpsDistanceM, null);
      patch = { points, gpsDistanceM, distanceM: fused.distanceM, distanceSource: 'gps', healthDistanceM: null };
      const cut = points[points.length - 1]?.recordedAt ?? new Date(startedAtMs).toISOString();
      void deleteRunPointsAfter(db, runId, cut);
    }
  }
  const snap = { ...get(), ...patch };
  const derived = state.kind === 'indoor' ? null : derivedFrom(snap.points, snap.distanceM, durationMs, sessionWeightKg, snap.healthSteps, snap.splitM || 1000);
  set({ ...patch, ...(derived ?? {}), status: 'paused', pausedBy: by, pausedMs: accumulatedPauseMs, durationMs, currentPaceSecPerKm: null });
  const after = get();
  await updateRunLive(db, runId, { status: 'paused', pausedMs: accumulatedPauseMs, durationMs, distanceM: after.distanceM, calories: after.calories, steps: after.steps });
  syncLive({ setup: after.setup, currentPaceSecPerKm: null }, 'paused', after.distanceM, durationMs, after.calories, 0);
  void fireHaptic('warn');
  void armRunPrompts(by);
}

/** Moving again after an auto-pause: the run picks up where it was, sensors already running. */
async function autoResumeRun(get: () => LiveRunState, set: Setter) {
  const state = get();
  if (!state.runId || state.status !== 'paused' || state.pausedBy !== 'auto' || !liveDb) return;
  if (pauseStartedAtMs != null) {
    accumulatedPauseMs += Date.now() - pauseStartedAtMs;
    pauseStartedAtMs = null;
  }
  lastResumeAtMs = Date.now();
  paceWindow = [];
  set({ status: 'active', pausedBy: null, pausedMs: accumulatedPauseMs });
  await updateRunLive(liveDb, state.runId, { status: 'active', pausedMs: accumulatedPauseMs });
  const snap = get();
  syncLive(snap, 'active', snap.distanceM, snap.durationMs, snap.calories, 0);
  void fireHaptic('commit');
  void cancelRunPrompts();
}

/** Once a second: classify movement, then auto-pause, auto-resume, flag a vehicle, or ask about a quiet treadmill. */
function startSensing(get: () => LiveRunState, set: Setter) {
  stopSensing();
  senseTimer = setInterval(() => {
    const state = get();
    if (!state.runId || (state.status !== 'active' && state.status !== 'paused')) return;
    if (state.status === 'paused' && state.pausedBy !== 'auto') return;
    const now = Date.now();
    flushHeart(state.runId);
    const steps = state.motion === 'granted' ? rawSteps : null;

    if (state.kind === 'indoor' && state.indoorSource === 'treadmill') {
      // The phone may sit on the console, so only ask once it has been on you and the steps stopped.
      if (rawSteps > 100 && now - lastStepAt > TREADMILL_QUIET_MS && !treadmillAsked && state.status === 'active') {
        treadmillAsked = true;
        set({ askTreadmill: true });
        void armRunPrompts('treadmill');
      } else if (treadmillAsked && now - lastStepAt < 10_000) {
        treadmillAsked = false;
        set({ askTreadmill: false });
      }
      return;
    }

    let speed: number | null = null;
    if (state.kind === 'outdoor') speed = lastFixAt && now - lastFixAt <= 4_000 ? lastFixSpeed : lastFixAt ? 0 : null;
    const label = movement.push({ t: now, speedMps: speed, accuracyM: lastFixAccuracy, steps });
    if (label !== state.movement) set({ movement: label });

    if (state.status === 'active') {
      if (label === 'vehicle' && state.kind === 'outdoor') void autoPauseRun(get, set, 'vehicle', movement.since);
      else if (label === 'stopped' && state.autoPause) void autoPauseRun(get, set, 'auto', movement.since);
      return;
    }
    // Auto-paused.
    if (label === 'running' || label === 'walking') {
      void autoResumeRun(get, set);
    } else if (label === 'vehicle' && state.kind === 'outdoor') {
      set({ pausedBy: 'vehicle' });
      clearWatch();
      clearTimer();
      clearSteps();
      stopSensing();
      void armRunPrompts('vehicle');
    } else if (pauseStartedAtMs != null && now - pauseStartedAtMs > AUTO_PAUSE_SENSE_MS) {
      // A long stop: save the battery. It stays paused; resuming is up to you now.
      set({ pausedBy: 'you' });
      clearWatch();
      clearTimer();
      clearSteps();
      stopSensing();
    }
  }, 1000);
}

function resetSensing() {
  stopSensing();
  movement.reset('running', Date.now());
  lastFixAt = 0;
  lastFixSpeed = null;
  lastFixAccuracy = null;
  rawSteps = 0;
  lastSubSteps = 0;
  pausedSubSteps = 0;
  lastStepAt = Date.now();
  treadmillAsked = false;
  lastResumeAtMs = 0;
  hrSamples = [];
  hrPending = [];
  hrFlushAt = 0;
}

export const useRunStore = create<LiveRunState>((set, get) => ({
  ...idleSlice,

  configure: (setup) => set({ setup, autoPause: setup.autoPause !== false }),

  setAutoPause: (on) => {
    const state = get();
    set({ autoPause: on, setup: state.setup ? { ...state.setup, autoPause: on } : state.setup });
  },

  recordHeart: (bpm, atMs = Date.now()) => {
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 240) return;
    const state = get();
    const maxHrSeen = Math.max(state.maxHrSeen ?? 0, Math.round(bpm));
    set({ heartBpm: Math.round(bpm), heartAt: atMs, maxHrSeen });
    if (!state.runId || state.status !== 'active') return;
    const sample = { t: atMs, bpm: Math.round(bpm) };
    hrSamples.push(sample);
    hrPending.push(sample);
    flushHeart(state.runId);
  },

  setTreadmill: (db, userId, patch) => {
    const state = get();
    if (state.kind !== 'indoor' || state.indoorSource !== 'treadmill') return;
    const speedKmh = Math.max(0, Math.min(25, Math.round((patch.speedKmh ?? state.speedKmh) * 10) / 10));
    const inclinePct = Math.max(0, Math.min(15, Math.round((patch.inclinePct ?? state.inclinePct) * 10) / 10));
    if (speedKmh === state.speedKmh && inclinePct === state.inclinePct) return;
    applyBelt(get, set, elapsedNow(), speedKmh, inclinePct);
    void fireHaptic('tick');
    if (state.workout) {
      const workout = retargetPhases(state.workout, state.phaseIndex, { kmh: speedKmh, inclinePct });
      set({ workout });
      if (state.runId) void saveRunWorkout(db, state.runId, workout);
      return;
    }
    void saveRunPrefs(db, userId, { treadmillKmh: speedKmh, inclinePct });
  },

  skipPhase: (db) => {
    const { workout, runId, status } = get();
    if (!workout || !runId || status !== 'active') return;
    const activeMs = elapsedNow();
    const next = skipPhaseAt(workout, activeMs);
    if (next === workout) return;
    set({ workout: next });
    void saveRunWorkout(db, runId, next);
    advancePhase(get, set, activeMs);
  },

  prepareGps: async () => {
    set({ gps: 'searching', lastError: null });
    const permission = await requestRunLocationPermission();
    if (permission === 'denied') {
      set({ gps: 'denied', lastError: 'Location permission is required for outdoor runs.' });
      return 'denied';
    }
    set({ gps: 'searching' });
    return 'searching';
  },

  begin: async (db, userId, weightKg = null, opts) => {
    const setup = {
      ...(get().setup ?? {
        goal: { kind: 'open' as const, value: null },
        audioCues: true,
        paceGoalSecPerKm: null,
        routeVisible: true,
      }),
      distanceUnit: opts?.distanceUnit ?? get().setup?.distanceUnit ?? 'km',
      lengthUnit: opts?.lengthUnit ?? get().setup?.lengthUnit ?? 'cm',
    };
    const session = await startRunSession(db, {
      userId,
      goalKind: setup.goal.kind,
      goalValue: setup.goal.value,
      audioCues: setup.audioCues,
      paceGoalSecPerKm: setup.paceGoalSecPerKm,
      routeVisible: setup.routeVisible,
      kind: setup.kind ?? 'outdoor',
      indoorSource: setup.indoor?.source ?? null,
      workout: setup.workout ?? null,
    });

    clearWatch();
    clearTimer();
    resetIndoorEngine();
    startedAtMs = Date.now();
    pauseStartedAtMs = null;
    accumulatedPauseMs = 0;
    seq = 0;
    lastPersistAt = 0;
    sessionWeightKg = weightKg;
    runStartedAt = new Date(startedAtMs);
    lastHealthAt = Date.now();
    const indoor = setup.kind === 'indoor';
    const indoorSource: IndoorSource | null = indoor ? (setup.indoor?.source ?? 'treadmill') : null;
    // The step counter also runs outdoors: real steps and cadence, and it tells a stop from a car.
    const motion = await requestMotionAccess();
    liveDb = db;
    resetSensing();
    lastResumeAtMs = startedAtMs;
    const strideM = opts?.strideM && opts.strideM > 0.3 ? opts.strideM : defaultStrideM(opts?.heightCm ?? null, true);
    void ensureRunHealthAccess();
    const workout = setup.workout ?? null;
    const belt = indoorSource === 'treadmill' ? workout?.phases[0] : undefined;
    const speedKmh = belt?.kmh ?? setup.indoor?.speedKmh ?? 9;
    const inclinePct = belt?.inclinePct ?? setup.indoor?.inclinePct ?? 1;
    lastTickSecond = -1;

    set({
      runId: session.id,
      status: 'active',
      points: [],
      distanceM: 0,
      gpsDistanceM: 0,
      healthDistanceM: null,
      healthSteps: null,
      distanceSource: 'gps',
      durationMs: 0,
      pausedMs: 0,
      calories: 0,
      steps: 0,
      elevGainM: 0,
      altitudeM: null,
      accuracyM: null,
      currentSpeedMps: null,
      avgPaceSecPerKm: null,
      cadenceSpm: null,
      splitsCompleted: 0,
      splitM: splitMeters((setup.distanceUnit ?? 'km') as DistanceUnit),
      weightKg,
      setup,
      lastError: null,
      gps: indoor ? 'unknown' : 'searching',
      tick: 0,
      kind: indoor ? 'indoor' : 'outdoor',
      indoorSource,
      speedKmh,
      inclinePct,
      strideM,
      motion,
      workout,
      phaseIndex: 0,
      currentPaceSecPerKm: indoorSource === 'treadmill' && speedKmh > 0 ? 3600 / speedKmh : null,
      pausedBy: null,
      movement: null,
      autoPause: setup.autoPause !== false && indoorSource !== 'treadmill',
      askTreadmill: false,
      heartBpm: null,
      heartAt: null,
      maxHrSeen: null,
      splitTimesMs: [],
    });

    void fireHaptic('success');
    await ensureLiveBrandAssets();
    syncLive({ setup, currentPaceSecPerKm: null }, 'active', 0, 0, 0, 0);
    attachSteps(get);
    startSensing(get, set);
    if (indoor) {
      startIndoorTicker(db, get, set);
      return session.id;
    }
    startTicker(get, set);
    await attachWatch(db, session.id, get, set);
    return session.id;
  },

  pause: async (db) => {
    const { runId, status } = get();
    if (!runId || status !== 'active') return;
    pauseStartedAtMs = Date.now();
    clearWatch();
    clearTimer();
    stopSensing();
    void armRunPrompts('you');
    const durationMs = elapsedNow();
    if (get().kind === 'indoor') {
      const before = get();
      const indoorSnap = indoorSnapshot(before, durationMs);
      clearSteps();
      set({ status: 'paused', pausedBy: 'you', pausedMs: accumulatedPauseMs, durationMs, distanceM: indoorSnap.distanceM, calories: indoorSnap.calories, steps: indoorSnap.steps, currentPaceSecPerKm: null });
      await updateRunLive(db, runId, {
        status: 'paused',
        pausedMs: accumulatedPauseMs,
        durationMs,
        distanceM: indoorSnap.distanceM,
        calories: indoorSnap.calories,
        steps: indoorSnap.steps,
      });
      syncLive({ setup: before.setup, currentPaceSecPerKm: null }, 'paused', indoorSnap.distanceM, durationMs, indoorSnap.calories, 0);
      void fireHaptic('warn');
      return;
    }
    const snap = get();
    const derived = derivedFrom(snap.points, snap.distanceM, durationMs, sessionWeightKg, snap.healthSteps, snap.splitM || 1000);
    clearSteps();
    set({ status: 'paused', pausedBy: 'you', pausedMs: accumulatedPauseMs, durationMs, ...derived });
    await updateRunLive(db, runId, {
      status: 'paused',
      pausedMs: accumulatedPauseMs,
      durationMs,
      calories: derived.calories,
      steps: derived.steps,
      elevGainM: derived.elevGainM,
      distanceM: snap.distanceM,
    });
    syncLive({ setup: snap.setup, currentPaceSecPerKm: null }, 'paused', snap.distanceM, durationMs, derived.calories, 0);
    void fireHaptic('warn');
  },

  resume: async (db) => {
    const { runId, status, pausedBy } = get();
    if (!runId || status !== 'paused') return;
    liveDb = db;
    // An auto-pause still has its sensors running; it only needs the clock restarted.
    if (pausedBy === 'auto') {
      await autoResumeRun(get, set);
      return;
    }
    if (pauseStartedAtMs != null) {
      accumulatedPauseMs += Date.now() - pauseStartedAtMs;
      pauseStartedAtMs = null;
    }
    lastResumeAtMs = Date.now();
    movement.reset('running', lastResumeAtMs);
    lastStepAt = lastResumeAtMs;
    treadmillAsked = false;
    void cancelRunPrompts();
    const indoorRun = get().kind === 'indoor';
    set({ status: 'active', pausedBy: null, askTreadmill: false, pausedMs: accumulatedPauseMs, gps: indoorRun ? 'unknown' : 'searching' });
    await updateRunLive(db, runId, { status: 'active', pausedMs: accumulatedPauseMs });
    const snap = get();
    syncLive(snap, 'active', snap.distanceM, snap.durationMs, snap.calories, 0);
    void fireHaptic('commit');
    attachSteps(get);
    startSensing(get, set);
    if (indoorRun) {
      paceWindow = [];
      startIndoorTicker(db, get, set);
      return;
    }
    startTicker(get, set);
    await attachWatch(db, runId, get, set);
  },

  lap: () => {
    void fireHaptic('tick');
  },

  finish: async (db, weightKg) => {
    const state = get();
    if (!state.runId) return null;
    if (pauseStartedAtMs != null) {
      accumulatedPauseMs += Date.now() - pauseStartedAtMs;
      pauseStartedAtMs = null;
    }
    clearWatch();
    clearTimer();
    stopSensing();
    void cancelRunPrompts();
    flushHeart(state.runId, true);
    const durationMs = elapsedNow();
    const indoorRun = state.kind === 'indoor';
    const splitTimesMs = state.splitTimesMs;
    let detail: RunSessionDetail;
    if (indoorRun) {
      const indoorSnap = indoorSnapshot(get(), durationMs);
      clearSteps();
      runStartedAt = null;
      detail = await finishRunSession(db, state.runId, {
        points: [],
        durationMs,
        pausedMs: accumulatedPauseMs,
        weightKg: weightKg ?? sessionWeightKg,
        distanceM: indoorSnap.distanceM,
        steps: indoorSnap.steps,
        calories: indoorSnap.calories,
        distanceSource: state.indoorSource ?? 'treadmill',
        indoor: true,
        splitM: state.splitM,
        splitTimesMs,
      });
    } else {
      await Promise.race([pollHealth(get, set, true), new Promise((resolve) => setTimeout(resolve, 2500))]);
      const fused = get();
      clearSteps();
      runStartedAt = null;
      detail = await finishRunSession(db, state.runId, {
        points: state.points,
        durationMs,
        pausedMs: accumulatedPauseMs,
        weightKg: weightKg ?? sessionWeightKg,
        distanceM: fused.distanceSource === 'health' ? fused.distanceM : undefined,
        steps: fused.healthSteps ?? undefined,
        distanceSource: fused.distanceSource,
        splitM: state.splitM,
        splitTimesMs,
      });
    }
    const heart = hrSummary(hrSamples);
    const watchRecorded = !!heart && hrSamples.length >= 5;
    if (heart && watchRecorded) {
      await saveRunHeart(db, state.runId, { avgHr: heart.avg, maxHr: heart.max, source: 'watch' });
      detail = { ...detail, avgHr: heart.avg, maxHr: heart.max, hrSource: 'watch' };
    }
    void saveFinishedRunToHealth(detail, watchRecorded);
    set({
      status: 'finished',
      pausedBy: null,
      durationMs,
      pausedMs: accumulatedPauseMs,
      distanceM: detail.distanceM,
      calories: detail.calories,
      steps: detail.steps,
      elevGainM: detail.elevGainM,
      avgPaceSecPerKm: paceSecPerKm(detail.distanceM, durationMs),
      currentPaceSecPerKm: null,
      splitsCompleted: Math.floor(detail.distanceM / (state.splitM || 1000)),
    });
    const unit = (state.setup?.distanceUnit ?? 'km') as DistanceUnit;
    const finalAvg = paceSecPerKm(detail.distanceM, durationMs);
    endRunLiveActivity(false, {
      status: 'finished',
      timeLabel: formatDuration(durationMs),
      timerPausedMs: 0,
      distanceValue: formatDistance(detail.distanceM, unit),
      distanceLabel: `${formatDistance(detail.distanceM, unit)} ${unit}`,
      paceValue: formatPaceFor(finalAvg, unit),
      avgPaceValue: formatPaceFor(finalAvg, unit),
      paceUnit: paceUnit(unit),
      distanceUnit: unit.toUpperCase(),
      caloriesValue: String(Math.round(detail.calories)),
      caloriesLabel: `${Math.round(detail.calories)} kcal`,
      detail: 'Run complete',
      kindLabel: state.workout?.name.toUpperCase() ?? (indoorRun ? 'INDOOR RUN' : 'OUTDOOR RUN'),
    });
    void fireHaptic('success');
    return detail;
  },

  discard: async (db) => {
    const { runId } = get();
    clearWatch();
    clearTimer();
    resetIndoorEngine();
    resetSensing();
    void cancelRunPrompts();
    if (runId) await discardRunSession(db, runId);
    startedAtMs = 0;
    pauseStartedAtMs = null;
    accumulatedPauseMs = 0;
    seq = 0;
    sessionWeightKg = null;
    runStartedAt = null;
    endRunLiveActivity(true);
    set({ ...idleSlice });
    void fireHaptic('error');
  },

  reset: () => {
    clearWatch();
    clearTimer();
    resetIndoorEngine();
    resetSensing();
    startedAtMs = 0;
    pauseStartedAtMs = null;
    accumulatedPauseMs = 0;
    seq = 0;
    sessionWeightKg = null;
    runStartedAt = null;
    endRunLiveActivity(true);
    set({ ...idleSlice });
  },

  rehydrate: async (db, detail, weightKg = null, indoorPrefs, units) => {
    if (detail.status !== 'active' && detail.status !== 'paused') return;
    clearWatch();
    clearTimer();
    resetIndoorEngine();
    resetSensing();
    liveDb = db;
    lastResumeAtMs = Date.now();

    const finishedAnchor = Date.parse(detail.startedAt) + detail.durationMs + detail.pausedMs;
    startedAtMs = Date.parse(detail.startedAt);
    accumulatedPauseMs = detail.pausedMs;
    pauseStartedAtMs = detail.status === 'paused' ? Date.now() : null;
    seq = detail.points.length;
    lastPersistAt = 0;
    sessionWeightKg = weightKg;
    runStartedAt = new Date(detail.startedAt);
    lastHealthAt = 0;

    const skew = Date.now() - finishedAnchor;
    startedAtMs += skew;

    const indoorRun = detail.kind === 'indoor';
    const indoorSource: IndoorSource | null = indoorRun ? (detail.distanceSource === 'sensor' ? 'sensor' : 'treadmill') : null;
    const workout = detail.workout;
    const at = workout ? phaseAt(workout, detail.durationMs) : null;
    const phaseIndex = at?.index ?? 0;
    lastTickSecond = -1;
    const belt = at?.phase ?? workout?.phases[workout.phases.length - 1];
    const speedKmh = belt?.kmh ?? indoorPrefs?.speedKmh ?? 9;
    const inclinePct = belt?.inclinePct ?? indoorPrefs?.inclinePct ?? 1;
    const setup: RunSetupOptions = {
      goal: { kind: detail.goalKind, value: detail.goalValue },
      audioCues: detail.audioCues,
      paceGoalSecPerKm: detail.paceGoalSecPerKm,
      routeVisible: detail.routeVisible,
      kind: detail.kind,
      indoor: indoorSource ? { source: indoorSource, speedKmh, inclinePct } : null,
      distanceUnit: units?.distanceUnit ?? 'km',
      lengthUnit: units?.lengthUnit ?? 'cm',
      workout,
    };

    if (indoorRun) {
      const strideM =
        indoorPrefs?.strideM && indoorPrefs.strideM > 0.3 ? indoorPrefs.strideM : defaultStrideM(indoorPrefs?.heightCm ?? null, true);
      indoorBaseM = detail.distanceM;
      indoorBaseKcal = detail.calories;
      indoorBaseMs = detail.durationMs;
      stepBase = indoorSource === 'sensor' && strideM > 0 ? Math.round(detail.distanceM / strideM) : detail.steps;
      const motion = await requestMotionAccess();
      set({
        ...idleSlice,
        runId: detail.id,
        status: detail.status,
        distanceM: detail.distanceM,
        durationMs: detail.durationMs,
        pausedMs: detail.pausedMs,
        calories: detail.calories,
        steps: detail.steps,
        avgPaceSecPerKm: paceSecPerKm(detail.distanceM, detail.durationMs),
        weightKg,
        setup,
        splitM: splitMeters((setup.distanceUnit ?? 'km') as DistanceUnit),
        kind: 'indoor',
        indoorSource,
        speedKmh,
        inclinePct,
        strideM,
        motion,
        workout,
        phaseIndex,
        pausedBy: detail.status === 'paused' ? 'you' : null,
        autoPause: indoorSource === 'sensor',
      });
      await ensureLiveBrandAssets();
      syncLive({ setup, currentPaceSecPerKm: null }, detail.status, detail.distanceM, detail.durationMs, detail.calories, 0);
      if (detail.status === 'active') {
        attachSteps(get);
        startSensing(get, set);
        startIndoorTicker(db, get, set);
      }
      return;
    }

    const splitM = splitMeters((setup.distanceUnit ?? 'km') as DistanceUnit);
    const derived = derivedFrom(detail.points, detail.distanceM, detail.durationMs, weightKg, null, splitM);

    set({
      runId: detail.id,
      status: detail.status,
      points: detail.points,
      distanceM: detail.distanceM,
      gpsDistanceM: pathDistanceM(detail.points),
      healthDistanceM: null,
      healthSteps: null,
      distanceSource: 'gps',
      durationMs: detail.durationMs,
      pausedMs: detail.pausedMs,
      weightKg,
      setup,
      workout,
      phaseIndex,
      splitM,
      lastError: null,
      gps: 'searching',
      currentSpeedMps: detail.points[detail.points.length - 1]?.speed ?? null,
      ...derived,
      tick: 0,
      pausedBy: detail.status === 'paused' ? 'you' : null,
      movement: null,
      autoPause: true,
      askTreadmill: false,
      splitTimesMs: [],
    });

    await ensureLiveBrandAssets();
    syncLive(
      { setup, currentPaceSecPerKm: derived.currentPaceSecPerKm },
      detail.status,
      detail.distanceM,
      detail.durationMs,
      derived.calories,
      0,
    );

    if (detail.status === 'active') {
      motionAfterRestore(get, set);
      startTicker(get, set);
      await attachWatch(db, detail.id, get, set);
    }
  },
}));

/** A restored outdoor run gets its step counter and sensing back once motion access is known. */
function motionAfterRestore(get: () => LiveRunState, set: Setter) {
  void requestMotionAccess().then((motion) => {
    if (get().status !== 'active') return;
    set({ motion });
    attachSteps(get);
    startSensing(get, set);
  });
}
