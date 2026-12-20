import { athleteSex, exercisePhotosFemale, pairedPhotos, photos, type AthleteSex } from '@/src/ui/photos';

const male = {
  weigh: photos.progress_weigh,
  measure: photos.progress_measure,
  photo: photos.progress_photo,
  weekly: photos.progress_weekly,
  analytics: photos.progress_analytics,
  records: photos.progress_records,
  runs: photos.progress_runs,
  achievements: photos.progress_achievements,
  challenges: photos.progress_challenges,
  body: photos.progress_body,
};

const female: typeof male = {
  weigh: pairedPhotos.stage_weight.female,
  measure: pairedPhotos.stage_units.female,
  photo: pairedPhotos.stage_age.female,
  weekly: pairedPhotos.stage_timeline.female, // ticking off a training calendar
  analytics: pairedPhotos.stage_connect.female,
  records: exercisePhotosFemale['dumbbell-rdl'],
  runs: photos.progress_runs_female,
  achievements: pairedPhotos.stage_name.female,
  challenges: exercisePhotosFemale['kettlebell-swing'],
  body: pairedPhotos.stage_weight.female,
};

/** Progress tab photos for the person's sex. */
export function progressPhotos(sex?: AthleteSex | null) {
  return athleteSex(sex) === 'female' ? female : male;
}
