import type { ImageSourcePropType } from 'react-native';
import { athleteSex, type AthleteSex } from '@/src/ui/photos';
import type { RunKind } from './types';
import type { RunType, RunTypeId } from './workouts/types';

/** One studio still per guided run, each showing exactly what that run asks for. */
const male: Record<RunTypeId, ImageSourcePropType> = {
  'walk-run': require('../../assets/run/types/male/walk-run.jpg'),
  'power-walk': require('../../assets/run/types/male/power-walk.jpg'),
  'easy-run': require('../../assets/run/types/male/easy-run.jpg'),
  'recovery-run': require('../../assets/run/types/male/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/types/male/steady-burn.jpg'),
  'ten-twenty-thirty': require('../../assets/run/types/male/ten-twenty-thirty.jpg'),
  'incline-walk': require('../../assets/run/types/male/incline-walk.jpg'),
  'long-run': require('../../assets/run/types/male/long-run.jpg'),
  'build-up': require('../../assets/run/types/male/build-up.jpg'),
  'hill-repeats': require('../../assets/run/types/male/hill-repeats.jpg'),
  'hill-sprints': require('../../assets/run/types/male/hill-sprints.jpg'),
  'rolling-hills': require('../../assets/run/types/male/rolling-hills.jpg'),
  'speed-play': require('../../assets/run/types/male/speed-play.jpg'),
  tempo: require('../../assets/run/types/male/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/types/male/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/types/male/four-by-four.jpg'),
  strides: require('../../assets/run/types/male/strides.jpg'),
};

const female: Record<RunTypeId, ImageSourcePropType> = {
  'walk-run': require('../../assets/run/types/female/walk-run.jpg'),
  'power-walk': require('../../assets/run/types/female/power-walk.jpg'),
  'easy-run': require('../../assets/run/types/female/easy-run.jpg'),
  'recovery-run': require('../../assets/run/types/female/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/types/female/steady-burn.jpg'),
  'ten-twenty-thirty': require('../../assets/run/types/female/ten-twenty-thirty.jpg'),
  'incline-walk': require('../../assets/run/types/female/incline-walk.jpg'),
  'long-run': require('../../assets/run/types/female/long-run.jpg'),
  'build-up': require('../../assets/run/types/female/build-up.jpg'),
  'hill-repeats': require('../../assets/run/types/female/hill-repeats.jpg'),
  'hill-sprints': require('../../assets/run/types/female/hill-sprints.jpg'),
  'rolling-hills': require('../../assets/run/types/female/rolling-hills.jpg'),
  'speed-play': require('../../assets/run/types/female/speed-play.jpg'),
  tempo: require('../../assets/run/types/female/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/types/female/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/types/female/four-by-four.jpg'),
  strides: require('../../assets/run/types/female/strides.jpg'),
};

/** Card photo for a guided run. Indoors, hill repeats happen on a raised belt, not a road. */
export function runStill(type: RunType, kind: RunKind, sex?: AthleteSex | null): ImageSourcePropType {
  const set = athleteSex(sex) === 'female' ? female : male;
  return set[kind === 'indoor' && type.id === 'hill-repeats' ? 'rolling-hills' : type.id];
}

/** One film-like scene per guided run, for the top of its page: that run, in a place it belongs. */
const maleScenes: Record<RunTypeId, ImageSourcePropType> = {
  'walk-run': require('../../assets/run/scenes/male/walk-run.jpg'),
  'power-walk': require('../../assets/run/scenes/male/power-walk.jpg'),
  'easy-run': require('../../assets/run/scenes/male/easy-run.jpg'),
  'recovery-run': require('../../assets/run/scenes/male/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/scenes/male/steady-burn.jpg'),
  'ten-twenty-thirty': require('../../assets/run/scenes/male/ten-twenty-thirty.jpg'),
  'incline-walk': require('../../assets/run/scenes/male/incline-walk.jpg'),
  'long-run': require('../../assets/run/scenes/male/long-run.jpg'),
  'build-up': require('../../assets/run/scenes/male/build-up.jpg'),
  'hill-repeats': require('../../assets/run/scenes/male/hill-repeats.jpg'),
  'hill-sprints': require('../../assets/run/scenes/male/hill-sprints.jpg'),
  'rolling-hills': require('../../assets/run/scenes/male/rolling-hills.jpg'),
  'speed-play': require('../../assets/run/scenes/male/speed-play.jpg'),
  tempo: require('../../assets/run/scenes/male/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/scenes/male/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/scenes/male/four-by-four.jpg'),
  strides: require('../../assets/run/scenes/male/strides.jpg'),
};

const femaleScenes: Record<RunTypeId, ImageSourcePropType> = {
  'walk-run': require('../../assets/run/scenes/female/walk-run.jpg'),
  'power-walk': require('../../assets/run/scenes/female/power-walk.jpg'),
  'easy-run': require('../../assets/run/scenes/female/easy-run.jpg'),
  'recovery-run': require('../../assets/run/scenes/female/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/scenes/female/steady-burn.jpg'),
  'ten-twenty-thirty': require('../../assets/run/scenes/female/ten-twenty-thirty.jpg'),
  'incline-walk': require('../../assets/run/scenes/female/incline-walk.jpg'),
  'long-run': require('../../assets/run/scenes/female/long-run.jpg'),
  'build-up': require('../../assets/run/scenes/female/build-up.jpg'),
  'hill-repeats': require('../../assets/run/scenes/female/hill-repeats.jpg'),
  'hill-sprints': require('../../assets/run/scenes/female/hill-sprints.jpg'),
  'rolling-hills': require('../../assets/run/scenes/female/rolling-hills.jpg'),
  'speed-play': require('../../assets/run/scenes/female/speed-play.jpg'),
  tempo: require('../../assets/run/scenes/female/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/scenes/female/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/scenes/female/four-by-four.jpg'),
  strides: require('../../assets/run/scenes/female/strides.jpg'),
};

/** The same runs on a treadmill, for those that work in both places. */
const maleIndoorScenes: Partial<Record<RunTypeId, ImageSourcePropType>> = {
  'walk-run': require('../../assets/run/scenes/male/indoor/walk-run.jpg'),
  'power-walk': require('../../assets/run/scenes/male/indoor/power-walk.jpg'),
  'easy-run': require('../../assets/run/scenes/male/indoor/easy-run.jpg'),
  'recovery-run': require('../../assets/run/scenes/male/indoor/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/scenes/male/indoor/steady-burn.jpg'),
  'long-run': require('../../assets/run/scenes/male/indoor/long-run.jpg'),
  'build-up': require('../../assets/run/scenes/male/indoor/build-up.jpg'),
  'speed-play': require('../../assets/run/scenes/male/indoor/speed-play.jpg'),
  tempo: require('../../assets/run/scenes/male/indoor/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/scenes/male/indoor/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/scenes/male/indoor/four-by-four.jpg'),
};

const femaleIndoorScenes: Partial<Record<RunTypeId, ImageSourcePropType>> = {
  'walk-run': require('../../assets/run/scenes/female/indoor/walk-run.jpg'),
  'power-walk': require('../../assets/run/scenes/female/indoor/power-walk.jpg'),
  'easy-run': require('../../assets/run/scenes/female/indoor/easy-run.jpg'),
  'recovery-run': require('../../assets/run/scenes/female/indoor/recovery-run.jpg'),
  'steady-burn': require('../../assets/run/scenes/female/indoor/steady-burn.jpg'),
  'long-run': require('../../assets/run/scenes/female/indoor/long-run.jpg'),
  'build-up': require('../../assets/run/scenes/female/indoor/build-up.jpg'),
  'speed-play': require('../../assets/run/scenes/female/indoor/speed-play.jpg'),
  tempo: require('../../assets/run/scenes/female/indoor/tempo.jpg'),
  'cruise-intervals': require('../../assets/run/scenes/female/indoor/cruise-intervals.jpg'),
  'four-by-four': require('../../assets/run/scenes/female/indoor/four-by-four.jpg'),
};

/** Top photo of a run's page. An indoor run always shows a treadmill, never a road. */
export function runScene(type: RunType, kind: RunKind, sex?: AthleteSex | null): ImageSourcePropType {
  const woman = athleteSex(sex) === 'female';
  const set = woman ? femaleScenes : maleScenes;
  if (kind === 'outdoor') return set[type.id];
  // Indoors, hill repeats happen on a raised belt, like rolling hills.
  return (woman ? femaleIndoorScenes : maleIndoorScenes)[type.id] ?? set[type.id === 'hill-repeats' ? 'rolling-hills' : type.id];
}

/** Card photo for an open run: a studio still like every other run, and never one already on the screen. */
export function freeRunStill(shown: readonly RunTypeId[], sex?: AthleteSex | null): ImageSourcePropType {
  const set = athleteSex(sex) === 'female' ? female : male;
  return set[(['speed-play', 'easy-run', 'long-run'] as const).find((id) => !shown.includes(id)) ?? 'strides'];
}

/** Vertical crop for the wide cards: every still is cut from near the top, so heads stay in frame at any width. */
export const runStillFocus = new Map<ImageSourcePropType, number>(
  [...Object.values(male), ...Object.values(female)].map((still): [ImageSourcePropType, number] => [still, 0.1]),
);
