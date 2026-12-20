import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { cloudRestoreSession, cloudSignOut } from '../data/cloudAuth';
import { coachAfterSession, syncCoachNotes } from '../data/coachNotes';
import { coachKeepWatch, type WatchTrigger } from '../data/coachWatch';
import { getAccount, getCurrentPlan, getProfile, openDatabase, refreshNudges, type Account, type Profile, type StoredPlan } from '../data/db';
import { isSupabaseConfigured } from '../data/supabase';
import { DEFAULT_SENSE_PREFS, loadSensePrefs, sense, setCachedSensePrefs } from '../sense';
import { runHealthSyncOnForeground } from '../health/sync';
import { voiceCoach } from '../voice/coach';
import { refreshHomeWidgets } from '../widgets/sync';
import { refreshTraining, useTraining } from './training';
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

/** The coach looks, and when it changed something the plan on screen follows. */
function watch(database: SQLite.SQLiteDatabase, userId: string, trigger: WatchTrigger, setPlan: (plan: StoredPlan | null) => void) {
  void (async () => {
    // Right after a session the coach says how it went, before anything else.
    if (trigger === 'run' || trigger === 'workout') await coachAfterSession(database, userId, trigger).catch(() => false);
    const made = await coachKeepWatch(database, userId, trigger);
    if (made.length) {
      await refreshTraining(database, userId);
      setPlan(await getCurrentPlan(database, userId));
    }
    // Files the messages that came due and plans the next ones around the plan as it now stands.
    await syncCoachNotes(database, userId);
  })();
}

type AppValue = {
  ready: boolean;
  error: string | null;
  db: SQLite.SQLiteDatabase | null;
  account: Account | null;
  profile: Profile | null;
  plan: StoredPlan | null;
  refresh: () => Promise<void>;
  /** Lets Flex Coach look at what just happened and adjust the plans. Screens call it after a weigh-in, check-in or session. */
  coachWatch: (trigger: WatchTrigger) => void;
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


  async function load(database: SQLite.SQLiteDatabase, userId: string | null, trigger: WatchTrigger = 'open') {
    if (!userId) {
      setAccount(null);
      setProfile(null);
      setPlan(null);
      useTraining.setState({ calendar: null });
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
      useTraining.setState({ calendar: null });
      setCachedSensePrefs({ ...DEFAULT_SENSE_PREFS });
      return;
    }
    const nextProfile = await getProfile(database, userId);
    const nextPlan = await getCurrentPlan(database, userId);
    await refreshTraining(database, userId);
    setAccount(nextAccount);
    setProfile(nextProfile);
    setPlan(nextPlan);
    await loadSensePrefs(database, userId);
    void voiceCoach.configure(database, userId);
    void refreshHomeWidgets(database, userId, nextProfile);
    void refreshNudges(database, userId);
    watch(database, userId, trigger, setPlan);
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
    void refreshHomeWidgets(db, account.id, profile);
  }, [ready, db, account, profile, plan]);

  useEffect(() => {
    if (!db || !account) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // The day may have changed while the app was in the background.
      void refreshTraining(db, account.id);
      void refreshHomeWidgets(db, account.id, profile);
      void refreshNudges(db, account.id);
      // Keep Apple Health / Health Connect rolling window fresh when returning to the app.
      void runHealthSyncOnForeground(db, account.id);
      watch(db, account.id, 'open', setPlan);
    });
    return () => sub.remove();
  }, [db, account, profile]);

  const value = useMemo<AppValue>(
    () => ({
      ready,
      error,
      db,
      account,
      profile,
      plan,
      refresh: async () => {
        if (db) await load(db, account?.id ?? (await readSession()), 'profile');
      },
      coachWatch: (trigger) => {
        if (db && account) watch(db, account.id, trigger, setPlan);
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
