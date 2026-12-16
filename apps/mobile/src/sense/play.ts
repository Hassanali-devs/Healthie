import { playClip } from './audio';
import { fireHaptic } from './haptics';
import { getCachedSensePrefs } from './prefs';
import { allow } from './throttle';
import type { SenseClip, SenseEvent, SensePrefs } from './types';

const TICK_MS = 90;

function clipFor(event: SenseEvent): SenseClip | null {
  switch (event) {
    case 'tick':
    case 'restTick':
      return 'tick';
    case 'select':
      return 'select';
    case 'commit':
      return 'commit';
    case 'success':
      return 'success';
    case 'error':
    case 'warn':
      return 'error';
    case 'restGo':
      return 'rest_go';
    case 'tap':
      return null;
  }
}

function wantsHaptic(event: SenseEvent, prefs: SensePrefs): boolean {
  if (event === 'restTick' || event === 'restGo') return prefs.restHaptics;
  return prefs.haptics;
}

function wantsSound(event: SenseEvent, prefs: SensePrefs): boolean {
  if (event === 'restTick' || event === 'restGo') return prefs.restCues;
  if (event === 'tick' || event === 'select') return prefs.uiSounds;
  if (event === 'tap') return false;
  return prefs.cues;
}

export async function playSense(event: SenseEvent, options?: { preview?: boolean }): Promise<void> {
  if (event === 'tick' || event === 'restTick') {
    if (!allow(event, TICK_MS)) return;
  }

  const prefs = getCachedSensePrefs();
  const preview = options?.preview === true;
  const tasks: Promise<void>[] = [];

  if (preview || wantsHaptic(event, prefs)) tasks.push(fireHaptic(event));

  if (preview || wantsSound(event, prefs)) {
    const clip = clipFor(event);
    if (clip) tasks.push(playClip(clip));
  }

  if (tasks.length) await Promise.all(tasks);
}
