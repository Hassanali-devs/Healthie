import type { AccessState } from '@flex/contracts';
import { Platform } from 'react-native';
import { createHealthConnectAdapter } from './health_connect';
import { createHealthKitAdapter } from './healthkit';
import type { HealthAdapter } from './types';
import { SYNC_METRICS } from './types';

export type HealthProviderId = 'healthkit' | 'health_connect' | 'samsung_direct';

export type ProviderStatus = {
  provider: HealthProviderId;
  state: AccessState;
  detail: string;
  lastAttemptAt: string | null;
};

export function defaultProvider(): HealthProviderId {
  return Platform.OS === 'ios' ? 'healthkit' : 'health_connect';
}

export function unavailableStatus(provider: HealthProviderId): ProviderStatus {
  if (provider === 'samsung_direct') {
    return {
      provider,
      state: Platform.OS === 'android' ? 'unsupported' : 'unsupported',
      detail:
        'Direct Samsung Health is off. It needs partner approval, the release package name, and the release signing certificate. Use Health Connect instead.',
      lastAttemptAt: null,
    };
  }
  return {
    provider,
    state: 'unsupported',
    detail: 'This health provider is not available on this platform.',
    lastAttemptAt: null,
  };
}

/** Prefer the platform’s native health store; never invent a connected state. */
export function getHealthAdapter(): HealthAdapter | null {
  if (Platform.OS === 'ios') return createHealthKitAdapter();
  if (Platform.OS === 'android') return createHealthConnectAdapter();
  return null;
}

export const HEALTH_METRICS = [
  { id: 'steps', label: 'Steps' },
  { id: 'distance', label: 'Walking and running distance' },
  { id: 'active_energy', label: 'Active energy' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'heart_rate', label: 'Heart rate (daily average)' },
  { id: 'resting_heart_rate', label: 'Resting heart rate' },
  { id: 'hrv', label: 'Heart rate variability (SDNN)' },
  { id: 'weight', label: 'Weight' },
  { id: 'blood_glucose', label: 'Blood glucose' },
  { id: 'nutrition', label: 'Nutrition and water' },
] as const;

export { SYNC_METRICS };
export type { HealthAdapter, SyncMetric } from './types';
