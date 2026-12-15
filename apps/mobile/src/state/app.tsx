import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { getAccount, getCurrentPlan, getProfile, openDatabase, type Account, type Profile, type StoredPlan } from '../data/db';
import { DEFAULT_SENSE_PREFS, loadSensePrefs, sense, setCachedSensePrefs } from '../sense';
import type * as SQLite from 'expo-sqlite';

const SESSION_KEY = 'formiq.user';

async function readSession(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
  return SecureStore.getItemAsync(SESSION_KEY);
}

async function writeSession(userId: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (userId) globalThis.localStorage?.setItem(SESSION_KEY, userId);
    else globalThis.localStorage?.removeItem(SESSION_KEY);
    return;
  }
  if (userId) await SecureStore.setItemAsync(SESSION_KEY, userId);
  else await SecureStore.deleteItemAsync(SESSION_KEY);
}

type AppValue = {
  ready: boolean;
  error: string | null;
  db: SQLite.SQLiteDatabase | null;
  account: Account | null;
  profile: Profile | null;
  plan: StoredPlan | null;
  refresh: () => Promise<void>;
  setSession: (userId: string | null) => Promise<void>;
};

const AppContext = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plan, setPlan] = useState<StoredPlan | null>(null);

  async function load(database: SQLite.SQLiteDatabase, userId: string | null) {
    if (!userId) {
      setAccount(null);
      setProfile(null);
      setPlan(null);
      setCachedSensePrefs({ ...DEFAULT_SENSE_PREFS });
      return;
    }
    const nextAccount = await getAccount(database, userId);
    if (!nextAccount) {
      await writeSession(null);
      setAccount(null);
      setProfile(null);
      setPlan(null);
      setCachedSensePrefs({ ...DEFAULT_SENSE_PREFS });
      return;
    }
    setAccount(nextAccount);
    setProfile(await getProfile(database, userId));
    setPlan(await getCurrentPlan(database, userId));
    await loadSensePrefs(database, userId);
  }

  useEffect(() => {
    let cancelled = false;
    openDatabase()
      .then(async (database) => {
        if (cancelled) return;
        setDb(database);
        const userId = await readSession();
        await load(database, userId);
        void sense.preload();
        setReady(true);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : 'The local database could not be opened.');
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AppValue>(
    () => ({
      ready,
      error,
      db,
      account,
      profile,
      plan,
      refresh: async () => {
        if (db) await load(db, account?.id ?? (await readSession()));
      },
      setSession: async (userId) => {
        await writeSession(userId);
        if (db) await load(db, userId);
      },
    }),
    [ready, error, db, account, profile, plan],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppProvider is missing.');
  return value;
}
