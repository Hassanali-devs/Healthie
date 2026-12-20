import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type * as SQLite from 'expo-sqlite';
import { addDays, trainingToDo } from '@flex/fitness-engine';
import { loadTrainingCalendar } from './calendar';
import { getDietPlanAdherence, getNotificationPrefs } from './db';
import { todayISO } from './dates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export type NudgePrefs = {
  workouts: boolean;
  meals: boolean;
  health: boolean;
  quietStart: string;
  quietEnd: string;
};

/** Reminders are set this far ahead, so they also reach a member who has not opened the app for a while. */
const REMINDER_DAYS = 28;
const WORKOUT_HOUR = 9;

function parseHourMinute(clock: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** Quiet hours as minutes-from-midnight; supports overnight ranges. */
export function inQuietHours(nowMinutes: number, quietStart: string, quietEnd: string): boolean {
  const start = parseHourMinute(quietStart);
  const end = parseHourMinute(quietEnd);
  if (!start || !end) return false;
  const s = start.hour * 60 + start.minute;
  const e = end.hour * 60 + end.minute;
  if (s === e) return false;
  if (s < e) return nowMinutes >= s && nowMinutes < e;
  return nowMinutes >= s || nowMinutes < e;
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  const next = await Notifications.requestPermissionsAsync();
  if (next.granted) return 'granted';
  if (next.canAskAgain === false) return 'denied';
  return 'undetermined';
}

/**
 * Cancels prior FLEX local schedules, then registers daily meal / health nudges and one for each planned workout or run.
 * Skips scheduling when permission is missing. Quiet hours are honored by shifting meal nudge out of the window.
 * Remote APNs/FCM stays off until store push credentials exist.
 */
export async function syncLocalNudges(
  db: SQLite.SQLiteDatabase,
  userId: string,
  prefs: NudgePrefs,
): Promise<{ scheduled: number; permission: string }> {
  if (Platform.OS === 'web') return { scheduled: 0, permission: 'unsupported' };
  await Notifications.cancelAllScheduledNotificationsAsync();

  const permission = await requestNotificationPermission();
  if (permission !== 'granted') return { scheduled: 0, permission };

  const today = todayISO();
  const [calendar, meals] = await Promise.all([loadTrainingCalendar(db, userId), getDietPlanAdherence(db, userId, today)]);
  let scheduled = 0;

  async function daily(id: string, title: string, body: string, hour: number, minute: number) {
    const stamp = hour * 60 + minute;
    if (inQuietHours(stamp, prefs.quietStart, prefs.quietEnd)) return;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: undefined },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
    scheduled += 1;
  }

  if (prefs.meals) {
    await daily('flex.meals.lunch', 'Fuel check', 'Snap or log a meal when you can — nothing counts until you confirm.', 12, 30);
    await daily('flex.meals.evening', 'Evening plate?', 'A quick log keeps today’s balance honest.', 18, 30);
    if (meals.matchedSlots < meals.plannedSlots) {
      await daily(
        'flex.meals.diet_followup',
        'Diet plan gap',
        'Planned meals still unmatched today — open Diet plan and log or swap.',
        15,
        0,
      );
    }
  }
  if (prefs.workouts) {
    if (calendar.plans.length === 0) {
      await daily('flex.workouts.morning', 'Train today?', 'Open FLEX when you’re ready.', WORKOUT_HOUR, 0);
    }
    const quiet = inQuietHours(WORKOUT_HOUR * 60, prefs.quietStart, prefs.quietEnd);
    for (let offset = 0; offset < REMINDER_DAYS && !quiet; offset += 1) {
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
  if (prefs.health) {
    await daily('flex.health.midday', 'Health habit', 'After eating, a short walk is a lifestyle nudge — not a medical reading.', 13, 15);
    await daily(
      'flex.health.meds',
      'Meds rhythm?',
      'Optional check-in for timing habits only — FLEX never doses or changes meds.',
      20,
      0,
    );
    await daily('flex.health.sleep', 'Sleep log', 'How many hours did you sleep last night?', 8, 0);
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

async function reschedule(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<{ scheduled: number; permission: string }> {
  const prefs = await getNotificationPrefs(db, userId);
  if (prefs.permission !== 'granted' && Platform.OS !== 'web') {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) return { scheduled: 0, permission: prefs.permission };
  }
  return syncLocalNudges(db, userId, prefs);
}
