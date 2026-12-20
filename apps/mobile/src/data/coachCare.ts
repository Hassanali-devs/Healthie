import type { CoachNoteKind, RunNudge, WatchArea, WatchChange, WatchLogEntry } from '@flex/fitness-engine';
import type * as SQLite from 'expo-sqlite';

type Db = SQLite.SQLiteDatabase;

/**
 * What the coach keeps about a person's care: their answers to the readiness questions, every change
 * the coach made by itself (and whether it was undone), lab results from reports, and supplements.
 */
export async function ensureCoachCareSchema(db: Db): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS readiness (
      user_id TEXT PRIMARY KEY,
      chest_pain INTEGER NOT NULL,
      dizzy INTEGER NOT NULL,
      supervised INTEGER NOT NULL,
      care_signature TEXT NOT NULL,
      answered_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coach_decisions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      rule TEXT NOT NULL,
      area TEXT NOT NULL,
      reason TEXT NOT NULL,
      seen_json TEXT NOT NULL,
      change_json TEXT,
      undo_json TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      undone_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_coach_decisions_user ON coach_decisions(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS lab_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      report_id TEXT NOT NULL,
      marker TEXT NOT NULL,
      value REAL NOT NULL,
      unit TEXT NOT NULL,
      ref_low REAL,
      ref_high REAL,
      flag TEXT,
      taken_on TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lab_results_user ON lab_results(user_id, marker, taken_on DESC);
    CREATE TABLE IF NOT EXISTS lab_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      local_uri TEXT,
      kind TEXT NOT NULL,
      taken_on TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coach_settings (
      user_id TEXT NOT NULL,
      key TEXT NOT NULL,
      value_json TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    );
    CREATE TABLE IF NOT EXISTS coach_notes (
      user_id TEXT NOT NULL,
      note_key TEXT NOT NULL,
      kind TEXT NOT NULL,
      local_date TEXT NOT NULL,
      due_at TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      state TEXT NOT NULL,
      PRIMARY KEY (user_id, note_key)
    );
    CREATE TABLE IF NOT EXISTS supplement_answers (
      user_id TEXT PRIMARY KEY,
      answers_json TEXT NOT NULL,
      answered_at TEXT NOT NULL
    );
  `);
  const labColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(lab_results)');
  if (!labColumns.some((column) => column.name === 'flag')) await db.runAsync('ALTER TABLE lab_results ADD COLUMN flag TEXT');
}

/* Readiness ---------------------------------------------------------------------------------- */

export type Readiness = { chestPain: boolean; dizzy: boolean; supervised: boolean; careSignature: string; answeredAt: string };

export async function getReadiness(db: Db, userId: string): Promise<Readiness | null> {
  const row = await db.getFirstAsync<{ chest_pain: number; dizzy: number; supervised: number; care_signature: string; answered_at: string }>(
    'SELECT chest_pain, dizzy, supervised, care_signature, answered_at FROM readiness WHERE user_id = ?',
    userId,
  );
  if (!row) return null;
  return { chestPain: row.chest_pain === 1, dizzy: row.dizzy === 1, supervised: row.supervised === 1, careSignature: row.care_signature, answeredAt: row.answered_at };
}

export async function saveReadiness(db: Db, userId: string, answers: Omit<Readiness, 'answeredAt'>): Promise<void> {
  await db.runAsync(
    `INSERT INTO readiness (user_id, chest_pain, dizzy, supervised, care_signature, answered_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET chest_pain = excluded.chest_pain, dizzy = excluded.dizzy, supervised = excluded.supervised,
       care_signature = excluded.care_signature, answered_at = excluded.answered_at`,
    userId,
    answers.chestPain ? 1 : 0,
    answers.dizzy ? 1 : 0,
    answers.supervised ? 1 : 0,
    answers.careSignature,
    new Date().toISOString(),
  );
}

/** Any "yes" means hard efforts should wait for a doctor's word. */
export function readinessFlagged(readiness: Pick<Readiness, 'chestPain' | 'dizzy' | 'supervised'> | null): boolean {
  return !!readiness && (readiness.chestPain || readiness.dizzy || readiness.supervised);
}

/** The questions are asked again when the health details behind them change. */
export function readinessDue(readiness: Readiness | null, careSignature: string): boolean {
  return !readiness || readiness.careSignature !== careSignature;
}

/* Coach settings ------------------------------------------------------------------------------ */

/** Small things the coach remembers per person: what the plan was last fitted to, the run nudge, the switch. */
export type CoachSettings = {
  /** "Coach can update my plans". On unless turned off: changes then arrive as suggestions. */
  autoApply: boolean;
  /** The body check and conditions the plan was last fitted to. */
  fittedTo: { signature: string; conditionIds: string[] } | null;
  /** How the coach is steering run picks right now. */
  runNudge: { nudge: RunNudge; until: string | null; reason: string; decisionId: string } | null;
  /** The last day the coach looked, so the daily check runs once a day. */
  watchedOn: string | null;
  /** The Sunday the last weekly review went out. */
  reviewedOn: string | null;
  /** Kinds of message the coach starts that the person turned off. */
  muted: CoachNoteKind[];
  /** When the morning message comes. */
  morningAt: { hour: number; minute: number };
  /** When they agreed to send reports to be read. Null until they do. */
  reportConsentAt: string | null;
};

export type { CoachNoteKind };

const SETTING_DEFAULTS: CoachSettings = {
  autoApply: true,
  fittedTo: null,
  runNudge: null,
  watchedOn: null,
  reviewedOn: null,
  muted: [],
  morningAt: { hour: 7, minute: 30 },
  reportConsentAt: null,
};

export async function getCoachSettings(db: Db, userId: string): Promise<CoachSettings> {
  const rows = await db.getAllAsync<{ key: string; value_json: string }>('SELECT key, value_json FROM coach_settings WHERE user_id = ?', userId);
  const out: Record<string, unknown> = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (!(row.key in SETTING_DEFAULTS)) continue;
    try {
      out[row.key] = JSON.parse(row.value_json);
    } catch {
      // A value that can't be read keeps its default.
    }
  }
  return out as CoachSettings;
}

export async function setCoachSetting<K extends keyof CoachSettings>(db: Db, userId: string, key: K, value: CoachSettings[K]): Promise<void> {
  await db.runAsync(
    'INSERT INTO coach_settings (user_id, key, value_json) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value_json = excluded.value_json',
    userId,
    key,
    JSON.stringify(value),
  );
}

/* Decisions ----------------------------------------------------------------------------------- */

export type DecisionStatus = WatchLogEntry['status'];

export type CoachDecisionRow = {
  id: string;
  rule: string;
  area: WatchArea;
  key: string;
  reason: string;
  seen: Record<string, unknown>;
  change: WatchChange | null;
  status: DecisionStatus;
  createdAt: string;
  undoneAt: string | null;
};

type DecisionDbRow = {
  id: string;
  rule: string;
  area: string;
  reason: string;
  seen_json: string;
  change_json: string | null;
  status: string;
  created_at: string;
  undone_at: string | null;
};

const parse = <T>(text: string | null, fallback: T): T => {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
};

function mapDecision(row: DecisionDbRow): CoachDecisionRow {
  const seen = parse<Record<string, unknown>>(row.seen_json, {});
  const key = typeof seen.key === 'string' ? seen.key : row.rule;
  return {
    id: row.id,
    rule: row.rule,
    area: row.area as WatchArea,
    key,
    reason: row.reason,
    seen,
    change: parse<WatchChange | null>(row.change_json, null),
    status: row.status as DecisionStatus,
    createdAt: row.created_at,
    undoneAt: row.undone_at,
  };
}

/** Logs what the coach did or offered. The decision's key is kept with what it saw. */
export async function addDecision(
  db: Db,
  userId: string,
  decision: { id: string; rule: string; area: WatchArea; key: string; reason: string; seen: Record<string, unknown>; change: WatchChange | null; status: DecisionStatus },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO coach_decisions (id, user_id, rule, area, reason, seen_json, change_json, undo_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    decision.id,
    userId,
    decision.rule,
    decision.area,
    decision.reason,
    JSON.stringify({ ...decision.seen, key: decision.key }),
    decision.change ? JSON.stringify(decision.change) : null,
    decision.status,
    new Date().toISOString(),
  );
}

export async function listDecisions(db: Db, userId: string, limit = 60): Promise<CoachDecisionRow[]> {
  const rows = await db.getAllAsync<DecisionDbRow>(
    'SELECT id, rule, area, reason, seen_json, change_json, status, created_at, undone_at FROM coach_decisions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    userId,
    limit,
  );
  return rows.map(mapDecision).reverse();
}

export async function setDecisionStatus(db: Db, userId: string, id: string, status: DecisionStatus): Promise<void> {
  await db.runAsync(
    `UPDATE coach_decisions SET status = ?, undone_at = CASE WHEN ? IN ('undone', 'declined') THEN ? ELSE undone_at END WHERE user_id = ? AND id = ?`,
    status,
    status,
    new Date().toISOString(),
    userId,
    id,
  );
}

/** The log in the shape the rules read. */
export function watchLog(rows: CoachDecisionRow[]): WatchLogEntry[] {
  return rows.map((row) => ({ rule: row.rule, area: row.area, key: row.key, status: row.status, createdAt: row.createdAt }));
}

/** What undoing a coach decision does beyond putting the plan back: marks it undone so it's never made again. */
export async function undoCoachDecision(db: Db, userId: string, decisionId: string): Promise<void> {
  await setDecisionStatus(db, userId, decisionId, 'undone');
  const settings = await getCoachSettings(db, userId);
  if (settings.runNudge?.decisionId === decisionId) await setCoachSetting(db, userId, 'runNudge', null);
}
