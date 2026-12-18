import { Platform } from 'react-native';
import { eachLocalDate, endOfLocalDay, startOfLocalDay } from './dates';
import type { AggregateDayResult, DailyAggregate, HealthAdapter, MetricScopeResult, SyncMetric } from './types';

type HcModule = typeof import('react-native-health-connect');

const PERMISSIONS: Record<SyncMetric, { accessType: 'read' | 'write'; recordType: string }[]> = {
  steps: [{ accessType: 'read', recordType: 'Steps' }],
  distance: [{ accessType: 'read', recordType: 'Distance' }],
  active_energy: [{ accessType: 'read', recordType: 'ActiveCaloriesBurned' }],
  workouts: [{ accessType: 'read', recordType: 'ExerciseSession' }],
  sleep: [{ accessType: 'read', recordType: 'SleepSession' }],
  heart_rate: [{ accessType: 'read', recordType: 'HeartRate' }],
  resting_heart_rate: [{ accessType: 'read', recordType: 'RestingHeartRate' }],
  hrv: [{ accessType: 'read', recordType: 'HeartRateVariabilityRmssd' }],
  weight: [
    { accessType: 'read', recordType: 'Weight' },
    { accessType: 'write', recordType: 'Weight' },
  ],
  blood_glucose: [{ accessType: 'read', recordType: 'BloodGlucose' }],
};

function dayKey(at: Date): string {
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
}

async function loadHc(): Promise<HcModule | null> {
  if (Platform.OS !== 'android') return null;
  try {
    return await import('react-native-health-connect');
  } catch {
    return null;
  }
}

export function createHealthConnectAdapter(): HealthAdapter {
  return {
    id: 'health_connect',
    label: 'Health Connect',

    async isAvailable() {
      const hc = await loadHc();
      if (!hc) return false;
      try {
        const status = await hc.getSdkStatus();
        // SdkAvailabilityStatus.SDK_AVAILABLE === 3 typically
        return status === 3 || status === hc.SdkAvailabilityStatus?.SDK_AVAILABLE;
      } catch {
        return false;
      }
    },

    async requestPermissions(metrics) {
      const hc = await loadHc();
      if (!hc) return { ok: false, detail: 'Health Connect native module is not in this build.' };
      try {
        await hc.initialize();
        const permissions = metrics.flatMap((metric) => PERMISSIONS[metric] ?? []);
        await hc.requestPermission(permissions as never);
        return {
          ok: true,
          detail: 'Health Connect permission sheet finished. Read access is verified on the next sync.',
        };
      } catch (error) {
        return {
          ok: false,
          detail: error instanceof Error ? error.message : 'Could not request Health Connect permissions.',
        };
      }
    },

    async aggregateDaily(fromDate, toDate, metrics) {
      const hc = await loadHc();
      const scopes: MetricScopeResult[] = [];
      const aggregates: DailyAggregate[] = [];
      if (!hc) {
        for (const metric of metrics) {
          scopes.push({ metric, state: 'error', detail: 'Health Connect module missing.' });
        }
        return { aggregates, scopes };
      }

      try {
        await hc.initialize();
      } catch (error) {
        for (const metric of metrics) {
          scopes.push({
            metric,
            state: 'error',
            detail: error instanceof Error ? error.message : 'Health Connect failed to initialize.',
          });
        }
        return { aggregates, scopes };
      }

      const days = eachLocalDate(fromDate, toDate);

      for (const metric of metrics) {
        try {
          if (metric === 'steps' || metric === 'active_energy') {
            const recordType = metric === 'steps' ? 'Steps' : 'ActiveCaloriesBurned';
            let sawValue = false;
            for (const day of days) {
              const result = await hc.aggregateRecord({
                recordType: recordType as never,
                timeRangeFilter: {
                  operator: 'between',
                  startTime: startOfLocalDay(day).toISOString(),
                  endTime: endOfLocalDay(day).toISOString(),
                },
              });
              const value =
                metric === 'steps'
                  ? (result as { COUNT_TOTAL?: number }).COUNT_TOTAL
                  : (result as { ACTIVE_CALORIES_TOTAL?: { inKilocalories?: number } }).ACTIVE_CALORIES_TOTAL
                      ?.inKilocalories;
              if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
                sawValue = true;
                aggregates.push({
                  metric,
                  localDate: day,
                  value: metric === 'steps' ? Math.round(value) : Math.round(value * 10) / 10,
                  unit: metric === 'steps' ? 'count' : 'kcal',
                  source: 'Health Connect',
                  quality: 'device_estimate',
                });
              }
            }
            scopes.push({
              metric,
              state: sawValue ? 'available' : 'noData',
              detail: sawValue ? `Read ${metric} from Health Connect.` : 'No samples in this range.',
            });
          } else if (metric === 'weight') {
            const result = await hc.readRecords('Weight', {
              timeRangeFilter: {
                operator: 'between',
                startTime: startOfLocalDay(fromDate).toISOString(),
                endTime: endOfLocalDay(toDate).toISOString(),
              },
              ascendingOrder: false,
              pageSize: 40,
            });
            let sawValue = false;
            for (const record of result.records) {
              const kg = (record as { weight?: { inKilograms?: number }; time?: string }).weight?.inKilograms;
              const time = (record as { time?: string }).time;
              if (typeof kg !== 'number' || !time) continue;
              const at = new Date(time);
              const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
              sawValue = true;
              aggregates.push({
                metric: 'weight',
                localDate: day,
                value: Math.round(kg * 10) / 10,
                unit: 'kg',
                source: 'Health Connect',
                quality: 'measured',
              });
            }
            scopes.push({
              metric,
              state: sawValue ? 'available' : 'noData',
              detail: sawValue ? 'Read weight from Health Connect.' : 'No weight samples in this range.',
            });
          } else if (metric === 'sleep') {
            const result = await hc.readRecords('SleepSession', {
              timeRangeFilter: {
                operator: 'between',
                startTime: startOfLocalDay(fromDate).toISOString(),
                endTime: endOfLocalDay(toDate).toISOString(),
              },
              pageSize: 50,
            });
            const hoursByDay = new Map<string, number>();
            for (const record of result.records) {
              const start = new Date((record as { startTime: string }).startTime);
              const end = new Date((record as { endTime: string }).endTime);
              const hours = Math.max(0, (end.getTime() - start.getTime()) / 3_600_000);
              if (hours <= 0) continue;
              const day = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
              hoursByDay.set(day, (hoursByDay.get(day) ?? 0) + hours);
            }
            for (const [day, hours] of hoursByDay) {
              aggregates.push({
                metric: 'sleep',
                localDate: day,
                value: Math.round(hours * 10) / 10,
                unit: 'h',
                source: 'Health Connect',
                quality: 'device_estimate',
              });
            }
            scopes.push({
              metric,
              state: hoursByDay.size ? 'available' : 'noData',
              detail: hoursByDay.size ? 'Read sleep from Health Connect.' : 'No sleep samples in this range.',
            });
          } else if (metric === 'workouts') {
            const result = await hc.readRecords('ExerciseSession', {
              timeRangeFilter: {
                operator: 'between',
                startTime: startOfLocalDay(fromDate).toISOString(),
                endTime: endOfLocalDay(toDate).toISOString(),
              },
              pageSize: 100,
            });
            const countByDay = new Map<string, number>();
            for (const record of result.records) {
              const start = new Date((record as { startTime: string }).startTime);
              countByDay.set(dayKey(start), (countByDay.get(dayKey(start)) ?? 0) + 1);
            }
            for (const [day, count] of countByDay) {
              aggregates.push({
                metric: 'workouts',
                localDate: day,
                value: count,
                unit: 'count',
                source: 'Health Connect',
                quality: 'measured',
              });
            }
            scopes.push({
              metric,
              state: countByDay.size ? 'available' : 'noData',
              detail: countByDay.size ? 'Read workouts from Health Connect.' : 'No workouts in this range.',
            });
          } else if (metric === 'distance') {
            let sawValue = false;
            for (const day of days) {
              const result = await hc.aggregateRecord({
                recordType: 'Distance' as never,
                timeRangeFilter: {
                  operator: 'between',
                  startTime: startOfLocalDay(day).toISOString(),
                  endTime: endOfLocalDay(day).toISOString(),
                },
              });
              const km = (result as { DISTANCE?: { inKilometers?: number } }).DISTANCE?.inKilometers;
              if (typeof km !== 'number' || !Number.isFinite(km) || km <= 0) continue;
              sawValue = true;
              aggregates.push({
                metric: 'distance',
                localDate: day,
                value: Math.round(km * 100) / 100,
                unit: 'km',
                source: 'Health Connect',
                quality: 'device_estimate',
              });
            }
            scopes.push({
              metric,
              state: sawValue ? 'available' : 'noData',
              detail: sawValue ? 'Read distance from Health Connect.' : 'No distance samples in this range.',
            });
          } else if (metric === 'heart_rate' || metric === 'resting_heart_rate') {
            const recordType = metric === 'heart_rate' ? 'HeartRate' : 'RestingHeartRate';
            let sawValue = false;
            for (const day of days) {
              const result = await hc.aggregateRecord({
                recordType: recordType as never,
                timeRangeFilter: {
                  operator: 'between',
                  startTime: startOfLocalDay(day).toISOString(),
                  endTime: endOfLocalDay(day).toISOString(),
                },
              });
              const bpm = (result as { BPM_AVG?: number }).BPM_AVG;
              if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm <= 0) continue;
              sawValue = true;
              aggregates.push({
                metric,
                localDate: day,
                value: Math.round(bpm),
                unit: 'bpm',
                source: 'Health Connect',
                quality: metric === 'heart_rate' ? 'device_estimate' : 'measured',
              });
            }
            scopes.push({
              metric,
              state: sawValue ? 'available' : 'noData',
              detail: sawValue
                ? `Read ${metric.replace(/_/g, ' ')} from Health Connect.`
                : `No ${metric.replace(/_/g, ' ')} samples in this range.`,
            });
          } else if (metric === 'hrv') {
            const result = await hc.readRecords('HeartRateVariabilityRmssd', {
              timeRangeFilter: {
                operator: 'between',
                startTime: startOfLocalDay(fromDate).toISOString(),
                endTime: endOfLocalDay(toDate).toISOString(),
              },
              ascendingOrder: false,
              pageSize: 120,
            });
            const sumByDay = new Map<string, { total: number; count: number }>();
            for (const record of result.records) {
              const ms = (record as { heartRateVariabilityMillis?: number; time?: string }).heartRateVariabilityMillis;
              const time = (record as { time?: string }).time;
              if (typeof ms !== 'number' || !time) continue;
              const day = dayKey(new Date(time));
              const bucket = sumByDay.get(day) ?? { total: 0, count: 0 };
              bucket.total += ms;
              bucket.count += 1;
              sumByDay.set(day, bucket);
            }
            for (const [day, bucket] of sumByDay) {
              aggregates.push({
                metric: 'hrv',
                localDate: day,
                value: Math.round((bucket.total / bucket.count) * 10) / 10,
                unit: 'ms',
                source: 'Health Connect · RMSSD',
                quality: 'device_estimate',
              });
            }
            scopes.push({
              metric,
              state: sumByDay.size ? 'available' : 'noData',
              detail: sumByDay.size
                ? 'Read HRV (RMSSD) from Health Connect.'
                : 'No HRV samples in this range.',
            });
          } else if (metric === 'blood_glucose') {
            const result = await hc.readRecords('BloodGlucose', {
              timeRangeFilter: {
                operator: 'between',
                startTime: startOfLocalDay(fromDate).toISOString(),
                endTime: endOfLocalDay(toDate).toISOString(),
              },
              ascendingOrder: false,
              pageSize: 120,
            });
            const latestByDay = new Map<string, number>();
            for (const record of result.records) {
              const level = (record as {
                level?: { inMilligramsPerDeciliter?: number; value?: number; unit?: string };
                time?: string;
              }).level;
              const time = (record as { time?: string }).time;
              if (!level || !time) continue;
              const mgDl =
                typeof level.inMilligramsPerDeciliter === 'number'
                  ? level.inMilligramsPerDeciliter
                  : level.unit === 'milligramsPerDeciliter' && typeof level.value === 'number'
                    ? level.value
                    : level.unit === 'millimolesPerLiter' && typeof level.value === 'number'
                      ? level.value * 18.0182
                      : null;
              if (typeof mgDl !== 'number' || !Number.isFinite(mgDl)) continue;
              const day = dayKey(new Date(time));
              if (latestByDay.has(day)) continue;
              latestByDay.set(day, mgDl);
            }
            for (const [day, value] of latestByDay) {
              aggregates.push({
                metric: 'blood_glucose',
                localDate: day,
                value: Math.round(value),
                unit: 'mg/dL',
                source: 'Health Connect',
                quality: 'measured',
              });
            }
            scopes.push({
              metric,
              state: latestByDay.size ? 'available' : 'noData',
              detail: latestByDay.size
                ? 'Read blood glucose from Health Connect.'
                : 'No blood glucose samples in this range.',
            });
          }
        } catch (error) {
          scopes.push({
            metric,
            state: 'error',
            detail: error instanceof Error ? error.message : `Could not read ${metric}.`,
          });
        }
      }

      return { aggregates, scopes };
    },

    async openSettings() {
      const hc = await loadHc();
      if (!hc) return;
      try {
        hc.openHealthConnectSettings();
      } catch {
        // ignore
      }
    },

    async writeOwnedWeight(weightKg, at) {
      const hc = await loadHc();
      if (!hc) return { ok: false, detail: 'Health Connect module missing.' };
      try {
        await hc.initialize();
        await hc.insertRecords([
          {
            recordType: 'Weight',
            time: at.toISOString(),
            weight: { value: weightKg, unit: 'kilograms' },
          } as never,
        ]);
        return { ok: true, detail: 'Weight saved to Health Connect.' };
      } catch (error) {
        return {
          ok: false,
          detail: error instanceof Error ? error.message : 'Could not write weight to Health Connect.',
        };
      }
    },
  };
}
