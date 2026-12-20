import type * as SQLite from 'expo-sqlite';
import { deleteCoachMemoryByKey, listCoachMemories, upsertCoachMemory, type CoachMemoryRow } from './db';
import { INTAKE_BRIEF_KEY } from './intakeBrief';

/** Rows the app keeps in step with the profile and the plan by itself. The coach can't change or drop these. */
const OWN_RECORDS = new Set(['profile', 'system']);

/** Something they told the coach, as opposed to what the app already knows about them. */
export function isToldToCoach(memory: Pick<CoachMemoryRow, 'source' | 'key'>): boolean {
  return !OWN_RECORDS.has(memory.source) && memory.key !== INTAKE_BRIEF_KEY;
}

/** Saves what the coach wants to remember, and drops what it was asked to forget. */
export async function applyCoachMemoryUpdates(
  db: SQLite.SQLiteDatabase,
  userId: string,
  updates: { key: string; value: string; kind?: string }[] | undefined,
  forget: string[] = [],
): Promise<void> {
  if (!updates?.length && !forget.length) return;
  const own = new Set((await listCoachMemories(db, userId, 200)).filter((row) => !isToldToCoach(row)).map((row) => row.key));
  for (const key of forget.slice(0, 6)) {
    if (!own.has(key)) await deleteCoachMemoryByKey(db, userId, key);
  }
  for (const { key, value, kind = 'note' } of (updates ?? []).slice(0, 6)) {
    if (!own.has(key)) await upsertCoachMemory(db, userId, { kind, key, value, source: 'llm' });
  }
}

export async function memoryLinesForCoach(db: SQLite.SQLiteDatabase, userId: string): Promise<string[]> {
  const rows = await listCoachMemories(db, userId, 24);
  return rows.map((row) => `${row.key.replace(/_/g, ' ')}: ${row.value}`);
}
