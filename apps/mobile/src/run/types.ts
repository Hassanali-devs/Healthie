import type { RunTypeId, RunWorkout } from './workouts/types';

export type RunGoalKind = 'open' | 'distance' | 'time';
export type RunStatus = 'active' | 'paused' | 'finished' | 'discarded';
export type RunSyncState = 'pending' | 'success' | 'failed' | 'skipped';
export type GpsLock = 'unknown' | 'searching' | 'locked' | 'denied';
export type RunKind = 'outdoor' | 'indoor';
/** Where an indoor run's distance comes from — never GPS. */
export type IndoorSource = 'treadmill' | 'sensor';
/** Stored per session so history can label how distance was measured. */
export type DistanceSource = 'gps' | 'health' | 'treadmill' | 'sensor' | 'manual';

export type IndoorSetup = {
  source: IndoorSource;
  speedKmh: number;
  inclinePct: number;
};

export type RunGoal = {
  kind: RunGoalKind;
  /** Distance in km, or time in minutes. Null for open run. */
  value: number | null;
};

export type RunPoint = {
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number | null;
  speed: number | null;
  recordedAt: string;
};

export type RunLap = {
  index: number;
  distanceM: number;
  durationMs: number;
  paceSecPerKm: number | null;
  recordedAt: string;
};

export type RunSession = {
  id: string;
  userId: string;
  status: RunStatus;
  kind: RunKind;
  distanceSource: DistanceSource | null;
  goalKind: RunGoalKind;
  goalValue: number | null;
  audioCues: boolean;
  paceGoalSecPerKm: number | null;
  routeVisible: boolean;
  startedAt: string;
  finishedAt: string | null;
  pausedMs: number;
  localDate: string;
  distanceM: number;
  durationMs: number;
  calories: number;
  steps: number;
  avgHr: number | null;
  maxHr: number | null;
  /** `watch`: live from the FLEX Watch app. `health`: read from Apple Health after the run. */
  hrSource: 'watch' | 'health' | null;
  elevGainM: number;
  syncState: RunSyncState;
  title: string;
  /** Guided run type; null for free and manual runs. */
  runType: RunTypeId | null;
  /** The guided phases as actually run (skips shorten a phase). */
  workout: RunWorkout | null;
  createdAt: string;
  updatedAt: string;
};

export type RunSessionDetail = RunSession & {
  points: RunPoint[];
  laps: RunLap[];
};

export type RunSetupOptions = {
  goal: RunGoal;
  audioCues: boolean;
  paceGoalSecPerKm: number | null;
  routeVisible: boolean;
  kind?: RunKind;
  indoor?: IndoorSetup | null;
  distanceUnit?: 'km' | 'mi';
  lengthUnit?: 'cm' | 'in';
  workout?: RunWorkout | null;
  /** Pause when you stop, resume when you move again. Defaults to on. */
  autoPause?: boolean;
  /** Personal numbers the live coach uses for pace and heart-rate cues. */
  coach?: RunCoaching | null;
};

export type RunCoaching = {
  /** Easy pace in seconds per km; null until there's history or an easy treadmill speed. */
  easyPaceSecPerKm: number | null;
  maxHr: number;
  /** Share of max heart rate above which the coach says to ease off. */
  hrCapPct: number;
  /** Say the "stop if you feel chest pain" line once on a hard run. */
  safetyLine: boolean;
};

export type RunPrefs = {
  /** Calibrated from a corrected indoor run (distance ÷ steps); null until calibrated. */
  strideM: number | null;
  treadmillKmh: number;
  inclinePct: number;
  indoorSource: IndoorSource;
  /** Easy jogging speed that guided treadmill runs scale from; null until chosen. */
  easyKmh: number | null;
};
