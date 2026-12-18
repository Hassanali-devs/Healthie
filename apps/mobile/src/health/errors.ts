import type { AccessState } from '@flex/contracts';

/** Turn HealthKit / Health Connect exceptions into short UI copy. */
export function humanizeHealthError(error: unknown): { state: AccessState; detail: string } {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Something went wrong reading health data.';
  const lower = raw.toLowerCase();

  if (
    lower.includes('authorization not determined') ||
    lower.includes('code=5') ||
    lower.includes('not determined')
  ) {
    return {
      state: 'notRequested',
      detail: 'Apple Health access hasn’t been granted yet. Tap Connect Apple Health to allow steps and other metrics.',
    };
  }
  if (lower.includes('denied') || lower.includes('not authorized') || lower.includes('authorization denied')) {
    return {
      state: 'revokedOrUnavailable',
      detail: 'Access was denied. Open the Health app → Sharing → Apps → FLEX and turn the types on.',
    };
  }
  if (lower.includes('protected data') || lower.includes('device locked')) {
    return {
      state: 'error',
      detail: 'Health data is locked. Unlock the iPhone and try Sync again.',
    };
  }
  // Never surface raw NSError Domain dumps in the UI.
  if (lower.includes('error domain=') || lower.includes('userinfo=')) {
    return {
      state: 'error',
      detail: 'Couldn’t read from Apple Health. Open Connect / Sync and try again.',
    };
  }
  return { state: 'error', detail: raw.length > 140 ? `${raw.slice(0, 137)}…` : raw };
}
