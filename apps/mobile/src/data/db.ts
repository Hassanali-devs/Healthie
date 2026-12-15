import type { AccessState } from '@formiq/contracts';
import {
  EXERCISES,
  FOODS,
  exerciseById,
  type Equipment,
  type Experience,
  type Goal,
  type MedicationEntry,
  type Nutrients,
  type WeeklyPlan,
} from '@formiq/fitness-engine';
import * as SQLite from 'expo-sqlite';
import { createId } from './auth';

export type Account = { id: string; email: string; verified: boolean };
export type Profile = {
  userId: string;
  displayName: string;
  goal: Goal | null;
  sex: 'female' | 'male' | null;
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  unitSystem: 'metric' | 'imperial';
  experience: Experience | null;
  daysPerWeek: number | null;
  sessionMinutes: number | null;
  equipment: Equipment[];
  limitationTags: string[];
  /** Lifestyle condition tags — coaching context, not diagnoses. */
  conditionIds: string[];
  medications: MedicationEntry[];
  allergens: string[];
  dietPattern: string;
  onboardingComplete: boolean;
  hideCalorieTargets: boolean;
};
export type StoredPlan = { id: string; version: number; status: string; rationale: string; acceptedAt: string | null; plan: WeeklyPlan };
export type FoodRow = {
  id: string;
  name: string;
  source: string;
  per100g: Nutrients;
  allergens: string[];
  note: string;
  userId: string | null;
};
export type MealItem = FoodRow extends never ? never : {
  id: string;
  localDate: string;
  mealType: string;
  foodId: string;
  foodName: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};
export type LoggedSet = { id: string; setIndex: number; weightKg: number | null; reps: number | null; completedAt: string | null };
export type SessionBlock = {
  id: string;
  exerciseId: string;
  name: string;
  position: number;
  targetSets: number;
  repLow: number;
  repHigh: number;
  restSeconds: number;
  measure: 'reps' | 'seconds';
  sets: LoggedSet[];
};
export type SessionRecord = {
  id: string;
  label: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  localDate: string;
  restDeadline: number | null;
  exercises: SessionBlock[];
};
export type WeightRow = { id: string; weightKg: number; loggedAt: string; localDate: string };
export type CheckInRow = { id: string; localDate: string; energy: number; soreness: number; stress: number; note: string };
export type GlucoseRow = {
  id: string;
  mgDl: number;
  context: string;
  note: string;
  loggedAt: string;
  localDate: string;
};
export type BpRow = {
  id: string;
  systolic: number;
  diastolic: number;
  context: string;
  note: string;
  loggedAt: string;
  localDate: string;
};
export type SleepRow = {
  id: string;
  hours: number;
  quality: number;
  note: string;
  loggedAt: string;
  localDate: string;
};
export type MedCheckInRow = {
  id: string;
  status: 'taken' | 'missed' | 'skipped_with_clinician' | 'not_today';
  note: string;
  loggedAt: string;
  localDate: string;
};
export type ProposalRow = { id: string; kind: string; title: string; rationale: string; status: string; createdAt: string; payload: Record<string, unknown> };
export type Targets = { kcal: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null; hideCalories: boolean; source: string };

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  adult_confirmed INTEGER NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  goal TEXT,
  sex TEXT,
  age_years INTEGER,
  height_cm REAL,
  weight_kg REAL,
  unit_system TEXT NOT NULL DEFAULT 'metric',
  experience TEXT,
  days_per_week INTEGER,
  session_minutes INTEGER,
  equipment_json TEXT NOT NULL DEFAULT '[]',
  limitation_json TEXT NOT NULL DEFAULT '[]',
  conditions_json TEXT NOT NULL DEFAULT '[]',
  medications_json TEXT NOT NULL DEFAULT '[]',
  allergens_json TEXT NOT NULL DEFAULT '[]',
  diet_pattern TEXT NOT NULL DEFAULT '',
  onboarding_complete INTEGER NOT NULL DEFAULT 0,
  hide_calories INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL,
  rationale TEXT NOT NULL,
  schedule_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  accepted_at TEXT
);
CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source TEXT NOT NULL,
  kcal REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  allergens_json TEXT NOT NULL,
  note TEXT NOT NULL,
  user_id TEXT
);
CREATE TABLE IF NOT EXISTS workout_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  local_date TEXT NOT NULL,
  rest_deadline REAL
);
CREATE TABLE IF NOT EXISTS session_exercises (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  target_sets INTEGER NOT NULL,
  rep_low INTEGER NOT NULL,
  rep_high INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_sets (
  id TEXT PRIMARY KEY,
  session_exercise_id TEXT NOT NULL,
  set_index INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  completed_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meal_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  meal_type TEXT NOT NULL,
  food_id TEXT NOT NULL,
  food_name TEXT NOT NULL,
  grams REAL NOT NULL,
  kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hydration_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  milliliters INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS nutrition_targets (
  user_id TEXT PRIMARY KEY,
  kcal INTEGER,
  protein_g INTEGER,
  carbs_g INTEGER,
  fat_g INTEGER,
  hide_calories INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS weight_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  weight_kg REAL NOT NULL,
  logged_at TEXT NOT NULL,
  local_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  waist_cm REAL,
  chest_cm REAL,
  hips_cm REAL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS progress_photos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  local_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recovery_checkins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  energy INTEGER NOT NULL,
  soreness INTEGER NOT NULL,
  stress INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS glucose_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  mg_dl REAL NOT NULL,
  context TEXT NOT NULL DEFAULT 'fingerstick',
  note TEXT NOT NULL DEFAULT '',
  logged_at TEXT NOT NULL,
  local_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bp_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  systolic INTEGER NOT NULL,
  diastolic INTEGER NOT NULL,
  context TEXT NOT NULL DEFAULT 'home',
  note TEXT NOT NULL DEFAULT '',
  logged_at TEXT NOT NULL,
  local_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sleep_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  hours REAL NOT NULL,
  quality INTEGER NOT NULL DEFAULT 3,
  note TEXT NOT NULL DEFAULT '',
  logged_at TEXT NOT NULL,
  local_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS med_checkins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  logged_at TEXT NOT NULL,
  local_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS coach_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  rationale TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS health_status (
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  state TEXT NOT NULL,
  detail TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, provider)
);
CREATE TABLE IF NOT EXISTS health_prefs (
  user_id TEXT NOT NULL,
  metric TEXT NOT NULL,
  wanted INTEGER NOT NULL,
  PRIMARY KEY (user_id, metric)
);
CREATE TABLE IF NOT EXISTS notification_prefs (
  user_id TEXT PRIMARY KEY,
  workouts INTEGER NOT NULL DEFAULT 0,
  meals INTEGER NOT NULL DEFAULT 0,
  health INTEGER NOT NULL DEFAULT 0,
  quiet_start TEXT,
  quiet_end TEXT,
  permission TEXT NOT NULL DEFAULT 'notRequested'
);
CREATE TABLE IF NOT EXISTS feedback_prefs (
  user_id TEXT PRIMARY KEY,
  haptics INTEGER NOT NULL DEFAULT 1,
  cues INTEGER NOT NULL DEFAULT 1,
  ui_sounds INTEGER NOT NULL DEFAULT 0,
  rest_haptics INTEGER NOT NULL DEFAULT 1,
  rest_cues INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  items_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS grocery_checks (
  user_id TEXT NOT NULL,
  food_id TEXT NOT NULL,
  checked INTEGER NOT NULL,
  PRIMARY KEY (user_id, food_id)
);
CREATE TABLE IF NOT EXISTS verify_codes (
  email TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_sent_at TEXT NOT NULL
);
`;

type Db = SQLite.SQLiteDatabase;

function json<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function openDatabase(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync('formiq.db');
  await db.execAsync(SCHEMA);
  await ensureProfileColumns(db);
  await seedCatalog(db);
  return db;
}

/** Older installs created profiles before health columns existed. */
async function ensureProfileColumns(db: Db): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profiles)');
  const names = new Set(cols.map((col) => col.name));
  if (!names.has('conditions_json')) {
    await db.runAsync(`ALTER TABLE profiles ADD COLUMN conditions_json TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!names.has('medications_json')) {
    await db.runAsync(`ALTER TABLE profiles ADD COLUMN medications_json TEXT NOT NULL DEFAULT '[]'`);
  }
  const nudgeCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(notification_prefs)');
  const nudgeNames = new Set(nudgeCols.map((col) => col.name));
  if (!nudgeNames.has('health')) {
    await db.runAsync(`ALTER TABLE notification_prefs ADD COLUMN health INTEGER NOT NULL DEFAULT 0`);
  }
}

async function seedCatalog(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM exercises');
  if ((row?.count ?? 0) > 0) return;
  for (const exercise of EXERCISES) {
    await db.runAsync('INSERT INTO exercises (id, name, payload) VALUES (?, ?, ?)', exercise.id, exercise.name, JSON.stringify(exercise));
  }
  for (const food of FOODS) {
    await db.runAsync(
      'INSERT INTO foods (id, name, source, kcal, protein, carbs, fat, allergens_json, note, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
      food.id,
      food.name,
      food.source,
      food.per100g.kcal,
      food.per100g.proteinG,
      food.per100g.carbsG,
      food.per100g.fatG,
      JSON.stringify(food.allergens),
      food.note,
    );
  }
}

export async function createUser(db: Db, input: { email: string; passwordHash: string; salt: string; adultConfirmed: boolean }): Promise<Account> {
  const id = createId();
  const email = input.email.trim().toLowerCase();
  await db.runAsync(
    'INSERT INTO users (id, email, password_hash, salt, consent_at, adult_confirmed, email_verified, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
    id,
    email,
    input.passwordHash,
    input.salt,
    nowIso(),
    input.adultConfirmed ? 1 : 0,
    nowIso(),
  );
  await saveProfile(db, emptyProfile(id));
  return { id, email, verified: false };
}

export function emptyProfile(userId: string): Profile {
  return {
    userId,
    displayName: '',
    goal: null,
    sex: null,
    ageYears: null,
    heightCm: null,
    weightKg: null,
    unitSystem: 'metric',
    experience: null,
    daysPerWeek: null,
    sessionMinutes: null,
    equipment: [],
    limitationTags: [],
    conditionIds: [],
    medications: [],
    allergens: [],
    dietPattern: '',
    onboardingComplete: false,
    hideCalorieTargets: false,
  };
}

export async function findUserAuth(db: Db, email: string): Promise<{ account: Account; passwordHash: string; salt: string } | null> {
  const row = await db.getFirstAsync<{ id: string; email: string; password_hash: string; salt: string; email_verified: number }>(
    'SELECT id, email, password_hash, salt, email_verified FROM users WHERE email = ?',
    email.trim().toLowerCase(),
  );
  if (!row) return null;
  return { account: { id: row.id, email: row.email, verified: row.email_verified === 1 }, passwordHash: row.password_hash, salt: row.salt };
}

export async function getAccount(db: Db, userId: string): Promise<Account | null> {
  const row = await db.getFirstAsync<{ id: string; email: string; email_verified: number }>('SELECT id, email, email_verified FROM users WHERE id = ?', userId);
  if (!row) return null;
  return { id: row.id, email: row.email, verified: row.email_verified === 1 };
}

export async function markVerified(db: Db, email: string): Promise<void> {
  await db.runAsync('UPDATE users SET email_verified = 1 WHERE email = ?', email.trim().toLowerCase());
}

export async function updatePassword(db: Db, email: string, passwordHash: string, salt: string): Promise<void> {
  await db.runAsync('UPDATE users SET password_hash = ?, salt = ? WHERE email = ?', passwordHash, salt, email.trim().toLowerCase());
}

export async function saveVerifyCode(db: Db, email: string, code: string, purpose: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const key = email.trim().toLowerCase();
  const existing = await db.getFirstAsync<{ last_sent_at: string }>('SELECT last_sent_at FROM verify_codes WHERE email = ? AND purpose = ?', key, purpose);
  if (existing && Date.now() - new Date(existing.last_sent_at).getTime() < 30_000) {
    return { ok: false, reason: 'Wait 30 seconds before requesting another code.' };
  }
  const sent = nowIso();
  await db.runAsync(
    'INSERT INTO verify_codes (email, code, purpose, expires_at, last_sent_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET code = excluded.code, purpose = excluded.purpose, expires_at = excluded.expires_at, last_sent_at = excluded.last_sent_at',
    key,
    code,
    purpose,
    new Date(Date.now() + 15 * 60_000).toISOString(),
    sent,
  );
  return { ok: true };
}

export async function checkCode(db: Db, email: string, code: string, purpose: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const row = await db.getFirstAsync<{ code: string; purpose: string; expires_at: string }>('SELECT code, purpose, expires_at FROM verify_codes WHERE email = ?', email.trim().toLowerCase());
  if (!row || row.purpose !== purpose || row.code !== code.trim()) return { ok: false, reason: 'That code is not valid.' };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: 'That code has expired.' };
  await db.runAsync('DELETE FROM verify_codes WHERE email = ?', email.trim().toLowerCase());
  return { ok: true };
}

export async function getProfile(db: Db, userId: string): Promise<Profile | null> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM profiles WHERE user_id = ?', userId);
  if (!row) return null;
  return {
    userId,
    displayName: String(row.display_name ?? ''),
    goal: (row.goal as Goal | null) ?? null,
    sex: (row.sex as Profile['sex']) ?? null,
    ageYears: (row.age_years as number | null) ?? null,
    heightCm: (row.height_cm as number | null) ?? null,
    weightKg: (row.weight_kg as number | null) ?? null,
    unitSystem: row.unit_system === 'imperial' ? 'imperial' : 'metric',
    experience: (row.experience as Experience | null) ?? null,
    daysPerWeek: (row.days_per_week as number | null) ?? null,
    sessionMinutes: (row.session_minutes as number | null) ?? null,
    equipment: json<Equipment[]>(String(row.equipment_json ?? '[]'), []),
    limitationTags: json<string[]>(String(row.limitation_json ?? '[]'), []),
    conditionIds: json<string[]>(String(row.conditions_json ?? '[]'), []),
    medications: json<MedicationEntry[]>(String(row.medications_json ?? '[]'), []),
    allergens: json<string[]>(String(row.allergens_json ?? '[]'), []),
    dietPattern: String(row.diet_pattern ?? ''),
    onboardingComplete: row.onboarding_complete === 1,
    hideCalorieTargets: row.hide_calories === 1,
  };
}

export async function saveProfile(db: Db, profile: Profile): Promise<void> {
  await db.runAsync(
    `INSERT INTO profiles (user_id, display_name, goal, sex, age_years, height_cm, weight_kg, unit_system, experience, days_per_week, session_minutes, equipment_json, limitation_json, conditions_json, medications_json, allergens_json, diet_pattern, onboarding_complete, hide_calories, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
      display_name = excluded.display_name, goal = excluded.goal, sex = excluded.sex, age_years = excluded.age_years,
      height_cm = excluded.height_cm, weight_kg = excluded.weight_kg, unit_system = excluded.unit_system,
      experience = excluded.experience, days_per_week = excluded.days_per_week, session_minutes = excluded.session_minutes,
      equipment_json = excluded.equipment_json, limitation_json = excluded.limitation_json,
      conditions_json = excluded.conditions_json, medications_json = excluded.medications_json,
      allergens_json = excluded.allergens_json,
      diet_pattern = excluded.diet_pattern, onboarding_complete = excluded.onboarding_complete, hide_calories = excluded.hide_calories,
      updated_at = excluded.updated_at`,
    profile.userId,
    profile.displayName,
    profile.goal,
    profile.sex,
    profile.ageYears,
    profile.heightCm,
    profile.weightKg,
    profile.unitSystem,
    profile.experience,
    profile.daysPerWeek,
    profile.sessionMinutes,
    JSON.stringify(profile.equipment),
    JSON.stringify(profile.limitationTags),
    JSON.stringify(profile.conditionIds),
    JSON.stringify(profile.medications),
    JSON.stringify(profile.allergens),
    profile.dietPattern,
    profile.onboardingComplete ? 1 : 0,
    profile.hideCalorieTargets ? 1 : 0,
    nowIso(),
  );
}

export async function acceptPlan(db: Db, userId: string, weekly: WeeklyPlan, rationale: string): Promise<StoredPlan> {
  const current = await db.getFirstAsync<{ version: number }>('SELECT MAX(version) AS version FROM plans WHERE user_id = ?', userId);
  const version = (current?.version ?? 0) + 1;
  await db.runAsync(`UPDATE plans SET status = 'replaced' WHERE user_id = ? AND status = 'active'`, userId);
  const id = createId();
  const acceptedAt = nowIso();
  await db.runAsync(
    'INSERT INTO plans (id, user_id, version, status, rationale, schedule_json, created_at, accepted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    version,
    'active',
    rationale,
    JSON.stringify(weekly),
    acceptedAt,
    acceptedAt,
  );
  return { id, version, status: 'active', rationale, acceptedAt, plan: weekly };
}

export async function getCurrentPlan(db: Db, userId: string): Promise<StoredPlan | null> {
  const row = await db.getFirstAsync<{ id: string; version: number; status: string; rationale: string; accepted_at: string | null; schedule_json: string }>(
    `SELECT id, version, status, rationale, accepted_at, schedule_json FROM plans WHERE user_id = ? AND status = 'active' ORDER BY version DESC LIMIT 1`,
    userId,
  );
  if (!row) return null;
  return { id: row.id, version: row.version, status: row.status, rationale: row.rationale, acceptedAt: row.accepted_at, plan: json<WeeklyPlan>(row.schedule_json, { version: 1, days: [], rationale: '' }) };
}

async function readSession(db: Db, sessionId: string): Promise<SessionRecord | null> {
  const session = await db.getFirstAsync<{ id: string; label: string; status: string; started_at: string; finished_at: string | null; local_date: string; rest_deadline: number | null }>(
    'SELECT id, label, status, started_at, finished_at, local_date, rest_deadline FROM workout_sessions WHERE id = ?',
    sessionId,
  );
  if (!session) return null;
  const blocks = await db.getAllAsync<{ id: string; exercise_id: string; position: number; target_sets: number; rep_low: number; rep_high: number; rest_seconds: number }>(
    'SELECT id, exercise_id, position, target_sets, rep_low, rep_high, rest_seconds FROM session_exercises WHERE session_id = ? ORDER BY position',
    sessionId,
  );
  const exercises: SessionBlock[] = [];
  for (const block of blocks) {
    const sets = await db.getAllAsync<{ id: string; set_index: number; weight_kg: number | null; reps: number | null; completed_at: string | null }>(
      'SELECT id, set_index, weight_kg, reps, completed_at FROM workout_sets WHERE session_exercise_id = ? ORDER BY set_index',
      block.id,
    );
    const exercise = exerciseById(block.exercise_id);
    exercises.push({
      id: block.id,
      exerciseId: block.exercise_id,
      name: exercise?.name ?? block.exercise_id,
      position: block.position,
      targetSets: block.target_sets,
      repLow: block.rep_low,
      repHigh: block.rep_high,
      restSeconds: block.rest_seconds,
      measure: exercise?.measure ?? 'reps',
      sets: sets.map((set) => ({ id: set.id, setIndex: set.set_index, weightKg: set.weight_kg, reps: set.reps, completedAt: set.completed_at })),
    });
  }
  return {
    id: session.id,
    label: session.label,
    status: session.status,
    startedAt: session.started_at,
    finishedAt: session.finished_at,
    localDate: session.local_date,
    restDeadline: session.rest_deadline,
    exercises,
  };
}

export async function getSession(db: Db, sessionId: string): Promise<SessionRecord | null> {
  return readSession(db, sessionId);
}

export async function getActiveSession(db: Db, userId: string): Promise<SessionRecord | null> {
  const row = await db.getFirstAsync<{ id: string }>(`SELECT id FROM workout_sessions WHERE user_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1`, userId);
  if (!row) return null;
  return readSession(db, row.id);
}

export async function startSession(db: Db, userId: string, label: string, exerciseIds: string[], localDate: string): Promise<SessionRecord> {
  const existing = await getActiveSession(db, userId);
  if (existing) return existing;
  const sessionId = createId();
  await db.runAsync(
    'INSERT INTO workout_sessions (id, user_id, label, status, started_at, finished_at, local_date, rest_deadline) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL)',
    sessionId,
    userId,
    label,
    'active',
    nowIso(),
    localDate,
  );
  for (let index = 0; index < exerciseIds.length; index += 1) {
    const exercise = exerciseById(exerciseIds[index] ?? '');
    if (!exercise) continue;
    const blockId = createId();
    await db.runAsync(
      'INSERT INTO session_exercises (id, session_id, exercise_id, position, target_sets, rep_low, rep_high, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      blockId,
      sessionId,
      exercise.id,
      index,
      exercise.sets,
      exercise.repLow,
      exercise.repHigh,
      exercise.restSeconds,
    );
    for (let setIndex = 1; setIndex <= exercise.sets; setIndex += 1) {
      await db.runAsync(
        'INSERT INTO workout_sets (id, session_exercise_id, set_index, weight_kg, reps, completed_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, ?)',
        createId(),
        blockId,
        setIndex,
        nowIso(),
      );
    }
  }
  const created = await readSession(db, sessionId);
  if (!created) throw new Error('Session was not saved.');
  return created;
}

export async function completeSet(db: Db, input: { setId: string; sessionId: string; weightKg: number; reps: number; restDeadline: number | null }): Promise<void> {
  const stamp = nowIso();
  await db.runAsync('UPDATE workout_sets SET weight_kg = ?, reps = ?, completed_at = ?, updated_at = ? WHERE id = ?', input.weightKg, input.reps, stamp, stamp, input.setId);
  await db.runAsync('UPDATE workout_sessions SET rest_deadline = ? WHERE id = ?', input.restDeadline, input.sessionId);
}

export async function addSet(db: Db, sessionExerciseId: string): Promise<void> {
  const row = await db.getFirstAsync<{ maxIndex: number | null }>('SELECT MAX(set_index) AS maxIndex FROM workout_sets WHERE session_exercise_id = ?', sessionExerciseId);
  await db.runAsync(
    'INSERT INTO workout_sets (id, session_exercise_id, set_index, weight_kg, reps, completed_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, ?)',
    createId(),
    sessionExerciseId,
    (row?.maxIndex ?? 0) + 1,
    nowIso(),
  );
}

export async function updateSetValues(db: Db, setId: string, weightKg: number, reps: number): Promise<void> {
  await db.runAsync('UPDATE workout_sets SET weight_kg = ?, reps = ?, updated_at = ? WHERE id = ?', weightKg, reps, nowIso(), setId);
}

export async function swapExercise(db: Db, sessionExerciseId: string, nextExerciseId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const exercise = exerciseById(nextExerciseId);
  if (!exercise) return { ok: false, reason: 'That exercise is not in the catalog.' };
  const completed = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM workout_sets WHERE session_exercise_id = ? AND completed_at IS NOT NULL', sessionExerciseId);
  if ((completed?.count ?? 0) > 0) {
    const block = await db.getFirstAsync<{ session_id: string; position: number }>('SELECT session_id, position FROM session_exercises WHERE id = ?', sessionExerciseId);
    if (!block) return { ok: false, reason: 'Exercise not found.' };
    const blockId = createId();
    await db.runAsync(
      'INSERT INTO session_exercises (id, session_id, exercise_id, position, target_sets, rep_low, rep_high, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      blockId,
      block.session_id,
      exercise.id,
      block.position + 1,
      exercise.sets,
      exercise.repLow,
      exercise.repHigh,
      exercise.restSeconds,
    );
    for (let setIndex = 1; setIndex <= exercise.sets; setIndex += 1) {
      await db.runAsync('INSERT INTO workout_sets (id, session_exercise_id, set_index, weight_kg, reps, completed_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, ?)', createId(), blockId, setIndex, nowIso());
    }
    return { ok: true };
  }
  await db.runAsync('UPDATE session_exercises SET exercise_id = ?, rep_low = ?, rep_high = ?, rest_seconds = ? WHERE id = ?', exercise.id, exercise.repLow, exercise.repHigh, exercise.restSeconds, sessionExerciseId);
  return { ok: true };
}

export async function finishSession(db: Db, sessionId: string): Promise<void> {
  await db.runAsync(`UPDATE workout_sessions SET status = 'completed', finished_at = ?, rest_deadline = NULL WHERE id = ?`, nowIso(), sessionId);
}

export async function discardSession(db: Db, sessionId: string): Promise<void> {
  await db.runAsync(`UPDATE workout_sessions SET status = 'discarded', finished_at = ?, rest_deadline = NULL WHERE id = ?`, nowIso(), sessionId);
}

export async function listSessions(db: Db, userId: string): Promise<{ id: string; label: string; status: string; localDate: string; finishedAt: string | null }[]> {
  const rows = await db.getAllAsync<{ id: string; label: string; status: string; local_date: string; finished_at: string | null }>(
    `SELECT id, label, status, local_date, finished_at FROM workout_sessions WHERE user_id = ? AND status != 'discarded' ORDER BY local_date DESC, started_at DESC`,
    userId,
  );
  return rows.map((row) => ({ id: row.id, label: row.label, status: row.status, localDate: row.local_date, finishedAt: row.finished_at }));
}

export async function personalRecords(db: Db, userId: string): Promise<{ exerciseId: string; name: string; reps: number; weightKg: number }[]> {
  const rows = await db.getAllAsync<{ exercise_id: string; reps: number; weight_kg: number }>(
    `SELECT se.exercise_id, ws.reps, ws.weight_kg
     FROM workout_sets ws
     JOIN session_exercises se ON se.id = ws.session_exercise_id
     JOIN workout_sessions s ON s.id = se.session_id
     WHERE s.user_id = ? AND s.status = 'completed' AND ws.completed_at IS NOT NULL AND ws.reps > 0 AND ws.weight_kg > 0`,
    userId,
  );
  const best = new Map<string, { exerciseId: string; name: string; reps: number; weightKg: number }>();
  for (const row of rows) {
    const key = `${row.exercise_id}:${row.reps}`;
    const current = best.get(key);
    if (!current || row.weight_kg > current.weightKg) {
      best.set(key, { exerciseId: row.exercise_id, name: exerciseById(row.exercise_id)?.name ?? row.exercise_id, reps: row.reps, weightKg: row.weight_kg });
    }
  }
  return [...best.values()].sort((a, b) => a.name.localeCompare(b.name) || a.reps - b.reps);
}

function mapFood(row: { id: string; name: string; source: string; kcal: number; protein: number; carbs: number; fat: number; allergens_json: string; note: string; user_id: string | null }): FoodRow {
  return {
    id: row.id,
    name: row.name,
    source: row.source,
    per100g: { kcal: row.kcal, proteinG: row.protein, carbsG: row.carbs, fatG: row.fat },
    allergens: json<string[]>(row.allergens_json, []),
    note: row.note,
    userId: row.user_id,
  };
}

export async function searchFoodRows(db: Db, userId: string, query: string): Promise<FoodRow[]> {
  const needle = `%${query.trim().toLowerCase()}%`;
  const rows = await db.getAllAsync<{ id: string; name: string; source: string; kcal: number; protein: number; carbs: number; fat: number; allergens_json: string; note: string; user_id: string | null }>(
    'SELECT * FROM foods WHERE (user_id IS NULL OR user_id = ?) AND lower(name) LIKE ? ORDER BY name LIMIT 40',
    userId,
    query.trim() ? needle : '%',
  );
  return rows.map(mapFood);
}

export async function getFood(db: Db, id: string): Promise<FoodRow | null> {
  const row = await db.getFirstAsync<{ id: string; name: string; source: string; kcal: number; protein: number; carbs: number; fat: number; allergens_json: string; note: string; user_id: string | null }>('SELECT * FROM foods WHERE id = ?', id);
  return row ? mapFood(row) : null;
}

export async function addCustomFood(db: Db, userId: string, input: { name: string; per100g: Nutrients; allergens: string[] }): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO foods (id, name, source, kcal, protein, carbs, fat, allergens_json, note, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    input.name.trim(),
    'user',
    input.per100g.kcal,
    input.per100g.proteinG,
    input.per100g.carbsG,
    input.per100g.fatG,
    JSON.stringify(input.allergens),
    'Entered by you. Not from a verified database.',
    userId,
  );
  return id;
}

export async function addMeal(db: Db, userId: string, input: { localDate: string; mealType: string; food: FoodRow; grams: number; nutrients: Nutrients }): Promise<void> {
  await db.runAsync(
    'INSERT INTO meal_items (id, user_id, local_date, meal_type, food_id, food_name, grams, kcal, protein_g, carbs_g, fat_g, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.localDate,
    input.mealType,
    input.food.id,
    input.food.name,
    input.grams,
    input.nutrients.kcal,
    input.nutrients.proteinG,
    input.nutrients.carbsG,
    input.nutrients.fatG,
    nowIso(),
  );
}

export async function listMeals(db: Db, userId: string, from: string, to: string): Promise<MealItem[]> {
  const rows = await db.getAllAsync<MealItem & { local_date: string; meal_type: string; food_id: string; food_name: string; protein_g: number; carbs_g: number; fat_g: number }>(
    'SELECT id, local_date, meal_type, food_id, food_name, grams, kcal, protein_g, carbs_g, fat_g FROM meal_items WHERE user_id = ? AND local_date >= ? AND local_date <= ? ORDER BY created_at',
    userId,
    from,
    to,
  );
  return rows.map((row) => ({
    id: row.id,
    localDate: row.local_date,
    mealType: row.meal_type,
    foodId: row.food_id,
    foodName: row.food_name,
    grams: row.grams,
    kcal: row.kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
  }));
}

export async function deleteMeal(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM meal_items WHERE id = ? AND user_id = ?', id, userId);
}

export async function addWater(db: Db, userId: string, localDate: string, milliliters: number): Promise<void> {
  await db.runAsync('INSERT INTO hydration_logs (id, user_id, local_date, milliliters, created_at) VALUES (?, ?, ?, ?, ?)', createId(), userId, localDate, milliliters, nowIso());
}

export async function waterTotal(db: Db, userId: string, localDate: string): Promise<{ total: number; lastId: string | null }> {
  const rows = await db.getAllAsync<{ id: string; milliliters: number }>('SELECT id, milliliters FROM hydration_logs WHERE user_id = ? AND local_date = ? ORDER BY created_at', userId, localDate);
  const total = rows.reduce((sum, row) => sum + row.milliliters, 0);
  return { total, lastId: rows.at(-1)?.id ?? null };
}

export async function deleteWater(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM hydration_logs WHERE id = ? AND user_id = ?', id, userId);
}

export async function getTargets(db: Db, userId: string): Promise<Targets | null> {
  const row = await db.getFirstAsync<{ kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; hide_calories: number; source: string }>('SELECT * FROM nutrition_targets WHERE user_id = ?', userId);
  if (!row) return null;
  return { kcal: row.kcal, proteinG: row.protein_g, carbsG: row.carbs_g, fatG: row.fat_g, hideCalories: row.hide_calories === 1, source: row.source };
}

export async function saveTargets(db: Db, userId: string, targets: Targets): Promise<void> {
  await db.runAsync(
    `INSERT INTO nutrition_targets (user_id, kcal, protein_g, carbs_g, fat_g, hide_calories, source) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, hide_calories = excluded.hide_calories, source = excluded.source`,
    userId,
    targets.kcal,
    targets.proteinG,
    targets.carbsG,
    targets.fatG,
    targets.hideCalories ? 1 : 0,
    targets.source,
  );
}

export async function addWeight(db: Db, userId: string, weightKg: number, loggedAt: string, localDate: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const duplicate = await db.getFirstAsync<{ id: string }>('SELECT id FROM weight_logs WHERE user_id = ? AND logged_at = ?', userId, loggedAt);
  if (duplicate) return { ok: false, reason: 'A weight entry already uses that time.' };
  await db.runAsync('INSERT INTO weight_logs (id, user_id, weight_kg, logged_at, local_date) VALUES (?, ?, ?, ?, ?)', createId(), userId, weightKg, loggedAt, localDate);
  return { ok: true };
}

export async function listWeights(db: Db, userId: string): Promise<WeightRow[]> {
  const rows = await db.getAllAsync<{ id: string; weight_kg: number; logged_at: string; local_date: string }>('SELECT id, weight_kg, logged_at, local_date FROM weight_logs WHERE user_id = ? ORDER BY logged_at', userId);
  return rows.map((row) => ({ id: row.id, weightKg: row.weight_kg, loggedAt: row.logged_at, localDate: row.local_date }));
}

export async function addMeasurement(db: Db, userId: string, localDate: string, values: { waistCm: number | null; chestCm: number | null; hipsCm: number | null }): Promise<void> {
  await db.runAsync(
    'INSERT INTO measurements (id, user_id, local_date, waist_cm, chest_cm, hips_cm, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    localDate,
    values.waistCm,
    values.chestCm,
    values.hipsCm,
    nowIso(),
  );
}

export async function listMeasurements(db: Db, userId: string): Promise<{ id: string; localDate: string; waistCm: number | null; chestCm: number | null; hipsCm: number | null }[]> {
  const rows = await db.getAllAsync<{ id: string; local_date: string; waist_cm: number | null; chest_cm: number | null; hips_cm: number | null }>('SELECT id, local_date, waist_cm, chest_cm, hips_cm FROM measurements WHERE user_id = ? ORDER BY local_date DESC', userId);
  return rows.map((row) => ({ id: row.id, localDate: row.local_date, waistCm: row.waist_cm, chestCm: row.chest_cm, hipsCm: row.hips_cm }));
}

export async function addPhoto(db: Db, userId: string, localUri: string, localDate: string): Promise<void> {
  await db.runAsync('INSERT INTO progress_photos (id, user_id, local_uri, local_date, created_at) VALUES (?, ?, ?, ?, ?)', createId(), userId, localUri, localDate, nowIso());
}

export async function listPhotos(db: Db, userId: string): Promise<{ id: string; localUri: string; localDate: string }[]> {
  const rows = await db.getAllAsync<{ id: string; local_uri: string; local_date: string }>('SELECT id, local_uri, local_date FROM progress_photos WHERE user_id = ? ORDER BY created_at DESC', userId);
  return rows.map((row) => ({ id: row.id, localUri: row.local_uri, localDate: row.local_date }));
}

export async function deletePhoto(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM progress_photos WHERE id = ? AND user_id = ?', id, userId);
}

export async function saveCheckIn(db: Db, userId: string, input: { localDate: string; energy: number; soreness: number; stress: number; note: string }): Promise<void> {
  await db.runAsync(
    'INSERT INTO recovery_checkins (id, user_id, local_date, energy, soreness, stress, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.localDate,
    input.energy,
    input.soreness,
    input.stress,
    input.note,
    nowIso(),
  );
}

export async function latestCheckIn(db: Db, userId: string): Promise<CheckInRow | null> {
  const row = await db.getFirstAsync<{ id: string; local_date: string; energy: number; soreness: number; stress: number; note: string }>('SELECT id, local_date, energy, soreness, stress, note FROM recovery_checkins WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', userId);
  if (!row) return null;
  return { id: row.id, localDate: row.local_date, energy: row.energy, soreness: row.soreness, stress: row.stress, note: row.note };
}

export async function addGlucoseLog(
  db: Db,
  userId: string,
  input: { mgDl: number; context: string; note?: string; localDate: string },
): Promise<void> {
  await db.runAsync(
    'INSERT INTO glucose_logs (id, user_id, mg_dl, context, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.mgDl,
    input.context,
    input.note ?? '',
    nowIso(),
    input.localDate,
  );
}

export async function listGlucoseLogs(db: Db, userId: string, limit = 20): Promise<GlucoseRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    mg_dl: number;
    context: string;
    note: string;
    logged_at: string;
    local_date: string;
  }>('SELECT id, mg_dl, context, note, logged_at, local_date FROM glucose_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?', userId, limit);
  return rows.map((row) => ({
    id: row.id,
    mgDl: row.mg_dl,
    context: row.context,
    note: row.note,
    loggedAt: row.logged_at,
    localDate: row.local_date,
  }));
}

export async function latestGlucose(db: Db, userId: string): Promise<GlucoseRow | null> {
  const rows = await listGlucoseLogs(db, userId, 1);
  return rows[0] ?? null;
}

export async function addBpLog(
  db: Db,
  userId: string,
  input: { systolic: number; diastolic: number; context: string; note?: string; localDate: string },
): Promise<void> {
  await db.runAsync(
    'INSERT INTO bp_logs (id, user_id, systolic, diastolic, context, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.systolic,
    input.diastolic,
    input.context,
    input.note ?? '',
    nowIso(),
    input.localDate,
  );
}

export async function listBpLogs(db: Db, userId: string, limit = 20): Promise<BpRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    systolic: number;
    diastolic: number;
    context: string;
    note: string;
    logged_at: string;
    local_date: string;
  }>('SELECT id, systolic, diastolic, context, note, logged_at, local_date FROM bp_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?', userId, limit);
  return rows.map((row) => ({
    id: row.id,
    systolic: row.systolic,
    diastolic: row.diastolic,
    context: row.context,
    note: row.note,
    loggedAt: row.logged_at,
    localDate: row.local_date,
  }));
}

export async function latestBp(db: Db, userId: string): Promise<BpRow | null> {
  const rows = await listBpLogs(db, userId, 1);
  return rows[0] ?? null;
}

export async function addSleepLog(
  db: Db,
  userId: string,
  input: { hours: number; quality: number; note?: string; localDate: string },
): Promise<void> {
  await db.runAsync(
    'INSERT INTO sleep_logs (id, user_id, hours, quality, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.hours,
    input.quality,
    input.note ?? '',
    nowIso(),
    input.localDate,
  );
}

export async function listSleepLogs(db: Db, userId: string, limit = 20): Promise<SleepRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    hours: number;
    quality: number;
    note: string;
    logged_at: string;
    local_date: string;
  }>('SELECT id, hours, quality, note, logged_at, local_date FROM sleep_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?', userId, limit);
  return rows.map((row) => ({
    id: row.id,
    hours: row.hours,
    quality: row.quality,
    note: row.note,
    loggedAt: row.logged_at,
    localDate: row.local_date,
  }));
}

export async function latestSleep(db: Db, userId: string): Promise<SleepRow | null> {
  const rows = await listSleepLogs(db, userId, 1);
  return rows[0] ?? null;
}

export async function addMedCheckIn(
  db: Db,
  userId: string,
  input: { status: MedCheckInRow['status']; note?: string; localDate: string },
): Promise<void> {
  await db.runAsync(
    'INSERT INTO med_checkins (id, user_id, status, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?)',
    createId(),
    userId,
    input.status,
    input.note ?? '',
    nowIso(),
    input.localDate,
  );
}

export async function listMedCheckIns(db: Db, userId: string, limit = 20): Promise<MedCheckInRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    status: MedCheckInRow['status'];
    note: string;
    logged_at: string;
    local_date: string;
  }>('SELECT id, status, note, logged_at, local_date FROM med_checkins WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?', userId, limit);
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    note: row.note,
    loggedAt: row.logged_at,
    localDate: row.local_date,
  }));
}

export async function latestMedCheckIn(db: Db, userId: string): Promise<MedCheckInRow | null> {
  const rows = await listMedCheckIns(db, userId, 1);
  return rows[0] ?? null;
}

export async function countMedCheckIns(db: Db, userId: string, from: string, to: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM med_checkins WHERE user_id = ? AND local_date >= ? AND local_date <= ?',
    userId,
    from,
    to,
  );
  return row?.count ?? 0;
}

export async function averageSleepHours(db: Db, userId: string, from: string, to: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ avg: number | null }>(
    'SELECT AVG(hours) AS avg FROM sleep_logs WHERE user_id = ? AND local_date >= ? AND local_date <= ?',
    userId,
    from,
    to,
  );
  return row?.avg == null ? null : Math.round(row.avg * 10) / 10;
}

export async function countGlucoseLogs(db: Db, userId: string, from: string, to: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM glucose_logs WHERE user_id = ? AND local_date >= ? AND local_date <= ?',
    userId,
    from,
    to,
  );
  return row?.count ?? 0;
}

export async function countCheckIns(db: Db, userId: string, from: string, to: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM recovery_checkins WHERE user_id = ? AND local_date >= ? AND local_date <= ?', userId, from, to);
  return row?.count ?? 0;
}

export async function countCompletedSessions(db: Db, userId: string, from: string, to: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM workout_sessions WHERE user_id = ? AND status = 'completed' AND local_date >= ? AND local_date <= ?`, userId, from, to);
  return row?.count ?? 0;
}

export async function addMessage(db: Db, userId: string, role: 'user' | 'coach', body: string): Promise<void> {
  await db.runAsync('INSERT INTO coach_messages (id, user_id, role, body, created_at) VALUES (?, ?, ?, ?, ?)', createId(), userId, role, body, nowIso());
}

export async function listMessages(db: Db, userId: string): Promise<{ id: string; role: string; body: string }[]> {
  const rows = await db.getAllAsync<{ id: string; role: string; body: string }>('SELECT id, role, body FROM coach_messages WHERE user_id = ? ORDER BY created_at', userId);
  return rows;
}

export async function addProposal(db: Db, userId: string, input: { kind: string; title: string; rationale: string; payload: Record<string, unknown> }): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO proposals (id, user_id, kind, title, rationale, payload_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.kind,
    input.title,
    input.rationale,
    JSON.stringify(input.payload),
    'open',
    nowIso(),
  );
  return id;
}

export async function listProposals(db: Db, userId: string): Promise<ProposalRow[]> {
  const rows = await db.getAllAsync<{ id: string; kind: string; title: string; rationale: string; payload_json: string; status: string; created_at: string }>('SELECT * FROM proposals WHERE user_id = ? ORDER BY created_at DESC', userId);
  return rows.map((row) => ({ id: row.id, kind: row.kind, title: row.title, rationale: row.rationale, status: row.status, createdAt: row.created_at, payload: json<Record<string, unknown>>(row.payload_json, {}) }));
}

export async function getProposal(db: Db, userId: string, id: string): Promise<ProposalRow | null> {
  const rows = await listProposals(db, userId);
  return rows.find((row) => row.id === id) ?? null;
}

export async function setProposalStatus(db: Db, userId: string, id: string, status: 'accepted' | 'rejected'): Promise<void> {
  await db.runAsync('UPDATE proposals SET status = ? WHERE id = ? AND user_id = ? AND status = ?', status, id, userId, 'open');
}

export async function setHealthStatus(db: Db, userId: string, provider: string, state: AccessState, detail: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO health_status (user_id, provider, state, detail, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, provider) DO UPDATE SET state = excluded.state, detail = excluded.detail, updated_at = excluded.updated_at`,
    userId,
    provider,
    state,
    detail,
    nowIso(),
  );
}

export async function getHealthStatus(db: Db, userId: string): Promise<{ provider: string; state: string; detail: string; updatedAt: string }[]> {
  return db.getAllAsync<{ provider: string; state: string; detail: string; updatedAt: string }>('SELECT provider, state, detail, updated_at AS updatedAt FROM health_status WHERE user_id = ?', userId);
}

export async function setHealthPref(db: Db, userId: string, metric: string, wanted: boolean): Promise<void> {
  await db.runAsync(
    `INSERT INTO health_prefs (user_id, metric, wanted) VALUES (?, ?, ?) ON CONFLICT(user_id, metric) DO UPDATE SET wanted = excluded.wanted`,
    userId,
    metric,
    wanted ? 1 : 0,
  );
}

export async function getHealthPrefs(db: Db, userId: string): Promise<Record<string, boolean>> {
  const rows = await db.getAllAsync<{ metric: string; wanted: number }>('SELECT metric, wanted FROM health_prefs WHERE user_id = ?', userId);
  return Object.fromEntries(rows.map((row) => [row.metric, row.wanted === 1]));
}

export async function getNotificationPrefs(db: Db, userId: string): Promise<{ workouts: boolean; meals: boolean; health: boolean; quietStart: string; quietEnd: string; permission: string }> {
  const row = await db.getFirstAsync<{ workouts: number; meals: number; health?: number; quiet_start: string | null; quiet_end: string | null; permission: string }>('SELECT * FROM notification_prefs WHERE user_id = ?', userId);
  return {
    workouts: row?.workouts === 1,
    meals: row?.meals === 1,
    health: row?.health === 1,
    quietStart: row?.quiet_start ?? '22:00',
    quietEnd: row?.quiet_end ?? '07:00',
    permission: row?.permission ?? 'notRequested',
  };
}

export async function saveNotificationPrefs(db: Db, userId: string, prefs: { workouts: boolean; meals: boolean; health: boolean; quietStart: string; quietEnd: string; permission: string }): Promise<void> {
  await db.runAsync(
    `INSERT INTO notification_prefs (user_id, workouts, meals, health, quiet_start, quiet_end, permission) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET workouts = excluded.workouts, meals = excluded.meals, health = excluded.health, quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end, permission = excluded.permission`,
    userId,
    prefs.workouts ? 1 : 0,
    prefs.meals ? 1 : 0,
    prefs.health ? 1 : 0,
    prefs.quietStart,
    prefs.quietEnd,
    prefs.permission,
  );
}

export type FeedbackPrefsRow = {
  haptics: boolean;
  cues: boolean;
  uiSounds: boolean;
  restHaptics: boolean;
  restCues: boolean;
};

export async function getFeedbackPrefs(db: Db, userId: string): Promise<FeedbackPrefsRow> {
  const row = await db.getFirstAsync<{
    haptics: number;
    cues: number;
    ui_sounds: number;
    rest_haptics: number;
    rest_cues: number;
  }>('SELECT * FROM feedback_prefs WHERE user_id = ?', userId);
  return {
    haptics: row ? row.haptics === 1 : true,
    cues: row ? row.cues === 1 : true,
    uiSounds: row ? row.ui_sounds === 1 : false,
    restHaptics: row ? row.rest_haptics === 1 : true,
    restCues: row ? row.rest_cues === 1 : true,
  };
}

export async function saveFeedbackPrefs(db: Db, userId: string, prefs: FeedbackPrefsRow): Promise<void> {
  await db.runAsync(
    `INSERT INTO feedback_prefs (user_id, haptics, cues, ui_sounds, rest_haptics, rest_cues) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET haptics = excluded.haptics, cues = excluded.cues, ui_sounds = excluded.ui_sounds, rest_haptics = excluded.rest_haptics, rest_cues = excluded.rest_cues`,
    userId,
    prefs.haptics ? 1 : 0,
    prefs.cues ? 1 : 0,
    prefs.uiSounds ? 1 : 0,
    prefs.restHaptics ? 1 : 0,
    prefs.restCues ? 1 : 0,
  );
}

export async function saveTemplate(db: Db, userId: string, name: string, items: { exerciseId: string; sets: number; repLow: number; repHigh: number }[]): Promise<string> {
  const id = createId();
  await db.runAsync('INSERT INTO templates (id, user_id, name, items_json, updated_at) VALUES (?, ?, ?, ?, ?)', id, userId, name, JSON.stringify(items), nowIso());
  return id;
}

export async function listTemplates(db: Db, userId: string): Promise<{ id: string; name: string; items: { exerciseId: string; sets: number; repLow: number; repHigh: number }[] }[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; items_json: string }>('SELECT id, name, items_json FROM templates WHERE user_id = ? ORDER BY updated_at DESC', userId);
  return rows.map((row) => ({ id: row.id, name: row.name, items: json(row.items_json, []) }));
}

export async function setGroceryCheck(db: Db, userId: string, foodId: string, checked: boolean): Promise<void> {
  await db.runAsync('INSERT INTO grocery_checks (user_id, food_id, checked) VALUES (?, ?, ?) ON CONFLICT(user_id, food_id) DO UPDATE SET checked = excluded.checked', userId, foodId, checked ? 1 : 0);
}

export async function groceryChecks(db: Db, userId: string): Promise<Record<string, boolean>> {
  const rows = await db.getAllAsync<{ food_id: string; checked: number }>('SELECT food_id, checked FROM grocery_checks WHERE user_id = ?', userId);
  return Object.fromEntries(rows.map((row) => [row.food_id, row.checked === 1]));
}

export async function deleteAccount(db: Db, userId: string): Promise<void> {
  const sessions = await db.getAllAsync<{ id: string }>('SELECT id FROM workout_sessions WHERE user_id = ?', userId);
  for (const session of sessions) {
    const blocks = await db.getAllAsync<{ id: string }>('SELECT id FROM session_exercises WHERE session_id = ?', session.id);
    for (const block of blocks) await db.runAsync('DELETE FROM workout_sets WHERE session_exercise_id = ?', block.id);
    await db.runAsync('DELETE FROM session_exercises WHERE session_id = ?', session.id);
  }
  const tables = [
    'profiles',
    'plans',
    'workout_sessions',
    'meal_items',
    'hydration_logs',
    'nutrition_targets',
    'weight_logs',
    'measurements',
    'progress_photos',
    'recovery_checkins',
    'glucose_logs',
    'bp_logs',
    'sleep_logs',
    'med_checkins',
    'coach_messages',
    'proposals',
    'health_status',
    'health_prefs',
    'notification_prefs',
    'feedback_prefs',
    'templates',
    'grocery_checks',
  ];
  for (const table of tables) {
    await db.runAsync(`DELETE FROM ${table} WHERE user_id = ?`, userId);
  }
  await db.runAsync('DELETE FROM foods WHERE user_id = ?', userId);
  await db.runAsync('DELETE FROM users WHERE id = ?', userId);
}

export async function exportAccount(db: Db, userId: string): Promise<Record<string, unknown>> {
  const profile = await getProfile(db, userId);
  const plan = await getCurrentPlan(db, userId);
  const meals = await listMeals(db, userId, '1970-01-01', '2999-01-01');
  const weights = await listWeights(db, userId);
  const sessions = await listSessions(db, userId);
  return {
    exportedAt: nowIso(),
    notice: 'Local device export. Imported health samples are not included because none are stored.',
    profile,
    plan,
    meals,
    weights,
    sessions,
  };
}
