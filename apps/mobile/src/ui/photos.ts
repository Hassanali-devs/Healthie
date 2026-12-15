import type { Goal } from '@formiq/fitness-engine';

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

  // Equipment
  equip_gym: require('../../assets/photos/equip_gym.jpg'),
  equip_dumbbells: require('../../assets/photos/equip_dumbbells.jpg'),
  equip_body: require('../../assets/photos/equip_body.jpg'),
  equip_bands: require('../../assets/photos/equip_bands.jpg'),

  // Program / session stills
  press: require('../../assets/photos/press.jpg'),
  squat: require('../../assets/photos/squat.jpg'),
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
  salmon: require('../../assets/photos/salmon.jpg'),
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
  portrait: require('../../assets/photos/portrait.jpg'),
} as const;

export type PhotoKey = keyof typeof photos;

export type ProgramPhotoKey = 'press' | 'squat' | 'strength' | 'row' | 'stretch' | 'run' | 'deadlift' | 'hiit_hd' | 'kettlebell';

export function programPhoto(key: ProgramPhotoKey | string) {
  if (key in photos) return photos[key as PhotoKey];
  return photos.press;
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
  if (name.includes('recover') || name.includes('rest') || name.includes('stretch') || name.includes('mobility') || name.includes('yoga')) return photos.yoga_mat;
  if (name.includes('run') || name.includes('cardio') || name.includes('outdoor')) return photos.outdoor_run;
  if (name.includes('hiit') || name.includes('metcon') || name.includes('tabata')) return photos.hiit_hd;
  if (name.includes('row') || name.includes('pull') || name.includes('back')) return photos.man_row;
  if (name.includes('dead') || name.includes('hinge')) return photos.deadlift;
  if (name.includes('kettle') || name.includes('swing')) return photos.kettlebell;
  if (name.includes('strength') || name.includes('power') || name.includes('barbell')) return photos.strength_bar;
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

export function exerciseStillKey(name: string, muscle?: string): PhotoKey {
  const hay = `${name} ${muscle ?? ''}`.toLowerCase();
  if (hay.includes('squat') || hay.includes('leg') || hay.includes('glute') || hay.includes('lunge')) return 'squat';
  if (hay.includes('row') || hay.includes('pull') || hay.includes('back') || hay.includes('lat')) return 'man_row';
  if (hay.includes('run') || hay.includes('cardio') || hay.includes('bike') || hay.includes('jump')) return 'outdoor_run';
  if (hay.includes('hiit') || hay.includes('burpee')) return 'hiit_hd';
  if (hay.includes('stretch') || hay.includes('mobility') || hay.includes('yoga') || hay.includes('core')) return 'yoga_mat';
  if (hay.includes('dead')) return 'deadlift';
  if (hay.includes('kettle')) return 'kettlebell';
  if (hay.includes('press') || hay.includes('bench') || hay.includes('chest')) return 'press';
  if (hay.includes('strength') || hay.includes('barbell') || hay.includes('curl')) return 'strength_bar';
  return 'woman_lift';
}

export function exerciseStill(name: string, muscle?: string) {
  return photos[exerciseStillKey(name, muscle)];
}

export function progressActionPhoto(label: string) {
  const value = label.toLowerCase();
  if (value.includes('photo')) return photos.avatar_hd;
  if (value.includes('weight') || value.includes('measure')) return photos.weigh_in;
  if (value.includes('activ')) return photos.outdoor_run;
  if (value.includes('week') || value.includes('insight')) return photos.night_rest;
  return photos.watch;
}
