import type { AccessState } from '@flex/contracts';
import type { HealthProviderId } from './provider';

/** Metrics we sync from Apple Health / Health Connect. */
export const SYNC_METRICS = [
  'steps',
  'distance',
  'active_energy',
  'workouts',
  'sleep',
  'heart_rate',
  'resting_heart_rate',
  'hrv',
  'weight',
  'blood_glucose',
] as const;
export type SyncMetric = (typeof SYNC_METRICS)[number];

export type DailyAggregate = {
  metric: SyncMetric;
  localDate: string;
  value: number;
  unit: string;
  source: string;
  quality: 'measured' | 'device_estimate' | 'manual';
};

export type MetricScopeResult = {
  metric: SyncMetric;
  state: AccessState;
  detail: string;
};

export type AggregateDayResult = {
  aggregates: DailyAggregate[];
  scopes: MetricScopeResult[];
};

export type HealthAdapter = {
  id: HealthProviderId;
  label: string;
  /** Whether the OS / SDK is present on this device. */
  isAvailable(): Promise<boolean>;
  requestPermissions(metrics: SyncMetric[]): Promise<{ ok: boolean; detail: string }>;
  /** Pull daily totals for inclusive local-date range (YYYY-MM-DD). */
  aggregateDaily(fromDate: string, toDate: string, metrics: SyncMetric[]): Promise<AggregateDayResult>;
  openSettings(): Promise<void>;
  writeOwnedWeight?(weightKg: number, at: Date): Promise<{ ok: boolean; detail: string }>;
};
