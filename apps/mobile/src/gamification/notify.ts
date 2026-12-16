import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { UnlockResult } from './types';

/** Fire a local notification for newly unlocked badges when permission already exists. */
export async function notifyUnlocks(unlocks: UnlockResult[]): Promise<void> {
  if (Platform.OS === 'web' || unlocks.length === 0) return;
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;
    const first = unlocks[0]!;
    const more = unlocks.length > 1 ? ` +${unlocks.length - 1} more` : '';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Badge unlocked',
        body: `${first.title}${more}`,
        data: { type: 'achievement', ids: unlocks.map((row) => row.id) },
      },
      trigger: null,
    });
  } catch {
    // Notifications are best-effort.
  }
}
