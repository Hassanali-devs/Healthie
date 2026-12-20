export type LiveBrandUris = {
  /** Filled by the Live Activity manager from App Group brand assets. */
  logoUri?: string;
  wordmarkUri?: string;
};

export type WorkoutMode = 'working' | 'resting' | 'done';

export type WorkoutSessionLiveProps = LiveBrandUris & {
  sessionId: string;
  label: string;
  exerciseName: string;
  setLabel: string;
  mode: WorkoutMode;
  elapsedLabel: string;
  restLabel: string;
  detail: string;
};

export type OutdoorRunLiveProps = LiveBrandUris & {
  status: 'active' | 'paused' | 'finished';
  /** Static elapsed label; used when the run is finished or the timer is unavailable. */
  timeLabel: string;
  /** Epoch ms the system timer counts up from (run start shifted by paused time). */
  timerStartMs: number;
  /** Epoch ms the timer is frozen at while paused; 0 while running. */
  timerPausedMs: number;
  distanceValue: string;
  distanceLabel: string;
  distanceUnit?: string;
  paceUnit?: string;
  /** Pace values without units, e.g. `5:42`. */
  paceValue: string;
  avgPaceValue: string;
  caloriesValue: string;
  caloriesLabel: string;
  goalLabel: string;
  /** 0..1 goal completion, or -1 for open runs. */
  goalProgress: number;
  detail: string;
  /** `OUTDOOR RUN` / `INDOOR RUN`; older builds fall back to outdoor. */
  kindLabel?: string;
  /** Live heart rate from the Watch. Shown in place of calories only while it's set. */
  heartValue?: string;
};

export type SnapAnalysisLiveProps = LiveBrandUris & {
  phase: 'uploading' | 'analyzing' | 'food' | 'not-food' | 'error';
  title: string;
  detail: string;
};

export type HealthSyncLiveProps = LiveBrandUris & {
  provider: string;
  title: string;
  detail: string;
  done: boolean;
};

export type CoachVoiceLiveProps = LiveBrandUris & {
  title: string;
  durationLabel: string;
  detail: string;
};
