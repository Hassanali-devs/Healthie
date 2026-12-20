import { PROGRAMS, type ConditionId, type Goal } from '@flex/fitness-engine';

/**
 * Professional HD stills (Unsplash, ~1600×2400).
 * Keep keys distinct so cinematic stages do not recycle the same frame.
 */
export const photos = {
  // Opening reel
  welcome_m: require('../../assets/photos/welcome_m.jpg'),
  welcome_f: require('../../assets/photos/welcome_f.jpg'),

  // Auth — unique per beat
  join_email: require('../../assets/photos/join_email.jpg'),
  join_password: require('../../assets/photos/join_password.jpg'),
  join_gates: require('../../assets/photos/join_gates.jpg'),
  return_email: require('../../assets/photos/return_email.jpg'),
  return_password: require('../../assets/photos/return_password.jpg'),

  // Goals
  strength_bar: require('../../assets/photos/strength_bar.jpg'),
  fitness_run: require('../../assets/photos/fitness_run.jpg'),
  composition_lift: require('../../assets/photos/composition_lift.jpg'),
  mobility_yoga: require('../../assets/photos/mobility_yoga.jpg'),

  // Equipment — each frame must show the kit it names, so two keys borrow better-matched files.
  equip_gym: require('../../assets/photos/composition_lift.jpg'),
  equip_dumbbells: require('../../assets/photos/equip_gym.jpg'),
  equip_body: require('../../assets/photos/equip_body.jpg'),
  // No resistance-band still exists yet; battle ropes stand in for portable resistance.
  equip_bands: require('../../assets/photos/equip_bands.jpg'),

  // Program / session stills
  press: require('../../assets/photos/press.jpg'),
  // squat.jpg is a barbell curl (same bytes as composition_lift.jpg); welcome_f.jpg is an actual back squat.
  squat: require('../../assets/photos/welcome_f.jpg'),
  strength: require('../../assets/photos/strength.jpg'),
  row: require('../../assets/photos/row.jpg'),
  stretch: require('../../assets/photos/stretch.jpg'),
  run: require('../../assets/photos/run.jpg'),
  deadlift: require('../../assets/photos/deadlift.jpg'),
  kettlebell: require('../../assets/photos/kettlebell.jpg'),
  hiit_hd: require('../../assets/photos/hiit_hd.jpg'),
  woman_lift: require('../../assets/photos/woman_lift.jpg'),
  man_row: require('../../assets/photos/man_row.jpg'),
  outdoor_run: require('../../assets/photos/outdoor_run.jpg'),
  yoga_mat: require('../../assets/photos/yoga_mat.jpg'),
  form_coach: require('../../assets/photos/form_coach.jpg'),

  // Fuel
  oats: require('../../assets/photos/oats.jpg'),
  chicken: require('../../assets/photos/chicken.jpg'),
  // salmon.jpg is a smoothie still (same bytes as smoothie.jpg); the plated salmon lives in cond_cholesterol.jpg.
  salmon: require('../../assets/photos/cond_cholesterol.jpg'),
  breakfast: require('../../assets/photos/breakfast.jpg'),
  protein_meal: require('../../assets/photos/protein_meal.jpg'),
  meal_bowl: require('../../assets/photos/meal_bowl.jpg'),
  meal_scan: require('../../assets/photos/meal_scan.jpg'),
  salad_hd: require('../../assets/photos/salad_hd.jpg'),
  smoothie: require('../../assets/photos/smoothie.jpg'),

  // Recovery / progress / people
  sleep: require('../../assets/photos/sleep.jpg'),
  night_rest: require('../../assets/photos/night_rest.jpg'),
  watch: require('../../assets/photos/watch.jpg'),
  weigh_in: require('../../assets/photos/weigh_in.jpg'),
  avatar: require('../../assets/photos/avatar.jpg'),
  avatar_hd: require('../../assets/photos/avatar_hd.jpg'),
  coach_hd: require('../../assets/photos/coach_hd.jpg'),
  coach_hero: require('../../assets/photos/coach_hero.jpg'),
  portrait: require('../../assets/photos/portrait.jpg'),

  // Home dashboard brand stills (generated)
  home_hero: require('../../assets/brand/flex-home-hero-athlete.jpg'),
  home_header_portrait: require('../../assets/brand/flex-home-header-portrait.jpg'),
  home_header_plate: require('../../assets/brand/flex-home-header-plate.jpg'),
  hydration_bottle: require('../../assets/brand/flex-hydration-bottle.png'),
  recovery_hd: require('../../assets/photos/recovery_hd.jpg'),

  // Progress tab — generated brand stills, same dark lime-rim set as the rest of FLEX.
  progress_weekly: require('../../assets/photos/recovery_hd.jpg'),
  progress_analytics: require('../../assets/brand/progress/flex-progress-analytics.jpg'),
  progress_records: require('../../assets/brand/progress/flex-progress-records.jpg'),
  progress_runs: require('../../assets/brand/progress/flex-progress-runs.jpg'),
  progress_runs_female: require('../../assets/brand/progress/flex-progress-runs-female.jpg'),
  food_banana: require('../../assets/photos/food/banana.jpg'),
  food_blueberries: require('../../assets/photos/food/blueberries.jpg'),
  food_chicken: require('../../assets/photos/food/chicken.jpg'),
  food_chickpeas: require('../../assets/photos/food/chickpeas.jpg'),
  food_cucumber: require('../../assets/photos/food/cucumber.jpg'),
  food_dal: require('../../assets/photos/food/dal.jpg'),
  food_egg: require('../../assets/photos/food/egg.jpg'),
  food_lentil_soup: require('../../assets/photos/food/lentil-soup.jpg'),
  food_oats: require('../../assets/photos/food/oats.jpg'),
  food_olive_oil: require('../../assets/photos/food/olive-oil.jpg'),
  food_paneer: require('../../assets/photos/food/paneer.jpg'),
  food_rice: require('../../assets/photos/food/rice.jpg'),
  food_roti: require('../../assets/photos/food/roti.jpg'),
  food_spinach: require('../../assets/photos/food/spinach.jpg'),
  food_tomato: require('../../assets/photos/food/tomato.jpg'),
  food_yogurt: require('../../assets/photos/food/yogurt.jpg'),
  progress_achievements: require('../../assets/brand/progress/flex-progress-achievements.jpg'),
  progress_challenges: require('../../assets/brand/progress/flex-progress-challenges.jpg'),
  progress_weigh: require('../../assets/brand/progress/flex-progress-weigh.jpg'),
  progress_measure: require('../../assets/brand/progress/flex-progress-measure.jpg'),
  // Same shots framed for the logging stages, so the tape and the scale sit clear of the headline.
  stage_measure: require('../../assets/brand/progress/flex-stage-measure.jpg'),
  stage_weigh: require('../../assets/brand/progress/flex-stage-weigh.jpg'),
  progress_photo: require('../../assets/brand/progress/flex-progress-photo.jpg'),
  progress_body: require('../../assets/photos/cond_weight.jpg'),

  // Vitals logging stages
  cond_prediabetes: require('../../assets/photos/cond_prediabetes.jpg'),
  cond_pressure: require('../../assets/photos/cond_pressure.jpg'),

} as const;

/** Flat home glyphs cut from a generated sheet — transparent PNG. */
export const homeMarks = {
  flame: require('../../assets/brand/icons/flame.png'),
  heart: require('../../assets/brand/icons/heart.png'),
  bed: require('../../assets/brand/icons/bed.png'),
  timer: require('../../assets/brand/icons/timer.png'),
  runner: require('../../assets/brand/icons/runner.png'),
  target: require('../../assets/brand/icons/target.png'),
  nutrition: require('../../assets/brand/icons/nutrition.png'),
  water: require('../../assets/run/icons/png/water-lime.png'),
} as const;

/**
 * Signup photos, one for each sex: black studio, lime rim, and a picture of the thing being asked.
 * `stage_` frames sit behind a question; `row_` frames keep the subject to the right so it fades into an option row.
 */
export const pairedPhotos = {
  // Stage backdrops
  stage_health: { male: require('../../assets/photos/intake/male/stage-health.jpg'), female: require('../../assets/photos/intake/female/stage-health.jpg') },
  stage_meds: { male: require('../../assets/photos/intake/male/stage-meds.jpg'), female: require('../../assets/photos/intake/female/stage-meds.jpg') },
  stage_name: { male: require('../../assets/photos/intake/male/stage-name.jpg'), female: require('../../assets/photos/intake/female/stage-name.jpg') },
  stage_units: { male: require('../../assets/photos/intake/male/stage-units.jpg'), female: require('../../assets/photos/intake/female/stage-units.jpg') },
  stage_age: { male: require('../../assets/photos/intake/male/stage-age.jpg'), female: require('../../assets/photos/intake/female/stage-age.jpg') },
  stage_height: { male: require('../../assets/photos/intake/male/stage-height.jpg'), female: require('../../assets/photos/intake/female/stage-height.jpg') },
  stage_weight: { male: require('../../assets/photos/intake/male/stage-weight.jpg'), female: require('../../assets/photos/intake/female/stage-weight.jpg') },
  stage_timeline: { male: require('../../assets/photos/intake/male/stage-timeline.jpg'), female: require('../../assets/photos/intake/female/stage-timeline.jpg') },
  stage_limits: { male: require('../../assets/photos/intake/male/stage-limits.jpg'), female: require('../../assets/photos/intake/female/stage-limits.jpg') },
  stage_menu: { male: require('../../assets/photos/intake/male/stage-menu.jpg'), female: require('../../assets/photos/intake/female/stage-menu.jpg') },
  stage_eating: { male: require('../../assets/photos/intake/male/stage-eating.jpg'), female: require('../../assets/photos/intake/female/stage-eating.jpg') },
  stage_connect: { male: require('../../assets/photos/intake/male/stage-connect.jpg'), female: require('../../assets/photos/intake/female/stage-connect.jpg') },

  stage_tape: { male: require('../../assets/brand/progress/flex-stage-measure.jpg'), female: require('../../assets/photos/intake/female/stage-units.jpg') },
  stage_rest: { male: require('../../assets/photos/rest_day.jpg'), female: require('../../assets/photos/rest_day_female.jpg') },

  // Health conditions
  row_diabetes: { male: require('../../assets/photos/intake/male/row-diabetes.jpg'), female: require('../../assets/photos/intake/female/row-diabetes.jpg') },
  row_prediabetes: { male: require('../../assets/photos/intake/male/row-prediabetes.jpg'), female: require('../../assets/photos/intake/female/row-prediabetes.jpg') },
  row_weight: { male: require('../../assets/photos/intake/male/row-weight.jpg'), female: require('../../assets/photos/intake/female/row-weight.jpg') },
  row_pressure: { male: require('../../assets/photos/intake/row-pressure.jpg'), female: require('../../assets/photos/intake/row-pressure.jpg') },
  row_cholesterol: { male: require('../../assets/photos/intake/male/row-cholesterol.jpg'), female: require('../../assets/photos/intake/female/row-cholesterol.jpg') },
  row_pcos: { male: require('../../assets/photos/intake/row-pcos.jpg'), female: require('../../assets/photos/intake/row-pcos.jpg') },
  row_thyroid: { male: require('../../assets/photos/intake/male/row-thyroid.jpg'), female: require('../../assets/photos/intake/female/row-thyroid.jpg') },
  row_asthma: { male: require('../../assets/photos/intake/male/row-asthma.jpg'), female: require('../../assets/photos/intake/female/row-asthma.jpg') },
  row_anxiety: { male: require('../../assets/photos/intake/male/row-anxiety.jpg'), female: require('../../assets/photos/intake/female/row-anxiety.jpg') },

  // Equipment
  row_gym: { male: require('../../assets/photos/intake/male/row-gym.jpg'), female: require('../../assets/photos/intake/female/row-gym.jpg') },
  row_dumbbells: { male: require('../../assets/photos/intake/male/row-dumbbells.jpg'), female: require('../../assets/photos/intake/female/row-dumbbells.jpg') },
  row_bodyweight: { male: require('../../assets/photos/intake/male/row-bodyweight.jpg'), female: require('../../assets/photos/intake/female/row-bodyweight.jpg') },
  row_bands: { male: require('../../assets/photos/intake/male/row-bands.jpg'), female: require('../../assets/photos/intake/female/row-bands.jpg') },

  // Movements to avoid — a hand on the exact spot
  row_knee: { male: require('../../assets/photos/intake/male/row-knee.jpg'), female: require('../../assets/photos/intake/female/row-knee.jpg') },
  row_back: { male: require('../../assets/photos/intake/male/row-back.jpg'), female: require('../../assets/photos/intake/female/row-back.jpg') },
  row_shoulder: { male: require('../../assets/photos/intake/male/row-shoulder.jpg'), female: require('../../assets/photos/intake/female/row-shoulder.jpg') },
  row_wrist: { male: require('../../assets/photos/intake/male/row-wrist.jpg'), female: require('../../assets/photos/intake/female/row-wrist.jpg') },
} as const;

export type PhotoKey = keyof typeof photos;

export type PairedPhotoKey = keyof typeof pairedPhotos;

/** Anything a stage or option row can show. Paired photos and exercise stills follow the person's sex. */
export type StillKey = PhotoKey | PairedPhotoKey | ExercisePhotoId;

/** Each photo names its condition at a glance, at row size. "None of these" has no photo. */
export const CONDITION_PHOTO: Record<Exclude<ConditionId, 'none'>, PairedPhotoKey> = {
  type2_diabetes: 'row_diabetes', // testing a fingertip with a glucose meter
  prediabetes: 'row_prediabetes', // weighing up a spoon of sugar
  obesity: 'row_weight', // fuller-bodied adult, face in frame
  hypertension: 'row_pressure', // arm cuff and monitor
  high_cholesterol: 'row_cholesterol', // holding a red heart
  pcos: 'row_pcos', // hands on lower abdomen
  hypothyroid: 'row_thyroid', // fingertips on the throat
  asthma: 'row_asthma', // inhaler
  anxiety: 'row_anxiety', // fingertips on the temples
};

export type ProgramPhotoKey = 'press' | 'squat' | 'strength' | 'row' | 'stretch' | 'run' | 'deadlift' | 'hiit_hd' | 'kettlebell';

export function programPhoto(key: ProgramPhotoKey | string) {
  if (key in photos) return photos[key as PhotoKey];
  return photos.press;
}

/**
 * Dedicated cinematic heroes for multi-week journeys (see theme/FLEX_JOURNEY_STILL.md).
 * Fat-to-fit and outcome stories — never generic curl / condition leftovers.
 */
export const journeyPhotos = {
  '90-days-hot': require('../../assets/photos/journeys/90-days-hot.jpg'),
  'sugar-steady-12': require('../../assets/photos/journeys/sugar-steady-12.jpg'),
  'desi-plate-reset': require('../../assets/photos/journeys/desi-plate-reset.jpg'),
  'lean-strong-8': require('../../assets/photos/journeys/lean-strong-8.jpg'),
  'home-shape-60': require('../../assets/photos/journeys/home-shape-60.jpg'),
  'heart-light-pace': require('../../assets/photos/journeys/heart-light-pace.jpg'),
  'pcos-steady': require('../../assets/photos/journeys/pcos-steady.jpg'),
  'beginner-rebuild-6': require('../../assets/photos/journeys/beginner-rebuild-6.jpg'),
} as const;

export type JourneyPhotoId = keyof typeof journeyPhotos;

/** The journey set was shot with one athlete; women get the same movement from the female set. */
const JOURNEY_MOVE: Partial<Record<JourneyPhotoId, ExercisePhotoId>> = {
  '90-days-hot': 'kettlebell-swing',
  'sugar-steady-12': 'farmer-carry',
  'lean-strong-8': 'dumbbell-shoulder-press',
  'home-shape-60': 'push-up',
  'heart-light-pace': 'step-up',
  'beginner-rebuild-6': 'bodyweight-squat',
};

export function journeyStill(journey: { id: string; photoKey: string }, sex?: AthleteSex | null) {
  // A food journey shows food.
  if (journey.id === 'desi-plate-reset') return pairedPhotos.stage_eating[athleteSex(sex)];
  const move = JOURNEY_MOVE[journey.id as JourneyPhotoId];
  if (move && athleteSex(sex) === 'female') return exercisePhoto(move, sex);
  if (journey.id in journeyPhotos) {
    return journeyPhotos[journey.id as JourneyPhotoId];
  }
  return programPhoto(journey.photoKey);
}

export function goalStillKey(goal: Goal): ExercisePhotoId {
  if (goal === 'strength') return 'barbell-squat';
  if (goal === 'fitness') return 'step-up';
  if (goal === 'composition') return 'kettlebell-swing';
  return 'bird-dog';
}

export function sessionPhoto(label: string) {
  const name = label.toLowerCase();
  if (name.includes('lower') || name.includes('squat') || name.includes('glute') || name.includes('leg')) return photos.squat;
  if (name.includes('upper') || name.includes('push') || name.includes('chest') || name.includes('press')) return photos.press;
  if (name.includes('recover') || name.includes('rest') || name.includes('stretch') || name.includes('mobility') || name.includes('yoga')) return photos.yoga_mat;
  if (name.includes('run') || name.includes('cardio') || name.includes('outdoor')) return photos.outdoor_run;
  if (name.includes('hiit') || name.includes('metcon') || name.includes('tabata')) return photos.hiit_hd;
  // Never use man_row.jpg — that file is a Turkish get-up, not a row.
  if (name.includes('kettle') && name.includes('row')) return exercisePhotos['kettlebell-row'];
  if (name.includes('kettle') && name.includes('goblet')) return exercisePhotos['kettlebell-goblet-squat'];
  if (name.includes('kettle') || name.includes('swing')) return exercisePhotos['kettlebell-swing'];
  if (name.includes('row') || name.includes('pull') || name.includes('back')) return exercisePhotos['one-arm-row'];
  if (name.includes('dead') || name.includes('hinge')) return photos.deadlift;
  if (name.includes('full') || name.includes('strength') || name.includes('power') || name.includes('barbell')) return photos.strength_bar;
  return photos.press;
}

export function mealPhotoKey(name: string): PhotoKey {
  const value = name.toLowerCase();
  if (value.includes('salmon') || value.includes('fish')) return 'salmon';
  if (value.includes('chicken') || value.includes('poultry')) return 'chicken';
  if (value.includes('smoothie') || value.includes('shake')) return 'smoothie';
  if (value.includes('salad') || value.includes('veg')) return 'salad_hd';
  if (value.includes('oat') || value.includes('yogurt') || value.includes('berry') || value.includes('breakfast')) return 'breakfast';
  if (value.includes('protein') || value.includes('meat') || value.includes('beef')) return 'protein_meal';
  return 'meal_bowl';
}

export function mealPhoto(name: string) {
  return photos[mealPhotoKey(name)];
}

/**
 * FLEX-themed generated exercise stills (see assets/photos/theme/FLEX_STILL_STYLE.md).
 * Prefer these over stock lifestyle photos for any exercise-facing UI.
 */
export const exercisePhotos = {
  'bodyweight-squat': require('../../assets/photos/exercises/bodyweight-squat.jpg'),
  'push-up': require('../../assets/photos/exercises/push-up.jpg'),
  'incline-push-up': require('../../assets/photos/exercises/incline-push-up.jpg'),
  'glute-bridge': require('../../assets/photos/exercises/glute-bridge.jpg'),
  'bird-dog': require('../../assets/photos/exercises/bird-dog.jpg'),
  'dead-bug': require('../../assets/photos/exercises/dead-bug.jpg'),
  plank: require('../../assets/photos/exercises/plank.jpg'),
  'calf-raise': require('../../assets/photos/exercises/calf-raise.jpg'),
  'walking-lunge': require('../../assets/photos/exercises/walking-lunge.jpg'),
  'step-up': require('../../assets/photos/exercises/step-up.jpg'),
  'goblet-squat': require('../../assets/photos/exercises/goblet-squat.jpg'),
  'dumbbell-rdl': require('../../assets/photos/exercises/dumbbell-rdl.jpg'),
  'dumbbell-press': require('../../assets/photos/exercises/dumbbell-press.jpg'),
  'one-arm-row': require('../../assets/photos/exercises/one-arm-row.jpg'),
  'dumbbell-shoulder-press': require('../../assets/photos/exercises/dumbbell-shoulder-press.jpg'),
  'split-squat': require('../../assets/photos/exercises/split-squat.jpg'),
  'farmer-carry': require('../../assets/photos/exercises/farmer-carry.jpg'),
  'band-row': require('../../assets/photos/exercises/band-row.jpg'),
  'band-pull-apart': require('../../assets/photos/exercises/band-pull-apart.jpg'),
  'lat-pulldown': require('../../assets/photos/exercises/lat-pulldown.jpg'),
  'seated-row': require('../../assets/photos/exercises/seated-row.jpg'),
  'leg-press': require('../../assets/photos/exercises/leg-press.jpg'),
  'barbell-squat': require('../../assets/photos/exercises/barbell-squat.jpg'),
  'barbell-bench': require('../../assets/photos/exercises/barbell-bench.jpg'),
  'hip-thrust': require('../../assets/photos/exercises/hip-thrust.jpg'),
  'lateral-raise': require('../../assets/photos/exercises/lateral-raise.jpg'),
  'bicep-curl': require('../../assets/photos/exercises/bicep-curl.jpg'),
  'tricep-extension': require('../../assets/photos/exercises/tricep-extension.jpg'),
  'reverse-lunge': require('../../assets/photos/exercises/reverse-lunge.jpg'),
  'side-plank': require('../../assets/photos/exercises/side-plank.jpg'),
  'mountain-climber': require('../../assets/photos/exercises/mountain-climber.jpg'),
  'jumping-jack': require('../../assets/photos/exercises/jumping-jack.jpg'),
  'wall-sit': require('../../assets/photos/exercises/wall-sit.jpg'),
  'good-morning': require('../../assets/photos/exercises/good-morning.jpg'),
  'chest-fly': require('../../assets/photos/exercises/chest-fly.jpg'),
  'face-pull': require('../../assets/photos/exercises/face-pull.jpg'),
  'kettlebell-row': require('../../assets/photos/exercises/kettlebell-row.jpg'),
  'kettlebell-goblet-squat': require('../../assets/photos/exercises/kettlebell-goblet-squat.jpg'),
  'kettlebell-swing': require('../../assets/photos/exercises/kettlebell-swing.jpg'),
} as const;

export type ExercisePhotoId = keyof typeof exercisePhotos;


/** Same catalog ids as `exercisePhotos`, shot with the female FLEX athlete. */
export const exercisePhotosFemale = {
  'bodyweight-squat': require('../../assets/photos/exercises/female/bodyweight-squat.jpg'),
  'push-up': require('../../assets/photos/exercises/female/push-up.jpg'),
  'incline-push-up': require('../../assets/photos/exercises/female/incline-push-up.jpg'),
  'glute-bridge': require('../../assets/photos/exercises/female/glute-bridge.jpg'),
  'bird-dog': require('../../assets/photos/exercises/female/bird-dog.jpg'),
  'dead-bug': require('../../assets/photos/exercises/female/dead-bug.jpg'),
  plank: require('../../assets/photos/exercises/female/plank.jpg'),
  'calf-raise': require('../../assets/photos/exercises/female/calf-raise.jpg'),
  'walking-lunge': require('../../assets/photos/exercises/female/walking-lunge.jpg'),
  'step-up': require('../../assets/photos/exercises/female/step-up.jpg'),
  'goblet-squat': require('../../assets/photos/exercises/female/goblet-squat.jpg'),
  'dumbbell-rdl': require('../../assets/photos/exercises/female/dumbbell-rdl.jpg'),
  'dumbbell-press': require('../../assets/photos/exercises/female/dumbbell-press.jpg'),
  'one-arm-row': require('../../assets/photos/exercises/female/one-arm-row.jpg'),
  'dumbbell-shoulder-press': require('../../assets/photos/exercises/female/dumbbell-shoulder-press.jpg'),
  'split-squat': require('../../assets/photos/exercises/female/split-squat.jpg'),
  'farmer-carry': require('../../assets/photos/exercises/female/farmer-carry.jpg'),
  'band-row': require('../../assets/photos/exercises/female/band-row.jpg'),
  'band-pull-apart': require('../../assets/photos/exercises/female/band-pull-apart.jpg'),
  'lat-pulldown': require('../../assets/photos/exercises/female/lat-pulldown.jpg'),
  'seated-row': require('../../assets/photos/exercises/female/seated-row.jpg'),
  'leg-press': require('../../assets/photos/exercises/female/leg-press.jpg'),
  'barbell-squat': require('../../assets/photos/exercises/female/barbell-squat.jpg'),
  'barbell-bench': require('../../assets/photos/exercises/female/barbell-bench.jpg'),
  'hip-thrust': require('../../assets/photos/exercises/female/hip-thrust.jpg'),
  'lateral-raise': require('../../assets/photos/exercises/female/lateral-raise.jpg'),
  'bicep-curl': require('../../assets/photos/exercises/female/bicep-curl.jpg'),
  'tricep-extension': require('../../assets/photos/exercises/female/tricep-extension.jpg'),
  'reverse-lunge': require('../../assets/photos/exercises/female/reverse-lunge.jpg'),
  'side-plank': require('../../assets/photos/exercises/female/side-plank.jpg'),
  'mountain-climber': require('../../assets/photos/exercises/female/mountain-climber.jpg'),
  'jumping-jack': require('../../assets/photos/exercises/female/jumping-jack.jpg'),
  'wall-sit': require('../../assets/photos/exercises/female/wall-sit.jpg'),
  'good-morning': require('../../assets/photos/exercises/female/good-morning.jpg'),
  'chest-fly': require('../../assets/photos/exercises/female/chest-fly.jpg'),
  'face-pull': require('../../assets/photos/exercises/female/face-pull.jpg'),
  'kettlebell-row': require('../../assets/photos/exercises/female/kettlebell-row.jpg'),
  'kettlebell-goblet-squat': require('../../assets/photos/exercises/female/kettlebell-goblet-squat.jpg'),
  'kettlebell-swing': require('../../assets/photos/exercises/female/kettlebell-swing.jpg'),
} as const;


export type AthleteSex = 'female' | 'male';

/** Null / unknown sex keeps the existing male stills (the original set). */
export function athleteSex(sex: AthleteSex | null | undefined): AthleteSex {
  return sex === 'female' ? 'female' : 'male';
}

/**
 * Short AI demos animated from the matching FLEX still (see theme/FLEX_VIDEO_STYLE.md).
 * Only ids present here have a clip; everything else keeps the DemoStill fallback.
 */
export const exerciseVideos = {
  'band-pull-apart': require('../../assets/photos/exercises/videos/band-pull-apart.mp4'),
  'band-row': require('../../assets/photos/exercises/videos/band-row.mp4'),
  'barbell-bench': require('../../assets/photos/exercises/videos/barbell-bench.mp4'),
  'barbell-squat': require('../../assets/photos/exercises/videos/barbell-squat.mp4'),
  'bicep-curl': require('../../assets/photos/exercises/videos/bicep-curl.mp4'),
  'bird-dog': require('../../assets/photos/exercises/videos/bird-dog.mp4'),
  'bodyweight-squat': require('../../assets/photos/exercises/videos/bodyweight-squat.mp4'),
  'calf-raise': require('../../assets/photos/exercises/videos/calf-raise.mp4'),
  'chest-fly': require('../../assets/photos/exercises/videos/chest-fly.mp4'),
  'dead-bug': require('../../assets/photos/exercises/videos/dead-bug.mp4'),
  'dumbbell-press': require('../../assets/photos/exercises/videos/dumbbell-press.mp4'),
  'dumbbell-rdl': require('../../assets/photos/exercises/videos/dumbbell-rdl.mp4'),
  'dumbbell-shoulder-press': require('../../assets/photos/exercises/videos/dumbbell-shoulder-press.mp4'),
  'face-pull': require('../../assets/photos/exercises/videos/face-pull.mp4'),
  'farmer-carry': require('../../assets/photos/exercises/videos/farmer-carry.mp4'),
  'glute-bridge': require('../../assets/photos/exercises/videos/glute-bridge.mp4'),
  'goblet-squat': require('../../assets/photos/exercises/videos/goblet-squat.mp4'),
  'good-morning': require('../../assets/photos/exercises/videos/good-morning.mp4'),
  'hip-thrust': require('../../assets/photos/exercises/videos/hip-thrust.mp4'),
  'incline-push-up': require('../../assets/photos/exercises/videos/incline-push-up.mp4'),
  'jumping-jack': require('../../assets/photos/exercises/videos/jumping-jack.mp4'),
  'kettlebell-goblet-squat': require('../../assets/photos/exercises/videos/kettlebell-goblet-squat.mp4'),
  'kettlebell-row': require('../../assets/photos/exercises/videos/kettlebell-row.mp4'),
  'kettlebell-swing': require('../../assets/photos/exercises/videos/kettlebell-swing.mp4'),
  'lat-pulldown': require('../../assets/photos/exercises/videos/lat-pulldown.mp4'),
  'lateral-raise': require('../../assets/photos/exercises/videos/lateral-raise.mp4'),
  'leg-press': require('../../assets/photos/exercises/videos/leg-press.mp4'),
  'mountain-climber': require('../../assets/photos/exercises/videos/mountain-climber.mp4'),
  'one-arm-row': require('../../assets/photos/exercises/videos/one-arm-row.mp4'),
  'plank': require('../../assets/photos/exercises/videos/plank.mp4'),
  'push-up': require('../../assets/photos/exercises/videos/push-up.mp4'),
  'reverse-lunge': require('../../assets/photos/exercises/videos/reverse-lunge.mp4'),
  'seated-row': require('../../assets/photos/exercises/videos/seated-row.mp4'),
  'side-plank': require('../../assets/photos/exercises/videos/side-plank.mp4'),
  'split-squat': require('../../assets/photos/exercises/videos/split-squat.mp4'),
  'step-up': require('../../assets/photos/exercises/videos/step-up.mp4'),
  'tricep-extension': require('../../assets/photos/exercises/videos/tricep-extension.mp4'),
  'walking-lunge': require('../../assets/photos/exercises/videos/walking-lunge.mp4'),
  'wall-sit': require('../../assets/photos/exercises/videos/wall-sit.mp4'),
} as const;

export type ExerciseVideoId = keyof typeof exerciseVideos;

/** Female athlete clips — same ids as `exerciseVideos` when a clip exists under videos/female/. */
export const exerciseVideosFemale: Partial<Record<ExerciseVideoId, number>> = {
  'band-pull-apart': require('../../assets/photos/exercises/videos/female/band-pull-apart.mp4'),
  'band-row': require('../../assets/photos/exercises/videos/female/band-row.mp4'),
  'barbell-bench': require('../../assets/photos/exercises/videos/female/barbell-bench.mp4'),
  'barbell-squat': require('../../assets/photos/exercises/videos/female/barbell-squat.mp4'),
  'bicep-curl': require('../../assets/photos/exercises/videos/female/bicep-curl.mp4'),
  'bird-dog': require('../../assets/photos/exercises/videos/female/bird-dog.mp4'),
  'bodyweight-squat': require('../../assets/photos/exercises/videos/female/bodyweight-squat.mp4'),
  'calf-raise': require('../../assets/photos/exercises/videos/female/calf-raise.mp4'),
  'chest-fly': require('../../assets/photos/exercises/videos/female/chest-fly.mp4'),
  'dead-bug': require('../../assets/photos/exercises/videos/female/dead-bug.mp4'),
  'dumbbell-press': require('../../assets/photos/exercises/videos/female/dumbbell-press.mp4'),
  'dumbbell-rdl': require('../../assets/photos/exercises/videos/female/dumbbell-rdl.mp4'),
  'dumbbell-shoulder-press': require('../../assets/photos/exercises/videos/female/dumbbell-shoulder-press.mp4'),
  'face-pull': require('../../assets/photos/exercises/videos/female/face-pull.mp4'),
  'farmer-carry': require('../../assets/photos/exercises/videos/female/farmer-carry.mp4'),
  'glute-bridge': require('../../assets/photos/exercises/videos/female/glute-bridge.mp4'),
  'goblet-squat': require('../../assets/photos/exercises/videos/female/goblet-squat.mp4'),
  'good-morning': require('../../assets/photos/exercises/videos/female/good-morning.mp4'),
  'hip-thrust': require('../../assets/photos/exercises/videos/female/hip-thrust.mp4'),
  'incline-push-up': require('../../assets/photos/exercises/videos/female/incline-push-up.mp4'),
  'jumping-jack': require('../../assets/photos/exercises/videos/female/jumping-jack.mp4'),
  'kettlebell-goblet-squat': require('../../assets/photos/exercises/videos/female/kettlebell-goblet-squat.mp4'),
  'kettlebell-row': require('../../assets/photos/exercises/videos/female/kettlebell-row.mp4'),
  'kettlebell-swing': require('../../assets/photos/exercises/videos/female/kettlebell-swing.mp4'),
  'lat-pulldown': require('../../assets/photos/exercises/videos/female/lat-pulldown.mp4'),
  'lateral-raise': require('../../assets/photos/exercises/videos/female/lateral-raise.mp4'),
  'leg-press': require('../../assets/photos/exercises/videos/female/leg-press.mp4'),
  'mountain-climber': require('../../assets/photos/exercises/videos/female/mountain-climber.mp4'),
  'one-arm-row': require('../../assets/photos/exercises/videos/female/one-arm-row.mp4'),
  'plank': require('../../assets/photos/exercises/videos/female/plank.mp4'),
  'push-up': require('../../assets/photos/exercises/videos/female/push-up.mp4'),
  'reverse-lunge': require('../../assets/photos/exercises/videos/female/reverse-lunge.mp4'),
  'seated-row': require('../../assets/photos/exercises/videos/female/seated-row.mp4'),
  'side-plank': require('../../assets/photos/exercises/videos/female/side-plank.mp4'),
  'split-squat': require('../../assets/photos/exercises/videos/female/split-squat.mp4'),
  'step-up': require('../../assets/photos/exercises/videos/female/step-up.mp4'),
  'tricep-extension': require('../../assets/photos/exercises/videos/female/tricep-extension.mp4'),
  'walking-lunge': require('../../assets/photos/exercises/videos/female/walking-lunge.mp4'),
  'wall-sit': require('../../assets/photos/exercises/videos/female/wall-sit.mp4'),
};

/**
 * Catalog ids without dedicated FLEX art yet → closest correct movement still/video.
 * Empty now that kettlebell exercises have dedicated stills/videos.
 */
export const EXERCISE_MEDIA_ALIASES: Record<string, ExercisePhotoId> = {};

export function resolveExerciseMediaId(id: string): string {
  return EXERCISE_MEDIA_ALIASES[id] ?? id;
}

export function hasExerciseVideo(id: string): boolean {
  return resolveExerciseMediaId(id) in exerciseVideos;
}

/**
 * Null when no demo clip exists for this athlete set — callers keep the still.
 * Female profiles never fall back to a male clip (wrong athlete).
 */
export function exerciseVideo(id: string, sex?: AthleteSex | null): number | null {
  const resolved = resolveExerciseMediaId(id);
  if (!(resolved in exerciseVideos)) return null;
  if (athleteSex(sex) === 'female') {
    return exerciseVideosFemale[resolved as ExerciseVideoId] ?? null;
  }
  return exerciseVideos[resolved as ExerciseVideoId];
}

function exercisePhoto(id: ExercisePhotoId, sex?: AthleteSex | null) {
  if (athleteSex(sex) === 'female') {
    return exercisePhotosFemale[id] ?? exercisePhotos[id];
  }
  return exercisePhotos[id];
}


/**
 * Curated hero still per program — must read as that workout (movement + intent),
 * and stay visually distinct from siblings that share the same exercise list order.
 * Never default to “first exercise id” alone; that clones Full Body Ignite onto Weekend Warrior, etc.
 */
export const PROGRAM_HERO_STILL: Record<string, ExercisePhotoId> = {
  'full-body-ignite': 'goblet-squat',
  'full-body-stretch': 'bird-dog',
  'morning-activation': 'incline-push-up',
  'home-zero-equipment': 'walking-lunge',
  'upper-sculpt': 'tricep-extension',
  'push-day-classic': 'chest-fly',
  'pull-day-thickness': 'lat-pulldown',
  'side-lunge-stretch': 'reverse-lunge',
  'lower-power': 'split-squat',
  'glute-focus': 'hip-thrust',
  'leg-day-machine': 'leg-press',
  'core-armor': 'side-plank',
  'abs-express': 'plank',
  'hiit-metcon-20': 'jumping-jack',
  'hiit-tabata-burn': 'mountain-climber',
  'strength-foundation': 'barbell-squat',
  'barbell-basics': 'barbell-bench',
  'dumbbell-only-hypertrophy': 'dumbbell-press',
  'desk-reset': 'band-pull-apart',
  'recovery-flow': 'dead-bug',
  'cardio-engine': 'step-up',
  'lunch-break-sweat': 'push-up',
  'beginner-full-body-a': 'incline-push-up',
  'beginner-full-body-b': 'bodyweight-squat',
  'athlete-conditioning': 'farmer-carry',
  'shoulder-stability': 'dumbbell-shoulder-press',
  'posterior-chain': 'good-morning',
  'hotel-room-express': 'calf-raise',
  'band-strength': 'band-row',
  'machine-full-gym': 'seated-row',
  'push-pull-legs-push': 'chest-fly',
  'push-pull-legs-pull': 'one-arm-row',
  'push-pull-legs-legs': 'walking-lunge',
  'evening-wind-down': 'glute-bridge',
  'power-upper-lower-upper': 'lateral-raise',
  'power-upper-lower-lower': 'reverse-lunge',
  'arms-pump': 'bicep-curl',
  'knee-friendly-lower': 'wall-sit',
  'posture-fixiq': 'face-pull',
  // Catch-up grind — hinge + load, not the same goblet squat as the Full Body Workout
  'weekend-warrior': 'dumbbell-rdl',
  'quick-core-carry': 'farmer-carry',
};

/** Label / focus keywords → preferred stills (order = preference). */
const STILL_HINTS: { match: RegExp; prefer: ExercisePhotoId[] }[] = [
  { match: /glute|hip thrust|bridge/, prefer: ['hip-thrust', 'glute-bridge', 'dumbbell-rdl'] },
  { match: /lower|leg|squat|quad/, prefer: ['barbell-squat', 'goblet-squat', 'leg-press', 'split-squat', 'walking-lunge'] },
  { match: /upper|push|press|chest|bench/, prefer: ['barbell-bench', 'dumbbell-press', 'chest-fly', 'push-up'] },
  { match: /pull|back|row|lat/, prefer: ['lat-pulldown', 'one-arm-row', 'seated-row', 'band-row'] },
  { match: /shoulder|posture/, prefer: ['face-pull', 'band-pull-apart', 'dumbbell-shoulder-press', 'lateral-raise'] },
  { match: /core|abs|plank/, prefer: ['side-plank', 'plank', 'dead-bug', 'mountain-climber'] },
  { match: /hiit|tabata|metcon|cardio|condition|sweat|burn/, prefer: ['jumping-jack', 'mountain-climber', 'farmer-carry', 'step-up'] },
  { match: /hinge|dead|rdl|posterior|warrior|catch/, prefer: ['dumbbell-rdl', 'good-morning', 'hip-thrust'] },
  { match: /arm|curl|pump/, prefer: ['bicep-curl', 'tricep-extension', 'lateral-raise'] },
  { match: /mobility|stretch|recover|wind|desk|yoga/, prefer: ['bird-dog', 'dead-bug', 'band-pull-apart', 'glute-bridge'] },
  { match: /carry/, prefer: ['farmer-carry', 'step-up'] },
  { match: /full.?body|ignite|foundation/, prefer: ['goblet-squat', 'barbell-squat', 'dumbbell-press'] },
];

function stillFromIds(ids: readonly string[]): ExercisePhotoId | null {
  for (const id of ids) {
    const resolved = resolveExerciseMediaId(id);
    if (resolved in exercisePhotos) return resolved as ExercisePhotoId;
  }
  return null;
}

/** Pick a still that fits the hint and exists in the session’s exercises when possible. */
export function pickFittingStill(hint: string, exerciseIds: readonly string[] = []): ExercisePhotoId | null {
  const hay = hint.toLowerCase();
  const available = exerciseIds
    .map((id) => resolveExerciseMediaId(id))
    .filter((id): id is ExercisePhotoId => id in exercisePhotos);
  const pool = available.length ? available : (Object.keys(exercisePhotos) as ExercisePhotoId[]);

  for (const rule of STILL_HINTS) {
    if (!rule.match.test(hay)) continue;
    for (const prefer of rule.prefer) {
      if (pool.includes(prefer)) return prefer;
      if (!available.length && prefer in exercisePhotos) return prefer;
    }
  }

  return available[0] ?? null;
}

/**
 * Program / library card art — curated hero when set, else a still that fits
 * title/focus from the program’s own exercises (never blindly the first id).
 */
export function programStill(program: {
  id?: string;
  title?: string;
  focus?: string;
  category?: string;
  exerciseIds: readonly string[];
  photoKey: string;
}, sex?: AthleteSex | null) {
  const curated = program.id ? PROGRAM_HERO_STILL[program.id] : undefined;
  if (curated) return exercisePhoto(curated, sex);

  const hint = [program.title, program.focus, program.category].filter(Boolean).join(' ');
  const fitted = pickFittingStill(hint, program.exerciseIds);
  if (fitted) return exercisePhoto(fitted, sex);

  const fallback = stillFromIds(program.exerciseIds);
  if (fallback) return exercisePhoto(fallback, sex);
  return programPhoto(program.photoKey);
}

/**
 * Today's plan / session hero — still must match the day label (lower/upper/hiit/…)
 * using planned exercise ids when present.
 */
export function sessionStill(label: string, exerciseIds?: readonly string[], sex?: AthleteSex | null) {
  // A catalog workout keeps its own photo. Logged labels can start with "Program · W2 · ".
  const title = label.split(' · ').at(-1);
  const program = PROGRAMS.find((item) => item.title === title);
  if (program) return programStill(program, sex);
  const fitted = pickFittingStill(label, exerciseIds ?? []);
  if (fitted) return exercisePhoto(fitted, sex);
  return sessionPhoto(label);
}

const restPhotos = {
  male: require('../../assets/photos/rest_day.jpg'),
  female: require('../../assets/photos/rest_day_female.jpg'),
} as const;

/** Rest-day hero — the athlete actually resting, never an exercise still. */
export function restStill(sex?: AthleteSex | null) {
  return restPhotos[athleteSex(sex)];
}

/** Stages that asked for an off-brand stock frame (a cat for sleep, red leggings for a watch) or a single-sex still. */
const PAIRED_STAGE: Record<string, PairedPhotoKey | undefined> = {
  sleep: 'stage_rest',
  night_rest: 'stage_rest',
  watch: 'stage_connect',
  weigh_in: 'stage_eating', // the calorie display question, not a scale
  stage_weigh: 'stage_weight',
  stage_measure: 'stage_tape',
  portrait: 'stage_name',
  yoga_mat: 'stage_health',
  mobility_yoga: 'stage_limits',
  squat: 'stage_limits', // the soreness question
};

/** Resolve a themed exercise still or a lifestyle photo key into an Image source. */
export function stillSource(key: string, sex?: AthleteSex | null) {
  const paired = PAIRED_STAGE[key];
  if (paired) return pairedPhotos[paired][athleteSex(sex)];
  if (key in pairedPhotos) return pairedPhotos[key as PairedPhotoKey][athleteSex(sex)];
  const resolved = resolveExerciseMediaId(key);
  if (resolved in exercisePhotos) return exercisePhoto(resolved as ExercisePhotoId, sex);
  if (key in photos) return photos[key as PhotoKey];
  // Poisoned lifestyle key — Turkish get-up, never show as a row.
  if (key === 'man_row') return exercisePhoto('one-arm-row', sex);
  return photos.woman_lift;
}

export function hasExercisePhoto(id: string): boolean {
  return resolveExerciseMediaId(id) in exercisePhotos;
}

/**
 * Prefer a real FLEX still when catalog art is missing, instead of stock Unsplash
 * files that often don't match the movement (especially man_row).
 */
export function themedExerciseFallback(name: string, muscle?: string, pattern?: string): ExercisePhotoId | null {
  const hay = `${name} ${muscle ?? ''} ${pattern ?? ''}`.toLowerCase();
  if (hay.includes('kettlebell-row') || (hay.includes('kettle') && hay.includes('row'))) {
    return 'kettlebell-row';
  }
  if (hay.includes('kettlebell-goblet') || (hay.includes('kettle') && hay.includes('goblet'))) {
    return 'kettlebell-goblet-squat';
  }
  if (hay.includes('kettlebell-swing') || (hay.includes('swing') && hay.includes('kettle'))) {
    return 'kettlebell-swing';
  }
  if (/\b(kettlebell[- ]?)?row\b/.test(hay) || hay.includes('one-arm-row') || hay.includes('seated-row') || hay.includes('band-row')) {
    return 'one-arm-row';
  }
  if (hay.includes('lat pulldown') || hay.includes('lat-pulldown') || (hay.includes('pulldown') && !hay.includes('lateral'))) {
    return 'lat-pulldown';
  }
  if (hay.includes('face pull') || hay.includes('face-pull') || hay.includes('pull-apart') || hay.includes('pull apart')) {
    return 'face-pull';
  }
  if (hay.includes('goblet')) return 'goblet-squat';
  if (hay.includes('swing')) {
    return 'kettlebell-swing';
  }
  if (hay.includes('hip thrust')) return 'hip-thrust';
  if (hay.includes('good morning')) return 'good-morning';
  if (/\brdl\b/.test(hay) || hay.includes('romanian')) return 'dumbbell-rdl';
  if (hay.includes('lateral raise') || hay.includes('lateral-raise')) return 'lateral-raise';
  if (hay.includes('curl') && !hay.includes('leg')) return 'bicep-curl';
  if (hay.includes('tricep')) return 'tricep-extension';
  if (hay.includes('chest fly') || hay.includes('chest-fly') || hay.includes('fly')) return 'chest-fly';
  if (hay.includes('bench')) return 'barbell-bench';
  if (hay.includes('shoulder press')) return 'dumbbell-shoulder-press';
  if (hay.includes('push-up') || hay.includes('push up')) return 'push-up';
  if (hay.includes('plank') && hay.includes('side')) return 'side-plank';
  if (hay.includes('plank')) return 'plank';
  if (hay.includes('bird')) return 'bird-dog';
  if (hay.includes('dead bug') || hay.includes('dead-bug')) return 'dead-bug';
  if (hay.includes('mountain') || hay.includes('climber')) return 'mountain-climber';
  if (hay.includes('farmer') || hay.includes('carry')) return 'farmer-carry';
  // Pattern-aware (avoid mapping every "pull" curl to a row).
  if (pattern === 'pull' && (muscle?.toLowerCase().includes('back') || hay.includes('back'))) return 'one-arm-row';
  if (pattern === 'hinge') return 'dumbbell-rdl';
  if (pattern === 'squat') return 'goblet-squat';
  if (pattern === 'push' && muscle?.toLowerCase().includes('chest')) return 'dumbbell-press';
  if (pattern === 'core') return 'plank';
  return null;
}

/** Heuristic lifestyle fallback when no FLEX still (or alias) exists. Never returns man_row. */
export function exerciseStillKey(name: string, muscle?: string, pattern?: string): PhotoKey {
  const hay = `${name} ${muscle ?? ''} ${pattern ?? ''}`.toLowerCase();
  // Hinge before glute/squat so kettlebell swing doesn't become squat stock.
  if (hay.includes('dead') || hay.includes('rdl') || hay.includes('hinge') || hay.includes('good morning') || hay.includes('hip thrust') || hay.includes('swing')) {
    return 'deadlift';
  }
  if (hay.includes('squat') || hay.includes('lunge') || hay.includes('step-up') || hay.includes('wall sit') || hay.includes('leg press')) {
    return 'squat';
  }
  if (hay.includes('jack') || hay.includes('burpee') || hay.includes('climber') || hay.includes('hiit')) return 'hiit_hd';
  if (hay.includes('run') || hay.includes('cardio') || hay.includes('bike') || hay.includes('jump')) return 'outdoor_run';
  if (
    hay.includes('stretch') ||
    hay.includes('mobility') ||
    hay.includes('yoga') ||
    hay.includes('core') ||
    hay.includes('plank') ||
    hay.includes('bird') ||
    hay.includes('dead bug') ||
    hay.includes('bridge')
  ) {
    return 'yoga_mat';
  }
  if (hay.includes('carry') || hay.includes('farmer') || hay.includes('grip')) return 'kettlebell';
  if (hay.includes('press') || hay.includes('bench') || hay.includes('chest') || hay.includes('push') || hay.includes('fly')) return 'press';
  if (hay.includes('shoulder') || hay.includes('raise') || hay.includes('curl') || hay.includes('tricep') || hay.includes('barbell')) {
    return 'strength_bar';
  }
  // Rows / pulls: callers should prefer themedExerciseFallback; stock deadlift is safer than man_row.
  if (/\brow\b/.test(hay) || hay.includes('pulldown') || (hay.includes('back') && pattern === 'pull')) return 'deadlift';
  return 'woman_lift';
}

export function exerciseStill(idOrName: string, muscle?: string, pattern?: string, sex?: AthleteSex | null) {
  const resolved = resolveExerciseMediaId(idOrName);
  if (resolved in exercisePhotos) return exercisePhoto(resolved as ExercisePhotoId, sex);
  const themed = themedExerciseFallback(idOrName, muscle, pattern);
  if (themed) return exercisePhoto(themed, sex);
  return photos[exerciseStillKey(idOrName, muscle, pattern)];
}

/**
 * One photoreal figure with a single muscle group lit in lime, keyed by the catalog's
 * `primaryMuscle` label. Baked by `scripts/bake-muscle-stills.py` from two source photos,
 * so the athlete is identical in every still and only the lit region changes.
 */
export const musclePhotos = {
  chest: require('../../assets/photos/muscles/chest.jpg'),
  shoulders: require('../../assets/photos/muscles/shoulders.jpg'),
  biceps: require('../../assets/photos/muscles/biceps.jpg'),
  triceps: require('../../assets/photos/muscles/triceps.jpg'),
  grip: require('../../assets/photos/muscles/grip.jpg'),
  core: require('../../assets/photos/muscles/core.jpg'),
  'upper back': require('../../assets/photos/muscles/upper-back.jpg'),
  back: require('../../assets/photos/muscles/back.jpg'),
  glutes: require('../../assets/photos/muscles/glutes.jpg'),
  quads: require('../../assets/photos/muscles/quads.jpg'),
  hamstrings: require('../../assets/photos/muscles/hamstrings.jpg'),
  calves: require('../../assets/photos/muscles/calves.jpg'),
  'full body': require('../../assets/photos/muscles/full-body.jpg'),
};

export const musclePhotosFemale = {
  chest: require('../../assets/photos/muscles/female/chest.jpg'),
  shoulders: require('../../assets/photos/muscles/female/shoulders.jpg'),
  biceps: require('../../assets/photos/muscles/female/biceps.jpg'),
  triceps: require('../../assets/photos/muscles/female/triceps.jpg'),
  grip: require('../../assets/photos/muscles/female/grip.jpg'),
  core: require('../../assets/photos/muscles/female/core.jpg'),
  'upper back': require('../../assets/photos/muscles/female/upper-back.jpg'),
  back: require('../../assets/photos/muscles/female/back.jpg'),
  glutes: require('../../assets/photos/muscles/female/glutes.jpg'),
  quads: require('../../assets/photos/muscles/female/quads.jpg'),
  hamstrings: require('../../assets/photos/muscles/female/hamstrings.jpg'),
  calves: require('../../assets/photos/muscles/female/calves.jpg'),
  'full body': require('../../assets/photos/muscles/female/full-body.jpg'),
};

/** Null when the label has no baked still — callers leave the picture out rather than show the wrong muscle. */
export function muscleStill(primaryMuscle: string, sex?: AthleteSex | null) {
  const key = primaryMuscle.trim().toLowerCase();
  const set = athleteSex(sex) === 'female' ? musclePhotosFemale : musclePhotos;
  return Object.prototype.hasOwnProperty.call(set, key) ? set[key as keyof typeof set] : null;
}

export function progressActionPhoto(label: string) {
  const value = label.toLowerCase();
  if (value.includes('photo')) return photos.avatar_hd;
  if (value.includes('weight') || value.includes('measure')) return photos.weigh_in;
  if (value.includes('activ') || value === 'run') return photos.outdoor_run;
  if (value.includes('week') || value.includes('insight')) return photos.night_rest;
  if (value.includes('achieve') || value.includes('badge') || value.includes('streak')) return photos.hiit_hd;
  if (value.includes('challenge')) return photos.strength_bar;
  return photos.watch;
}
