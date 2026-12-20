import { announceUnlocked } from './signal';
import type * as SQLite from 'expo-sqlite';
import type { AchievementId } from '../brand';
import { achievementCatalog } from '../brand';
import { catalogById, computeAllMetrics, computeStreakAndXp } from './metrics';
import {
  getGamificationPrefs,
  insertUnlock,
  listProgress,
  listUncelebratedUnlocks,
  upsertProgress,
  writeStreakState,
} from './store';
import type { AchievementView, UnlockResult } from './types';
import { syncChallengeProgress } from './challenges';

type Db = SQLite.SQLiteDatabase;

export type RefreshResult = {
  newlyUnlocked: UnlockResult[];
  uncelebrated: UnlockResult[];
};

/**
 * Recomputes all achievement progress from durable source data, writes unlocks once,
 * updates streak/XP, and syncs active challenge progress.
 */
export async function refreshGamification(db: Db, userId: string): Promise<RefreshResult> {
  await syncChallengeProgress(db, userId);

  const streak = await computeStreakAndXp(db, userId);
  await writeStreakState(db, userId, {
    current: streak.current,
    longest: streak.longest,
    lastQualifyingDate: streak.lastQualifyingDate,
    xp: streak.xp,
    paused: streak.paused,
  });

  let metrics = await computeAllMetrics(db, userId);
  const catalog = catalogById();

  // Persist weekly-plan completion when the locked-in heuristic first trips.
  if ((metrics['locked-in'] ?? 0) >= 1) {
    const { recordGamificationEvent } = await import('./store');
    const { todayISO } = await import('../data/dates');
    const { currentWeek } = await import('../data/dates');
    const week = currentWeek();
    await recordGamificationEvent(db, userId, {
      kind: 'week_plan_completed',
      localDate: todayISO(),
      sourceId: `weekplan:${week.from}_${week.to}`,
      payload: { weekKey: `${week.from}_${week.to}` },
    });
    metrics = await computeAllMetrics(db, userId);
  }

  const newlyUnlocked: UnlockResult[] = [];

  for (const entry of achievementCatalog as { id: string; target: number; title: string }[]) {
    const id = entry.id as AchievementId;
    const current = metrics[id] ?? 0;
    const target = entry.target;
    await upsertProgress(db, userId, id, current, target);
    if (current >= target) {
      const unlock = await insertUnlock(db, userId, id);
      if (unlock) newlyUnlocked.push({ ...unlock, title: entry.title });
    }
  }

  // Attach titles for any already-pending celebrations
  const pending = await listUncelebratedUnlocks(db, userId);
  const uncelebrated: UnlockResult[] = pending.map((row) => ({
    id: row.definitionId,
    earnedAt: row.earnedAt,
    title: catalog.get(row.definitionId)?.title ?? row.definitionId,
  }));

  // Ensure newly unlocked are included
  for (const unlock of newlyUnlocked) {
    if (!uncelebrated.some((row) => row.id === unlock.id)) uncelebrated.push(unlock);
  }

  if (newlyUnlocked.length > 0) {
    const { notifyUnlocks } = await import('./notify');
    void notifyUnlocks(newlyUnlocked);
    announceUnlocked();
    try {
      const { pushGamification } = await import('../data/cloudSync');
      void pushGamification(db, userId);
    } catch {
      // Cloud optional.
    }
  }

  return { newlyUnlocked, uncelebrated };
}

export async function listAchievementViews(db: Db, userId: string, opts?: { refresh?: boolean }): Promise<AchievementView[]> {
  if (opts?.refresh !== false) await refreshGamification(db, userId);
  const rows = await listProgress(db, userId);
  const byId = new Map(rows.map((row) => [row.definitionId, row]));
  const catalog = catalogById();

  return [...catalog.values()]
    .sort((a, b) => a.number - b.number)
    .map((entry) => {
      const row = byId.get(entry.id);
      const current = row?.current ?? 0;
      const target = entry.target;
      const unlocked = row?.unlocked ?? false;
      return {
        id: entry.id as AchievementId,
        number: entry.number,
        title: entry.title,
        category: entry.category,
        unlockRule: entry.unlockRule,
        unit: entry.unit,
        target,
        current: Math.min(current, target),
        unlocked,
        earnedAt: row?.earnedAt ?? null,
        progressLabel: unlocked ? 'Unlocked' : `${Math.min(current, target)} / ${target} ${entry.unit}`,
        optional: !!entry.optional,
      };
    });
}

export async function getAchievementView(db: Db, userId: string, id: AchievementId): Promise<AchievementView | null> {
  const all = await listAchievementViews(db, userId);
  return all.find((row) => row.id === id) ?? null;
}

export async function nextAttainable(db: Db, userId: string): Promise<AchievementView | null> {
  const all = await listAchievementViews(db, userId);
  const locked = all.filter((row) => !row.unlocked);
  if (locked.length === 0) return null;
  locked.sort((a, b) => {
    const aRatio = a.current / Math.max(a.target, 1);
    const bRatio = b.current / Math.max(b.target, 1);
    if (bRatio !== aRatio) return bRatio - aRatio;
    return a.target - b.target;
  });
  return locked[0] ?? null;
}

export async function consumeCelebrations(db: Db, userId: string): Promise<UnlockResult[]> {
  const prefs = await getGamificationPrefs(db, userId);
  if (!prefs.celebrations) {
    const pending = await listUncelebratedUnlocks(db, userId);
    const { markUnlocksCelebrated } = await import('./store');
    await markUnlocksCelebrated(
      db,
      userId,
      pending.map((row) => row.definitionId),
    );
    return [];
  }
  const pending = await listUncelebratedUnlocks(db, userId);
  if (pending.length === 0) return [];
  const catalog = catalogById();
  const { markUnlocksCelebrated } = await import('./store');
  await markUnlocksCelebrated(
    db,
    userId,
    pending.map((row) => row.definitionId),
  );
  return pending.map((row) => ({
    id: row.definitionId,
    earnedAt: row.earnedAt,
    title: catalog.get(row.definitionId)?.title ?? row.definitionId,
  }));
}
