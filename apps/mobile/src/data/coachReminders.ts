import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { createId } from './auth';
import type { CoachReminder } from './coachChat';
import { COACH_REMINDER_PREFIX, requestNotificationPermission } from './notifications';

/**
 * Reminders someone asked their coach for. The phone's own schedule is the only copy, so a one-off is gone
 * once it has gone off.
 */
export async function addCoachReminder(userId: string, input: Omit<CoachReminder, 'id'>): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  if (Platform.OS === 'web') return { ok: false, reason: 'Reminders only work in the app on your phone.' };
  const { text, hour, minute, date } = input;
  const at = date ? onDay(date, hour, minute) : null;
  if (at && at.getTime() <= Date.now()) return { ok: false, reason: 'That time has already passed.' };
  if ((await requestNotificationPermission()) !== 'granted') {
    return { ok: false, reason: 'Notifications are off for FLEX. Turn them on in your phone’s settings, then tap this again.' };
  }
  const id = `${COACH_REMINDER_PREFIX}${createId()}`;
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    // They asked to be reminded, so unlike the daily nudges this one makes a sound.
    content: { title: 'Flex Coach', body: text, sound: 'default', data: { userId, text, hour, minute, date } },
    trigger: at
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at }
      : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
  return { ok: true, id };
}

/** What's still to come, soonest time of day first. */
export async function listCoachReminders(userId: string): Promise<CoachReminder[]> {
  if (Platform.OS === 'web') return [];
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled
      .flatMap((item) => {
        const data = item.content.data ?? {};
        if (!item.identifier.startsWith(COACH_REMINDER_PREFIX) || data.userId !== userId || typeof data.text !== 'string') return [];
        return [{ id: item.identifier, text: data.text, hour: Number(data.hour), minute: Number(data.minute), date: typeof data.date === 'string' ? data.date : null }];
      })
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
  } catch {
    return [];
  }
}

export async function cancelCoachReminder(id: string): Promise<void> {
  if (Platform.OS !== 'web') await Notifications.cancelScheduledNotificationAsync(id);
}

export async function cancelCoachReminders(userId: string): Promise<void> {
  for (const reminder of await listCoachReminders(userId)) await cancelCoachReminder(reminder.id);
}

let opened: string | null = null;

/** Tapping one of the coach's reminders opens the chat, also when the tap is what started the app. */
export function onCoachReminderTap(open: () => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const handle = (response: Notifications.NotificationResponse | null) => {
    const request = response?.notification.request;
    if (!response || !request?.identifier.startsWith(COACH_REMINDER_PREFIX)) return;
    const tap = `${request.identifier} ${response.notification.date}`;
    if (tap === opened) return;
    opened = tap;
    open();
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

function onDay(date: string, hour: number, minute: number): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, hour, minute);
}
