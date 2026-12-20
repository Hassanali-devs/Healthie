import { exerciseById, journeyById, programById, readCoachMove, type PlanDay, type WeeklyPlan } from '@flex/fitness-engine';
import type { ImageSourcePropType } from 'react-native';
import type { CoachCard } from '@/src/data/coachChat';
import { runStill } from '@/src/run/stills';
import { runTypeById } from '@/src/run/workouts/catalog';
import { foodPhotoKey } from '@/src/ui/food/foodPhoto';
import { marketStill, mealStill, type MealStill } from '@/src/ui/food/mealStills';
import {
  athleteSex,
  exerciseStill,
  journeyStill,
  pairedPhotos,
  photos,
  programStill,
  sessionStill,
  type AthleteSex,
  type PairedPhotoKey,
} from '@/src/ui/photos';
import { stillFocus } from '@/src/ui/stillFocus';

export type CardPhoto = {
  source: ImageSourcePropType;
  /** Photo width / height. */
  aspect: number;
  /** Which part stays when the photo is cropped: 0 keeps the left or the top, 1 the right or the bottom. */
  x: number;
  y: number;
  /** How far to move in on the thing the card is about. */
  zoom: number;
};

type Looks = { sex?: AthleteSex | null; plan?: WeeklyPlan | null };
type Frame = Partial<Pick<CardPhoto, 'x' | 'y' | 'zoom'>>;

const framed = (source: ImageSourcePropType, aspect: number, { x = 0.5, y = 0.5, zoom = 1 }: Frame = {}): CardPhoto => ({ source, aspect, x, y, zoom });
const still = (source: ImageSourcePropType) => framed(source, 3 / 4, { y: stillFocus(source) });
const meal = ({ source, aspect, focusY }: MealStill) => framed(source, aspect, { y: focusY });

/** Where the scale, the watch, the tape and the rest sit in their photos. */
const BODY: Partial<Record<PairedPhotoKey, [aspect: number, frame: Frame]>> = {
  stage_weight: [5 / 6, { x: 0.52, y: 0.56, zoom: 1.7 }],
  stage_rest: [6 / 7, { x: 0.8, y: 0.22, zoom: 1.15 }],
  stage_health: [5 / 6, { y: 0.72, zoom: 1.35 }],
  stage_tape: [5 / 6, { y: 0.5, zoom: 1.15 }],
  stage_meds: [5 / 6, { y: 0.26, zoom: 1.1 }],
  stage_connect: [5 / 6, { y: 0.56, zoom: 1.25 }],
  stage_eating: [5 / 6, { x: 0.45, y: 0.4 }],
  stage_timeline: [5 / 6, { x: 0.3, y: 0.42 }],
  row_pressure: [828 / 528, { x: 0.6 }],
  row_diabetes: [828 / 528, { x: 0.5 }],
};

export function bodyPhoto(key: PairedPhotoKey, sex?: AthleteSex | null): CardPhoto {
  const [aspect, frame] = BODY[key] ?? [5 / 6, {}];
  return framed(pairedPhotos[key][athleteSex(sex)], aspect, frame);
}

const bottle = framed(require('../../../assets/brand/flex-hydration-bottle.jpg'), 3 / 4, { y: 0.2 });
const running = (sex?: AthleteSex | null) => framed(athleteSex(sex) === 'female' ? photos.progress_runs_female : photos.progress_runs, 1, { x: 0.55, y: 0.2 });

export function sessionPhoto(day: Pick<PlanDay, 'label' | 'exerciseIds'> | null | undefined, sex?: AthleteSex | null): CardPhoto {
  return still(sessionStill(day?.label ?? 'Full body', day?.exerciseIds ?? [], sex));
}

/** A photo of exactly what the card is about, or null when there is none. A wrong dish is worse than no dish. */
export function cardPhoto(card: Pick<CoachCard, 'type' | 'payload'>, { sex, plan }: Looks): CardPhoto | null {
  const move = readCoachMove(card.type, card.payload);
  const trains = (weekday: number | null) => plan?.days.find((day) => day.kind === 'training' && (weekday === null || day.weekday === weekday));
  switch (move?.type) {
    case undefined:
      return typeof card.payload.href === 'string' ? screenPhoto(card.payload.href, sex) : null;
    case 'open-screen':
      return screenPhoto(move.href, sex);
    case 'log-food': {
      const key = move.items.map((item) => foodPhotoKey(item.name)).find((found) => found !== null);
      if (!key) return null;
      return framed(photos[key], key.startsWith('food_') ? 1 : 2 / 3);
    }
    case 'log-planned-meal':
      return move.recipeId ? meal(mealStill(move.recipeId)) : null;
    case 'adjust-diet':
      return meal(mealStill(move.recipeId));
    case 'set-targets':
      return meal(marketStill);
    case 'log-water':
      return bottle;
    case 'log-weight':
      return bodyPhoto('stage_weight', sex);
    case 'log-sleep':
      return bodyPhoto('stage_rest', sex);
    case 'log-check-in':
      return bodyPhoto('stage_health', sex);
    case 'log-measurements':
      return bodyPhoto('stage_tape', sex);
    case 'log-bp':
      return bodyPhoto('row_pressure', sex);
    case 'log-glucose':
      return bodyPhoto('row_diabetes', sex);
    case 'log-meds':
      return bodyPhoto('stage_meds', sex);
    case 'log-run':
      return running(sex);
    case 'log-workout':
      return sessionPhoto({ label: move.label, exerciseIds: move.exercises.map((group) => group.exerciseId) }, sex);
    case 'swap-exercise':
      return exercisePhoto(move.to, sex);
    case 'adjust-session':
      return sessionPhoto(trains(move.weekday), sex);
    case 'move-session':
      return sessionPhoto(trains(move.from), sex);
    case 'rebuild-plan':
      return bodyPhoto('stage_timeline', sex);
    // Someone checking the time.
    case 'set-reminder':
      return bodyPhoto('stage_connect', sex);
    case 'suggest-supplement':
      return bodyPhoto('stage_meds', sex);
  }
}

function exercisePhoto(id: string, sex?: AthleteSex | null): CardPhoto {
  const exercise = exerciseById(id);
  return still(exerciseStill(id, exercise?.primaryMuscle, exercise?.pattern, sex));
}

const EATING = new Set(['/nutrition/meal-plan', '/nutrition/diary', '/nutrition/search']);
const LIFTING = new Set(['/(tabs)/train', '/workout/history', '/workout/records', '/workout/builder', '/exercise/library']);
const RESTING = new Set(['/recovery', '/health/sleep']);
const RUNNING = new Set(['/run', '/run/log', '/run/library']);

function screenPhoto(href: string, sex?: AthleteSex | null): CardPhoto | null {
  if (EATING.has(href)) return bodyPhoto('stage_eating', sex);
  if (LIFTING.has(href)) return sessionPhoto(null, sex);
  if (RESTING.has(href)) return bodyPhoto('stage_rest', sex);
  if (RUNNING.has(href)) return running(sex);
  if (href === '/snap') return meal(mealStill('chickpea-salad'));
  if (href === '/nutrition/groceries' || href === '/nutrition/goals') return meal(marketStill);
  if (href === '/nutrition/water') return bottle;
  if (href === '/progress/weight/new') return bodyPhoto('stage_weight', sex);
  if (href === '/progress/measurements') return bodyPhoto('stage_tape', sex);
  if (href === '/progress/weekly') return bodyPhoto('stage_timeline', sex);
  if (href === '/recovery/check-in') return bodyPhoto('stage_health', sex);
  if (href === '/health/bp') return bodyPhoto('row_pressure', sex);
  if (href === '/health/glucose') return bodyPhoto('row_diabetes', sex);
  if (href === '/health/meds') return bodyPhoto('stage_meds', sex);
  if (href === '/settings/health') return bodyPhoto('stage_connect', sex);

  const [, kind, id = ''] = /^\/(exercise|nutrition\/recipes|workout\/journey|workout\/program|run\/workout\?type=)\/?(.+)$/.exec(href) ?? [];
  if (kind === 'exercise') return exercisePhoto(id, sex);
  if (kind === 'nutrition/recipes') return meal(mealStill(id));
  const run = kind === 'run/workout?type=' ? runTypeById(id) : null;
  if (run) return still(runStill(run, 'outdoor', sex));
  const journey = kind === 'workout/journey' ? journeyById(id) : null;
  if (journey) return still(journeyStill(journey, sex));
  const program = kind === 'workout/program' ? programById(id) : null;
  return program ? still(programStill(program, sex)) : null;
}
