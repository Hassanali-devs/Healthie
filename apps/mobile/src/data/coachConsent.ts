import type * as SQLite from 'expo-sqlite';
import { getHealthPrefs, setHealthPref } from './db';

const COACH_AI_KEY = 'coach_ai_consent';
const VOICE_KEY = 'voice_ai_consent';

/** Whether their messages and notes may leave the phone to be answered. Null until they've been asked. */
export async function coachAiAllowed(db: SQLite.SQLiteDatabase, userId: string): Promise<boolean | null> {
  return (await getHealthPrefs(db, userId))[COACH_AI_KEY] ?? null;
}

/** Saying no to the coach also stops voice notes, since the coach's permission covers them too. */
export async function setCoachAiAllowed(db: SQLite.SQLiteDatabase, userId: string, allowed: boolean): Promise<void> {
  await setHealthPref(db, userId, COACH_AI_KEY, allowed);
  if (!allowed) await setHealthPref(db, userId, VOICE_KEY, false);
}

/** Whether a voice note may go to OpenAI to be written out: asked on its own, or covered by the coach's permission. */
export async function voiceNotesAllowed(db: SQLite.SQLiteDatabase, userId: string): Promise<boolean> {
  const prefs = await getHealthPrefs(db, userId);
  return prefs[COACH_AI_KEY] === true || prefs[VOICE_KEY] === true;
}

export async function setVoiceNotesAllowed(db: SQLite.SQLiteDatabase, userId: string, allowed: boolean): Promise<void> {
  await setHealthPref(db, userId, VOICE_KEY, allowed);
}
