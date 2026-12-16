import type * as SQLite from 'expo-sqlite';
import { listCoachMemories, seedCoachMemoriesFromProfile, upsertCoachMemory, type Profile } from './db';

const REMEMBER_PATTERNS: { re: RegExp; key: (match: RegExpMatchArray) => string; kind: string; value: (match: RegExpMatchArray) => string }[] = [
  {
    re: /\b(?:call me|my name is|i(?:'| a)?m)\s+([A-Z][a-z]{1,24})\b/i,
    key: () => 'preferred_name',
    kind: 'identity',
    value: (match) => match[1],
  },
  {
    re: /\bi (?:prefer|like|want)\s+(.{4,80}?)(?:\.|$)/i,
    key: () => 'preference',
    kind: 'preference',
    value: (match) => match[1].trim(),
  },
  {
    re: /\bi(?:'| a)?m (?:training|working out)\s+(?:for|towards)\s+(.{3,60}?)(?:\.|$)/i,
    key: () => 'training_why',
    kind: 'goal',
    value: (match) => match[1].trim(),
  },
  {
    re: /\bi (?:can'?t|cannot|should avoid)\s+(.{3,60}?)(?:\.|$)/i,
    key: () => 'avoidance',
    kind: 'limits',
    value: (match) => match[1].trim(),
  },
];

/** Keep profile-derived facts fresh, then harvest simple preferences from the latest user line. */
export async function refreshCoachMemory(
  db: SQLite.SQLiteDatabase,
  profile: Profile | null,
  userMessage: string,
): Promise<void> {
  if (profile) await seedCoachMemoriesFromProfile(db, profile);

  for (const pattern of REMEMBER_PATTERNS) {
    const match = userMessage.match(pattern.re);
    if (!match || !profile) continue;
    await upsertCoachMemory(db, profile.userId, {
      kind: pattern.kind,
      key: pattern.key(match),
      value: pattern.value(match),
      source: 'conversation',
    });
  }
}

export async function applyCoachMemoryUpdates(
  db: SQLite.SQLiteDatabase,
  userId: string,
  updates: { key: string; value: string; kind?: string }[] | undefined,
): Promise<void> {
  if (!updates?.length) return;
  for (const update of updates.slice(0, 6)) {
    await upsertCoachMemory(db, userId, {
      kind: update.kind ?? 'note',
      key: update.key,
      value: update.value,
      source: 'llm',
    });
  }
}

export async function memoryLinesForCoach(db: SQLite.SQLiteDatabase, userId: string): Promise<string[]> {
  const rows = await listCoachMemories(db, userId, 24);
  return rows.map((row) => `${row.key.replace(/_/g, ' ')}: ${row.value}`);
}
