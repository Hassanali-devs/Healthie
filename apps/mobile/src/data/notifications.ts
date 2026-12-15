import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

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
 * Cancels prior FORMIQ local schedules, then registers daily meal / workout / health nudges.
 * Skips scheduling when permission is missing. Quiet hours are honored by shifting meal nudge out of the window.
 */
export async function syncLocalNudges(prefs: NudgePrefs): Promise<{ scheduled: number; permission: string }> {
  if (Platform.OS === 'web') return { scheduled: 0, permission: 'unsupported' };
  await Notifications.cancelAllScheduledNotificationsAsync();

  const permission = await requestNotificationPermission();
  if (permission !== 'granted') return { scheduled: 0, permission };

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
    await daily('formiq.meals.lunch', 'Fuel check', 'Snap or log a meal when you can — nothing counts until you confirm.', 12, 30);
    await daily('formiq.meals.evening', 'Evening plate?', 'A quick log keeps today’s balance honest.', 18, 30);
  }
  if (prefs.workouts) {
    await daily('formiq.workouts.morning', 'Train today?', 'Open FORMIQ when you’re ready — your plan is on this device.', 9, 0);
  }
  if (prefs.health) {
    await daily('formiq.health.midday', 'Health habit', 'After eating, a short walk is a lifestyle nudge — not a medical reading.', 13, 15);
    await daily(
      'formiq.health.meds',
      'Meds rhythm?',
      'Optional check-in for timing habits only — FORMIQ never doses or changes meds.',
      20,
      0,
    );
    await daily('formiq.health.sleep', 'Sleep log', 'Self-report last night’s hours when you can — no wearable inventing.', 8, 0);
  }

  return { scheduled, permission: 'granted' };
}
