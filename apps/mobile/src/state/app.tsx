import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { cloudRestoreSession, cloudSignOut } from '../data/cloudAuth';
import { getAccount, getCurrentPlan, getProfile, openDatabase, type Account, type Profile, type StoredPlan } from '../data/db';
import { isSupabaseConfigured } from '../data/supabase';
import { DEFAULT_SENSE_PREFS, loadSensePrefs, sense, setCachedSensePrefs } from '../sense';
import { runHealthSyncOnForeground } from '../health/sync';
import { voiceCoach } from '../voice/coach';
import { refreshHomeWidgets } from '../widgets/sync';
import type * as SQLite from 'expo-sqlite';

const SESSION_KEY = 'flex.user';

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
      void voiceCoach.configure(null, null);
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
    const nextProfile = await getProfile(database, userId);
    const nextPlan = await getCurrentPlan(database, userId);
    setAccount(nextAccount);
    setProfile(nextProfile);
    setPlan(nextPlan);
    await loadSensePrefs(database, userId);
    void voiceCoach.configure(database, userId);
    void refreshHomeWidgets(database, userId, nextProfile, nextPlan);
  }

  useEffect(() => {
    let cancelled = false;
    openDatabase()
      .then(async (database) => {
        if (cancelled) return;
        setDb(database);
        let userId = await readSession();
        if (isSupabaseConfigured()) {
          try {
            const cloudId = await cloudRestoreSession(database);
            if (cloudId) {
              userId = cloudId;
              await writeSession(cloudId);
            }
          } catch (cause: unknown) {
            if (!cancelled) {
              setError(cause instanceof Error ? cause.message : 'Cloud session restore failed.');
            }
          }
        }
        await load(database, userId);
        void sense.preload();
        if (userId) {
          try {
            const { getDietPlanAdherence, getNotificationPrefs } = await import('../data/db');
            const { rescheduleNudgesFromPrefs } = await import('../data/notifications');
            const { todayISO } = await import('../data/dates');
            const prefs = await getNotificationPrefs(database, userId);
            if (prefs.permission === 'granted' || prefs.workouts || prefs.meals || prefs.health) {
              const adherence = await getDietPlanAdherence(database, userId, todayISO());
              const dietFollowUp =
                adherence.plannedSlots > 0 && adherence.matchedSlots < adherence.plannedSlots;
              void rescheduleNudgesFromPrefs(database, userId, { dietFollowUp });
            }
          } catch {
            // Local nudges are best-effort.
          }
        }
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

  useEffect(() => {
    if (!ready || !db || !account) return;
    void refreshHomeWidgets(db, account.id, profile, plan);
  }, [ready, db, account, profile, plan]);

  useEffect(() => {
    if (!db || !account) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refreshHomeWidgets(db, account.id, profile, plan);
      // Keep Apple Health / Health Connect rolling window fresh when returning to the app.
      void runHealthSyncOnForeground(db, account.id);
    });
    return () => sub.remove();
  }, [db, account, profile, plan]);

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
        if (!userId && isSupabaseConfigured()) await cloudSignOut();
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
