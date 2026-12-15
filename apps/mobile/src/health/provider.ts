import type { AccessState } from '@formiq/contracts';
import { Platform } from 'react-native';

export type HealthProviderId = 'healthkit' | 'health_connect' | 'samsung_direct';

const DETAIL =
  'Native HealthKit and Health Connect modules are not in this build. No permission was requested and no sample was created. Manual logging still works.';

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
  const supported = provider === 'samsung_direct' ? Platform.OS === 'android' : Platform.OS === 'ios' || Platform.OS === 'android';
  return {
    provider,
    state: supported ? 'error' : 'unsupported',
    detail: provider === 'samsung_direct'
      ? 'Direct Samsung Health is off. It needs partner approval, the release package name, and the release signing certificate. Use Health Connect when that module is added. No data was read.'
      : DETAIL,
    lastAttemptAt: null,
  };
}

export const HEALTH_METRICS = [
  { id: 'steps', label: 'Steps' },
  { id: 'distance', label: 'Walking and running distance' },
  { id: 'active_energy', label: 'Active energy' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'heart_rate', label: 'Heart rate' },
  { id: 'resting_heart_rate', label: 'Resting heart rate' },
  { id: 'hrv', label: 'Heart rate variability' },
  { id: 'weight', label: 'Weight' },
  { id: 'nutrition', label: 'Nutrition and water' },
  { id: 'blood_glucose', label: 'Blood glucose (future CGM / HealthKit)' },
] as const;
