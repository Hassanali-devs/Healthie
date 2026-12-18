import { Pedometer } from 'expo-sensors';

export type MotionAccess = 'granted' | 'denied' | 'unavailable';

/** Motion & Fitness access for the step counter. Never throws. */
export async function requestMotionAccess(): Promise<MotionAccess> {
  try {
    if (!(await Pedometer.isAvailableAsync())) return 'unavailable';
    const current = await Pedometer.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'denied';
    const next = await Pedometer.requestPermissionsAsync();
    return next.granted ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/**
 * Live step count from the phone's motion coprocessor. Steps are cumulative since this
 * subscription started; callers add their own base when re-subscribing after a pause.
 */
export function watchSteps(onSteps: (stepsSinceStart: number) => void): { remove: () => void } | null {
  try {
    return Pedometer.watchStepCount((result) => {
      if (Number.isFinite(result.steps)) onSteps(result.steps);
    });
  } catch {
    return null;
  }
}
