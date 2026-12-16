import type { ConditionId, Goal } from '@flex/fitness-engine';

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

  // Health-map condition cues (lifestyle coaching angles — not clinical imagery)
  cond_diabetes: require('../../assets/photos/cond_diabetes.jpg'),
  cond_prediabetes: require('../../assets/photos/cond_prediabetes.jpg'),
  cond_weight: require('../../assets/photos/cond_weight.jpg'),
  cond_pressure: require('../../assets/photos/cond_pressure.jpg'),
  cond_cholesterol: require('../../assets/photos/cond_cholesterol.jpg'),
  cond_pcos: require('../../assets/photos/cond_pcos.jpg'),
  cond_thyroid: require('../../assets/photos/cond_thyroid.jpg'),
  cond_asthma: require('../../assets/photos/cond_asthma.jpg'),
  cond_anxiety: require('../../assets/photos/cond_anxiety.jpg'),
  cond_none: require('../../assets/photos/cond_none.jpg'),
} as const;

export type PhotoKey = keyof typeof photos;

/**
 * Lifestyle cues that match each coaching angle — fuel, pacing, recovery —
 * not gym-flex leftovers and never clinical/symptom imagery.
 */
export const CONDITION_PHOTO: Record<ConditionId, PhotoKey> = {
  type2_diabetes: 'cond_diabetes', // balanced plate → glucose-aware fuel
  prediabetes: 'cond_prediabetes', // steady smoothie/fuel habits
  obesity: 'cond_weight', // sustainable everyday movement
  hypertension: 'cond_pressure', // calm lower-intensity practice
  high_cholesterol: 'cond_cholesterol', // heart-forward food
  pcos: 'cond_pcos', // consistent movement practice
  hypothyroid: 'cond_thyroid', // quiet rest / energy-aware days
  asthma: 'cond_asthma', // open-air breathing room
  anxiety: 'cond_anxiety', // recovery rest
  none: 'cond_none', // clear path, no clinical tags
};

export function conditionPhotoKey(id: string): PhotoKey | null {
  return (CONDITION_PHOTO as Record<string, PhotoKey | undefined>)[id] ?? null;
}

export type ProgramPhotoKey = 'press' | 'squat' | 'strength' | 'row' | 'stretch' | 'run' | 'deadlift' | 'hiit_hd' | 'kettlebell';

export function programPhoto(key: ProgramPhotoKey | string) {
  if (key in photos) return photos[key as PhotoKey];
  return photos.press;
}

/** Hero stills for multi-week transformation journeys. */
const JOURNEY_HERO_STILL: Record<string, PhotoKey> = {
  '90-days-hot': 'composition_lift',
  'sugar-steady-12': 'cond_diabetes',
  'desi-plate-reset': 'cond_weight',
  'lean-strong-8': 'strength',
  'home-shape-60': 'equip_body',
  'heart-light-pace': 'cond_pressure',
  'pcos-steady': 'cond_pcos',
  'beginner-rebuild-6': 'mobility_yoga',
};

export function journeyStill(journey: { id: string; photoKey: string }) {
  const curated = JOURNEY_HERO_STILL[journey.id];
  if (curated) return photos[curated];
  return programPhoto(journey.photoKey);
}

export function goalPhotoKey(goal: Goal): PhotoKey {
  if (goal === 'strength') return 'strength_bar';
  if (goal === 'fitness') return 'fitness_run';
  if (goal === 'composition') return 'composition_lift';
  return 'mobility_yoga';
}

export function goalPhoto(goal: Goal) {
  return photos[goalPhotoKey(goal)];
}

export function equipmentPhotoKey(id: string): PhotoKey {
  if (id === 'gym') return 'equip_gym';
  if (id === 'dumbbells') return 'equip_dumbbells';
  if (id === 'bodyweight') return 'equip_body';
  if (id === 'bands') return 'equip_bands';
  return 'equip_gym';
}

export function equipmentPhoto(id: string) {
  return photos[equipmentPhotoKey(id)];
}

export function sessionPhoto(label: string) {
  const name = label.toLowerCase();
  if (name.includes('lower') || name.includes('squat') || name.includes('glute') || name.includes('leg')) return photos.squat;
  if (name.includes('upper') || name.includes('push') || name.includes('chest') || name.includes('press')) return photos.press;
  if (name.includes('recover') || name.includes('rest') || name.includes('stretch') || name.includes('mobility') || name.includes('yoga')) return photos.yoga_mat;
  if (name.includes('run') || name.includes('cardio') || name.includes('outdoor')) return photos.outdoor_run;
  if (name.includes('hiit') || name.includes('metcon') || name.includes('tabata')) return photos.hiit_hd;
  if (name.includes('row') || name.includes('pull') || name.includes('back')) return photos.man_row;
  if (name.includes('dead') || name.includes('hinge')) return photos.deadlift;
  if (name.includes('kettle') || name.includes('swing')) return photos.kettlebell;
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
} as const;


export type AthleteSex = 'female' | 'male';

/** Null / unknown sex keeps the existing male stills (the original set). */
export function athleteSex(sex: AthleteSex | null | undefined): AthleteSex {
  return sex === 'female' ? 'female' : 'male';
}

function exercisePhoto(id: ExercisePhotoId, sex?: AthleteSex | null) {
  return athleteSex(sex) === 'female' ? exercisePhotosFemale[id] : exercisePhotos[id];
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
  // Catch-up grind — hinge + load, not the same goblet squat as Full Body Ignite
  'weekend-warrior': 'dumbbell-rdl',
  'quick-core-carry': 'plank',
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
    if (hasExercisePhoto(id)) return id;
  }
  return null;
}

/** Pick a still that fits the hint and exists in the session’s exercises when possible. */
export function pickFittingStill(hint: string, exerciseIds: readonly string[] = []): ExercisePhotoId | null {
  const hay = hint.toLowerCase();
  const available = exerciseIds.filter(hasExercisePhoto) as ExercisePhotoId[];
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
  const fitted = pickFittingStill(label, exerciseIds ?? []);
  if (fitted) return exercisePhoto(fitted, sex);
  return sessionPhoto(label);
}

/** Resolve a themed exercise still or a lifestyle photo key into an Image source. */
export function stillSource(key: string, sex?: AthleteSex | null) {
  if (key in exercisePhotos) return exercisePhoto(key as ExercisePhotoId, sex);
  if (key in photos) return photos[key as PhotoKey];
  return photos.woman_lift;
}

export function hasExercisePhoto(id: string): id is ExercisePhotoId {
  return id in exercisePhotos;
}

/** Heuristic fallback when an exercise id has no generated still yet. */
export function exerciseStillKey(name: string, muscle?: string, pattern?: string): PhotoKey {
  const hay = `${name} ${muscle ?? ''} ${pattern ?? ''}`.toLowerCase();
  if (hay.includes('squat') || hay.includes('leg') || hay.includes('glute') || hay.includes('lunge') || hay.includes('step-up') || hay.includes('wall sit')) return 'squat';
  if (hay.includes('row') || hay.includes('pull') || hay.includes('back') || hay.includes('lat') || hay.includes('face pull')) return 'man_row';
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
  if (hay.includes('dead') || hay.includes('rdl') || hay.includes('hinge') || hay.includes('good morning') || hay.includes('hip thrust')) return 'deadlift';
  if (hay.includes('carry') || hay.includes('farmer') || hay.includes('kettle') || hay.includes('grip')) return 'kettlebell';
  if (hay.includes('press') || hay.includes('bench') || hay.includes('chest') || hay.includes('push') || hay.includes('fly')) return 'press';
  if (hay.includes('shoulder') || hay.includes('raise') || hay.includes('curl') || hay.includes('tricep') || hay.includes('barbell')) return 'strength_bar';
  return 'woman_lift';
}

export function exerciseStill(idOrName: string, muscle?: string, pattern?: string, sex?: AthleteSex | null) {
  if (hasExercisePhoto(idOrName)) return exercisePhoto(idOrName, sex);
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
  if (value.includes('activ')) return photos.outdoor_run;
  if (value.includes('week') || value.includes('insight')) return photos.night_rest;
  return photos.watch;
}
