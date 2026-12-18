import { Platform } from 'react-native';
import type { LiveActivity, LiveActivityFactory } from 'expo-widgets';
import type {
  CoachVoiceLiveProps,
  HealthSyncLiveProps,
  OutdoorRunLiveProps,
  SnapAnalysisLiveProps,
  WorkoutSessionLiveProps,
} from './types';
import { ensureLiveBrandAssets } from './brandAssets';
import { withLiveBrand } from './withBrand';

type Kind = 'workout' | 'run' | 'snap' | 'health' | 'voice';

type Factories = {
  workout: LiveActivityFactory<WorkoutSessionLiveProps>;
  run: LiveActivityFactory<OutdoorRunLiveProps>;
  snap: LiveActivityFactory<SnapAnalysisLiveProps>;
  health: LiveActivityFactory<HealthSyncLiveProps>;
  voice: LiveActivityFactory<CoachVoiceLiveProps>;
};

const instances: Partial<Record<Kind, LiveActivity<object>>> = {};
const lastProps: Partial<Record<Kind, object>> = {};
const lastPushAt: Partial<Record<Kind, number>> = {};

let factories: Factories | null | undefined;

function supported(): boolean {
  return Platform.OS === 'ios';
}

function loadFactories(): Factories | null {
  if (factories !== undefined) return factories;
  if (!supported()) {
    factories = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo') as {
      requireOptionalNativeModule: (name: string) => unknown;
    };
    if (!requireOptionalNativeModule('ExpoUI') || !requireOptionalNativeModule('ExpoWidgets')) {
      factories = null;
      return null;
    }
    factories = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      workout: require('../../widgets/live/WorkoutSessionLiveActivity').default,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      run: require('../../widgets/live/OutdoorRunLiveActivity').default,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      snap: require('../../widgets/live/SnapAnalysisLiveActivity').default,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      health: require('../../widgets/live/HealthSyncLiveActivity').default,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      voice: require('../../widgets/live/CoachVoiceLiveActivity').default,
    };
    return factories;
  } catch {
    factories = null;
    return null;
  }
}

function staleInHours(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

function sameProps(a: object | undefined, b: object): boolean {
  if (!a) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function branded<T extends object>(props: T): T {
  return withLiveBrand(props) as T;
}

async function ensureStarted<T extends object>(
  kind: Kind,
  factory: LiveActivityFactory<T>,
  props: T,
  url: string,
  staleDate?: Date,
): Promise<LiveActivity<T> | null> {
  await ensureLiveBrandAssets();
  const next = branded(props);
  const existing = instances[kind] as LiveActivity<T> | undefined;
  if (existing) {
    if (!sameProps(lastProps[kind], next)) {
      try {
        await existing.update(next, staleDate);
        lastProps[kind] = next;
        lastPushAt[kind] = Date.now();
      } catch {
        // Fall through to restart.
      }
      return existing;
    }
    return existing;
  }

  try {
    // Prefer recovering an already-running system activity after app relaunch.
    const active = factory.getInstances?.() ?? [];
    if (active.length) {
      const recovered = active[0]!;
      instances[kind] = recovered as LiveActivity<object>;
      await recovered.update(next, staleDate);
      lastProps[kind] = next;
      lastPushAt[kind] = Date.now();
      return recovered;
    }
  } catch {
    // Ignore recovery failures.
  }

  try {
    const started = factory.start(next, url, staleDate);
    instances[kind] = started as LiveActivity<object>;
    lastProps[kind] = next;
    lastPushAt[kind] = Date.now();
    return started;
  } catch {
    return null;
  }
}

async function pushUpdate<T extends object>(
  kind: Kind,
  props: T,
  staleDate?: Date,
  minIntervalMs = 0,
): Promise<void> {
  const next = branded(props);
  const existing = instances[kind] as LiveActivity<T> | undefined;
  if (!existing) return;
  if (minIntervalMs > 0 && lastPushAt[kind] && Date.now() - lastPushAt[kind]! < minIntervalMs) return;
  if (sameProps(lastProps[kind], next)) return;
  try {
    await existing.update(next, staleDate);
    lastProps[kind] = next;
    lastPushAt[kind] = Date.now();
  } catch {
    delete instances[kind];
  }
}

async function finishKind<T extends object>(
  kind: Kind,
  finalProps?: T,
  immediate = false,
): Promise<void> {
  const existing = instances[kind] as LiveActivity<T> | undefined;
  if (!existing) return;
  const final = finalProps ? branded(finalProps) : (lastProps[kind] as T | undefined);
  try {
    if (immediate) {
      await existing.end('immediate', final);
    } else {
      const dismissAt = new Date(Date.now() + 20_000);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { after } = require('expo-widgets') as typeof import('expo-widgets');
      await existing.end(after(dismissAt), final);
    }
  } catch {
    try {
      await existing.end('immediate');
    } catch {
      // ignore
    }
  }
  delete instances[kind];
  delete lastProps[kind];
  delete lastPushAt[kind];
}

export const liveActivities = {
  async startWorkout(props: WorkoutSessionLiveProps): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    await ensureStarted('workout', f.workout, props, `flex:///workout/active/${props.sessionId}`, staleInHours(4));
  },

  async updateWorkout(props: WorkoutSessionLiveProps, throttleMs = 12_000): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    if (!instances.workout) {
      await this.startWorkout(props);
      return;
    }
    await pushUpdate('workout', props, staleInHours(4), throttleMs);
  },

  async endWorkout(finalProps?: Partial<WorkoutSessionLiveProps>, immediate = false): Promise<void> {
    const merged = {
      ...(lastProps.workout as WorkoutSessionLiveProps | undefined),
      ...finalProps,
      mode: 'done' as const,
    } as WorkoutSessionLiveProps;
    await finishKind('workout', merged, immediate);
  },

  async startRun(props: OutdoorRunLiveProps): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    await ensureStarted('run', f.run, props, 'flex:///run/active', staleInHours(4));
  },

  async updateRun(props: OutdoorRunLiveProps, throttleMs = 8_000): Promise<void> {
    if (!instances.run) {
      await this.startRun(props);
      return;
    }
    await pushUpdate('run', props, staleInHours(4), throttleMs);
  },

  async endRun(finalProps?: Partial<OutdoorRunLiveProps>, immediate = false): Promise<void> {
    const merged = {
      ...(lastProps.run as OutdoorRunLiveProps | undefined),
      ...finalProps,
      status: 'finished' as const,
    } as OutdoorRunLiveProps;
    await finishKind('run', merged, immediate);
  },

  async startSnap(props: SnapAnalysisLiveProps): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    await ensureStarted('snap', f.snap, props, 'flex:///snap', staleInHours(1));
  },

  async updateSnap(props: SnapAnalysisLiveProps): Promise<void> {
    if (!instances.snap) {
      await this.startSnap(props);
      return;
    }
    await pushUpdate('snap', props, staleInHours(1));
  },

  async endSnap(finalProps?: Partial<SnapAnalysisLiveProps>, immediate = true): Promise<void> {
    const merged = {
      ...(lastProps.snap as SnapAnalysisLiveProps | undefined),
      ...finalProps,
    } as SnapAnalysisLiveProps;
    await finishKind('snap', merged, immediate);
  },

  async startHealth(props: HealthSyncLiveProps): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    await ensureStarted('health', f.health, props, 'flex:///settings/health', staleInHours(1));
  },

  async updateHealth(props: HealthSyncLiveProps): Promise<void> {
    if (!instances.health) {
      await this.startHealth(props);
      return;
    }
    await pushUpdate('health', props, staleInHours(1));
  },

  async endHealth(finalProps?: Partial<HealthSyncLiveProps>, immediate = true): Promise<void> {
    const merged = {
      ...(lastProps.health as HealthSyncLiveProps | undefined),
      ...finalProps,
      done: true,
    } as HealthSyncLiveProps;
    await finishKind('health', merged, immediate);
  },

  async startVoice(props: CoachVoiceLiveProps): Promise<void> {
    const f = loadFactories();
    if (!f) return;
    await ensureStarted('voice', f.voice, props, 'flex:///coach', staleInHours(1));
  },

  async updateVoice(props: CoachVoiceLiveProps, throttleMs = 1000): Promise<void> {
    if (!instances.voice) {
      await this.startVoice(props);
      return;
    }
    await pushUpdate('voice', props, staleInHours(1), throttleMs);
  },

  async endVoice(immediate = true): Promise<void> {
    await finishKind('voice', undefined, immediate);
  },
};
