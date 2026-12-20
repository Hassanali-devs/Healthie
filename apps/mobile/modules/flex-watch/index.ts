import { requireOptionalNativeModule, type EventSubscription } from 'expo';

/** What the Watch sends. The phone stays in charge of the run. */
export type WatchMessage =
  | { type: 'heart'; bpm: number; at: number }
  | { type: 'command'; action: 'pause' | 'resume' | 'skip' | 'finish' | 'keep' }
  | { type: 'ready' };

/** Plain values only: they travel as a property list. */
export type WatchOut = Record<string, string | number | boolean>;

type FlexWatchNative = {
  activate(): void;
  status(): { paired: boolean; installed: boolean; reachable: boolean };
  send(message: WatchOut): void;
  addListener(event: 'onWatchMessage', listener: (message: WatchMessage) => void): EventSubscription;
};

/** Null on Android, on the web, and in builds made before the Watch app existed. */
export const FlexWatch = requireOptionalNativeModule<FlexWatchNative>('FlexWatch');
