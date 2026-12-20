import type { ImageSourcePropType } from 'react-native';
import { runStillFocus } from '@/src/run/stills';
import { exercisePhotos, exercisePhotosFemale, journeyPhotos, type ExercisePhotoId, type JourneyPhotoId } from './photos';

/**
 * Where the athlete sits in each 3:4 still: 0 keeps the top of the frame, 1 the bottom.
 * Card rows are shorter than the stills, and cropping from the middle cut the heads off standing moves.
 */
const EXERCISE_FOCUS: Record<ExercisePhotoId, number> = {
  'band-pull-apart': 0.18,
  'band-row': 0.11,
  'barbell-bench': 0.6,
  'barbell-squat': 0.32,
  'bicep-curl': 0.02,
  'bird-dog': 0.59,
  'bodyweight-squat': 0.24,
  'calf-raise': 0.0,
  'chest-fly': 0.48,
  'dead-bug': 0.6,
  'dumbbell-press': 0.66,
  'dumbbell-rdl': 0.1,
  'dumbbell-shoulder-press': 0.19,
  'face-pull': 0.16,
  'farmer-carry': 0.0,
  'glute-bridge': 0.74,
  'goblet-squat': 0.24,
  'good-morning': 0.13,
  'hip-thrust': 0.5,
  'incline-push-up': 0.34,
  'jumping-jack': 0.0,
  'kettlebell-goblet-squat': 0.23,
  'kettlebell-row': 0.1,
  'kettlebell-swing': 0.1,
  'lat-pulldown': 0.0,
  'lateral-raise': 0.08,
  'leg-press': 0.24,
  'mountain-climber': 0.48,
  'one-arm-row': 0.13,
  plank: 0.68,
  'push-up': 0.71,
  'reverse-lunge': 0.18,
  'seated-row': 0.13,
  'side-plank': 0.6,
  'split-squat': 0.19,
  'step-up': 0.03,
  'tricep-extension': 0.1,
  'walking-lunge': 0.13,
  'wall-sit': 0.13,
};

const JOURNEY_FOCUS: Record<JourneyPhotoId, number> = {
  '90-days-hot': 0.26,
  'beginner-rebuild-6': 0.23,
  'desi-plate-reset': 0.24,
  'heart-light-pace': 0.0,
  'home-shape-60': 0.61,
  'lean-strong-8': 0.0,
  'pcos-steady': 0.24,
  'sugar-steady-12': 0.03,
};

const bySource = new Map<ImageSourcePropType, number>();
for (const [id, focusY] of Object.entries(EXERCISE_FOCUS) as [ExercisePhotoId, number][]) {
  bySource.set(exercisePhotos[id], focusY);
  bySource.set(exercisePhotosFemale[id], focusY);
}
for (const [id, focusY] of Object.entries(JOURNEY_FOCUS) as [JourneyPhotoId, number][]) bySource.set(journeyPhotos[id], focusY);

/** Undefined for photos that are not FLEX stills; those keep their centre crop. */
export function stillFocus(source: ImageSourcePropType): number | undefined {
  return bySource.get(source) ?? runStillFocus.get(source);
}
