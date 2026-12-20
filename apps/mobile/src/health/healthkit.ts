import { Linking, Platform } from 'react-native';
import { eachLocalDate, endOfLocalDay, startOfLocalDay } from './dates';
import { humanizeHealthError } from './errors';
import type { AggregateDayResult, DailyAggregate, HealthAdapter, MetricScopeResult, SyncMetric } from './types';

const HK_TYPES: Record<SyncMetric, string | string[]> = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  distance: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
  active_energy: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  weight: 'HKQuantityTypeIdentifierBodyMass',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
  workouts: 'HKWorkoutTypeIdentifier',
  heart_rate: 'HKQuantityTypeIdentifierHeartRate',
  resting_heart_rate: 'HKQuantityTypeIdentifierRestingHeartRate',
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  blood_glucose: 'HKQuantityTypeIdentifierBloodGlucose',
};

type Kit = typeof import('@kingstinct/react-native-healthkit');

function readTypesFor(metrics: SyncMetric[]): string[] {
  const out: string[] = [];
  for (const metric of metrics) {
    const mapped = HK_TYPES[metric];
    if (Array.isArray(mapped)) out.push(...mapped);
    else out.push(mapped);
  }
  return out;
}

async function loadKit(): Promise<Kit | null> {
  if (Platform.OS !== 'ios') return null;
  try {
    return await import('@kingstinct/react-native-healthkit');
  } catch {
    return null;
  }
}

function sourceLabel(sources: readonly { name?: string }[] | undefined): string {
  const name = sources?.[0]?.name;
  return name ? `Apple Health · ${name}` : 'Apple Health';
}

function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

async function pushCumulativeDays(input: {
  kit: Kit;
  identifier: string;
  unit: string;
  metric: SyncMetric;
  days: string[];
  aggregates: DailyAggregate[];
  scopes: MetricScopeResult[];
  scale?: number;
  detailOk: string;
  detailEmpty: string;
  quality?: DailyAggregate['quality'];
}) {
  const { kit, identifier, unit, metric, days, aggregates, scopes, detailOk, detailEmpty } = input;
  const scale = input.scale ?? 1;
  const quality = input.quality ?? 'device_estimate';
  let sawValue = false;
  for (const day of days) {
    const stats = await kit.queryStatisticsForQuantity(identifier as never, ['cumulativeSum'], {
      filter: { date: { startDate: startOfLocalDay(day), endDate: endOfLocalDay(day) } },
      unit: unit as never,
    });
    const quantity = stats.sumQuantity?.quantity;
    if (typeof quantity !== 'number' || !Number.isFinite(quantity)) continue;
    sawValue = true;
    const scaled = quantity * scale;
    aggregates.push({
      metric,
      localDate: day,
      value: unit === 'count' ? Math.round(scaled) : Math.round(scaled * 10) / 10,
      unit,
      source: sourceLabel(stats.sources),
      quality,
    });
  }
  scopes.push({
    metric,
    state: sawValue ? 'available' : 'noData',
    detail: sawValue ? detailOk : detailEmpty,
  });
}

async function pushDiscreteDays(input: {
  kit: Kit;
  identifier: string;
  unit: string;
  metric: SyncMetric;
  days: string[];
  aggregates: DailyAggregate[];
  scopes: MetricScopeResult[];
  /** Convert raw HK unit → stored unit (e.g. count/s → bpm). */
  transform?: (raw: number) => number;
  storeUnit?: string;
  prefer?: 'average' | 'mostRecent';
  detailOk: string;
  detailEmpty: string;
  quality?: DailyAggregate['quality'];
}) {
  const {
    kit,
    identifier,
    unit,
    metric,
    days,
    aggregates,
    scopes,
    detailOk,
    detailEmpty,
    prefer = 'average',
  } = input;
  const transform = input.transform ?? ((raw: number) => raw);
  const storeUnit = input.storeUnit ?? unit;
  const quality = input.quality ?? 'measured';
  const options = prefer === 'mostRecent' ? (['mostRecent', 'discreteAverage'] as const) : (['discreteAverage', 'mostRecent'] as const);
  let sawValue = false;
  for (const day of days) {
    const stats = await kit.queryStatisticsForQuantity(identifier as never, options as never, {
      filter: { date: { startDate: startOfLocalDay(day), endDate: endOfLocalDay(day) } },
      unit: unit as never,
    });
    const raw =
      prefer === 'mostRecent'
        ? (stats.mostRecentQuantity?.quantity ?? stats.averageQuantity?.quantity)
        : (stats.averageQuantity?.quantity ?? stats.mostRecentQuantity?.quantity);
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    sawValue = true;
    aggregates.push({
      metric,
      localDate: day,
      value: Math.round(transform(raw) * 10) / 10,
      unit: storeUnit,
      source: sourceLabel(stats.sources),
      quality,
    });
  }
  scopes.push({
    metric,
    state: sawValue ? 'available' : 'noData',
    detail: sawValue ? detailOk : detailEmpty,
  });
}

const RUN_WINDOW_TYPES = ['HKQuantityTypeIdentifierDistanceWalkingRunning', 'HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierHeartRate'];
/** What FLEX saves after a run, so it shows in Apple Fitness and counts toward the rings. */
const RUN_SHARE_TYPES = ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier', 'HKQuantityTypeIdentifierDistanceWalkingRunning', 'HKQuantityTypeIdentifierActiveEnergyBurned'];

export type ActivityWindow = { distanceM: number | null; steps: number | null; source: string | null };

/** Asks once for what a run reads and saves; a no-op once the user has answered. */
export async function ensureRunHealthAccess(): Promise<boolean> {
  const kit = await loadKit();
  if (!kit) return false;
  try {
    const request = { toRead: RUN_WINDOW_TYPES as never, toShare: RUN_SHARE_TYPES as never };
    const status = await kit.getRequestStatusForAuthorization(request);
    if (Number(status) === 1) await kit.requestAuthorization(request);
    return true;
  } catch {
    return false;
  }
}

/**
 * Heart rate Apple Health holds for a run's time window: from Apple's Workout app or another Watch app.
 * Watch data reaches the phone late, so a run checks again when its page opens.
 */
export async function readHeartRateWindow(start: Date, end: Date): Promise<{ t: number; bpm: number }[]> {
  const kit = await loadKit();
  if (!kit || end.getTime() <= start.getTime()) return [];
  try {
    const samples = await kit.queryQuantitySamples('HKQuantityTypeIdentifierHeartRate' as never, {
      filter: { date: { startDate: start, endDate: end } },
      unit: 'count/min',
      limit: 0,
      ascending: true,
    } as never);
    return samples
      .map((sample) => ({ t: new Date(sample.startDate).getTime(), bpm: Math.round(sample.quantity) }))
      .filter((sample) => Number.isFinite(sample.t) && sample.bpm >= 30 && sample.bpm <= 240);
  } catch {
    return [];
  }
}

export type RunForHealth = {
  startedAt: Date;
  finishedAt: Date;
  distanceM: number;
  kcal: number;
  indoor: boolean;
  route: { lat: number; lng: number; altitude: number | null; accuracy: number | null; speed: number | null; recordedAt: string }[];
};

/** Saves a finished run to Apple Health as a running workout, with its route when it has one. */
export async function saveRunToHealth(run: RunForHealth): Promise<boolean> {
  const kit = await loadKit();
  if (!kit || run.finishedAt.getTime() <= run.startedAt.getTime()) return false;
  try {
    const workout = await kit.saveWorkoutSample(
      37 as never,
      [],
      run.startedAt,
      run.finishedAt,
      { distance: Math.max(0, run.distanceM), energyBurned: Math.max(0, run.kcal) },
      { HKIndoorWorkout: run.indoor } as never,
    );
    if (!run.indoor && run.route.length > 1) {
      await workout.saveWorkoutRoute(
        run.route.map((point) => ({
          latitude: point.lat,
          longitude: point.lng,
          altitude: point.altitude ?? 0,
          horizontalAccuracy: point.accuracy ?? 10,
          verticalAccuracy: 10,
          speed: point.speed ?? 0,
          course: 0,
          date: new Date(point.recordedAt),
        })),
      );
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Walking + running distance and steps Apple Health holds for a time window — the iPhone's motion
 * chip plus a paired Apple Watch, de-duplicated by Health. Watch samples land in batches, so a live
 * window trails real time by up to a minute or so.
 */
export async function readActivityWindow(start: Date, end: Date): Promise<ActivityWindow> {
  const empty = { distanceM: null, steps: null, source: null };
  const kit = await loadKit();
  if (!kit || end.getTime() <= start.getTime()) return empty;
  const filter = { filter: { date: { startDate: start, endDate: end } } };
  try {
    const [distance, steps] = await Promise.all([
      kit.queryStatisticsForQuantity('HKQuantityTypeIdentifierDistanceWalkingRunning' as never, ['cumulativeSum'], { ...filter, unit: 'm' as never }),
      kit.queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount' as never, ['cumulativeSum'], { ...filter, unit: 'count' as never }),
    ]);
    const meters = distance.sumQuantity?.quantity;
    const count = steps.sumQuantity?.quantity;
    return {
      distanceM: typeof meters === 'number' && Number.isFinite(meters) ? meters : null,
      steps: typeof count === 'number' && Number.isFinite(count) ? Math.round(count) : null,
      source: distance.sources?.map((item) => item.name).filter(Boolean).join(' + ') || null,
    };
  } catch {
    return empty;
  }
}

export function createHealthKitAdapter(): HealthAdapter {
  return {
    id: 'healthkit',
    label: 'Apple Health',

    async isAvailable() {
      const kit = await loadKit();
      if (!kit) return false;
      try {
        if (typeof kit.isHealthDataAvailableAsync === 'function') {
          return await kit.isHealthDataAvailableAsync();
        }
        return kit.isHealthDataAvailable();
      } catch {
        return false;
      }
    },

    async requestPermissions(metrics) {
      const kit = await loadKit();
      if (!kit) {
        return { ok: false, detail: 'HealthKit native module is not in this build.' };
      }
      const available = await this.isAvailable();
      if (!available) {
        return { ok: false, detail: 'HealthKit is not available on this device.' };
      }
      const toRead = readTypesFor(metrics);
      const toWrite = metrics.includes('weight') ? (['HKQuantityTypeIdentifierBodyMass'] as const) : [];
      try {
        await kit.requestAuthorization({
          toRead: toRead as never,
          toShare: toWrite.length ? (toWrite as never) : undefined,
        });
        return {
          ok: true,
          detail: 'Apple Health permission sheet finished. Read access is verified on the next sync.',
        };
      } catch (error) {
        return {
          ok: false,
          detail: error instanceof Error ? error.message : 'Could not request Apple Health permissions.',
        };
      }
    },

    async aggregateDaily(fromDate, toDate, metrics) {
      const kit = await loadKit();
      const scopes: MetricScopeResult[] = [];
      const aggregates: DailyAggregate[] = [];
      if (!kit) {
        for (const metric of metrics) {
          scopes.push({ metric, state: 'error', detail: 'HealthKit module missing.' });
        }
        return { aggregates, scopes };
      }

      // Never query before the system permission sheet has been presented —
      // HealthKit throws Code=5 "Authorization not determined".
      const toRead = readTypesFor(metrics);
      try {
        const requestStatus = await kit.getRequestStatusForAuthorization({ toRead: toRead as never });
        // AuthorizationRequestStatus.shouldRequest === 1
        if (Number(requestStatus) === 1) {
          for (const metric of metrics) {
            scopes.push({
              metric,
              state: 'notRequested',
              detail: 'Tap Connect Apple Health to allow access. We won’t read until you do.',
            });
          }
          return { aggregates, scopes };
        }
      } catch {
        // Fall through and try reads; humanize any Code=5 below.
      }

      const days = eachLocalDate(fromDate, toDate);

      for (const metric of metrics) {
        try {
          if (metric === 'steps') {
            await pushCumulativeDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierStepCount',
              unit: 'count',
              metric,
              days,
              aggregates,
              scopes,
              detailOk: 'Read steps from Apple Health.',
              detailEmpty: 'Authorized or unknown — no step samples in this range.',
            });
          } else if (metric === 'active_energy') {
            await pushCumulativeDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierActiveEnergyBurned',
              unit: 'kcal',
              metric,
              days,
              aggregates,
              scopes,
              detailOk: 'Read active energy from Apple Health.',
              detailEmpty: 'Authorized or unknown — no active energy in this range.',
            });
          } else if (metric === 'distance') {
            await pushCumulativeDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
              unit: 'km',
              metric,
              days,
              aggregates,
              scopes,
              detailOk: 'Read walking + running distance from Apple Health.',
              detailEmpty: 'No distance samples in this range.',
            });
          } else if (metric === 'heart_rate') {
            // HK stores count/s; convert to bpm for display.
            await pushDiscreteDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierHeartRate',
              unit: 'count/min',
              metric,
              days,
              aggregates,
              scopes,
              storeUnit: 'bpm',
              prefer: 'average',
              detailOk: 'Read heart rate from Apple Health.',
              detailEmpty: 'No heart rate samples in this range.',
              quality: 'device_estimate',
            });
          } else if (metric === 'resting_heart_rate') {
            await pushDiscreteDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierRestingHeartRate',
              unit: 'count/min',
              metric,
              days,
              aggregates,
              scopes,
              storeUnit: 'bpm',
              prefer: 'mostRecent',
              detailOk: 'Read resting heart rate from Apple Health.',
              detailEmpty: 'No resting heart rate samples in this range.',
            });
          } else if (metric === 'hrv') {
            await pushDiscreteDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
              unit: 'ms',
              metric,
              days,
              aggregates,
              scopes,
              storeUnit: 'ms',
              prefer: 'average',
              detailOk: 'Read HRV (SDNN) from Apple Health.',
              detailEmpty: 'No HRV samples in this range.',
              quality: 'device_estimate',
            });
          } else if (metric === 'blood_glucose') {
            await pushDiscreteDays({
              kit,
              identifier: 'HKQuantityTypeIdentifierBloodGlucose',
              unit: 'mg/dL',
              metric,
              days,
              aggregates,
              scopes,
              storeUnit: 'mg/dL',
              prefer: 'mostRecent',
              detailOk: 'Read blood glucose from Apple Health.',
              detailEmpty: 'No blood glucose samples in this range.',
            });
          } else if (metric === 'weight') {
            const samples = await kit.queryQuantitySamples('HKQuantityTypeIdentifierBodyMass' as never, {
              limit: 90,
              ascending: false,
              unit: 'kg' as never,
              filter: {
                date: { startDate: startOfLocalDay(fromDate), endDate: endOfLocalDay(toDate) },
              },
            });
            let sawValue = false;
            const latestByDay = new Map<string, number>();
            for (const sample of samples) {
              const day =
                sample.startDate instanceof Date ? localDayKey(sample.startDate) : fromDate;
              const value =
                typeof sample.quantity === 'number'
                  ? sample.quantity
                  : (sample as { quantity?: number }).quantity;
              if (typeof value !== 'number' || !Number.isFinite(value)) continue;
              if (latestByDay.has(day)) continue;
              latestByDay.set(day, value);
            }
            for (const [day, value] of latestByDay) {
              sawValue = true;
              aggregates.push({
                metric: 'weight',
                localDate: day,
                value: Math.round(value * 10) / 10,
                unit: 'kg',
                source: 'Apple Health',
                quality: 'measured',
              });
            }
            scopes.push({
              metric,
              state: sawValue ? 'available' : 'noData',
              detail: sawValue ? 'Read body mass from Apple Health.' : 'No weight samples in this range.',
            });
          } else if (metric === 'sleep') {
            // Prefer asleep stages. Fall back to InBed when a source only writes bed time.
            const ASLEEP = new Set([1, 3, 4, 5]); // unspecified / core / deep / REM
            const IN_BED = 0;
            const AWAKE = 2;
            const samples = await kit.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis' as never, {
              limit: 2000,
              ascending: false,
              filter: {
                date: { startDate: startOfLocalDay(fromDate), endDate: endOfLocalDay(toDate) },
              },
            });
            const asleepByDay = new Map<string, number>();
            const inBedByDay = new Map<string, number>();
            const awakeByDay = new Map<string, number>();
            for (const sample of samples) {
              const stage =
                typeof sample.value === 'number' ? sample.value : Number((sample as { value?: number }).value);
              const start = sample.startDate instanceof Date ? sample.startDate : new Date(sample.startDate);
              const end = sample.endDate instanceof Date ? sample.endDate : new Date(sample.endDate);
              const hours = Math.max(0, (end.getTime() - start.getTime()) / 3_600_000);
              if (hours <= 0 || Number.isNaN(stage)) continue;
              const day = localDayKey(end);
              if (ASLEEP.has(stage)) asleepByDay.set(day, (asleepByDay.get(day) ?? 0) + hours);
              else if (stage === IN_BED) inBedByDay.set(day, (inBedByDay.get(day) ?? 0) + hours);
              else if (stage === AWAKE) awakeByDay.set(day, (awakeByDay.get(day) ?? 0) + hours);
            }
            const hoursByDay = new Map<string, number>();
            const days = new Set([...asleepByDay.keys(), ...inBedByDay.keys()]);
            for (const day of days) {
              const asleep = asleepByDay.get(day) ?? 0;
              if (asleep > 0) {
                hoursByDay.set(day, asleep);
                continue;
              }
              const inBed = inBedByDay.get(day) ?? 0;
              const awake = awakeByDay.get(day) ?? 0;
              const fallback = Math.max(0, inBed - awake);
              if (fallback > 0) hoursByDay.set(day, fallback);
            }
            for (const [day, hours] of hoursByDay) {
              aggregates.push({
                metric: 'sleep',
                localDate: day,
                value: Math.round(hours * 10) / 10,
                unit: 'h',
                source: 'Apple Health',
                quality: 'device_estimate',
              });
            }
            scopes.push({
              metric,
              state: hoursByDay.size ? 'available' : 'noData',
              detail: hoursByDay.size
                ? 'Read sleep analysis from Apple Health.'
                : 'No sleep samples in this range.',
            });
          } else if (metric === 'workouts') {
            const workouts = await kit.queryWorkoutSamples({
              limit: 200,
              ascending: false,
              filter: {
                date: { startDate: startOfLocalDay(fromDate), endDate: endOfLocalDay(toDate) },
              },
            });
            const countByDay = new Map<string, number>();
            const minutesByDay = new Map<string, number>();
            for (const workout of workouts) {
              const start = (workout as { startDate?: Date }).startDate;
              if (!(start instanceof Date)) continue;
              const day = localDayKey(start);
              countByDay.set(day, (countByDay.get(day) ?? 0) + 1);
              const durationQty = (workout as { duration?: { quantity?: number } }).duration?.quantity;
              const end = (workout as { endDate?: Date }).endDate;
              const seconds =
                typeof durationQty === 'number' && Number.isFinite(durationQty)
                  ? durationQty
                  : end instanceof Date
                    ? Math.max(0, (end.getTime() - start.getTime()) / 1000)
                    : 0;
              if (seconds > 0) {
                minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + seconds / 60);
              }
            }
            for (const [day, count] of countByDay) {
              const minutes = Math.round(minutesByDay.get(day) ?? 0);
              aggregates.push({
                metric: 'workouts',
                localDate: day,
                value: count,
                unit: 'count',
                source: minutes > 0 ? `Apple Health · ${minutes} min` : 'Apple Health',
                quality: 'measured',
              });
            }
            scopes.push({
              metric,
              state: countByDay.size ? 'available' : 'noData',
              detail: countByDay.size ? 'Read workouts from Apple Health.' : 'No workouts in this range.',
            });
          }
        } catch (error) {
          const mapped = humanizeHealthError(error);
          scopes.push({
            metric,
            state: mapped.state,
            detail: mapped.detail,
          });
        }
      }

      return { aggregates, scopes };
    },

    async openSettings() {
      try {
        await Linking.openURL('x-apple-health://');
      } catch {
        await Linking.openSettings();
      }
    },

    async writeOwnedWeight(weightKg, at) {
      const kit = await loadKit();
      if (!kit) return { ok: false, detail: 'HealthKit module missing.' };
      try {
        await kit.saveQuantitySample(
          'HKQuantityTypeIdentifierBodyMass' as never,
          'kg' as never,
          weightKg,
          at,
          at,
        );
        return { ok: true, detail: 'Weight saved to Apple Health.' };
      } catch (error) {
        return {
          ok: false,
          detail: error instanceof Error ? error.message : 'Could not write weight to Apple Health.',
        };
      }
    },
  };
}

/**
 * Opens the FLEX Watch app with a running workout, so it can read heart rate live. False when there's no Watch,
 * the app isn't on it, or Health access was refused; the run carries on without it.
 */
export async function startWatchRun(indoor: boolean): Promise<boolean> {
  const kit = await loadKit();
  if (!kit) return false;
  try {
    // HKWorkoutActivityType.running is 37; HKWorkoutSessionLocationType indoor is 2, outdoor 3.
    const config = { activityType: 37, locationType: indoor ? 2 : 3 } as unknown as Parameters<Kit['startWatchApp']>[0];
    return await kit.startWatchApp(config);
  } catch {
    return false;
  }
}
