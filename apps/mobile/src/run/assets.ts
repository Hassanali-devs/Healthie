/** Running kit photography + icon PNGs (from FLEX_Running_Feature_Kit). */
import type { ImageSourcePropType } from 'react-native';
import { athleteSex, photos, type AthleteSex } from '@/src/ui/photos';
import type { RunKind } from './types';
import type { RunType } from './workouts/types';

const runPhotos = {
  /** HD cinematic heroes generated to match kit outdoor-run style (not tiny kit crops). */
  runnerBack: require('../../assets/run/photography/hd/hero-back.jpg'),
  runnerFront: require('../../assets/run/photography/hd/hero-front.jpg'),
  runnerCountdown: require('../../assets/run/photography/hd/hero-countdown.jpg'),
  runnerIndoor: require('../../assets/run/photography/hd/hero-indoor.jpg'),
  runnerSide: require('../../assets/run/photography/runner-side-reference.webp'),
  mountain: require('../../assets/run/photography/mountain-background-reference.webp'),
  gymFallback: require('../../assets/run/photography/clean-gym-athlete-fallback.jpg'),
} as const;

const runPhotosFemale: typeof runPhotos = {
  ...runPhotos,
  runnerBack: require('../../assets/run/photography/hd/female/hero-back.jpg'),
  runnerFront: require('../../assets/run/photography/hd/female/hero-front.jpg'),
  runnerCountdown: require('../../assets/run/photography/hd/female/hero-countdown.jpg'),
  runnerIndoor: require('../../assets/run/photography/hd/female/hero-indoor.jpg'),
};

/** Runner photos for the person's sex. */
export function runPhotosFor(sex?: AthleteSex | null) {
  return athleteSex(sex) === 'female' ? runPhotosFemale : runPhotos;
}

/**
 * Card photo for a guided run. Undefined when no still shows that run honestly:
 * walks have no walking still yet, and outdoor hills have no hill in the studio look.
 */
export function runStill(type: RunType, kind: RunKind, sex?: AthleteSex | null): ImageSourcePropType | undefined {
  if (type.walking) return undefined;
  if (kind === 'indoor') return runPhotosFor(sex).runnerIndoor;
  if (type.hills) return undefined;
  return athleteSex(sex) === 'female' ? photos.progress_runs_female : photos.progress_runs;
}

export const runIconPng = {
  shoe: { lime: require('../../assets/run/icons/png/shoe-lime.png'), white: require('../../assets/run/icons/png/shoe-white.png') },
  tread: { lime: require('../../assets/run/icons/png/tread-lime.png'), white: require('../../assets/run/icons/png/tread-white.png') },
  walk: { lime: require('../../assets/run/icons/png/walk-lime.png'), white: require('../../assets/run/icons/png/walk-white.png') },
  map: { lime: require('../../assets/run/icons/png/map-lime.png'), white: require('../../assets/run/icons/png/map-white.png') },
  trophy: { lime: require('../../assets/run/icons/png/trophy-lime.png'), white: require('../../assets/run/icons/png/trophy-white.png') },
  history: { lime: require('../../assets/run/icons/png/history-lime.png'), white: require('../../assets/run/icons/png/history-white.png') },
  play: { lime: require('../../assets/run/icons/png/play-lime.png'), white: require('../../assets/run/icons/png/play-white.png') },
  pause: { lime: require('../../assets/run/icons/png/pause-lime.png'), white: require('../../assets/run/icons/png/pause-white.png') },
  stop: { lime: require('../../assets/run/icons/png/stop-lime.png'), white: require('../../assets/run/icons/png/stop-white.png') },
  lock: { lime: require('../../assets/run/icons/png/lock-lime.png'), white: require('../../assets/run/icons/png/lock-white.png') },
  unlock: { lime: require('../../assets/run/icons/png/unlock-lime.png'), white: require('../../assets/run/icons/png/unlock-white.png') },
  signal: { lime: require('../../assets/run/icons/png/signal-lime.png'), white: require('../../assets/run/icons/png/signal-white.png') },
  target: { lime: require('../../assets/run/icons/png/target-lime.png'), white: require('../../assets/run/icons/png/target-white.png') },
  clock: { lime: require('../../assets/run/icons/png/clock-lime.png'), white: require('../../assets/run/icons/png/clock-white.png') },
  pace: { lime: require('../../assets/run/icons/png/pace-lime.png'), white: require('../../assets/run/icons/png/pace-white.png') },
  calories: { lime: require('../../assets/run/icons/png/calories-lime.png'), white: require('../../assets/run/icons/png/calories-white.png') },
  splits: { lime: require('../../assets/run/icons/png/splits-lime.png'), white: require('../../assets/run/icons/png/splits-white.png') },
  stats: { lime: require('../../assets/run/icons/png/stats-lime.png'), white: require('../../assets/run/icons/png/stats-white.png') },
  chevron: { lime: require('../../assets/run/icons/png/chevron-right-lime.png'), white: require('../../assets/run/icons/png/chevron-right-white.png') },
  check: { lime: require('../../assets/run/icons/png/check-lime.png'), white: require('../../assets/run/icons/png/check-white.png') },
  share: { lime: require('../../assets/run/icons/png/share-lime.png'), white: require('../../assets/run/icons/png/share-white.png') },
  discard: { lime: require('../../assets/run/icons/png/discard-lime.png'), white: require('../../assets/run/icons/png/discard-white.png') },
  plus: { lime: require('../../assets/run/icons/png/plus-lime.png'), white: require('../../assets/run/icons/png/plus-white.png') },
  manualLog: { lime: require('../../assets/run/icons/png/manual-log-lime.png'), white: require('../../assets/run/icons/png/manual-log-white.png') },
  run: { lime: require('../../assets/run/icons/png/run-lime.png'), white: require('../../assets/run/icons/png/run-white.png') },
  back: { lime: require('../../assets/run/icons/png/back-lime.png'), white: require('../../assets/run/icons/png/back-white.png') },
  flag: { lime: require('../../assets/run/icons/png/flag-lime.png'), white: require('../../assets/run/icons/png/flag-white.png') },
  infinity: { lime: require('../../assets/run/icons/png/infinity-lime.png'), white: require('../../assets/run/icons/png/infinity-white.png') },
  music: { lime: require('../../assets/run/icons/png/music-lime.png'), white: require('../../assets/run/icons/png/music-white.png') },
  heart: { lime: require('../../assets/run/icons/png/heart-lime.png'), white: require('../../assets/run/icons/png/heart-white.png') },
} as const;

export type RunIconName = keyof typeof runIconPng;

export const runBadges = {
  '1k': {
    earned: require('../../assets/run/badges/1k-earned.png'),
    locked: require('../../assets/run/badges/1k-locked.png'),
  },
  '5k': {
    earned: require('../../assets/run/badges/5k-earned.png'),
    locked: require('../../assets/run/badges/5k-locked.png'),
  },
  '10k': {
    earned: require('../../assets/run/badges/10k-earned.png'),
    locked: require('../../assets/run/badges/10k-locked.png'),
  },
  '21k': {
    earned: require('../../assets/run/badges/21k-earned.png'),
    locked: require('../../assets/run/badges/21k-locked.png'),
  },
  '42k': {
    earned: require('../../assets/run/badges/42k-earned.png'),
    locked: require('../../assets/run/badges/42k-locked.png'),
  },
} as const;
