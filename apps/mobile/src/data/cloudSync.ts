import type * as SQLite from 'expo-sqlite';
import type { WeeklyDietPlan, WeeklyPlan } from '@flex/fitness-engine';
import {
  emptyProfile,
  getCurrentDietPlan,
  getCurrentPlan,
  getProfile,
  hydrateUnits,
  saveProfile,
  type Profile,
  type StoredDietPlan,
  type StoredPlan,
} from './db';
import { getSupabase, isSupabaseConfigured } from './supabase';

type RemoteProfile = {
  user_id: string;
  display_name: string | null;
  goal: string | null;
  unit_system: string | null;
  onboarding_complete: boolean | null;
  updated_at: string | null;
  profile_json: Profile | Record<string, unknown> | null;
};

type RemotePlan = {
  id: string;
  user_id: string;
  version: number;
  status: string;
  rationale: string;
  schedule_json: WeeklyPlan | Record<string, unknown>;
  accepted_at: string | null;
  created_at: string | null;
};

function asProfile(userId: string, row: RemoteProfile | null): Profile | null {
  if (!row) return null;
  const payload = row.profile_json;
  if (payload && typeof payload === 'object' && 'userId' in payload) {
    const profile = { ...emptyProfile(userId), ...(payload as Profile), userId };
    return { ...profile, ...hydrateUnits(profile) };
  }
  const unitSystem = row.unit_system === 'imperial' ? 'imperial' : 'metric';
  return {
    ...emptyProfile(userId),
    displayName: row.display_name ?? '',
    goal: (row.goal as Profile['goal']) ?? null,
    ...hydrateUnits({ unitSystem }),
    onboardingComplete: Boolean(row.onboarding_complete),
  };
}

/** Pull cloud profile + active plan into SQLite (last-write-wins on cloud updated_at). */
export async function pullCloudState(db: SQLite.SQLiteDatabase, userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('user_id, display_name, goal, unit_system, onboarding_complete, updated_at, profile_json')
    .eq('user_id', userId)
    .maybeSingle();

  const remoteProfile = asProfile(userId, (profileRow as RemoteProfile | null) ?? null);
  if (remoteProfile) {
    await saveProfile(db, remoteProfile, { skipCloud: true });
  }

  const { data: planRow } = await supabase
    .from('plans')
    .select('id, user_id, version, status, rationale, schedule_json, accepted_at, created_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (planRow) {
    await upsertLocalPlan(db, planRow as RemotePlan);
  }

  const { data: dietRow } = await supabase
    .from('diet_plans')
    .select('id, user_id, version, status, rationale, week_key, schedule_json, targets_snapshot_json, accepted_at, created_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (dietRow) {
    await upsertLocalDietPlan(db, dietRow as RemoteDietPlan);
  }

  await pullGamification(db, userId);
}

export async function pushProfile(profile: Profile): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  const { error } = await supabase.from('profiles').upsert(
    {
      user_id: profile.userId,
      display_name: profile.displayName,
      goal: profile.goal,
      unit_system: hydrateUnits(profile).unitSystem,
      onboarding_complete: profile.onboardingComplete,
      updated_at: new Date().toISOString(),
      profile_json: profile,
    },
    { onConflict: 'user_id' },
  );
  if (error) console.warn('[flex] profile sync failed', error.message);
}

export async function pushPlan(userId: string, plan: StoredPlan): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  // Mark previous remote actives as replaced, then upsert the active plan.
  await supabase.from('plans').update({ status: 'replaced' }).eq('user_id', userId).eq('status', 'active').neq('id', plan.id);

  const { error } = await supabase.from('plans').upsert(
    {
      id: plan.id,
      user_id: userId,
      version: plan.version,
      status: plan.status,
      rationale: plan.rationale,
      schedule_json: plan.plan,
      accepted_at: plan.acceptedAt,
      created_at: plan.acceptedAt ?? new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) console.warn('[flex] plan sync failed', error.message);
}

type RemoteDietPlan = {
  id: string;
  user_id: string;
  version: number;
  status: string;
  rationale: string;
  week_key: string;
  schedule_json: WeeklyDietPlan | Record<string, unknown>;
  targets_snapshot_json?: unknown;
  accepted_at: string | null;
  created_at: string | null;
};

export async function pushDietPlan(userId: string, plan: StoredDietPlan): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  await supabase
    .from('diet_plans')
    .update({ status: 'replaced' })
    .eq('user_id', userId)
    .eq('status', 'active')
    .neq('id', plan.id);

  const { error } = await supabase.from('diet_plans').upsert(
    {
      id: plan.id,
      user_id: userId,
      version: plan.version,
      status: plan.status,
      rationale: plan.rationale,
      week_key: plan.weekKey,
      schedule_json: plan.plan,
      targets_snapshot_json: plan.plan.targetsSnapshot,
      accepted_at: plan.acceptedAt,
      created_at: plan.acceptedAt ?? new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) console.warn('[flex] diet plan sync failed', error.message);
}

/** After local writes, push if cloud is configured. */
export async function syncAfterLocalWrite(db: SQLite.SQLiteDatabase, userId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const profile = await getProfile(db, userId);
  if (profile) await pushProfile(profile);
  const plan = await getCurrentPlan(db, userId);
  if (plan) await pushPlan(userId, plan);
  const diet = await getCurrentDietPlan(db, userId);
  if (diet) await pushDietPlan(userId, diet);
  await pushGamification(db, userId);
}

/** Push local gamification unlocks / progress / streak / challenges. No-ops if tables missing. */
export async function pushGamification(db: SQLite.SQLiteDatabase, userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  const unlocks = await db.getAllAsync<{
    definition_id: string;
    earned_at: string;
    rule_version: number;
    qualifying_event_ids: string;
    celebrated: number;
  }>('SELECT definition_id, earned_at, rule_version, qualifying_event_ids, celebrated FROM achievement_unlocks WHERE user_id = ?', userId);

  if (unlocks.length) {
    const { error } = await supabase.from('achievement_unlocks').upsert(
      unlocks.map((row) => ({
        user_id: userId,
        definition_id: row.definition_id,
        earned_at: row.earned_at,
        rule_version: row.rule_version,
        qualifying_event_ids: JSON.parse(row.qualifying_event_ids || '[]'),
        celebrated: row.celebrated === 1,
      })),
      { onConflict: 'user_id,definition_id' },
    );
    if (error) console.warn('[flex] achievement unlock sync failed', error.message);
  }

  const progress = await db.getAllAsync<{
    definition_id: string;
    current: number;
    target: number;
    evaluated_at: string;
  }>('SELECT definition_id, current, target, evaluated_at FROM achievement_progress WHERE user_id = ?', userId);

  if (progress.length) {
    const { error } = await supabase.from('achievement_progress').upsert(
      progress.map((row) => ({
        user_id: userId,
        definition_id: row.definition_id,
        current: row.current,
        target: row.target,
        evaluated_at: row.evaluated_at,
      })),
      { onConflict: 'user_id,definition_id' },
    );
    if (error) console.warn('[flex] achievement progress sync failed', error.message);
  }

  const streak = await db.getFirstAsync<{
    current_streak: number;
    longest_streak: number;
    last_qualifying_date: string | null;
    paused: number;
    xp: number;
    updated_at: string;
  }>('SELECT current_streak, longest_streak, last_qualifying_date, paused, xp, updated_at FROM streak_state WHERE user_id = ?', userId);

  if (streak) {
    const { error } = await supabase.from('streak_state').upsert(
      {
        user_id: userId,
        current_streak: streak.current_streak,
        longest_streak: streak.longest_streak,
        last_qualifying_date: streak.last_qualifying_date,
        paused: streak.paused === 1,
        xp: streak.xp,
        updated_at: streak.updated_at,
      },
      { onConflict: 'user_id' },
    );
    if (error) console.warn('[flex] streak sync failed', error.message);
  }

  const challenges = await db.getAllAsync<{
    challenge_id: string;
    started_at: string;
    paused_at: string | null;
    state: string;
    progress: number;
    completed_at: string | null;
  }>('SELECT challenge_id, started_at, paused_at, state, progress, completed_at FROM challenge_enrollments WHERE user_id = ?', userId);

  if (challenges.length) {
    const { error } = await supabase.from('challenge_enrollments').upsert(
      challenges.map((row) => ({
        user_id: userId,
        challenge_id: row.challenge_id,
        started_at: row.started_at,
        paused_at: row.paused_at,
        state: row.state,
        progress: row.progress,
        completed_at: row.completed_at,
      })),
      { onConflict: 'user_id,challenge_id' },
    );
    if (error) console.warn('[flex] challenge sync failed', error.message);
  }
}

/** Merge remote unlocks into local (local earned_at wins if earlier; never deletes local unlocks). */
export async function pullGamification(db: SQLite.SQLiteDatabase, userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return;

  const { data: unlocks, error } = await supabase
    .from('achievement_unlocks')
    .select('definition_id, earned_at, rule_version, qualifying_event_ids, celebrated')
    .eq('user_id', userId);
  if (error) {
    console.warn('[flex] achievement unlock pull failed', error.message);
    return;
  }

  for (const row of unlocks ?? []) {
    await db.runAsync(
      `INSERT INTO achievement_unlocks (user_id, definition_id, earned_at, rule_version, qualifying_event_ids, celebrated)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, definition_id) DO UPDATE SET
         earned_at = CASE
           WHEN excluded.earned_at < achievement_unlocks.earned_at THEN excluded.earned_at
           ELSE achievement_unlocks.earned_at
         END,
         celebrated = CASE
           WHEN excluded.celebrated > achievement_unlocks.celebrated THEN excluded.celebrated
           ELSE achievement_unlocks.celebrated
         END`,
      userId,
      row.definition_id,
      row.earned_at,
      row.rule_version ?? 1,
      JSON.stringify(row.qualifying_event_ids ?? []),
      row.celebrated ? 1 : 0,
    );
  }
}

async function upsertLocalPlan(db: SQLite.SQLiteDatabase, remote: RemotePlan): Promise<void> {
  const schedule =
    remote.schedule_json && typeof remote.schedule_json === 'object'
      ? (remote.schedule_json as WeeklyPlan)
      : { version: 1, days: [], rationale: '' };

  await db.runAsync(`UPDATE plans SET status = 'replaced' WHERE user_id = ? AND status = 'active' AND id != ?`, remote.user_id, remote.id);
  await db.runAsync(
    `INSERT INTO plans (id, user_id, version, status, rationale, schedule_json, created_at, accepted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       version = excluded.version,
       status = excluded.status,
       rationale = excluded.rationale,
       schedule_json = excluded.schedule_json,
       accepted_at = excluded.accepted_at`,
    remote.id,
    remote.user_id,
    remote.version,
    remote.status,
    remote.rationale,
    JSON.stringify(schedule),
    remote.created_at ?? new Date().toISOString(),
    remote.accepted_at,
  );
}

async function upsertLocalDietPlan(db: SQLite.SQLiteDatabase, remote: RemoteDietPlan): Promise<void> {
  const fallback: WeeklyDietPlan = {
    version: 1,
    weekKey: remote.week_key,
    days: [],
    targetsSnapshot: { kcal: null, proteinG: null, hideCalories: false },
    constraints: { allergens: [] },
    rationale: remote.rationale,
  };
  const schedule =
    remote.schedule_json && typeof remote.schedule_json === 'object'
      ? (remote.schedule_json as WeeklyDietPlan)
      : fallback;

  await db.runAsync(
    `UPDATE diet_plans SET status = 'replaced' WHERE user_id = ? AND status = 'active' AND id != ?`,
    remote.user_id,
    remote.id,
  );
  await db.runAsync(
    `INSERT INTO diet_plans (id, user_id, version, status, rationale, week_key, schedule_json, targets_snapshot_json, created_at, accepted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       version = excluded.version,
       status = excluded.status,
       rationale = excluded.rationale,
       week_key = excluded.week_key,
       schedule_json = excluded.schedule_json,
       targets_snapshot_json = excluded.targets_snapshot_json,
       accepted_at = excluded.accepted_at`,
    remote.id,
    remote.user_id,
    remote.version,
    remote.status,
    remote.rationale,
    remote.week_key,
    JSON.stringify(schedule),
    JSON.stringify(schedule.targetsSnapshot ?? remote.targets_snapshot_json ?? null),
    remote.created_at ?? new Date().toISOString(),
    remote.accepted_at,
  );
}
