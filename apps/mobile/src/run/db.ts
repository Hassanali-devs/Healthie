import type { SQLiteDatabase } from 'expo-sqlite';
import { createId } from '@/src/data/auth';
import { stampOn, todayISO } from '@/src/data/dates';
import { bumpGamification, refreshNudges } from '@/src/data/db';
import {
  buildAutoLaps,
  lapsFromSplitTimes,
  elevationGainM,
  estimateCalories,
  estimateSteps,
  indoorTitleFrom,
  pathDistanceM,
  runTitleFrom,
} from './metrics';
import type {
  DistanceSource,
  IndoorSource,
  RunGoalKind,
  RunKind,
  RunLap,
  RunPoint,
  RunPrefs,
  RunSession,
  RunSessionDetail,
  RunStatus,
  RunSyncState,
} from './types';
import { isRunTypeId, runTypeById } from './workouts/catalog';
import type { RunWorkout } from './workouts/types';

type Db = SQLiteDatabase;

function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureRunSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS run_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      goal_kind TEXT NOT NULL,
      goal_value REAL,
      audio_cues INTEGER NOT NULL DEFAULT 1,
      pace_goal_sec_per_km REAL,
      route_visible INTEGER NOT NULL DEFAULT 1,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      paused_ms INTEGER NOT NULL DEFAULT 0,
      local_date TEXT NOT NULL,
      distance_m REAL NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      calories REAL NOT NULL DEFAULT 0,
      steps INTEGER NOT NULL DEFAULT 0,
      avg_hr REAL,
      elev_gain_m REAL NOT NULL DEFAULT 0,
      sync_state TEXT NOT NULL DEFAULT 'pending',
      title TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_run_sessions_user ON run_sessions(user_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_run_sessions_status ON run_sessions(user_id, status);

    CREATE TABLE IF NOT EXISTS run_points (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      altitude REAL,
      accuracy REAL,
      speed REAL,
      recorded_at TEXT NOT NULL,
      UNIQUE(run_id, seq)
    );
    CREATE INDEX IF NOT EXISTS idx_run_points_run ON run_points(run_id, seq);

    CREATE TABLE IF NOT EXISTS run_laps (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      index_n INTEGER NOT NULL,
      distance_m REAL NOT NULL,
      duration_ms INTEGER NOT NULL,
      pace_sec_per_km REAL,
      recorded_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_run_laps_run ON run_laps(run_id, index_n);

    CREATE TABLE IF NOT EXISTS run_prefs (
      user_id TEXT PRIMARY KEY,
      stride_m REAL,
      treadmill_kmh REAL NOT NULL DEFAULT 9,
      incline_pct REAL NOT NULL DEFAULT 1,
      indoor_source TEXT NOT NULL DEFAULT 'treadmill',
      updated_at TEXT NOT NULL
    );
  `);
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(run_sessions)`);
  const has = new Set(columns.map((column) => column.name));
  if (!has.has('kind')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN kind TEXT NOT NULL DEFAULT 'outdoor'`);
  if (!has.has('distance_source')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN distance_source TEXT`);
  if (!has.has('run_type')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN run_type TEXT`);
  if (!has.has('workout_json')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN workout_json TEXT`);
  if (!has.has('max_hr')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN max_hr REAL`);
  if (!has.has('hr_source')) await db.execAsync(`ALTER TABLE run_sessions ADD COLUMN hr_source TEXT`);
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS run_hr (
      run_id TEXT NOT NULL,
      at_ms INTEGER NOT NULL,
      bpm REAL NOT NULL,
      PRIMARY KEY (run_id, at_ms)
    );
  `);
  const prefColumns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(run_prefs)`);
  if (!prefColumns.some((column) => column.name === 'easy_kmh')) await db.execAsync(`ALTER TABLE run_prefs ADD COLUMN easy_kmh REAL`);
}

const DEFAULT_PREFS: RunPrefs = { strideM: null, treadmillKmh: 9, inclinePct: 1, indoorSource: 'treadmill', easyKmh: null };

function parseWorkout(raw: string | null | undefined): RunWorkout | null {
  if (!raw) return null;
  try {
    const workout = JSON.parse(raw) as RunWorkout;
    return isRunTypeId(workout.typeId) && Array.isArray(workout.phases) && workout.phases.length ? workout : null;
  } catch {
    return null;
  }
}

export async function getRunPrefs(db: Db, userId: string): Promise<RunPrefs> {
  const row = await db.getFirstAsync<{ stride_m: number | null; treadmill_kmh: number; incline_pct: number; indoor_source: string; easy_kmh: number | null }>(
    `SELECT stride_m, treadmill_kmh, incline_pct, indoor_source, easy_kmh FROM run_prefs WHERE user_id = ?`,
    userId,
  );
  if (!row) return DEFAULT_PREFS;
  return {
    strideM: row.stride_m,
    treadmillKmh: row.treadmill_kmh,
    inclinePct: row.incline_pct,
    indoorSource: row.indoor_source === 'sensor' ? 'sensor' : 'treadmill',
    easyKmh: row.easy_kmh,
  };
}

export async function saveRunPrefs(db: Db, userId: string, patch: Partial<RunPrefs>): Promise<RunPrefs> {
  const next = { ...(await getRunPrefs(db, userId)), ...patch };
  await db.runAsync(
    `INSERT INTO run_prefs (user_id, stride_m, treadmill_kmh, incline_pct, indoor_source, easy_kmh, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       stride_m = excluded.stride_m,
       treadmill_kmh = excluded.treadmill_kmh,
       incline_pct = excluded.incline_pct,
       indoor_source = excluded.indoor_source,
       easy_kmh = excluded.easy_kmh,
       updated_at = excluded.updated_at`,
    userId,
    next.strideM,
    next.treadmillKmh,
    next.inclinePct,
    next.indoorSource,
    next.easyKmh,
    nowIso(),
  );
  return next;
}

function mapSession(row: {
  id: string;
  user_id: string;
  status: string;
  kind?: string | null;
  distance_source?: string | null;
  goal_kind: string;
  goal_value: number | null;
  audio_cues: number;
  pace_goal_sec_per_km: number | null;
  route_visible: number;
  started_at: string;
  finished_at: string | null;
  paused_ms: number;
  local_date: string;
  distance_m: number;
  duration_ms: number;
  calories: number;
  steps: number;
  avg_hr: number | null;
  elev_gain_m: number;
  sync_state: string;
  title: string;
  run_type?: string | null;
  workout_json?: string | null;
  max_hr?: number | null;
  hr_source?: string | null;
  created_at: string;
  updated_at: string;
}): RunSession {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status as RunStatus,
    kind: row.kind === 'indoor' ? 'indoor' : 'outdoor',
    distanceSource: (row.distance_source as DistanceSource | null) ?? null,
    goalKind: row.goal_kind as RunGoalKind,
    goalValue: row.goal_value,
    audioCues: row.audio_cues === 1,
    paceGoalSecPerKm: row.pace_goal_sec_per_km,
    routeVisible: row.route_visible === 1,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    pausedMs: row.paused_ms,
    localDate: row.local_date,
    distanceM: row.distance_m,
    durationMs: row.duration_ms,
    calories: row.calories,
    steps: row.steps,
    avgHr: row.avg_hr,
    elevGainM: row.elev_gain_m,
    syncState: row.sync_state as RunSyncState,
    title: row.title,
    runType: isRunTypeId(row.run_type) ? row.run_type : null,
    workout: parseWorkout(row.workout_json),
    maxHr: row.max_hr ?? null,
    hrSource: row.hr_source === 'watch' || row.hr_source === 'health' ? row.hr_source : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getActiveRun(db: Db, userId: string): Promise<RunSession | null> {
  const row = await db.getFirstAsync<Parameters<typeof mapSession>[0]>(
    `SELECT * FROM run_sessions WHERE user_id = ? AND status IN ('active','paused') ORDER BY started_at DESC LIMIT 1`,
    userId,
  );
  return row ? mapSession(row) : null;
}

export async function getRun(db: Db, runId: string): Promise<RunSession | null> {
  const row = await db.getFirstAsync<Parameters<typeof mapSession>[0]>(`SELECT * FROM run_sessions WHERE id = ?`, runId);
  return row ? mapSession(row) : null;
}

export async function listRuns(db: Db, userId: string, limit = 20): Promise<RunSession[]> {
  const rows = await db.getAllAsync<Parameters<typeof mapSession>[0]>(
    `SELECT * FROM run_sessions WHERE user_id = ? AND status = 'finished' ORDER BY started_at DESC LIMIT ?`,
    userId,
    limit,
  );
  return rows.map(mapSession);
}

export async function listRunsBetween(db: Db, userId: string, fromIso: string, toIso: string): Promise<RunSession[]> {
  const rows = await db.getAllAsync<Parameters<typeof mapSession>[0]>(
    `SELECT * FROM run_sessions
     WHERE user_id = ? AND status = 'finished' AND local_date >= ? AND local_date <= ?
     ORDER BY started_at DESC`,
    userId,
    fromIso,
    toIso,
  );
  return rows.map(mapSession);
}

export async function listRunPoints(db: Db, runId: string): Promise<RunPoint[]> {
  const rows = await db.getAllAsync<{
    lat: number;
    lng: number;
    altitude: number | null;
    accuracy: number | null;
    speed: number | null;
    recorded_at: string;
  }>(`SELECT lat, lng, altitude, accuracy, speed, recorded_at FROM run_points WHERE run_id = ? ORDER BY seq ASC`, runId);
  return rows.map((row) => ({
    lat: row.lat,
    lng: row.lng,
    altitude: row.altitude,
    accuracy: row.accuracy,
    speed: row.speed,
    recordedAt: row.recorded_at,
  }));
}

export async function listRunLaps(db: Db, runId: string): Promise<RunLap[]> {
  const rows = await db.getAllAsync<{
    index_n: number;
    distance_m: number;
    duration_ms: number;
    pace_sec_per_km: number | null;
    recorded_at: string;
  }>(`SELECT index_n, distance_m, duration_ms, pace_sec_per_km, recorded_at FROM run_laps WHERE run_id = ? ORDER BY index_n ASC`, runId);
  return rows.map((row) => ({
    index: row.index_n,
    distanceM: row.distance_m,
    durationMs: row.duration_ms,
    paceSecPerKm: row.pace_sec_per_km,
    recordedAt: row.recorded_at,
  }));
}

export async function getRunDetail(db: Db, runId: string): Promise<RunSessionDetail | null> {
  const session = await getRun(db, runId);
  if (!session) return null;
  const [points, laps] = await Promise.all([listRunPoints(db, runId), listRunLaps(db, runId)]);
  return { ...session, points, laps };
}

export async function startRunSession(
  db: Db,
  input: {
    userId: string;
    goalKind: RunGoalKind;
    goalValue: number | null;
    audioCues: boolean;
    paceGoalSecPerKm: number | null;
    routeVisible: boolean;
    kind?: RunKind;
    indoorSource?: IndoorSource | null;
    workout?: RunWorkout | null;
  },
): Promise<RunSession> {
  const existing = await getActiveRun(db, input.userId);
  if (existing) return existing;
  const id = createId();
  const stamp = nowIso();
  await db.runAsync(
    `INSERT INTO run_sessions (
      id, user_id, status, goal_kind, goal_value, audio_cues, pace_goal_sec_per_km, route_visible,
      started_at, finished_at, paused_ms, local_date, distance_m, duration_ms, calories, steps, avg_hr,
      elev_gain_m, sync_state, title, created_at, updated_at, kind, distance_source, run_type, workout_json
    ) VALUES (?, ?, 'active', ?, ?, ?, ?, ?, ?, NULL, 0, ?, 0, 0, 0, 0, NULL, 0, 'pending', '', ?, ?, ?, ?, ?, ?)`,
    id,
    input.userId,
    input.goalKind,
    input.goalValue,
    input.audioCues ? 1 : 0,
    input.paceGoalSecPerKm,
    input.routeVisible ? 1 : 0,
    stamp,
    todayISO(),
    stamp,
    stamp,
    input.kind ?? 'outdoor',
    input.kind === 'indoor' ? (input.indoorSource ?? 'treadmill') : 'gps',
    input.workout?.typeId ?? null,
    input.workout ? JSON.stringify(input.workout) : null,
  );
  const created = await getRun(db, id);
  if (!created) throw new Error('Run was not saved.');
  return created;
}

export async function appendRunPoint(
  db: Db,
  runId: string,
  point: RunPoint,
  seq: number,
): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO run_points (id, run_id, seq, lat, lng, altitude, accuracy, speed, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    createId(),
    runId,
    seq,
    point.lat,
    point.lng,
    point.altitude,
    point.accuracy,
    point.speed,
    point.recordedAt,
  );
}

export async function updateRunLive(
  db: Db,
  runId: string,
  patch: {
    status?: RunStatus;
    pausedMs?: number;
    distanceM?: number;
    durationMs?: number;
    calories?: number;
    steps?: number;
    elevGainM?: number;
  },
): Promise<void> {
  const current = await getRun(db, runId);
  if (!current) return;
  await db.runAsync(
    `UPDATE run_sessions SET
      status = ?,
      paused_ms = ?,
      distance_m = ?,
      duration_ms = ?,
      calories = ?,
      steps = ?,
      elev_gain_m = ?,
      updated_at = ?
     WHERE id = ?`,
    patch.status ?? current.status,
    patch.pausedMs ?? current.pausedMs,
    patch.distanceM ?? current.distanceM,
    patch.durationMs ?? current.durationMs,
    patch.calories ?? current.calories,
    patch.steps ?? current.steps,
    patch.elevGainM ?? current.elevGainM,
    nowIso(),
    runId,
  );
}

/** Keeps skips and belt changes, so a restart and the summary show what really happened. */
export async function saveRunWorkout(db: Db, runId: string, workout: RunWorkout): Promise<void> {
  await db.runAsync(`UPDATE run_sessions SET workout_json = ?, updated_at = ? WHERE id = ?`, JSON.stringify(workout), nowIso(), runId);
}

export async function finishRunSession(
  db: Db,
  runId: string,
  input: {
    points: RunPoint[];
    durationMs: number;
    pausedMs: number;
    weightKg: number | null;
    avgHr?: number | null;
    /** Apple Health distance when it out-measured GPS; the route still comes from the points. */
    distanceM?: number;
    steps?: number;
    /** Indoor runs integrate energy from speed + incline; outdoor uses the distance estimate. */
    calories?: number;
    distanceSource?: DistanceSource;
    indoor?: boolean;
    splitM?: number;
    /** Elapsed (pause-free) time at each completed split, from the live clock. */
    splitTimesMs?: number[];
  },
): Promise<RunSessionDetail> {
  const distanceM = input.distanceM ?? pathDistanceM(input.points);
  const elevGainM = elevationGainM(input.points);
  const workout = (await getRun(db, runId))?.workout;
  const calories = input.calories ?? estimateCalories(distanceM, input.weightKg, runTypeById(workout?.typeId)?.walking);
  const steps = input.steps ?? estimateSteps(distanceM);
  const stamp = nowIso();
  const laps = input.splitTimesMs?.length
    ? lapsFromSplitTimes(input.splitTimesMs, input.splitM ?? 1000, stamp)
    : input.indoor
      ? []
      : buildAutoLaps(input.points, input.durationMs, input.splitM ?? 1000);
  const title = workout?.name ?? (input.indoor ? indoorTitleFrom(distanceM) : runTitleFrom(distanceM, todayISO()));

  await db.runAsync(
    `UPDATE run_sessions SET
      status = 'finished',
      finished_at = ?,
      paused_ms = ?,
      distance_m = ?,
      duration_ms = ?,
      calories = ?,
      steps = ?,
      avg_hr = ?,
      elev_gain_m = ?,
      sync_state = 'skipped',
      title = ?,
      distance_source = COALESCE(?, distance_source),
      updated_at = ?
     WHERE id = ?`,
    stamp,
    input.pausedMs,
    distanceM,
    input.durationMs,
    calories,
    steps,
    input.avgHr ?? null,
    elevGainM,
    title,
    input.distanceSource ?? null,
    stamp,
    runId,
  );

  await db.runAsync(`DELETE FROM run_laps WHERE run_id = ?`, runId);
  for (const lap of laps) {
    await db.runAsync(
      `INSERT INTO run_laps (id, run_id, index_n, distance_m, duration_ms, pace_sec_per_km, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      createId(),
      runId,
      lap.index,
      lap.distanceM,
      lap.durationMs,
      lap.paceSecPerKm,
      lap.recordedAt,
    );
  }

  const detail = await getRunDetail(db, runId);
  if (!detail) throw new Error('Finished run missing.');
  void bumpGamification(db, detail.userId);
  void refreshNudges(db, detail.userId);
  return detail;
}

/** A run typed in by hand, without a route. */
export async function saveManualRun(
  db: Db,
  userId: string,
  { localDate, distanceM, durationMs, title }: { localDate: string; distanceM: number; durationMs: number; title: string },
): Promise<void> {
  const stamp = stampOn(localDate);
  await db.runAsync(
    `INSERT INTO run_sessions (
      id, user_id, status, goal_kind, goal_value, audio_cues, pace_goal_sec_per_km, route_visible,
      started_at, finished_at, paused_ms, local_date, distance_m, duration_ms, calories, steps,
      avg_hr, elev_gain_m, sync_state, title, created_at, updated_at
    ) VALUES (?, ?, 'finished', 'open', NULL, 0, NULL, 0, ?, ?, 0, ?, ?, ?, ?, 0, NULL, 0, 'skipped', ?, ?, ?)`,
    createId(),
    userId,
    stamp,
    stamp,
    localDate,
    distanceM,
    durationMs,
    Math.round((distanceM / 1000) * 65),
    title,
    stamp,
    stamp,
  );
  await bumpGamification(db, userId);
  void refreshNudges(db, userId);
}

/** Indoor correction: the user matched the treadmill display. Energy scales with distance. */
export async function correctIndoorDistance(db: Db, runId: string, distanceM: number): Promise<RunSessionDetail | null> {
  const current = await getRun(db, runId);
  if (!current || current.kind !== 'indoor' || distanceM <= 0) return current ? getRunDetail(db, runId) : null;
  const ratio = current.distanceM > 0 ? distanceM / current.distanceM : 1;
  await db.runAsync(
    `UPDATE run_sessions SET distance_m = ?, calories = ?, distance_source = 'manual', title = ?, updated_at = ? WHERE id = ?`,
    distanceM,
    current.distanceM > 0 ? current.calories * ratio : current.calories,
    current.workout?.name ?? indoorTitleFrom(distanceM),
    nowIso(),
    runId,
  );
  return getRunDetail(db, runId);
}

/** A run done without FLEX: distance and time only. `at` is when it's filed under. */
export async function addManualRun(
  db: Db,
  userId: string,
  input: { meters: number; durationMs: number; title: string; localDate: string; at: string },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    `INSERT INTO run_sessions (
      id, user_id, status, goal_kind, goal_value, audio_cues, pace_goal_sec_per_km, route_visible,
      started_at, finished_at, paused_ms, local_date, distance_m, duration_ms, calories, steps,
      avg_hr, elev_gain_m, sync_state, title, created_at, updated_at
    ) VALUES (?, ?, 'finished', 'open', NULL, 0, NULL, 0, ?, ?, 0, ?, ?, ?, ?, 0, NULL, 0, 'skipped', ?, ?, ?)`,
    id,
    userId,
    input.at,
    input.at,
    input.localDate,
    Math.round(input.meters),
    input.durationMs,
    Math.round((input.meters / 1000) * 65),
    input.title,
    input.at,
    input.at,
  );
  return id;
}

export async function discardRunSession(db: Db, runId: string): Promise<void> {
  await db.runAsync(
    `UPDATE run_sessions SET status = 'discarded', updated_at = ? WHERE id = ?`,
    nowIso(),
    runId,
  );
}

export async function markRunSync(db: Db, runId: string, state: RunSyncState): Promise<void> {
  await db.runAsync(`UPDATE run_sessions SET sync_state = ?, updated_at = ? WHERE id = ?`, state, nowIso(), runId);
}

/* Heart rate ---------------------------------------------------------------------------------- */

export type RunHeartSample = { t: number; bpm: number };

export async function appendRunHeart(db: Db, runId: string, samples: readonly RunHeartSample[]): Promise<void> {
  if (!samples.length) return;
  await db.withTransactionAsync(async () => {
    for (const sample of samples) {
      await db.runAsync('INSERT OR REPLACE INTO run_hr (run_id, at_ms, bpm) VALUES (?, ?, ?)', runId, Math.round(sample.t), sample.bpm);
    }
  });
}

export async function listRunHeart(db: Db, runId: string): Promise<RunHeartSample[]> {
  const rows = await db.getAllAsync<{ at_ms: number; bpm: number }>('SELECT at_ms, bpm FROM run_hr WHERE run_id = ? ORDER BY at_ms', runId);
  return rows.map((row) => ({ t: row.at_ms, bpm: row.bpm }));
}

/** Average and max heart rate, and where they came from (the FLEX Watch app, or Apple Health afterwards). */
export async function saveRunHeart(db: Db, runId: string, input: { avgHr: number; maxHr: number; source: 'watch' | 'health' }): Promise<void> {
  await db.runAsync('UPDATE run_sessions SET avg_hr = ?, max_hr = ?, hr_source = ?, updated_at = ? WHERE id = ?', input.avgHr, input.maxHr, input.source, nowIso(), runId);
}

/** Drops route points recorded after `afterIso`: the stretch driven in a vehicle. */
export async function deleteRunPointsAfter(db: Db, runId: string, afterIso: string): Promise<void> {
  await db.runAsync('DELETE FROM run_points WHERE run_id = ? AND recorded_at > ?', runId, afterIso);
}
