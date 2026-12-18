import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import type { GpsLock, RunPoint } from './types';

/** iOS keeps delivering fixes to this task with the screen locked or the app in the background. */
const RUN_LOCATION_TASK = 'flex-run-location';

let sink: ((points: RunPoint[]) => void) | null = null;
// Start/stop of the native task must not interleave, or a late stop from pause can kill the resume.
let queue: Promise<unknown> = Promise.resolve();

function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

function toPoint(fix: Location.LocationObject): RunPoint {
  return {
    lat: fix.coords.latitude,
    lng: fix.coords.longitude,
    altitude: fix.coords.altitude,
    accuracy: fix.coords.accuracy,
    speed: fix.coords.speed,
    recordedAt: new Date(fix.timestamp).toISOString(),
  };
}

// Task definitions must run at module load, before iOS hands the first background batch to JS.
if (Platform.OS === 'ios') {
  try {
    TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(RUN_LOCATION_TASK, async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      sink?.(data.locations.map(toPoint));
    });
  } catch {
    // Task manager missing from this build; watchRunPoints falls back to the foreground watcher.
  }
}

export async function requestRunLocationPermission(): Promise<GpsLock> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    if (current.status === Location.PermissionStatus.GRANTED) return 'searching';
    const asked = await Location.requestForegroundPermissionsAsync();
    if (asked.status !== Location.PermissionStatus.GRANTED) return 'denied';
    return 'searching';
  } catch {
    return 'denied';
  }
}

export async function readCurrentPoint(): Promise<RunPoint | null> {
  try {
    const fix = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.BestForNavigation,
    });
    return toPoint(fix);
  } catch {
    return null;
  }
}

export function isGpsLocked(point: RunPoint | null): boolean {
  if (!point) return false;
  if (point.accuracy == null) return true;
  return point.accuracy <= 25;
}

async function stopTask() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK)) await Location.stopLocationUpdatesAsync(RUN_LOCATION_TASK);
  } catch {
    // Already stopped.
  }
}

/** Streams fixes for the run. iOS fixes may arrive in batches after the phone wakes. */
export async function watchRunPoints(onPoints: (points: RunPoint[]) => void): Promise<{ remove: () => void }> {
  if (Platform.OS === 'ios') {
    try {
      await serial(async () => {
        await stopTask();
        sink = onPoints;
        await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 2,
          activityType: Location.ActivityType.Fitness,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
        });
      });
      return {
        remove: () => {
          if (sink === onPoints) sink = null;
          void serial(stopTask);
        },
      };
    } catch {
      if (sink === onPoints) sink = null;
    }
  }

  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 1000,
      distanceInterval: 3,
      mayShowUserSettingsDialog: true,
    },
    (fix) => onPoints([toPoint(fix)]),
  );
}
