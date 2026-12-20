import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * "Still running?" and "Looks like you're in a vehicle" notifications. They are scheduled the moment a run
 * pauses, so they still arrive when iOS has suspended the app. They ask; they never end a run.
 */

export const RUN_PROMPT_PREFIX = 'run.';
const CATEGORY = 'flex-run-open';
export const RUN_FINISH_ACTION = 'run.finish';
const KEEP_ACTION = 'run.keep';

/** Minutes after a stop at which FLEX asks again; then it stops asking. */
export const STILL_RUNNING_MINUTES = [5, 15, 30] as const;

export type PauseReason = 'you' | 'auto' | 'vehicle' | 'treadmill';

let categoryReady = false;

async function ensureCategory(): Promise<void> {
  if (categoryReady || Platform.OS === 'web') return;
  categoryReady = true;
  try {
    await Notifications.setNotificationCategoryAsync(CATEGORY, [
      { identifier: RUN_FINISH_ACTION, buttonTitle: 'Finish run', options: { opensAppToForeground: true } },
      { identifier: KEEP_ACTION, buttonTitle: 'Keep going', options: { opensAppToForeground: false } },
    ]);
  } catch {
    categoryReady = false;
  }
}

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

function text(reason: PauseReason, minutes: number | null): { title: string; body: string } {
  if (reason === 'vehicle' && minutes == null) {
    return { title: 'Looks like you’re in a vehicle', body: 'Your run is paused. Finish it, or keep it open if you’re getting out to run.' };
  }
  if (reason === 'treadmill') return { title: 'Still on the treadmill?', body: 'Your steps stopped a few minutes ago. Finish your run if you’re done.' };
  return { title: 'Still running?', body: `Your run has been paused for ${minutes} minutes. Finish it if you’re done.` };
}

/** Cancels any open run prompts, then schedules the ones for this pause. */
export async function armRunPrompts(reason: PauseReason): Promise<void> {
  await cancelRunPrompts();
  if (!(await allowed())) return;
  await ensureCategory();
  const schedule = async (id: string, minutes: number | null, seconds: number) => {
    await Notifications.scheduleNotificationAsync({
      identifier: `${RUN_PROMPT_PREFIX}${id}`,
      content: { ...text(reason, minutes), categoryIdentifier: CATEGORY, data: { runPrompt: reason } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, seconds) },
    });
  };
  try {
    if (reason === 'vehicle') await schedule('vehicle', null, 1);
    if (reason === 'treadmill') {
      await schedule('treadmill', null, 1);
      return;
    }
    for (const minutes of STILL_RUNNING_MINUTES) await schedule(`still.${minutes}`, minutes, minutes * 60);
  } catch {
    // Notifications are a nicety here; the run screen still shows the question.
  }
}

export async function cancelRunPrompts(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
      if (identifier.startsWith(RUN_PROMPT_PREFIX)) await Notifications.cancelScheduledNotificationAsync(identifier);
    }
    for (const shown of await Notifications.getPresentedNotificationsAsync()) {
      if (shown.request.identifier.startsWith(RUN_PROMPT_PREFIX)) await Notifications.dismissNotificationAsync(shown.request.identifier);
    }
  } catch {
    // Nothing to tidy.
  }
}

let handled: string | null = null;

/** Calls back when a run prompt is tapped: `finish` for the Finish button, `open` for the notification itself. */
export function onRunPromptTap(handle: (action: 'finish' | 'open') => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const listen = (response: Notifications.NotificationResponse | null) => {
    const request = response?.notification.request;
    if (!response || !request?.identifier.startsWith(RUN_PROMPT_PREFIX)) return;
    const key = `${request.identifier} ${response.notification.date} ${response.actionIdentifier}`;
    if (key === handled) return;
    handled = key;
    if (response.actionIdentifier === KEEP_ACTION) return;
    handle(response.actionIdentifier === RUN_FINISH_ACTION ? 'finish' : 'open');
  };
  listen(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(listen);
  return () => subscription.remove();
}
