import type { SQLiteDatabase } from 'expo-sqlite';
import { getFeedbackPrefs, saveFeedbackPrefs } from '../data/db';
import { DEFAULT_SENSE_PREFS, type SensePrefs } from './types';

type Listener = (prefs: SensePrefs) => void;

let cached: SensePrefs = { ...DEFAULT_SENSE_PREFS };
const listeners = new Set<Listener>();

export function getCachedSensePrefs(): SensePrefs {
  return cached;
}

export function subscribeSensePrefs(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  for (const listener of listeners) listener(cached);
}

export function setCachedSensePrefs(prefs: SensePrefs): void {
  cached = { ...prefs };
  emit();
}

export async function loadSensePrefs(db: SQLiteDatabase, userId: string): Promise<SensePrefs> {
  const prefs = await getFeedbackPrefs(db, userId);
  setCachedSensePrefs(prefs);
  return prefs;
}

export async function persistSensePrefs(db: SQLiteDatabase, userId: string, prefs: SensePrefs): Promise<void> {
  await saveFeedbackPrefs(db, userId, prefs);
  setCachedSensePrefs(prefs);
}
