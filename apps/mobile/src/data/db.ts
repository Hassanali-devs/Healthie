import type { AccessState } from '@flex/contracts';
import {
  EXERCISES,
  FOODS,
  buildWeeklyDietPlan,
  dietDayAdherence,
  dietDayForWeekday,
  exerciseById,
  fuelFocusForJourneyWeek,
  journeyById,
  journeyWeekOn,
  recipeById,
  scaleRecipe,
  type Equipment,
  type Experience,
  type DistanceUnit,
  type GlucoseUnit,
  type Goal,
  type LengthUnit,
  type MassUnit,
  type MealType,
  type MedicationEntry,
  type Nutrients,
  type VolumeUnit,
  type WeeklyDietPlan,
  type WeeklyPlan,
  type WeightUnit,
  legacyUnitSystem,
  prefsFromLegacy,
} from '@flex/fitness-engine';
import * as SQLite from 'expo-sqlite';
import { createId } from './auth';
import type { CoachMessageMeta, CoachUndo } from './coachChat';
import { currentWeek, readableWeekKeys, stampOn, todayISO } from './dates';
import { ensurePlanChangesSchema, listPlanChanges, listPlannedRuns } from './planChanges';

export type Account = { id: string; email: string; verified: boolean };
export type Profile = {
  userId: string;
  displayName: string;
  goal: Goal | null;
  sex: 'female' | 'male' | null;
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  /** Destination weight for Shape / Strength / Fitness goals. Null = maintain or unset. */
  targetWeightKg: number | null;
  /** Confirmed goal length in weeks. Null means ongoing, once `timelineChosen` is true. */
  timelineWeeks: number | null;
  timelineChosen: boolean;
  unitSystem: 'metric' | 'imperial';
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  distanceUnit: DistanceUnit;
  volumeUnit: VolumeUnit;
  massUnit: MassUnit;
  glucoseUnit: GlucoseUnit;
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
  snapId?: string | null;
  plannedRecipeId?: string | null;
  createdAt?: string;
};

export type SnapRow = {
  id: string;
  localUri: string;
  localDate: string;
  kind: string;
  title: string;
  confidence: string;
  verdict: string;
  resultJson: string;
  logged: boolean;
  coachRemark: string;
  createdAt: string;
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
  target_weight_kg REAL,
  timeline_weeks INTEGER,
  timeline_chosen INTEGER NOT NULL DEFAULT 0,
  unit_system TEXT NOT NULL DEFAULT 'metric',
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  length_unit TEXT NOT NULL DEFAULT 'cm',
  distance_unit TEXT NOT NULL DEFAULT 'km',
  volume_unit TEXT NOT NULL DEFAULT 'ml',
  mass_unit TEXT NOT NULL DEFAULT 'g',
  glucose_unit TEXT NOT NULL DEFAULT 'mgdl',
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
CREATE TABLE IF NOT EXISTS diet_plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL,
  rationale TEXT NOT NULL,
  week_key TEXT NOT NULL,
  schedule_json TEXT NOT NULL,
  targets_snapshot_json TEXT,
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
CREATE TABLE IF NOT EXISTS provider_scopes (
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  metric TEXT NOT NULL,
  state TEXT NOT NULL,
  detail TEXT NOT NULL,
  last_attempt_at TEXT,
  last_success_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, provider, metric)
);
CREATE TABLE IF NOT EXISTS provider_cursors (
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  metric TEXT NOT NULL,
  cursor TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, provider, metric)
);
CREATE TABLE IF NOT EXISTS imported_samples (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  origin TEXT NOT NULL,
  external_id TEXT NOT NULL,
  metric TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL NOT NULL,
  quality TEXT NOT NULL,
  local_date TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (provider, origin, external_id)
);
CREATE TABLE IF NOT EXISTS daily_metric_aggregates (
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  metric TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  source TEXT NOT NULL,
  provider TEXT NOT NULL,
  quality TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, local_date, metric)
);
CREATE TABLE IF NOT EXISTS notification_prefs (
  user_id TEXT PRIMARY KEY,
  workouts INTEGER NOT NULL DEFAULT 1,
  meals INTEGER NOT NULL DEFAULT 1,
  health INTEGER NOT NULL DEFAULT 1,
  quiet_start TEXT,
  quiet_end TEXT,
  permission TEXT NOT NULL DEFAULT 'notRequested'
);
CREATE TABLE IF NOT EXISTS inbox_nudges (
  user_id TEXT NOT NULL,
  nudge_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (user_id, nudge_id, local_date)
);
CREATE TABLE IF NOT EXISTS inbox_state (
  user_id TEXT PRIMARY KEY,
  synced_at TEXT NOT NULL,
  seen_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback_prefs (
  user_id TEXT PRIMARY KEY,
  haptics INTEGER NOT NULL DEFAULT 1,
  cues INTEGER NOT NULL DEFAULT 1,
  ui_sounds INTEGER NOT NULL DEFAULT 0,
  rest_haptics INTEGER NOT NULL DEFAULT 1,
  rest_cues INTEGER NOT NULL DEFAULT 1,
  voice_coach INTEGER NOT NULL DEFAULT 1,
  voice_hype INTEGER NOT NULL DEFAULT 1,
  voice_pack TEXT NOT NULL DEFAULT 'blaze'
);
CREATE TABLE IF NOT EXISTS voice_line_history (
  user_id TEXT NOT NULL,
  event TEXT NOT NULL,
  recent_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (user_id, event)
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
CREATE TABLE IF NOT EXISTS journey_enrollments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  journey_id TEXT NOT NULL,
  started_at TEXT NOT NULL,
  current_week INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_journey_enrollments_user ON journey_enrollments(user_id, status);
`;

export type Db = SQLite.SQLiteDatabase;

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

const DATABASE_NAME = 'flex.db';

export async function openDatabase(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync(SCHEMA);
  await ensureProfileColumns(db);
  await ensureCoachMemorySchema(db);
  await ensureCoachMessageColumns(db);
  await ensureSnapSchema(db);
  await ensureJourneySchema(db);
  await ensurePlanChangesSchema(db);
  await ensureDietPlanSchema(db);
  await ensureHealthImportSchema(db);
  const { ensureRunSchema } = await import('../run/db');
  await ensureRunSchema(db);
  const { ensureCoachCareSchema } = await import('./coachCare');
  await ensureCoachCareSchema(db);
  const { ensureGamificationSchema } = await import('../gamification');
  await ensureGamificationSchema(db);
  await seedCatalog(db);
  return db;
}

async function ensureDietPlanSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS diet_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      status TEXT NOT NULL,
      rationale TEXT NOT NULL,
      week_key TEXT NOT NULL,
      schedule_json TEXT NOT NULL,
      targets_snapshot_json TEXT,
      created_at TEXT NOT NULL,
      accepted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_diet_plans_user ON diet_plans(user_id, status);
  `);
}

async function ensureJourneySchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS journey_enrollments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      journey_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      current_week INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_journey_enrollments_user ON journey_enrollments(user_id, status);
  `);
}

async function ensureHealthImportSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS provider_scopes (
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      metric TEXT NOT NULL,
      state TEXT NOT NULL,
      detail TEXT NOT NULL,
      last_attempt_at TEXT,
      last_success_at TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, provider, metric)
    );
    CREATE TABLE IF NOT EXISTS provider_cursors (
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      metric TEXT NOT NULL,
      cursor TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, provider, metric)
    );
    CREATE TABLE IF NOT EXISTS imported_samples (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      origin TEXT NOT NULL,
      external_id TEXT NOT NULL,
      metric TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      unit TEXT NOT NULL,
      value REAL NOT NULL,
      quality TEXT NOT NULL,
      local_date TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (provider, origin, external_id)
    );
    CREATE TABLE IF NOT EXISTS daily_metric_aggregates (
      user_id TEXT NOT NULL,
      local_date TEXT NOT NULL,
      metric TEXT NOT NULL,
      value REAL NOT NULL,
      unit TEXT NOT NULL,
      source TEXT NOT NULL,
      provider TEXT NOT NULL,
      quality TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, local_date, metric)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_metric_user_date ON daily_metric_aggregates(user_id, local_date);
    CREATE INDEX IF NOT EXISTS idx_imported_samples_user ON imported_samples(user_id, metric, local_date);
  `);
}

/** Recounts the streak and badges after something was logged. */
export async function bumpGamification(db: Db, userId: string): Promise<void> {
  try {
    const { refreshGamification } = await import('../gamification');
    await refreshGamification(db, userId);
  } catch {
    // Never block core writes on gamification failures.
  }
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
  if (!names.has('target_weight_kg')) {
    await db.runAsync('ALTER TABLE profiles ADD COLUMN target_weight_kg REAL');
  }
  if (!names.has('timeline_weeks')) {
    await db.runAsync('ALTER TABLE profiles ADD COLUMN timeline_weeks INTEGER');
  }
  if (!names.has('timeline_chosen')) {
    await db.runAsync('ALTER TABLE profiles ADD COLUMN timeline_chosen INTEGER NOT NULL DEFAULT 0');
  }
  const unitCols: [string, string, string][] = [
    ['weight_unit', 'kg', 'lb'],
    ['length_unit', 'cm', 'in'],
    ['distance_unit', 'km', 'mi'],
    ['volume_unit', 'ml', 'floz'],
    ['mass_unit', 'g', 'oz'],
    ['glucose_unit', 'mgdl', 'mgdl'],
  ];
  for (const [column, metric, imperial] of unitCols) {
    if (!names.has(column)) {
      await db.runAsync(`ALTER TABLE profiles ADD COLUMN ${column} TEXT NOT NULL DEFAULT '${metric}'`);
      await db.runAsync(`UPDATE profiles SET ${column} = ? WHERE unit_system = 'imperial'`, imperial);
    }
  }
  const nudgeCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(notification_prefs)');
  const nudgeNames = new Set(nudgeCols.map((col) => col.name));
  if (!nudgeNames.has('health')) {
    await db.runAsync(`ALTER TABLE notification_prefs ADD COLUMN health INTEGER NOT NULL DEFAULT 1`);
  }
  const feedbackCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(feedback_prefs)');
  const feedbackNames = new Set(feedbackCols.map((col) => col.name));
  if (!feedbackNames.has('voice_coach')) {
    await db.runAsync(`ALTER TABLE feedback_prefs ADD COLUMN voice_coach INTEGER NOT NULL DEFAULT 1`);
  }
  if (!feedbackNames.has('voice_hype')) {
    await db.runAsync(`ALTER TABLE feedback_prefs ADD COLUMN voice_hype INTEGER NOT NULL DEFAULT 1`);
  }
  if (!feedbackNames.has('voice_pack')) {
    await db.runAsync(`ALTER TABLE feedback_prefs ADD COLUMN voice_pack TEXT NOT NULL DEFAULT 'blaze'`);
  }
}

async function ensureCoachMemorySchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS coach_memory (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      source TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, key)
    );
    CREATE INDEX IF NOT EXISTS idx_coach_memory_user ON coach_memory(user_id, updated_at DESC);
  `);
}

async function ensureCoachMessageColumns(db: Db): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(coach_messages)');
  const names = new Set(cols.map((col) => col.name));
  if (!names.has('kind')) {
    await db.runAsync(`ALTER TABLE coach_messages ADD COLUMN kind TEXT NOT NULL DEFAULT 'text'`);
  }
  if (!names.has('audio_uri')) {
    await db.runAsync('ALTER TABLE coach_messages ADD COLUMN audio_uri TEXT');
  }
  if (!names.has('duration_ms')) {
    await db.runAsync('ALTER TABLE coach_messages ADD COLUMN duration_ms INTEGER');
  }
  if (!names.has('meta_json')) {
    await db.runAsync('ALTER TABLE coach_messages ADD COLUMN meta_json TEXT');
  }
}

async function ensureSnapSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS snaps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      local_uri TEXT NOT NULL,
      local_date TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      confidence TEXT NOT NULL,
      verdict TEXT NOT NULL,
      result_json TEXT NOT NULL,
      logged INTEGER NOT NULL DEFAULT 0,
      coach_remark TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_snaps_user ON snaps(user_id, created_at DESC);
  `);
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(meal_items)');
  const names = new Set(cols.map((col) => col.name));
  if (!names.has('snap_id')) {
    await db.runAsync('ALTER TABLE meal_items ADD COLUMN snap_id TEXT');
  }
  if (!names.has('planned_recipe_id')) {
    await db.runAsync('ALTER TABLE meal_items ADD COLUMN planned_recipe_id TEXT');
  }
}

async function seedCatalog(db: Db): Promise<void> {
  for (const exercise of EXERCISES) {
    await db.runAsync(
      `INSERT INTO exercises (id, name, payload) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, payload = excluded.payload`,
      exercise.id,
      exercise.name,
      JSON.stringify(exercise),
    );
  }
  for (const food of FOODS) {
    await db.runAsync(
      `INSERT INTO foods (id, name, source, kcal, protein, carbs, fat, allergens_json, note, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         source = excluded.source,
         kcal = excluded.kcal,
         protein = excluded.protein,
         carbs = excluded.carbs,
         fat = excluded.fat,
         allergens_json = excluded.allergens_json,
         note = excluded.note
       WHERE foods.user_id IS NULL`,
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
  await saveProfile(db, emptyProfile(id), { skipCloud: true });
  return { id, email, verified: false };
}

/** Mirror a Supabase Auth user into local SQLite (passwords stay on Supabase). */
export async function ensureCloudLocalUser(
  db: Db,
  input: { id: string; email: string; verified: boolean },
): Promise<Account> {
  const email = input.email.trim().toLowerCase();
  const existing = await getAccount(db, input.id);
  if (existing) {
    if (input.verified && !existing.verified) await markVerified(db, email || existing.email);
    if (email && email !== existing.email) {
      await db.runAsync('UPDATE users SET email = ? WHERE id = ?', email, input.id);
    }
    return { id: input.id, email: email || existing.email, verified: input.verified || existing.verified };
  }

  const byEmail = email
    ? await db.getFirstAsync<{ id: string }>('SELECT id FROM users WHERE email = ?', email)
    : null;
  if (byEmail && byEmail.id !== input.id) {
    throw new Error(
      'This email already has a local-only account on this device. Clear app data or use a different email for cloud sign-in.',
    );
  }

  await db.runAsync(
    'INSERT INTO users (id, email, password_hash, salt, consent_at, adult_confirmed, email_verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
    input.id,
    email || `${input.id}@cloud.local`,
    'supabase',
    'supabase',
    nowIso(),
    input.verified ? 1 : 0,
    nowIso(),
  );
  const profile = await getProfile(db, input.id);
  if (!profile) await saveProfile(db, emptyProfile(input.id), { skipCloud: true });
  return { id: input.id, email: email || `${input.id}@cloud.local`, verified: input.verified };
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
    targetWeightKg: null,
    timelineWeeks: null,
    timelineChosen: false,
    unitSystem: 'metric',
    weightUnit: 'kg',
    lengthUnit: 'cm',
    distanceUnit: 'km',
    volumeUnit: 'ml',
    massUnit: 'g',
    glucoseUnit: 'mgdl',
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

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function hydrateUnits(row: Record<string, unknown> | Partial<Profile>): Pick<
  Profile,
  'unitSystem' | 'weightUnit' | 'lengthUnit' | 'distanceUnit' | 'volumeUnit' | 'massUnit' | 'glucoseUnit'
> {
  const unitSystem = (row as { unit_system?: unknown; unitSystem?: unknown }).unit_system === 'imperial' || (row as Profile).unitSystem === 'imperial' ? 'imperial' : 'metric';
  const fallback = prefsFromLegacy(unitSystem);
  const prefs = {
    weightUnit: oneOf((row as { weight_unit?: unknown }).weight_unit ?? (row as Profile).weightUnit, ['kg', 'lb'], fallback.weightUnit),
    lengthUnit: oneOf((row as { length_unit?: unknown }).length_unit ?? (row as Profile).lengthUnit, ['cm', 'in'], fallback.lengthUnit),
    distanceUnit: oneOf((row as { distance_unit?: unknown }).distance_unit ?? (row as Profile).distanceUnit, ['km', 'mi'], fallback.distanceUnit),
    volumeUnit: oneOf((row as { volume_unit?: unknown }).volume_unit ?? (row as Profile).volumeUnit, ['ml', 'floz'], fallback.volumeUnit),
    massUnit: oneOf((row as { mass_unit?: unknown }).mass_unit ?? (row as Profile).massUnit, ['g', 'oz'], fallback.massUnit),
    glucoseUnit: oneOf((row as { glucose_unit?: unknown }).glucose_unit ?? (row as Profile).glucoseUnit, ['mgdl', 'mmol'], fallback.glucoseUnit),
  };
  return { ...prefs, unitSystem: legacyUnitSystem(prefs) };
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
    targetWeightKg: (row.target_weight_kg as number | null) ?? null,
    timelineWeeks: typeof row.timeline_weeks === 'number' ? row.timeline_weeks : null,
    timelineChosen: row.timeline_chosen === 1,
    ...hydrateUnits(row),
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

export async function saveProfile(
  db: Db,
  profile: Profile,
  options?: { skipCloud?: boolean },
): Promise<void> {
  const units = hydrateUnits(profile);
  await db.runAsync(
    `INSERT INTO profiles (user_id, display_name, goal, sex, age_years, height_cm, weight_kg, target_weight_kg, timeline_weeks, timeline_chosen, unit_system, weight_unit, length_unit, distance_unit, volume_unit, mass_unit, glucose_unit, experience, days_per_week, session_minutes, equipment_json, limitation_json, conditions_json, medications_json, allergens_json, diet_pattern, onboarding_complete, hide_calories, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
      display_name = excluded.display_name, goal = excluded.goal, sex = excluded.sex, age_years = excluded.age_years,
      height_cm = excluded.height_cm, weight_kg = excluded.weight_kg, target_weight_kg = excluded.target_weight_kg,
      timeline_weeks = excluded.timeline_weeks, timeline_chosen = excluded.timeline_chosen,
      unit_system = excluded.unit_system,
      weight_unit = excluded.weight_unit, length_unit = excluded.length_unit, distance_unit = excluded.distance_unit,
      volume_unit = excluded.volume_unit, mass_unit = excluded.mass_unit, glucose_unit = excluded.glucose_unit,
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
    profile.targetWeightKg,
    profile.timelineWeeks,
    profile.timelineChosen ? 1 : 0,
    units.unitSystem,
    units.weightUnit,
    units.lengthUnit,
    units.distanceUnit,
    units.volumeUnit,
    units.massUnit,
    units.glucoseUnit,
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
  if (!options?.skipCloud) {
    const { pushProfile } = await import('./cloudSync');
    void pushProfile(profile);
  }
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
  const stored: StoredPlan = { id, version, status: 'active', rationale, acceptedAt, plan: weekly };
  await bumpGamification(db, userId);
  await recordCoachCommitment(db, userId, {
    key: `training_plan_v${version}`,
    value: `Accepted training plan v${version}.`,
  });
  const { pushPlan } = await import('./cloudSync');
  void pushPlan(userId, stored);
  return stored;
}

export async function getCurrentPlan(db: Db, userId: string): Promise<StoredPlan | null> {
  const row = await db.getFirstAsync<{ id: string; version: number; status: string; rationale: string; accepted_at: string | null; schedule_json: string }>(
    `SELECT id, version, status, rationale, accepted_at, schedule_json FROM plans WHERE user_id = ? AND status = 'active' ORDER BY version DESC LIMIT 1`,
    userId,
  );
  if (!row) return null;
  return { id: row.id, version: row.version, status: row.status, rationale: row.rationale, acceptedAt: row.accepted_at, plan: json<WeeklyPlan>(row.schedule_json, { version: 1, days: [], rationale: '' }) };
}

/** An earlier version of a plan, for putting it back. */
export async function planVersion<Plan extends WeeklyPlan | WeeklyDietPlan>(db: Db, userId: string, table: 'plans' | 'diet_plans', id: string): Promise<Plan | null> {
  const row = await db.getFirstAsync<{ schedule_json: string }>(`SELECT schedule_json FROM ${table} WHERE user_id = ? AND id = ?`, userId, id);
  return row ? json<Plan | null>(row.schedule_json, null) : null;
}

/** When they accepted their first plan, which is the day they started. */
export async function firstPlanAcceptedAt(db: Db, userId: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ at: string | null }>('SELECT MIN(accepted_at) AS at FROM plans WHERE user_id = ?', userId);
  return row?.at ?? null;
}

export type StoredDietPlan = {
  id: string;
  version: number;
  status: string;
  rationale: string;
  weekKey: string;
  acceptedAt: string | null;
  plan: WeeklyDietPlan;
};

export async function acceptDietPlan(
  db: Db,
  userId: string,
  weekly: WeeklyDietPlan,
  rationale?: string,
): Promise<StoredDietPlan> {
  const current = await db.getFirstAsync<{ version: number }>(
    'SELECT MAX(version) AS version FROM diet_plans WHERE user_id = ?',
    userId,
  );
  const version = (current?.version ?? 0) + 1;
  await db.runAsync(`UPDATE diet_plans SET status = 'replaced' WHERE user_id = ? AND status = 'active'`, userId);
  const id = createId();
  const acceptedAt = nowIso();
  const reason = rationale?.trim() || weekly.rationale;
  await db.runAsync(
    `INSERT INTO diet_plans (id, user_id, version, status, rationale, week_key, schedule_json, targets_snapshot_json, created_at, accepted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    version,
    'active',
    reason,
    weekly.weekKey,
    JSON.stringify(weekly),
    JSON.stringify(weekly.targetsSnapshot),
    acceptedAt,
    acceptedAt,
  );
  await recordCoachCommitment(db, userId, {
    key: `diet_plan_${weekly.weekKey}`,
    value: `Accepted diet plan for ${readableWeekKeys(weekly.weekKey)}.`,
  });
  await upsertCoachMemory(db, userId, {
    kind: 'follow_up',
    key: 'follow_up_diet_log',
    value: 'Today’s planned meals still need logging.',
    source: 'system',
  });
  const stored: StoredDietPlan = {
    id,
    version,
    status: 'active',
    rationale: reason,
    weekKey: weekly.weekKey,
    acceptedAt,
    plan: weekly,
  };
  const { pushDietPlan } = await import('./cloudSync');
  void pushDietPlan(userId, stored);
  return stored;
}

export async function getCurrentDietPlan(db: Db, userId: string): Promise<StoredDietPlan | null> {
  const row = await db.getFirstAsync<{
    id: string;
    version: number;
    status: string;
    rationale: string;
    week_key: string;
    accepted_at: string | null;
    schedule_json: string;
  }>(
    `SELECT id, version, status, rationale, week_key, accepted_at, schedule_json FROM diet_plans
     WHERE user_id = ? AND status = 'active' ORDER BY version DESC LIMIT 1`,
    userId,
  );
  if (!row) return null;
  const fallback: WeeklyDietPlan = {
    version: 1,
    weekKey: row.week_key,
    days: [],
    targetsSnapshot: { kcal: null, proteinG: null, hideCalories: false },
    constraints: { allergens: [] },
    rationale: row.rationale,
  };
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    rationale: row.rationale,
    weekKey: row.week_key,
    acceptedAt: row.accepted_at,
    plan: json<WeeklyDietPlan>(row.schedule_json, fallback),
  };
}

export async function replaceDietPlanFromPatch(
  db: Db,
  userId: string,
  next: WeeklyDietPlan,
  rationale: string,
): Promise<StoredDietPlan> {
  return acceptDietPlan(db, userId, next, rationale);
}

export async function getDietPlanAdherence(
  db: Db,
  userId: string,
  localDate: string,
): Promise<{ plannedSlots: number; matchedSlots: number; ratio: number | null }> {
  const stored = await getCurrentDietPlan(db, userId);
  if (!stored) return { plannedSlots: 0, matchedSlots: 0, ratio: null };
  const jsDay = new Date(`${localDate}T12:00:00`).getDay();
  const weekday = jsDay === 0 ? 6 : jsDay - 1;
  const day = dietDayForWeekday(stored.plan, weekday);
  if (!day) return { plannedSlots: 0, matchedSlots: 0, ratio: null };
  const meals = await listMeals(db, userId, localDate, localDate);
  const loggedFoodIds = meals.map((meal) => meal.foodId).filter(Boolean) as string[];
  const matchedRecipeIds = meals
    .map((meal) => meal.plannedRecipeId)
    .filter((id): id is string => Boolean(id));
  return dietDayAdherence({ day, loggedFoodIds, matchedRecipeIds });
}

/** Rebuild diet plan for the active journey week (fuel focus + training coupling). */
export async function regenDietPlanForJourneyWeek(
  db: Db,
  userId: string,
  options?: { week?: number; journeyId?: string; rationale?: string },
): Promise<StoredDietPlan | null> {
  const profile = await getProfile(db, userId);
  if (!profile) return null;

  const enrollment = await getActiveJourneyEnrollment(db, userId);
  const journeyId = options?.journeyId ?? enrollment?.journeyId;
  if (!journeyId) return null;
  const journey = journeyById(journeyId);
  if (!journey) return null;

  const weekNum = options?.week ?? enrollment?.currentWeek ?? 1;
  const [training, targets] = await Promise.all([getCurrentPlan(db, userId), getTargets(db, userId)]);
  const week = currentWeek();
  const fuelFocus = fuelFocusForJourneyWeek(journey, weekNum);
  const diet = buildWeeklyDietPlan({
    allergens: profile.allergens,
    dietPattern: profile.dietPattern,
    goal: profile.goal ?? 'fitness',
    conditionIds: profile.conditionIds,
    targetKcal: targets?.kcal ?? null,
    proteinG: targets?.proteinG ?? null,
    hideCalories: !!(profile.hideCalorieTargets || targets?.hideCalories),
    trainingPlan: training?.plan ?? null,
    journeyId: journey.id,
    fuelFocus,
    weekKey: `${week.from}_${week.to}`,
    mealsPerDay: 4,
  });
  const rationale =
    options?.rationale?.trim() ||
    `Your meal plan now matches “${journey.title}”, week ${weekNum}${fuelFocus ? `: ${fuelFocus}` : ''}.`;
  return acceptDietPlan(db, userId, diet, rationale);
}

export async function logDietSlotAsMeals(
  db: Db,
  userId: string,
  input: { localDate: string; mealType: MealType; recipeId: string; servings: number },
): Promise<string[]> {
  const recipe = recipeById(input.recipeId);
  if (!recipe) throw new Error('Recipe not found.');
  const scaled = scaleRecipe(recipe, input.servings);
  const ids: string[] = [];
  for (const item of scaled.items) {
    const id = await addMeal(db, userId, {
      localDate: input.localDate,
      mealType: input.mealType,
      food: {
        id: item.food.id,
        name: item.food.name,
        source: item.food.source,
        per100g: item.food.per100g,
        allergens: item.food.allergens,
        note: item.food.note,
        userId: null,
      },
      grams: item.grams,
      nutrients: item.nutrients,
      plannedRecipeId: input.recipeId,
    });
    ids.push(id);
  }
  await refreshDietFollowUps(db, userId);
  return ids;
}

export async function deleteCoachMemoryByKey(db: Db, userId: string, key: string): Promise<void> {
  const normalized = key.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  if (!normalized) return;
  await db.runAsync('DELETE FROM coach_memory WHERE user_id = ? AND key = ?', userId, normalized);
}

export async function getCoachMemoryByKey(db: Db, userId: string, key: string): Promise<string | null> {
  const normalized = key.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  if (!normalized) return null;
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM coach_memory WHERE user_id = ? AND key = ?',
    userId,
    normalized,
  );
  const value = row?.value?.trim() ?? '';
  return value || null;
}

/** Clear sticky diet follow-ups once planned slots are matched; otherwise keep a firm nudge. */
export async function refreshDietFollowUps(db: Db, userId: string): Promise<void> {
  const adherence = await getDietPlanAdherence(db, userId, todayISO());
  if (adherence.plannedSlots > 0 && adherence.matchedSlots >= adherence.plannedSlots) {
    await deleteCoachMemoryByKey(db, userId, 'follow_up_diet_log');
  } else if (adherence.plannedSlots > 0 && adherence.matchedSlots < adherence.plannedSlots) {
    await upsertCoachMemory(db, userId, {
      kind: 'follow_up',
      key: 'follow_up_diet_log',
      value: `${adherence.matchedSlots} of ${adherence.plannedSlots} planned meals logged today.`,
      source: 'system',
    });
  }
  void refreshNudges(db, userId);
}

/** Reminders follow the plan, so they are set again after anything that changes what is left to do. */
export async function refreshNudges(db: Db, userId: string): Promise<void> {
  try {
    const { rescheduleNudgesFromPrefs } = await import('./notifications');
    await rescheduleNudgesFromPrefs(db, userId);
  } catch {
    // Notifications are best-effort on web / missing permission.
  }
}

export async function recordCoachCommitment(
  db: Db,
  userId: string,
  input: { key: string; value: string },
): Promise<void> {
  await upsertCoachMemory(db, userId, {
    kind: 'commitment',
    key: input.key,
    value: input.value,
    source: 'system',
  });
}

/** Promises they made to the coach. The app's own records of accepted plans aren't promises. */
export async function listCoachCommitments(db: Db, userId: string): Promise<string[]> {
  const rows = await listCoachMemories(db, userId, 60);
  return rows.filter((row) => row.kind === 'commitment' && row.source !== 'system').map((row) => row.value).slice(0, 8);
}

/** What the coach wants to ask about later. The app's own meal count isn't one of them. */
export async function listCoachFollowUpsDue(db: Db, userId: string): Promise<string[]> {
  const rows = await listCoachMemories(db, userId, 60);
  return rows.filter((row) => row.kind === 'follow_up' && row.source !== 'system').map((row) => row.value).slice(0, 8);
}

export type JourneyEnrollment = {
  id: string;
  userId: string;
  journeyId: string;
  startedAt: string;
  currentWeek: number;
  status: 'active' | 'completed' | 'abandoned';
  updatedAt: string;
};

function mapJourneyEnrollment(row: {
  id: string;
  user_id: string;
  journey_id: string;
  started_at: string;
  current_week: number;
  status: string;
  updated_at: string;
}): JourneyEnrollment {
  const status = row.status === 'completed' || row.status === 'abandoned' ? row.status : 'active';
  return {
    id: row.id,
    userId: row.user_id,
    journeyId: row.journey_id,
    startedAt: row.started_at,
    currentWeek: Math.max(1, row.current_week),
    status,
    updatedAt: row.updated_at,
  };
}

export async function enrollInJourney(db: Db, userId: string, journeyId: string): Promise<JourneyEnrollment> {
  await db.runAsync(
    `UPDATE journey_enrollments SET status = 'abandoned', updated_at = ? WHERE user_id = ? AND status = 'active'`,
    nowIso(),
    userId,
  );
  const id = createId();
  const startedAt = nowIso();
  await db.runAsync(
    `INSERT INTO journey_enrollments (id, user_id, journey_id, started_at, current_week, status, updated_at)
     VALUES (?, ?, ?, ?, 1, 'active', ?)`,
    id,
    userId,
    journeyId,
    startedAt,
    startedAt,
  );
  return {
    id,
    userId,
    journeyId,
    startedAt,
    currentWeek: 1,
    status: 'active',
    updatedAt: startedAt,
  };
}

export async function getActiveJourneyEnrollment(db: Db, userId: string): Promise<JourneyEnrollment | null> {
  const row = await db.getFirstAsync<{
    id: string;
    user_id: string;
    journey_id: string;
    started_at: string;
    current_week: number;
    status: string;
    updated_at: string;
  }>(
    `SELECT id, user_id, journey_id, started_at, current_week, status, updated_at
     FROM journey_enrollments
     WHERE user_id = ? AND status = 'active'
     ORDER BY started_at DESC
     LIMIT 1`,
    userId,
  );
  return row ? mapJourneyEnrollment(row) : null;
}

export async function getJourneyEnrollment(
  db: Db,
  userId: string,
  journeyId: string,
): Promise<JourneyEnrollment | null> {
  const row = await db.getFirstAsync<{
    id: string;
    user_id: string;
    journey_id: string;
    started_at: string;
    current_week: number;
    status: string;
    updated_at: string;
  }>(
    `SELECT id, user_id, journey_id, started_at, current_week, status, updated_at
     FROM journey_enrollments
     WHERE user_id = ? AND journey_id = ?
     ORDER BY started_at DESC
     LIMIT 1`,
    userId,
    journeyId,
  );
  return row ? mapJourneyEnrollment(row) : null;
}

export async function advanceJourneyWeek(db: Db, userId: string, enrollmentId: string, durationWeeks: number): Promise<JourneyEnrollment | null> {
  const row = await db.getFirstAsync<{
    id: string;
    user_id: string;
    journey_id: string;
    started_at: string;
    current_week: number;
    status: string;
    updated_at: string;
  }>('SELECT id, user_id, journey_id, started_at, current_week, status, updated_at FROM journey_enrollments WHERE id = ? AND user_id = ?', enrollmentId, userId);
  if (!row || row.status !== 'active') return null;

  const nextWeek = row.current_week + 1;
  const updatedAt = nowIso();
  if (nextWeek > durationWeeks) {
    await db.runAsync(
      `UPDATE journey_enrollments SET current_week = ?, status = 'completed', updated_at = ? WHERE id = ?`,
      durationWeeks,
      updatedAt,
      enrollmentId,
    );
    return mapJourneyEnrollment({ ...row, current_week: durationWeeks, status: 'completed', updated_at: updatedAt });
  }

  await db.runAsync(
    `UPDATE journey_enrollments SET current_week = ?, updated_at = ? WHERE id = ?`,
    nextWeek,
    updatedAt,
    enrollmentId,
  );
  void regenDietPlanForJourneyWeek(db, userId, {
    week: nextWeek,
    journeyId: row.journey_id,
  });
  return mapJourneyEnrollment({ ...row, current_week: nextWeek, updated_at: updatedAt });
}

export async function abandonJourneyEnrollment(db: Db, userId: string, enrollmentId: string): Promise<void> {
  await db.runAsync(
    `UPDATE journey_enrollments SET status = 'abandoned', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'active'`,
    nowIso(),
    enrollmentId,
    userId,
  );
}

/** Advance current_week from the calendar since started_at (never moves backward) and end the journey after its last week. */
export async function syncJourneyEnrollmentWeek(
  db: Db,
  userId: string,
  enrollmentId: string,
  durationWeeks: number,
): Promise<JourneyEnrollment | null> {
  const row = await db.getFirstAsync<{
    id: string;
    user_id: string;
    journey_id: string;
    started_at: string;
    current_week: number;
    status: string;
    updated_at: string;
  }>('SELECT id, user_id, journey_id, started_at, current_week, status, updated_at FROM journey_enrollments WHERE id = ? AND user_id = ?', enrollmentId, userId);
  if (!row || row.status !== 'active') return row ? mapJourneyEnrollment(row) : null;

  const calendarWeek = journeyWeekOn(todayISO(new Date(row.started_at)), todayISO());
  if (calendarWeek <= row.current_week) return mapJourneyEnrollment(row);

  const updatedAt = nowIso();
  if (calendarWeek > durationWeeks) {
    await db.runAsync(
      `UPDATE journey_enrollments SET current_week = ?, status = 'completed', updated_at = ? WHERE id = ?`,
      durationWeeks,
      updatedAt,
      enrollmentId,
    );
    return mapJourneyEnrollment({ ...row, current_week: durationWeeks, status: 'completed', updated_at: updatedAt });
  }

  await db.runAsync(
    `UPDATE journey_enrollments SET current_week = ?, updated_at = ? WHERE id = ?`,
    calendarWeek,
    updatedAt,
    enrollmentId,
  );
  void regenDietPlanForJourneyWeek(db, userId, {
    week: calendarWeek,
    journeyId: row.journey_id,
  });
  return mapJourneyEnrollment({ ...row, current_week: calendarWeek, updated_at: updatedAt });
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
    stampOn(localDate),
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

/** Ends a running rest early: the deadline moves to now, so the next set's clock starts from here. */
export async function endRest(db: Db, sessionId: string, at: number): Promise<void> {
  await db.runAsync('UPDATE workout_sessions SET rest_deadline = ? WHERE id = ? AND rest_deadline > ?', at, sessionId, at);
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
  const row = await db.getFirstAsync<{ user_id: string; started_at: string; local_date: string }>('SELECT user_id, started_at, local_date FROM workout_sessions WHERE id = ?', sessionId);
  if (!row) return;
  // A workout written down for an earlier day also ends on that day. One that ran past midnight ends now.
  const onItsDay = stampOn(row.local_date);
  await db.runAsync(
    `UPDATE workout_sessions SET status = 'completed', finished_at = ?, rest_deadline = NULL WHERE id = ?`,
    onItsDay > row.started_at ? onItsDay : nowIso(),
    sessionId,
  );
  await bumpGamification(db, row.user_id);
  void refreshNudges(db, row.user_id);
}

export async function discardSession(db: Db, sessionId: string): Promise<void> {
  await db.runAsync(`UPDATE workout_sessions SET status = 'discarded', finished_at = ?, rest_deadline = NULL WHERE id = ?`, nowIso(), sessionId);
}

/** A workout that already happened, with every set done. `at` is when it's filed under. */
export async function addCompletedSession(
  db: Db,
  userId: string,
  input: { label: string; localDate: string; at: string; exercises: { exerciseId: string; sets: number; reps: number; kg: number }[] },
): Promise<string> {
  const sessionId = createId();
  // "Bench 3 × 8 at 60, then 1 × 5 at 70" is one exercise with four sets.
  const blocks = new Map<string, { reps: number; kg: number }[]>();
  for (const group of input.exercises) {
    const sets = blocks.get(group.exerciseId) ?? [];
    for (let index = 0; index < group.sets; index += 1) sets.push({ reps: group.reps, kg: group.kg });
    blocks.set(group.exerciseId, sets);
  }
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO workout_sessions (id, user_id, label, status, started_at, finished_at, local_date, rest_deadline) VALUES (?, ?, ?, 'completed', ?, ?, ?, NULL)`,
      sessionId,
      userId,
      input.label,
      input.at,
      input.at,
      input.localDate,
    );
    let position = 0;
    for (const [exerciseId, sets] of blocks) {
      const exercise = exerciseById(exerciseId);
      if (!exercise) throw new Error('That exercise is not in the catalog.');
      const blockId = createId();
      await db.runAsync(
        'INSERT INTO session_exercises (id, session_id, exercise_id, position, target_sets, rep_low, rep_high, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        blockId,
        sessionId,
        exerciseId,
        position,
        sets.length,
        exercise.repLow,
        exercise.repHigh,
        exercise.restSeconds,
      );
      position += 1;
      for (const [index, set] of sets.entries()) {
        await db.runAsync(
          'INSERT INTO workout_sets (id, session_exercise_id, set_index, weight_kg, reps, completed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          createId(),
          blockId,
          index + 1,
          set.kg,
          set.reps,
          input.at,
          input.at,
        );
      }
    }
  });
  await bumpGamification(db, userId);
  return sessionId;
}

/** Finished workouts with every set that was done, newest first. One query, so months of history stay quick. */
export async function listFinishedWorkouts(
  db: Db,
  userId: string,
  from: string,
): Promise<{ id: string; localDate: string; label: string; exercises: { exerciseId: string; sets: { kg: number; reps: number }[] }[] }[]> {
  const rows = await db.getAllAsync<{ id: string; local_date: string; label: string; exercise_id: string | null; weight_kg: number | null; reps: number | null }>(
    `SELECT s.id, s.local_date, s.label, se.exercise_id, ws.weight_kg, ws.reps
     FROM workout_sessions s
     LEFT JOIN session_exercises se ON se.session_id = s.id
     LEFT JOIN workout_sets ws ON ws.session_exercise_id = se.id AND ws.completed_at IS NOT NULL
     WHERE s.user_id = ? AND s.status = 'completed' AND s.local_date >= ?
     ORDER BY s.local_date DESC, s.started_at DESC, s.id, se.position, ws.set_index`,
    userId,
    from,
  );
  const sessions = new Map<string, { id: string; localDate: string; label: string; exercises: { exerciseId: string; sets: { kg: number; reps: number }[] }[] }>();
  for (const row of rows) {
    const session = sessions.get(row.id) ?? { id: row.id, localDate: row.local_date, label: row.label, exercises: [] };
    sessions.set(row.id, session);
    // An exercise nobody did a set of wasn't part of the workout.
    if (!row.exercise_id || !row.reps) continue;
    let exercise = session.exercises.find((item) => item.exerciseId === row.exercise_id);
    if (!exercise) {
      exercise = { exerciseId: row.exercise_id, sets: [] };
      session.exercises.push(exercise);
    }
    exercise.sets.push({ kg: row.weight_kg ?? 0, reps: row.reps });
  }
  return [...sessions.values()];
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

/** Loads in this session that beat every earlier session at the same exercise and rep count. A first attempt is not a record. */
export async function sessionRecords(db: Db, session: SessionRecord, userId: string): Promise<{ exerciseId: string; name: string; reps: number; weightKg: number }[]> {
  const rows = await db.getAllAsync<{ exercise_id: string; reps: number; weight_kg: number }>(
    `SELECT se.exercise_id, ws.reps, MAX(ws.weight_kg) AS weight_kg
     FROM workout_sets ws
     JOIN session_exercises se ON se.id = ws.session_exercise_id
     JOIN workout_sessions s ON s.id = se.session_id
     WHERE s.user_id = ? AND s.status = 'completed' AND s.id != ? AND s.started_at < ? AND ws.completed_at IS NOT NULL
     GROUP BY se.exercise_id, ws.reps`,
    userId,
    session.id,
    session.startedAt,
  );
  const before = new Map(rows.map((row) => [`${row.exercise_id}:${row.reps}`, row.weight_kg]));
  const best = new Map<string, { exerciseId: string; name: string; reps: number; weightKg: number }>();
  for (const block of session.exercises) {
    for (const set of block.sets) {
      if (!set.completedAt || !set.reps || !set.weightKg) continue;
      const key = `${block.exerciseId}:${set.reps}`;
      const previous = best.get(key)?.weightKg ?? before.get(key);
      if (previous && set.weightKg > previous) best.set(key, { exerciseId: block.exerciseId, name: block.name, reps: set.reps, weightKg: set.weightKg });
    }
  }
  return [...best.values()];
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

export async function addMeal(
  db: Db,
  userId: string,
  input: {
    localDate: string;
    mealType: string;
    food: FoodRow;
    grams: number;
    nutrients: Nutrients;
    snapId?: string | null;
    plannedRecipeId?: string | null;
  },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO meal_items (id, user_id, local_date, meal_type, food_id, food_name, grams, kcal, protein_g, carbs_g, fat_g, created_at, snap_id, planned_recipe_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id,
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
    input.snapId ?? null,
    input.plannedRecipeId ?? null,
  );
  await bumpGamification(db, userId);
  await refreshDietFollowUps(db, userId);
  return id;
}

export async function listMeals(db: Db, userId: string, from: string, to: string): Promise<MealItem[]> {
  const rows = await db.getAllAsync<
    MealItem & {
      local_date: string;
      meal_type: string;
      food_id: string;
      food_name: string;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
      snap_id?: string | null;
      planned_recipe_id?: string | null;
      created_at: string;
    }
  >(
    'SELECT id, local_date, meal_type, food_id, food_name, grams, kcal, protein_g, carbs_g, fat_g, snap_id, planned_recipe_id, created_at FROM meal_items WHERE user_id = ? AND local_date >= ? AND local_date <= ? ORDER BY created_at',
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
    snapId: row.snap_id ?? null,
    plannedRecipeId: row.planned_recipe_id ?? null,
    createdAt: row.created_at,
  }));
}

export async function deleteMealsForSnap(db: Db, userId: string, snapId: string): Promise<void> {
  await db.runAsync('DELETE FROM meal_items WHERE user_id = ? AND snap_id = ?', userId, snapId);
  await bumpGamification(db, userId);
}

const ESTIMATED_FOODS = {
  snap: { source: 'snap-estimate', note: 'Estimated from a Snap photo. Not a verified database record.' },
  coach: { source: 'coach-estimate', note: 'Estimated from what you told your coach. Not a verified database record.' },
} as const;

/** Upsert a snap-derived food so diary rows keep working offline. */
export async function upsertSnapFood(
  db: Db,
  userId: string,
  input: { name: string; per100g: Nutrients; allergens: string[] },
  from: keyof typeof ESTIMATED_FOODS = 'snap',
): Promise<FoodRow> {
  const id = `${from}-${createId()}`;
  const { source, note } = ESTIMATED_FOODS[from];
  await db.runAsync(
    'INSERT INTO foods (id, name, source, kcal, protein, carbs, fat, allergens_json, note, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    input.name.trim(),
    source,
    input.per100g.kcal,
    input.per100g.proteinG,
    input.per100g.carbsG,
    input.per100g.fatG,
    JSON.stringify(input.allergens),
    note,
    userId,
  );
  return { id, name: input.name.trim(), source, per100g: input.per100g, allergens: input.allergens, note, userId };
}

export async function addSnap(
  db: Db,
  userId: string,
  input: {
    localUri: string;
    localDate: string;
    kind: string;
    title: string;
    confidence: string;
    verdict: string;
    resultJson: string;
    logged: boolean;
    coachRemark: string;
  },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    `INSERT INTO snaps (id, user_id, local_uri, local_date, kind, title, confidence, verdict, result_json, logged, coach_remark, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    input.localUri,
    input.localDate,
    input.kind,
    input.title,
    input.confidence,
    input.verdict,
    input.resultJson,
    input.logged ? 1 : 0,
    input.coachRemark,
    nowIso(),
  );
  return id;
}

export async function updateSnapLogged(db: Db, userId: string, snapId: string, logged: boolean): Promise<void> {
  await db.runAsync('UPDATE snaps SET logged = ? WHERE id = ? AND user_id = ?', logged ? 1 : 0, snapId, userId);
}

export async function getSnap(db: Db, userId: string, id: string): Promise<SnapRow | null> {
  const row = await db.getFirstAsync<{
    id: string;
    local_uri: string;
    local_date: string;
    kind: string;
    title: string;
    confidence: string;
    verdict: string;
    result_json: string;
    logged: number;
    coach_remark: string;
    created_at: string;
  }>('SELECT * FROM snaps WHERE id = ? AND user_id = ?', id, userId);
  if (!row) return null;
  return mapSnap(row);
}

export async function listSnaps(db: Db, userId: string, limit = 40): Promise<SnapRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    local_uri: string;
    local_date: string;
    kind: string;
    title: string;
    confidence: string;
    verdict: string;
    result_json: string;
    logged: number;
    coach_remark: string;
    created_at: string;
  }>('SELECT * FROM snaps WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', userId, limit);
  return rows.map(mapSnap);
}

function mapSnap(row: {
  id: string;
  local_uri: string;
  local_date: string;
  kind: string;
  title: string;
  confidence: string;
  verdict: string;
  result_json: string;
  logged: number;
  coach_remark: string;
  created_at: string;
}): SnapRow {
  return {
    id: row.id,
    localUri: row.local_uri,
    localDate: row.local_date,
    kind: row.kind,
    title: row.title,
    confidence: row.confidence,
    verdict: row.verdict,
    resultJson: row.result_json,
    logged: row.logged === 1,
    coachRemark: row.coach_remark,
    createdAt: row.created_at,
  };
}

export async function deleteMeal(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM meal_items WHERE id = ? AND user_id = ?', id, userId);
  await bumpGamification(db, userId);
}

const LOG_TABLES = {
  meal: 'meal_items',
  food: 'foods',
  water: 'hydration_logs',
  weight: 'weight_logs',
  measurements: 'measurements',
  'check-in': 'recovery_checkins',
  glucose: 'glucose_logs',
  bp: 'bp_logs',
  sleep: 'sleep_logs',
  meds: 'med_checkins',
} as const;

/** One row the person logged, kept so it can be taken back. */
export type LogRef = { log: keyof typeof LOG_TABLES; id: string };

export async function deleteLogs(db: Db, userId: string, refs: LogRef[]): Promise<void> {
  for (const ref of refs) await db.runAsync(`DELETE FROM ${LOG_TABLES[ref.log]} WHERE id = ? AND user_id = ?`, ref.id, userId);
  await bumpGamification(db, userId);
}

export async function addWater(db: Db, userId: string, localDate: string, milliliters: number): Promise<string> {
  const id = createId();
  await db.runAsync('INSERT INTO hydration_logs (id, user_id, local_date, milliliters, created_at) VALUES (?, ?, ?, ?, ?)', id, userId, localDate, milliliters, nowIso());
  await bumpGamification(db, userId);
  return id;
}

/** What they drank per day, for the days they logged any. */
export async function waterByDay(db: Db, userId: string, from: string, to: string): Promise<{ localDate: string; ml: number }[]> {
  return db.getAllAsync<{ localDate: string; ml: number }>(
    'SELECT local_date AS localDate, SUM(milliliters) AS ml FROM hydration_logs WHERE user_id = ? AND local_date >= ? AND local_date <= ? GROUP BY local_date',
    userId,
    from,
    to,
  );
}

export async function waterTotal(db: Db, userId: string, localDate: string): Promise<{ total: number; lastId: string | null }> {
  const rows = await db.getAllAsync<{ id: string; milliliters: number }>('SELECT id, milliliters FROM hydration_logs WHERE user_id = ? AND local_date = ? ORDER BY created_at', userId, localDate);
  const total = rows.reduce((sum, row) => sum + row.milliliters, 0);
  return { total, lastId: rows.at(-1)?.id ?? null };
}

export async function deleteWater(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM hydration_logs WHERE id = ? AND user_id = ?', id, userId);
  await bumpGamification(db, userId);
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

export async function addWeight(db: Db, userId: string, weightKg: number, loggedAt: string, localDate: string): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const duplicate = await db.getFirstAsync<{ id: string }>('SELECT id FROM weight_logs WHERE user_id = ? AND logged_at = ?', userId, loggedAt);
  if (duplicate) return { ok: false, reason: 'A weight entry already uses that time.' };
  const id = createId();
  await db.runAsync('INSERT INTO weight_logs (id, user_id, weight_kg, logged_at, local_date) VALUES (?, ?, ?, ?, ?)', id, userId, weightKg, loggedAt, localDate);
  return { ok: true, id };
}

export async function listWeights(db: Db, userId: string): Promise<WeightRow[]> {
  const rows = await db.getAllAsync<{ id: string; weight_kg: number; logged_at: string; local_date: string }>('SELECT id, weight_kg, logged_at, local_date FROM weight_logs WHERE user_id = ? ORDER BY logged_at', userId);
  return rows.map((row) => ({ id: row.id, weightKg: row.weight_kg, loggedAt: row.logged_at, localDate: row.local_date }));
}

export async function addMeasurement(db: Db, userId: string, localDate: string, values: { waistCm: number | null; chestCm: number | null; hipsCm: number | null }): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO measurements (id, user_id, local_date, waist_cm, chest_cm, hips_cm, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    localDate,
    values.waistCm,
    values.chestCm,
    values.hipsCm,
    stampOn(localDate),
  );
  return id;
}

export async function listMeasurements(db: Db, userId: string): Promise<{ id: string; localDate: string; waistCm: number | null; chestCm: number | null; hipsCm: number | null }[]> {
  const rows = await db.getAllAsync<{ id: string; local_date: string; waist_cm: number | null; chest_cm: number | null; hips_cm: number | null }>('SELECT id, local_date, waist_cm, chest_cm, hips_cm FROM measurements WHERE user_id = ? ORDER BY local_date DESC, created_at DESC', userId);
  return rows.map((row) => ({ id: row.id, localDate: row.local_date, waistCm: row.waist_cm, chestCm: row.chest_cm, hipsCm: row.hips_cm }));
}

export async function addPhoto(db: Db, userId: string, localUri: string, localDate: string): Promise<void> {
  await db.runAsync('INSERT INTO progress_photos (id, user_id, local_uri, local_date, created_at) VALUES (?, ?, ?, ?, ?)', createId(), userId, localUri, localDate, stampOn(localDate));
}

export async function listPhotos(db: Db, userId: string): Promise<{ id: string; localUri: string; localDate: string }[]> {
  const rows = await db.getAllAsync<{ id: string; local_uri: string; local_date: string }>('SELECT id, local_uri, local_date FROM progress_photos WHERE user_id = ? ORDER BY created_at DESC', userId);
  return rows.map((row) => ({ id: row.id, localUri: row.local_uri, localDate: row.local_date }));
}

export async function deletePhoto(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM progress_photos WHERE id = ? AND user_id = ?', id, userId);
}

export async function saveCheckIn(db: Db, userId: string, input: { localDate: string; energy: number; soreness: number; stress: number; note: string }): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO recovery_checkins (id, user_id, local_date, energy, soreness, stress, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.localDate,
    input.energy,
    input.soreness,
    input.stress,
    input.note,
    stampOn(input.localDate),
  );
  await bumpGamification(db, userId);
  return id;
}

export async function listCheckIns(db: Db, userId: string, limit = 10): Promise<CheckInRow[]> {
  return db.getAllAsync<CheckInRow>(
    'SELECT id, local_date AS localDate, energy, soreness, stress, note FROM recovery_checkins WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    userId,
    limit,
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
  input: { mgDl: number; context: string; note?: string; localDate: string; loggedAt?: string },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO glucose_logs (id, user_id, mg_dl, context, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.mgDl,
    input.context,
    input.note ?? '',
    input.loggedAt ?? stampOn(input.localDate),
    input.localDate,
  );
  return id;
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
  input: { systolic: number; diastolic: number; context: string; note?: string; localDate: string; loggedAt?: string },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO bp_logs (id, user_id, systolic, diastolic, context, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.systolic,
    input.diastolic,
    input.context,
    input.note ?? '',
    input.loggedAt ?? stampOn(input.localDate),
    input.localDate,
  );
  return id;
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
  input: { hours: number; quality: number; note?: string; localDate: string; loggedAt?: string },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO sleep_logs (id, user_id, hours, quality, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.hours,
    input.quality,
    input.note ?? '',
    input.loggedAt ?? stampOn(input.localDate),
    input.localDate,
  );
  await bumpGamification(db, userId);
  return id;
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
  input: { status: MedCheckInRow['status']; note?: string; localDate: string; loggedAt?: string },
): Promise<string> {
  const id = createId();
  await db.runAsync(
    'INSERT INTO med_checkins (id, user_id, status, note, logged_at, local_date) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    userId,
    input.status,
    input.note ?? '',
    input.loggedAt ?? stampOn(input.localDate),
    input.localDate,
  );
  return id;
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
  const withSource = await averageSleepHoursWithSource(db, userId, from, to);
  return withSource.average;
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

export type CoachMessageRow = {
  id: string;
  role: string;
  body: string;
  kind: 'text' | 'voice';
  audioUri: string | null;
  durationMs: number | null;
  createdAt: string;
  /** The cards and quick replies that came with a coach message. */
  meta: CoachMessageMeta | null;
};

export async function addMessage(
  db: Db,
  userId: string,
  role: 'user' | 'coach',
  body: string,
  extras?: { kind?: 'text' | 'voice'; audioUri?: string | null; durationMs?: number | null; id?: string; createdAt?: string; meta?: CoachMessageMeta | null },
): Promise<string> {
  const id = extras?.id ?? createId();
  await db.runAsync(
    `INSERT INTO coach_messages (id, user_id, role, body, created_at, kind, audio_uri, duration_ms, meta_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    role,
    body,
    extras?.createdAt ?? nowIso(),
    extras?.kind ?? 'text',
    extras?.audioUri ?? null,
    extras?.durationMs ?? null,
    extras?.meta ? JSON.stringify(extras.meta) : null,
  );
  return id;
}

/** A reply, saved as the separate texts it is. Its cards hang off the last one. */
export async function addCoachTexts(db: Db, userId: string, texts: string[], meta?: CoachMessageMeta | null): Promise<string[]> {
  const sent = Date.now();
  const ids: string[] = [];
  for (const [index, body] of texts.entries()) {
    const last = index === texts.length - 1;
    ids.push(await addMessage(db, userId, 'coach', body, { createdAt: new Date(sent + index).toISOString(), meta: last ? meta : null }));
  }
  return ids;
}

/** The conversation, oldest first. With a limit, the most recent part of it. */
export async function listMessages(db: Db, userId: string, limit = -1): Promise<CoachMessageRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    role: string;
    body: string;
    kind: string | null;
    audio_uri: string | null;
    duration_ms: number | null;
    created_at: string;
    meta_json: string | null;
  }>(
    'SELECT id, role, body, kind, audio_uri, duration_ms, created_at, meta_json FROM coach_messages WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?',
    userId,
    limit,
  );
  return rows.reverse().map((row) => ({
    id: row.id,
    role: row.role,
    body: row.body,
    kind: row.kind === 'voice' ? 'voice' : 'text',
    audioUri: row.audio_uri,
    durationMs: row.duration_ms,
    createdAt: row.created_at,
    meta: row.meta_json ? json<CoachMessageMeta | null>(row.meta_json, null) : null,
  }));
}

export async function setMessageMeta(db: Db, userId: string, id: string, meta: CoachMessageMeta): Promise<void> {
  await db.runAsync('UPDATE coach_messages SET meta_json = ? WHERE id = ? AND user_id = ?', JSON.stringify(meta), id, userId);
}

export async function setMessageBody(db: Db, userId: string, id: string, body: string): Promise<void> {
  await db.runAsync('UPDATE coach_messages SET body = ? WHERE id = ? AND user_id = ?', body, id, userId);
}

export async function clearCoachMessages(db: Db, userId: string): Promise<void> {
  await db.runAsync('DELETE FROM coach_messages WHERE user_id = ?', userId);
}

export type CoachMemoryRow = {
  id: string;
  kind: string;
  key: string;
  value: string;
  source: string;
  updatedAt: string;
};

export async function listCoachMemories(db: Db, userId: string, limit = 40): Promise<CoachMemoryRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    kind: string;
    key: string;
    value: string;
    source: string;
    updated_at: string;
  }>('SELECT id, kind, key, value, source, updated_at FROM coach_memory WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?', userId, limit);
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    key: row.key,
    value: row.value,
    source: row.source,
    updatedAt: row.updated_at,
  }));
}

export async function upsertCoachMemory(
  db: Db,
  userId: string,
  input: { kind: string; key: string; value: string; source?: string },
): Promise<void> {
  const key = input.key.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  const value = input.value.trim().slice(0, key === 'intake_brief' ? 800 : 280);
  if (!key || !value) return;
  const existing = await db.getFirstAsync<{ id: string; kind: string; value: string; source: string }>(
    'SELECT id, kind, value, source FROM coach_memory WHERE user_id = ? AND key = ?',
    userId,
    key,
  );
  // Hearing the same thing again isn't news, so it keeps the date it was first said.
  if (existing?.value === value && existing.kind === input.kind.slice(0, 32) && existing.source === (input.source ?? 'coach').slice(0, 32)) return;
  const id = existing?.id ?? createId();
  await db.runAsync(
    `INSERT INTO coach_memory (id, user_id, kind, key, value, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET
       kind = excluded.kind,
       value = excluded.value,
       source = excluded.source,
       updated_at = excluded.updated_at`,
    id,
    userId,
    input.kind.slice(0, 32),
    key,
    value,
    (input.source ?? 'coach').slice(0, 32),
    nowIso(),
  );
}

export async function seedCoachMemoriesFromProfile(db: Db, profile: Profile): Promise<void> {
  const facts: { kind: string; key: string; value: string }[] = [];
  if (profile.displayName.trim()) facts.push({ kind: 'identity', key: 'display_name', value: profile.displayName.trim() });
  if (profile.goal) facts.push({ kind: 'goal', key: 'goal', value: profile.goal });
  if (profile.weightKg) facts.push({ kind: 'goal', key: 'weight_kg', value: String(profile.weightKg) });
  if (profile.targetWeightKg) {
    facts.push({ kind: 'goal', key: 'target_weight_kg', value: String(profile.targetWeightKg) });
  }
  if (profile.timelineChosen) {
    facts.push({
      kind: 'goal',
      key: 'timeline',
      value: profile.timelineWeeks ? `${profile.timelineWeeks} weeks` : 'ongoing',
    });
  }
  if (profile.experience) facts.push({ kind: 'training', key: 'experience', value: profile.experience });
  if (profile.daysPerWeek) facts.push({ kind: 'training', key: 'days_per_week', value: String(profile.daysPerWeek) });
  if (profile.sessionMinutes) facts.push({ kind: 'training', key: 'session_minutes', value: String(profile.sessionMinutes) });
  if (profile.equipment.length) facts.push({ kind: 'training', key: 'equipment', value: profile.equipment.join(', ') });
  if (profile.limitationTags.length) facts.push({ kind: 'limits', key: 'limitations', value: profile.limitationTags.join(', ') });
  if (profile.conditionIds.length) facts.push({ kind: 'health', key: 'conditions', value: profile.conditionIds.join(', ') });
  if (profile.medications.length) {
    facts.push({ kind: 'health', key: 'medications', value: profile.medications.map((item) => item.name).join(', ') });
  }
  if (profile.allergens.length) facts.push({ kind: 'fuel', key: 'allergens', value: profile.allergens.join(', ') });
  if (profile.dietPattern.trim()) facts.push({ kind: 'fuel', key: 'diet_pattern', value: profile.dietPattern.trim() });
  if (profile.sex) facts.push({ kind: 'identity', key: 'sex', value: profile.sex });
  if (profile.ageYears) facts.push({ kind: 'identity', key: 'age_years', value: String(profile.ageYears) });
  for (const fact of facts) {
    await upsertCoachMemory(db, profile.userId, { ...fact, source: 'profile' });
  }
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

/** A change that has been made, kept with what it takes to put things back. */
export async function acceptProposal(db: Db, userId: string, proposal: ProposalRow, undo: CoachUndo | null): Promise<void> {
  await db.runAsync(
    'UPDATE proposals SET status = ?, payload_json = ? WHERE id = ? AND user_id = ?',
    'accepted',
    JSON.stringify(undo ? { ...proposal.payload, undo } : proposal.payload),
    proposal.id,
    userId,
  );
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
  await bumpGamification(db, userId);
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

export async function getProviderCursor(
  db: Db,
  userId: string,
  provider: string,
  metric: string,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ cursor: string }>(
    'SELECT cursor FROM provider_cursors WHERE user_id = ? AND provider = ? AND metric = ?',
    userId,
    provider,
    metric,
  );
  return row?.cursor ?? null;
}

export async function setProviderCursor(
  db: Db,
  userId: string,
  provider: string,
  metric: string,
  cursor: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO provider_cursors (user_id, provider, metric, cursor, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, provider, metric) DO UPDATE SET
       cursor = excluded.cursor,
       updated_at = excluded.updated_at`,
    userId,
    provider,
    metric,
    cursor,
    nowIso(),
  );
}

export async function setProviderScope(
  db: Db,
  userId: string,
  provider: string,
  metric: string,
  state: AccessState,
  detail: string,
): Promise<void> {
  const now = nowIso();
  const success = state === 'available' || state === 'noData' ? now : null;
  await db.runAsync(
    `INSERT INTO provider_scopes (user_id, provider, metric, state, detail, last_attempt_at, last_success_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, provider, metric) DO UPDATE SET
       state = excluded.state,
       detail = excluded.detail,
       last_attempt_at = excluded.last_attempt_at,
       last_success_at = COALESCE(excluded.last_success_at, provider_scopes.last_success_at),
       updated_at = excluded.updated_at`,
    userId,
    provider,
    metric,
    state,
    detail,
    now,
    success,
    now,
  );
}

export async function getProviderScopes(
  db: Db,
  userId: string,
): Promise<{ provider: string; metric: string; state: string; detail: string; updatedAt: string }[]> {
  return db.getAllAsync(
    `SELECT provider, metric, state, detail, updated_at AS updatedAt
     FROM provider_scopes WHERE user_id = ? ORDER BY metric`,
    userId,
  );
}

export async function setDailyAggregate(
  db: Db,
  userId: string,
  row: {
    localDate: string;
    metric: string;
    value: number;
    unit: string;
    source: string;
    provider: string;
    quality: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO daily_metric_aggregates
      (user_id, local_date, metric, value, unit, source, provider, quality, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, local_date, metric) DO UPDATE SET
       value = excluded.value,
       unit = excluded.unit,
       source = excluded.source,
       provider = excluded.provider,
       quality = excluded.quality,
       updated_at = excluded.updated_at`,
    userId,
    row.localDate,
    row.metric,
    row.value,
    row.unit,
    row.source,
    row.provider,
    row.quality,
    nowIso(),
  );
}

export type DailyMetricRow = {
  localDate: string;
  metric: string;
  value: number;
  unit: string;
  source: string;
  provider: string;
  quality: string;
  updatedAt: string;
};

export async function getDailyAggregate(
  db: Db,
  userId: string,
  localDate: string,
  metric: string,
): Promise<DailyMetricRow | null> {
  return db.getFirstAsync<DailyMetricRow>(
    `SELECT local_date AS localDate, metric, value, unit, source, provider, quality, updated_at AS updatedAt
     FROM daily_metric_aggregates WHERE user_id = ? AND local_date = ? AND metric = ?`,
    userId,
    localDate,
    metric,
  );
}

export async function getDailySteps(
  db: Db,
  userId: string,
  localDate: string,
): Promise<DailyMetricRow | null> {
  return getDailyAggregate(db, userId, localDate, 'steps');
}

export async function listDailyAggregates(
  db: Db,
  userId: string,
  from: string,
  to: string,
  metric?: string,
): Promise<DailyMetricRow[]> {
  if (metric) {
    return db.getAllAsync<DailyMetricRow>(
      `SELECT local_date AS localDate, metric, value, unit, source, provider, quality, updated_at AS updatedAt
       FROM daily_metric_aggregates
       WHERE user_id = ? AND metric = ? AND local_date >= ? AND local_date <= ?
       ORDER BY local_date`,
      userId,
      metric,
      from,
      to,
    );
  }
  return db.getAllAsync<DailyMetricRow>(
    `SELECT local_date AS localDate, metric, value, unit, source, provider, quality, updated_at AS updatedAt
     FROM daily_metric_aggregates
     WHERE user_id = ? AND local_date >= ? AND local_date <= ?
     ORDER BY local_date, metric`,
    userId,
    from,
    to,
  );
}

export async function averageDailySteps(
  db: Db,
  userId: string,
  from: string,
  to: string,
): Promise<{ average: number | null; source: string | null; days: number }> {
  const rows = await listDailyAggregates(db, userId, from, to, 'steps');
  if (!rows.length) return { average: null, source: null, days: 0 };
  const sum = rows.reduce((acc, row) => acc + row.value, 0);
  return {
    average: Math.round(sum / rows.length),
    source: rows[0]?.source ?? null,
    days: rows.length,
  };
}

/** Prefer Apple Health / Health Connect sleep when present; else manual logs. */
export async function averageSleepHoursWithSource(
  db: Db,
  userId: string,
  from: string,
  to: string,
): Promise<{ average: number | null; source: 'imported' | 'manual' | null }> {
  const imported = await listDailyAggregates(db, userId, from, to, 'sleep');
  if (imported.length) {
    const sum = imported.reduce((acc, row) => acc + row.value, 0);
    return { average: Math.round((sum / imported.length) * 10) / 10, source: 'imported' };
  }
  const row = await db.getFirstAsync<{ avg: number | null }>(
    'SELECT AVG(hours) AS avg FROM sleep_logs WHERE user_id = ? AND local_date >= ? AND local_date <= ?',
    userId,
    from,
    to,
  );
  if (row?.avg == null) return { average: null, source: null };
  return { average: Math.round(row.avg * 10) / 10, source: 'manual' };
}

export async function upsertImportedAggregateSample(
  db: Db,
  userId: string,
  row: {
    provider: string;
    metric: string;
    localDate: string;
    value: number;
    unit: string;
    origin: string;
    quality: string;
  },
): Promise<void> {
  const externalId = `${row.metric}:${row.localDate}`;
  const id = createId();
  const startAt = `${row.localDate}T00:00:00.000Z`;
  const endAt = `${row.localDate}T23:59:59.999Z`;
  await db.runAsync(
    `INSERT INTO imported_samples
      (id, user_id, provider, origin, external_id, metric, start_at, end_at, unit, value, quality, local_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(provider, origin, external_id) DO UPDATE SET
       value = excluded.value,
       unit = excluded.unit,
       quality = excluded.quality,
       local_date = excluded.local_date,
       updated_at = excluded.updated_at,
       user_id = excluded.user_id`,
    id,
    userId,
    row.provider,
    row.origin,
    externalId,
    row.metric,
    startAt,
    endAt,
    row.unit,
    row.value,
    row.quality,
    row.localDate,
    nowIso(),
  );
}

/** Clears imported wearable samples and aggregates. Manual glucose/BP/sleep logs stay. */
export async function clearImportedHealth(db: Db, userId: string): Promise<void> {
  await db.runAsync('DELETE FROM imported_samples WHERE user_id = ?', userId);
  await db.runAsync('DELETE FROM daily_metric_aggregates WHERE user_id = ?', userId);
  await db.runAsync('DELETE FROM provider_scopes WHERE user_id = ?', userId);
  await db.runAsync('DELETE FROM provider_cursors WHERE user_id = ?', userId);
  await db.runAsync('DELETE FROM health_status WHERE user_id = ?', userId);
}

/** Every reminder is on until the person turns it off. */
export async function getNotificationPrefs(db: Db, userId: string): Promise<{ workouts: boolean; meals: boolean; health: boolean; quietStart: string; quietEnd: string; permission: string }> {
  const row = await db.getFirstAsync<{ workouts: number; meals: number; health?: number; quiet_start: string | null; quiet_end: string | null; permission: string }>('SELECT * FROM notification_prefs WHERE user_id = ?', userId);
  return {
    workouts: row ? row.workouts === 1 : true,
    meals: row ? row.meals === 1 : true,
    health: row ? row.health === 1 : true,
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
  voiceCoach: boolean;
  voiceHype: boolean;
  voicePack: string;
};

export async function getFeedbackPrefs(db: Db, userId: string): Promise<FeedbackPrefsRow> {
  const row = await db.getFirstAsync<{
    haptics: number;
    cues: number;
    ui_sounds: number;
    rest_haptics: number;
    rest_cues: number;
    voice_coach: number | null;
    voice_hype: number | null;
    voice_pack: string | null;
  }>('SELECT * FROM feedback_prefs WHERE user_id = ?', userId);
  return {
    haptics: row ? row.haptics === 1 : true,
    cues: row ? row.cues === 1 : true,
    uiSounds: row ? row.ui_sounds === 1 : false,
    restHaptics: row ? row.rest_haptics === 1 : true,
    restCues: row ? row.rest_cues === 1 : true,
    voiceCoach: row ? row.voice_coach !== 0 : true,
    voiceHype: row ? row.voice_hype !== 0 : true,
    voicePack: row?.voice_pack || 'blaze',
  };
}

export async function saveFeedbackPrefs(db: Db, userId: string, prefs: FeedbackPrefsRow): Promise<void> {
  await db.runAsync(
    `INSERT INTO feedback_prefs (user_id, haptics, cues, ui_sounds, rest_haptics, rest_cues, voice_coach, voice_hype, voice_pack) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET haptics = excluded.haptics, cues = excluded.cues, ui_sounds = excluded.ui_sounds, rest_haptics = excluded.rest_haptics, rest_cues = excluded.rest_cues, voice_coach = excluded.voice_coach, voice_hype = excluded.voice_hype, voice_pack = excluded.voice_pack`,
    userId,
    prefs.haptics ? 1 : 0,
    prefs.cues ? 1 : 0,
    prefs.uiSounds ? 1 : 0,
    prefs.restHaptics ? 1 : 0,
    prefs.restCues ? 1 : 0,
    prefs.voiceCoach ? 1 : 0,
    prefs.voiceHype ? 1 : 0,
    prefs.voicePack,
  );
}

/** Most recent template ids spoken for a voice event, newest first. */
export async function getVoiceLineHistory(db: Db, userId: string): Promise<Record<string, string[]>> {
  const rows = await db.getAllAsync<{ event: string; recent_json: string }>(
    'SELECT event, recent_json FROM voice_line_history WHERE user_id = ?',
    userId,
  );
  const out: Record<string, string[]> = {};
  for (const row of rows) out[row.event] = json<string[]>(row.recent_json, []);
  return out;
}

export async function saveVoiceLineHistory(db: Db, userId: string, event: string, recent: string[]): Promise<void> {
  await db.runAsync(
    `INSERT INTO voice_line_history (user_id, event, recent_json) VALUES (?, ?, ?)
     ON CONFLICT(user_id, event) DO UPDATE SET recent_json = excluded.recent_json`,
    userId,
    event,
    JSON.stringify(recent),
  );
}

export type WorkoutTemplate = { id: string; name: string; items: { exerciseId: string; sets: number; repLow: number; repHigh: number }[] };

/** Saves a new workout, or overwrites the one named by `id`. */
export async function saveTemplate(db: Db, userId: string, name: string, items: WorkoutTemplate['items'], id = createId()): Promise<string> {
  await db.runAsync(
    'INSERT INTO templates (id, user_id, name, items_json, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, items_json = excluded.items_json, updated_at = excluded.updated_at',
    id,
    userId,
    name,
    JSON.stringify(items),
    nowIso(),
  );
  return id;
}

export async function listTemplates(db: Db, userId: string): Promise<WorkoutTemplate[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; items_json: string }>('SELECT id, name, items_json FROM templates WHERE user_id = ? ORDER BY updated_at DESC', userId);
  return rows.map((row) => ({ id: row.id, name: row.name, items: json(row.items_json, []) }));
}

export async function deleteTemplate(db: Db, userId: string, id: string): Promise<void> {
  await db.runAsync('DELETE FROM templates WHERE id = ? AND user_id = ?', id, userId);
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
  const { clearGamificationForUser } = await import('../gamification');
  await clearGamificationForUser(db, userId);
  const snaps = await listSnaps(db, userId, 500);
  const { deleteSnapPhotoFile } = await import('./snapPhotos');
  for (const snap of snaps) {
    await deleteSnapPhotoFile(snap.localUri);
  }
  const voiceNotes = await db.getAllAsync<{ audio_uri: string }>('SELECT audio_uri FROM coach_messages WHERE user_id = ? AND audio_uri IS NOT NULL', userId);
  const { deleteCoachVoiceFile } = await import('./coachVoiceFiles');
  for (const note of voiceNotes) {
    await deleteCoachVoiceFile(note.audio_uri);
  }
  const { cancelCoachReminders } = await import('./coachReminders');
  await cancelCoachReminders(userId);

  const tables = [
    'profiles',
    'plans',
    'diet_plans',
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
    'coach_memory',
    'proposals',
    'health_status',
    'health_prefs',
    'provider_scopes',
    'provider_cursors',
    'imported_samples',
    'daily_metric_aggregates',
    'notification_prefs',
    'inbox_nudges',
    'inbox_state',
    'feedback_prefs',
    'voice_line_history',
    'templates',
    'grocery_checks',
    'snaps',
    'journey_enrollments',
    'plan_changes',
    'planned_runs',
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
  const dietPlan = await getCurrentDietPlan(db, userId);
  const meals = await listMeals(db, userId, '1970-01-01', '2999-01-01');
  const weights = await listWeights(db, userId);
  const sessions = await listSessions(db, userId);
  const snaps = await listSnaps(db, userId, 200);
  const coachChat = await db.getAllAsync<{ id: string; role: string; body: string; kind: string | null; duration_ms: number | null; created_at: string }>(
    'SELECT id, role, body, kind, duration_ms, created_at FROM coach_messages WHERE user_id = ? ORDER BY created_at ASC, rowid ASC',
    userId,
  );
  const coachNotes = await db.getAllAsync<{ kind: string; key: string; value: string; source: string | null; updated_at: string }>(
    'SELECT kind, key, value, source, updated_at FROM coach_memory WHERE user_id = ? ORDER BY updated_at DESC',
    userId,
  );
  return {
    exportedAt: nowIso(),
    notice:
      'Local device export. Daily health aggregates may be included; raw HealthKit/Health Connect payloads are not uploaded to the coach API. Snap photos and coach voice recordings stay on device; the chat includes what each voice note said.',
    profile,
    plan,
    planChanges: await listPlanChanges(db, userId),
    plannedRuns: await listPlannedRuns(db, userId),
    dietPlan,
    meals,
    weights,
    sessions,
    dailyHealthAggregates: await listDailyAggregates(db, userId, '1970-01-01', '2999-01-01'),
    coachChat: coachChat.map((row) => ({
      id: row.id,
      from: row.role === 'user' ? 'you' : 'coach',
      text: row.body,
      voiceNote: row.kind === 'voice',
      durationMs: row.kind === 'voice' ? row.duration_ms : undefined,
      at: row.created_at,
    })),
    coachNotes: coachNotes.map((row) => ({ kind: row.kind, key: row.key, note: row.value, source: row.source, updatedAt: row.updated_at })),
    snaps: snaps.map((snap) => ({
      id: snap.id,
      localDate: snap.localDate,
      kind: snap.kind,
      title: snap.title,
      confidence: snap.confidence,
      verdict: snap.verdict,
      logged: snap.logged,
      coachRemark: snap.coachRemark,
      createdAt: snap.createdAt,
      result: safeJson(snap.resultJson),
    })),
  };
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
