import { Platform } from 'react-native';
import type { SenseEvent } from './types';

type HapticsModule = typeof import('expo-haptics');

let mod: HapticsModule | null = null;

async function load(): Promise<HapticsModule | null> {
  if (Platform.OS === 'web') return null;
  if (mod) return mod;
  try {
    mod = await import('expo-haptics');
    return mod;
  } catch {
    return null;
  }
}

export async function fireHaptic(event: SenseEvent): Promise<void> {
  const Haptics = await load();
  if (!Haptics) return;

  try {
    switch (event) {
      case 'tap':
        await Haptics.selectionAsync();
        return;
      case 'select':
        if (Platform.OS === 'android') {
          await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick);
        } else {
          await Haptics.selectionAsync();
        }
        return;
      case 'tick':
      case 'restTick':
        if (Platform.OS === 'android') {
          await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Frequent_Tick);
        } else {
          await Haptics.selectionAsync();
        }
        return;
      case 'commit':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        return;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      case 'warn':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      case 'restGo':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        return;
    }
  } catch {
    // Haptics can fail under Low Power Mode, camera, or unsupported hardware.
  }
}
