import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { preloadAudio } from './audio';
import { playSense } from './play';
import { getCachedSensePrefs, loadSensePrefs, persistSensePrefs, setCachedSensePrefs, subscribeSensePrefs } from './prefs';
import { DEFAULT_SENSE_PREFS, type SenseEvent, type SensePrefs } from './types';

export type { SenseEvent, SensePrefs };
export { DEFAULT_SENSE_PREFS, loadSensePrefs, persistSensePrefs, setCachedSensePrefs };
export { useRestGoCue, useRestSense } from './rest';

async function preload(): Promise<void> {
  if (Platform.OS === 'web') return;
  await preloadAudio();
}

export const sense = {
  play: playSense,
  preload,
  prefs: getCachedSensePrefs,
};

/** Live Sense preferences for settings screens. */
export function useSensePrefs(): SensePrefs {
  const [prefs, setPrefs] = useState(getCachedSensePrefs);
  useEffect(() => subscribeSensePrefs(setPrefs), []);
  return prefs;
}
