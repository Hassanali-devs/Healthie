import type * as SQLite from 'expo-sqlite';
import { achievementCatalog, type AchievementId } from '../brand';
import { todayISO } from './dates';
import { getDietPlanAdherence, getNotificationPrefs } from './db';
import { NUDGES, dueNudges, type Nudge, type NudgeKind } from './nudges';

type Db = SQLite.SQLiteDatabase;

const DAY_MS = 86_400_000;
/** How far back the bell remembers. */
const KEEP_DAYS = 14;

export type InboxItem = {
  id: string;
  title: string;
  body: string;
  at: string;
  localDate: string;
  href: string;
  unread: boolean;
} & ({ kind: NudgeKind; tone: Nudge['tone'] } | { kind: 'badge'; badgeId: AchievementId });

type InboxState = { syncedAt: string; seenAt: string };

async function readState(db: Db, userId: string): Promise<InboxState | null> {
  const row = await db.getFirstAsync<{ synced_at: string; seen_at: string }>(
    'SELECT synced_at, seen_at FROM inbox_state WHERE user_id = ?',
    userId,
  );
  return row ? { syncedAt: row.synced_at, seenAt: row.seen_at } : null;
}

/** A first visit starts this morning, or at signup if that was later today, so nobody is nudged about time before they joined. */
async function firstSync(db: Db, userId: string, now: Date): Promise<Date> {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const user = await db.getFirstAsync<{ created_at: string }>('SELECT created_at FROM users WHERE id = ?', userId);
  const joined = user ? new Date(user.created_at) : midnight;
  return joined > midnight ? joined : midnight;
}

/**
 * Files every nudge that came due since the last sync. The phone shows nudges while the app is closed and
 * tells it nothing, so the inbox replays the same schedule. It fills up even when phone notifications are off.
 * Call before changing reminder preferences, so past nudges follow the settings they were sent under.
 */
export async function syncInbox(db: Db, userId: string, now = new Date()): Promise<void> {
  const state = await readState(db, userId);
  const oldest = new Date(now.getTime() - KEEP_DAYS * DAY_MS);
  const start = state ? new Date(state.syncedAt) : await firstSync(db, userId, now);
  const from = start < oldest ? oldest : start;
  const prefs = await getNotificationPrefs(db, userId);

  for (const { nudge, at } of dueNudges(prefs, from, now)) {
    const localDate = todayISO(at);
    if (nudge.needsDietGap) {
      const adherence = await getDietPlanAdherence(db, userId, localDate);
      if (adherence.matchedSlots >= adherence.plannedSlots) continue;
    }
    await db.runAsync(
      'INSERT OR IGNORE INTO inbox_nudges (user_id, nudge_id, local_date, sent_at) VALUES (?, ?, ?, ?)',
      userId,
      nudge.id,
      localDate,
      at.toISOString(),
    );
  }
  await db.runAsync('DELETE FROM inbox_nudges WHERE user_id = ? AND sent_at < ?', userId, oldest.toISOString());
  await db.runAsync(
    `INSERT INTO inbox_state (user_id, synced_at, seen_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET synced_at = excluded.synced_at`,
    userId,
    now.toISOString(),
    from.toISOString(),
  );
}

/** Nudges and earned badges from the last two weeks, newest first. */
export async function listInbox(db: Db, userId: string, now = new Date()): Promise<InboxItem[]> {
  await syncInbox(db, userId, now);
  const seenAt = (await readState(db, userId))?.seenAt ?? '';
  const oldest = new Date(now.getTime() - KEEP_DAYS * DAY_MS).toISOString();
  const nudges = await db.getAllAsync<{ nudge_id: string; local_date: string; sent_at: string }>(
    'SELECT nudge_id, local_date, sent_at FROM inbox_nudges WHERE user_id = ? AND sent_at >= ?',
    userId,
    oldest,
  );
  const badges = await db.getAllAsync<{ definition_id: string; earned_at: string }>(
    'SELECT definition_id, earned_at FROM achievement_unlocks WHERE user_id = ? AND earned_at >= ?',
    userId,
    oldest,
  );

  const items: InboxItem[] = [];
  for (const row of nudges) {
    const nudge = NUDGES.find((entry) => entry.id === row.nudge_id);
    if (!nudge) continue;
    items.push({
      id: `${row.nudge_id}:${row.local_date}`,
      kind: nudge.kind,
      tone: nudge.tone,
      title: nudge.title,
      body: nudge.body,
      at: row.sent_at,
      localDate: row.local_date,
      href: nudge.href,
      unread: row.sent_at > seenAt,
    });
  }
  for (const row of badges) {
    const badge = achievementCatalog.find((entry) => entry.id === row.definition_id);
    if (!badge) continue;
    items.push({
      id: `badge:${row.definition_id}`,
      kind: 'badge',
      badgeId: row.definition_id as AchievementId,
      title: 'Badge unlocked',
      body: badge.title,
      at: row.earned_at,
      localDate: todayISO(new Date(row.earned_at)),
      href: `/achievements/${row.definition_id}`,
      unread: row.earned_at > seenAt,
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

export async function hasUnreadInbox(db: Db, userId: string): Promise<boolean> {
  return (await listInbox(db, userId)).some((item) => item.unread);
}

export async function markInboxSeen(db: Db, userId: string, now = new Date()): Promise<void> {
  await db.runAsync('UPDATE inbox_state SET seen_at = ? WHERE user_id = ?', now.toISOString(), userId);
}
