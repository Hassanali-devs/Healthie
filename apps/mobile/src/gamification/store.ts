import type * as SQLite from 'expo-sqlite';
import { createId } from '../data/auth';
import type { AchievementId } from '../brand';
import type {
  ChallengeEnrollment,
  ChallengeId,
  GamificationEventKind,
  GamificationPrefs,
  StreakSnapshot,
  UnlockResult,
} from './types';
import { RULE_VERSION } from './types';

type Db = SQLite.SQLiteDatabase;

export const GAMIFICATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS achievement_progress (
  user_id TEXT NOT NULL,
  definition_id TEXT NOT NULL,
  current REAL NOT NULL DEFAULT 0,
  target REAL NOT NULL,
  evaluated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, definition_id)
);
CREATE TABLE IF NOT EXISTS achievement_unlocks (
  user_id TEXT NOT NULL,
  definition_id TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  rule_version INTEGER NOT NULL DEFAULT 1,
  qualifying_event_ids TEXT NOT NULL DEFAULT '[]',
  celebrated INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, definition_id)
);
CREATE TABLE IF NOT EXISTS challenge_enrollments (
  user_id TEXT NOT NULL,
  challenge_id TEXT NOT NULL,
  started_at TEXT NOT NULL,
  paused_at TEXT,
  state TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0,
  completed_at TEXT,
  PRIMARY KEY (user_id, challenge_id)
);
CREATE TABLE IF NOT EXISTS gamification_prefs (
  user_id TEXT PRIMARY KEY,
  celebrations INTEGER NOT NULL DEFAULT 1,
  streaks_visible INTEGER NOT NULL DEFAULT 1,
  challenges_enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS streak_state (
  user_id TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_qualifying_date TEXT,
  paused INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gamification_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  local_date TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  source_id TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS gamification_events_idempotency
  ON gamification_events (user_id, kind, source_id)
  WHERE source_id IS NOT NULL;
`;

function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureGamificationSchema(db: Db): Promise<void> {
  await db.execAsync(GAMIFICATION_SCHEMA);
}

export async function getGamificationPrefs(db: Db, userId: string): Promise<GamificationPrefs> {
  const row = await db.getFirstAsync<{ celebrations: number; streaks_visible: number; challenges_enabled: number }>(
    'SELECT celebrations, streaks_visible, challenges_enabled FROM gamification_prefs WHERE user_id = ?',
    userId,
  );
  return {
    celebrations: row ? row.celebrations === 1 : true,
    streaksVisible: row ? row.streaks_visible === 1 : true,
    challengesEnabled: row ? row.challenges_enabled === 1 : true,
  };
}

export async function saveGamificationPrefs(db: Db, userId: string, prefs: GamificationPrefs): Promise<void> {
  await db.runAsync(
    `INSERT INTO gamification_prefs (user_id, celebrations, streaks_visible, challenges_enabled)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       celebrations = excluded.celebrations,
       streaks_visible = excluded.streaks_visible,
       challenges_enabled = excluded.challenges_enabled`,
    userId,
    prefs.celebrations ? 1 : 0,
    prefs.streaksVisible ? 1 : 0,
    prefs.challengesEnabled ? 1 : 0,
  );
}

export async function getStreakSnapshot(db: Db, userId: string): Promise<StreakSnapshot> {
  const row = await db.getFirstAsync<{
    current_streak: number;
    longest_streak: number;
    last_qualifying_date: string | null;
    paused: number;
    xp: number;
  }>('SELECT current_streak, longest_streak, last_qualifying_date, paused, xp FROM streak_state WHERE user_id = ?', userId);
  const xp = row?.xp ?? 0;
  return {
    current: row?.current_streak ?? 0,
    longest: row?.longest_streak ?? 0,
    lastQualifyingDate: row?.last_qualifying_date ?? null,
    paused: row ? row.paused === 1 : false,
    xp,
    level: Math.floor(xp / 100) + 1,
  };
}

export async function setStreakPaused(db: Db, userId: string, paused: boolean): Promise<void> {
  const current = await getStreakSnapshot(db, userId);
  await db.runAsync(
    `INSERT INTO streak_state (user_id, current_streak, longest_streak, last_qualifying_date, paused, xp, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET paused = excluded.paused, updated_at = excluded.updated_at`,
    userId,
    current.current,
    current.longest,
    current.lastQualifyingDate,
    paused ? 1 : 0,
    current.xp,
    nowIso(),
  );
}

export async function writeStreakState(
  db: Db,
  userId: string,
  input: { current: number; longest: number; lastQualifyingDate: string | null; xp: number; paused: boolean },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO streak_state (user_id, current_streak, longest_streak, last_qualifying_date, paused, xp, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       current_streak = excluded.current_streak,
       longest_streak = excluded.longest_streak,
       last_qualifying_date = excluded.last_qualifying_date,
       paused = excluded.paused,
       xp = excluded.xp,
       updated_at = excluded.updated_at`,
    userId,
    input.current,
    input.longest,
    input.lastQualifyingDate,
    input.paused ? 1 : 0,
    input.xp,
    nowIso(),
  );
}

export async function upsertProgress(
  db: Db,
  userId: string,
  definitionId: string,
  current: number,
  target: number,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO achievement_progress (user_id, definition_id, current, target, evaluated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, definition_id) DO UPDATE SET
       current = excluded.current,
       target = excluded.target,
       evaluated_at = excluded.evaluated_at`,
    userId,
    definitionId,
    current,
    target,
    nowIso(),
  );
}

export async function listUnlockIds(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ definition_id: string }>(
    'SELECT definition_id FROM achievement_unlocks WHERE user_id = ?',
    userId,
  );
  return new Set(rows.map((row) => row.definition_id));
}

export async function insertUnlock(
  db: Db,
  userId: string,
  definitionId: AchievementId,
  qualifyingEventIds: string[] = [],
): Promise<UnlockResult | null> {
  const existing = await db.getFirstAsync<{ definition_id: string }>(
    'SELECT definition_id FROM achievement_unlocks WHERE user_id = ? AND definition_id = ?',
    userId,
    definitionId,
  );
  if (existing) return null;
  const earnedAt = nowIso();
  await db.runAsync(
    `INSERT INTO achievement_unlocks (user_id, definition_id, earned_at, rule_version, qualifying_event_ids, celebrated)
     VALUES (?, ?, ?, ?, ?, 0)`,
    userId,
    definitionId,
    earnedAt,
    RULE_VERSION,
    JSON.stringify(qualifyingEventIds),
  );
  return { id: definitionId, earnedAt, title: definitionId };
}

export async function listProgress(db: Db, userId: string): Promise<
  {
    definitionId: string;
    current: number;
    target: number;
    evaluatedAt: string;
    unlocked: boolean;
    earnedAt: string | null;
    celebrated: boolean;
  }[]
> {
  const progress = await db.getAllAsync<{ definition_id: string; current: number; target: number; evaluated_at: string }>(
    'SELECT definition_id, current, target, evaluated_at FROM achievement_progress WHERE user_id = ?',
    userId,
  );
  const unlocks = await db.getAllAsync<{ definition_id: string; earned_at: string; celebrated: number }>(
    'SELECT definition_id, earned_at, celebrated FROM achievement_unlocks WHERE user_id = ?',
    userId,
  );
  const unlockMap = new Map(unlocks.map((row) => [row.definition_id, row]));
  return progress.map((row) => {
    const unlock = unlockMap.get(row.definition_id);
    return {
      definitionId: row.definition_id,
      current: row.current,
      target: row.target,
      evaluatedAt: row.evaluated_at,
      unlocked: !!unlock,
      earnedAt: unlock?.earned_at ?? null,
      celebrated: unlock ? unlock.celebrated === 1 : false,
    };
  });
}

export async function listUncelebratedUnlocks(db: Db, userId: string): Promise<{ definitionId: AchievementId; earnedAt: string }[]> {
  const rows = await db.getAllAsync<{ definition_id: string; earned_at: string }>(
    'SELECT definition_id, earned_at FROM achievement_unlocks WHERE user_id = ? AND celebrated = 0 ORDER BY earned_at ASC',
    userId,
  );
  return rows.map((row) => ({ definitionId: row.definition_id as AchievementId, earnedAt: row.earned_at }));
}

export async function markUnlocksCelebrated(db: Db, userId: string, ids: AchievementId[]): Promise<void> {
  for (const id of ids) {
    await db.runAsync(
      'UPDATE achievement_unlocks SET celebrated = 1 WHERE user_id = ? AND definition_id = ?',
      userId,
      id,
    );
  }
}

export async function recordGamificationEvent(
  db: Db,
  userId: string,
  input: {
    kind: GamificationEventKind;
    localDate: string;
    sourceId?: string | null;
    payload?: Record<string, unknown>;
  },
): Promise<{ id: string; inserted: boolean }> {
  if (input.sourceId) {
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM gamification_events WHERE user_id = ? AND kind = ? AND source_id = ?',
      userId,
      input.kind,
      input.sourceId,
    );
    if (existing) return { id: existing.id, inserted: false };
  }
  const id = createId();
  try {
    await db.runAsync(
      `INSERT INTO gamification_events (id, user_id, kind, local_date, payload_json, source_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      userId,
      input.kind,
      input.localDate,
      JSON.stringify(input.payload ?? {}),
      input.sourceId ?? null,
      nowIso(),
    );
    return { id, inserted: true };
  } catch {
    return { id, inserted: false };
  }
}

export async function countEvents(
  db: Db,
  userId: string,
  kind: GamificationEventKind,
  opts?: { distinctDates?: boolean },
): Promise<number> {
  if (opts?.distinctDates) {
    const row = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(DISTINCT local_date) AS count FROM gamification_events WHERE user_id = ? AND kind = ?',
      userId,
      kind,
    );
    return row?.count ?? 0;
  }
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM gamification_events WHERE user_id = ? AND kind = ?',
    userId,
    kind,
  );
  return row?.count ?? 0;
}

export async function listEventDates(db: Db, userId: string, kinds: GamificationEventKind[]): Promise<string[]> {
  if (kinds.length === 0) return [];
  const placeholders = kinds.map(() => '?').join(',');
  const rows = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM gamification_events WHERE user_id = ? AND kind IN (${placeholders}) ORDER BY local_date ASC`,
    userId,
    ...kinds,
  );
  return rows.map((row) => row.local_date);
}

export async function getChallengeEnrollment(db: Db, userId: string, challengeId: ChallengeId): Promise<ChallengeEnrollment | null> {
  const row = await db.getFirstAsync<{
    challenge_id: string;
    started_at: string;
    paused_at: string | null;
    state: string;
    progress: number;
    completed_at: string | null;
  }>('SELECT * FROM challenge_enrollments WHERE user_id = ? AND challenge_id = ?', userId, challengeId);
  if (!row) return null;
  return {
    challengeId: row.challenge_id as ChallengeId,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    state: row.state as ChallengeEnrollment['state'],
    progress: row.progress,
    completedAt: row.completed_at,
  };
}

export async function listChallengeEnrollments(db: Db, userId: string): Promise<ChallengeEnrollment[]> {
  const rows = await db.getAllAsync<{
    challenge_id: string;
    started_at: string;
    paused_at: string | null;
    state: string;
    progress: number;
    completed_at: string | null;
  }>('SELECT * FROM challenge_enrollments WHERE user_id = ?', userId);
  return rows.map((row) => ({
    challengeId: row.challenge_id as ChallengeId,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    state: row.state as ChallengeEnrollment['state'],
    progress: row.progress,
    completedAt: row.completed_at,
  }));
}

export async function upsertChallengeEnrollment(db: Db, userId: string, enrollment: ChallengeEnrollment): Promise<void> {
  await db.runAsync(
    `INSERT INTO challenge_enrollments (user_id, challenge_id, started_at, paused_at, state, progress, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, challenge_id) DO UPDATE SET
       started_at = excluded.started_at,
       paused_at = excluded.paused_at,
       state = excluded.state,
       progress = excluded.progress,
       completed_at = excluded.completed_at`,
    userId,
    enrollment.challengeId,
    enrollment.startedAt,
    enrollment.pausedAt,
    enrollment.state,
    enrollment.progress,
    enrollment.completedAt,
  );
}

export async function clearGamificationForUser(db: Db, userId: string): Promise<void> {
  for (const table of [
    'achievement_progress',
    'achievement_unlocks',
    'challenge_enrollments',
    'gamification_prefs',
    'streak_state',
    'gamification_events',
  ]) {
    await db.runAsync(`DELETE FROM ${table} WHERE user_id = ?`, userId);
  }
}
