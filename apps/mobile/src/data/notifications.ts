import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type * as SQLite from 'expo-sqlite';
import { addDays, trainingToDo } from '@flex/fitness-engine';
import { loadTrainingCalendar } from './calendar';
import { todayISO } from './dates';
import { getDietPlanAdherence, getNotificationPrefs, saveNotificationPrefs } from './db';
import { activeNudges, inQuietHours, type NudgePrefs } from './nudges';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Workout reminders are set this far ahead, so they also reach a member who has not opened the app for a while. */
const REMINDER_DAYS = 28;
const WORKOUT_HOUR = 9;

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  const next = await Notifications.requestPermissionsAsync();
  if (next.granted) return 'granted';
  if (next.canAskAgain === false) return 'denied';
  return 'undetermined';
}

/** Reminders the person asked their coach for have ids that start with this. See `coachReminders.ts`. */
export const COACH_REMINDER_PREFIX = 'coach.';

/**
 * Cancels prior FLEX nudges, then registers the daily meal / health nudges and one for each planned workout or run.
 * The coach's reminders stay. Skips scheduling when permission is missing. Nudges inside quiet hours are not scheduled.
 * Remote APNs/FCM stays off until store push credentials exist.
 */
export async function syncLocalNudges(
  db: SQLite.SQLiteDatabase,
  userId: string,
  prefs: NudgePrefs,
): Promise<{ scheduled: number; permission: string }> {
  if (Platform.OS === 'web') return { scheduled: 0, permission: 'unsupported' };
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    // The coach's reminders and an open run's prompts are not nudges; they stay.
    if (!identifier.startsWith(COACH_REMINDER_PREFIX) && !identifier.startsWith('run.')) await Notifications.cancelScheduledNotificationAsync(identifier);
  }

  const permission = await requestNotificationPermission();
  if (permission !== 'granted') return { scheduled: 0, permission };

  const today = todayISO();
  const [calendar, meals] = await Promise.all([loadTrainingCalendar(db, userId), getDietPlanAdherence(db, userId, today)]);
  const hasPlan = calendar.plans.length > 0;
  let scheduled = 0;
  for (const nudge of activeNudges(prefs)) {
    if (nudge.needsDietGap && !(meals.matchedSlots < meals.plannedSlots)) continue;
    // With a plan, each planned day gets its own reminder below instead of a daily one.
    if (nudge.id === 'flex.workouts.morning' && hasPlan) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: nudge.id,
      content: { title: nudge.title, body: nudge.body, sound: undefined },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: nudge.hour,
        minute: nudge.minute,
      },
    });
    scheduled += 1;
  }

  if (prefs.workouts && hasPlan && !inQuietHours(WORKOUT_HOUR * 60, prefs.quietStart, prefs.quietEnd)) {
    for (let offset = 0; offset < REMINDER_DAYS; offset += 1) {
      const day = addDays(today, offset);
      const title = trainingToDo(calendar, day);
      const date = new Date(`${day}T00:00:00`);
      date.setHours(WORKOUT_HOUR);
      if (!title || date.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `flex.workouts.${day}`,
        content: { title, body: 'It’s on your plan today. Open FLEX when you’re ready.', sound: undefined },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
      scheduled += 1;
    }
  }

  return { scheduled, permission: 'granted' };
}

let running: Promise<unknown> = Promise.resolve();
let waiting: { userId: string; run: ReturnType<typeof reschedule> } | null = null;

/**
 * Reload saved prefs and reschedule. One at a time, so an older plan never schedules over a newer one.
 * A run that has not started yet will read the latest plan anyway, so further calls share it.
 */
export function rescheduleNudgesFromPrefs(db: SQLite.SQLiteDatabase, userId: string): ReturnType<typeof reschedule> {
  if (waiting?.userId === userId) return waiting.run;
  const run = running.then(() => {
    if (waiting?.run === run) waiting = null;
    return reschedule(db, userId);
  });
  waiting = { userId, run };
  running = run.catch(() => undefined);
  return run;
}

async function reschedule(db: SQLite.SQLiteDatabase, userId: string): Promise<{ scheduled: number; permission: string }> {
  const prefs = await getNotificationPrefs(db, userId);
  if (prefs.permission !== 'granted' && Platform.OS !== 'web') {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) return { scheduled: 0, permission: prefs.permission };
  }
  return syncLocalNudges(db, userId, prefs);
}

let arming = false;

/**
 * Reminders start switched on, but the phone still has to allow them. Asks once, on the first visit Home,
 * and records the answer so it never asks again by itself.
 */
export async function armDefaultNudges(db: SQLite.SQLiteDatabase, userId: string): Promise<void> {
  if (Platform.OS === 'web' || arming) return;
  arming = true;
  try {
    const prefs = await getNotificationPrefs(db, userId);
    if (prefs.permission !== 'notRequested' || !(prefs.workouts || prefs.meals || prefs.health)) return;
    const { permission } = await syncLocalNudges(db, userId, prefs);
    // Re-read: the system prompt can stay open while preferences change underneath it.
    await saveNotificationPrefs(db, userId, { ...(await getNotificationPrefs(db, userId)), permission });
  } finally {
    arming = false;
  }
}
