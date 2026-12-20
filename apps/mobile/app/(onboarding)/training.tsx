import type { Equipment, Experience } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import {
  Beat,
  MarqueeChoice,
  NumeralChoice,
  PhotoListChoice,
  Stage,
  StageCTA,
  intake,
  kitFromEquipment,
  leaveStage,
  storyOf,
  useBeats,
  type ChoiceOption,
  type IntakeBeat,
  type Kit,
  type PhotoListOption,
} from '@/src/ui/cinematic';
import { hasExercisePhoto } from '@/src/ui/photos';

const BEATS: readonly IntakeBeat[] = ['equipment', 'days', 'minutes', 'experience'];

const EQUIPMENT: (PhotoListOption<Kit> & { equipment: Equipment[] })[] = [
  { value: 'gym', equipment: ['dumbbells', 'barbell', 'kettlebell', 'machines'], label: 'Full gym', detail: 'Barbells, kettlebells, machines, and free weights', photo: 'row_gym' },
  { value: 'dumbbells', equipment: ['dumbbells', 'kettlebell'], label: 'Dumbbells / KB', detail: 'Home or hotel-friendly loads', photo: 'row_dumbbells' },
  { value: 'bodyweight', equipment: [], label: 'Bodyweight', detail: 'No gear required', photo: 'row_bodyweight' },
  { value: 'bands', equipment: ['bands'], label: 'Bands', detail: 'Light resistance anywhere', photo: 'row_bands' },
];

const DAYS: number[] = [2, 3, 4, 5, 6];
const MINUTES: number[] = [30, 45, 60];

const EXPERIENCE: ChoiceOption<Experience>[] = [
  { value: 'beginner', label: 'Beginner', detail: 'New to structured training, or easing back in' },
  { value: 'intermediate', label: 'Intermediate', detail: 'Training regularly and comfortable with the basics' },
  { value: 'advanced', label: 'Advanced', detail: 'Years of consistent, structured training' },
];

export default function Training() {
  const { db, account, profile, refresh } = useApp();
  const pager = useBeats(BEATS);
  const [kit, setKit] = useState<Kit>(profile?.daysPerWeek ? kitFromEquipment(profile.equipment) : 'dumbbells');
  const [days, setDays] = useState(profile?.daysPerWeek ?? 4);
  const [minutes, setMinutes] = useState(profile?.sessionMinutes ?? 45);
  const [experience, setExperience] = useState<Experience>(profile?.experience ?? 'beginner');
  const { beat } = pager;
  const story = { ...storyOf(profile, account), kit, daysPerWeek: days, sessionMinutes: minutes, experience };
  const { chapter, step } = intake.position(beat);

  async function save() {
    if (!db || !account) return;
    if (!Number.isInteger(days) || days < 2 || days > 6) return;
    if (![30, 45, 60].includes(minutes)) return;
    const equipment = EQUIPMENT.find((item) => item.value === kit)?.equipment ?? [];
    await saveProfile(db, { ...(profile ?? emptyProfile(account.id)), equipment, daysPerWeek: days, sessionMinutes: minutes, experience });
    await refresh();
    router.push('/(onboarding)/constraints');
  }

  function advance() {
    if (pager.atEnd) return save();
    pager.next();
  }

  return (
    <Stage
      photo={intake.backdrop(beat, story)}
      poster={hasExercisePhoto(intake.backdrop(beat, story))}
      posterLift={beat === 'equipment' ? 78 : beat === 'experience' ? 48 : 0}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      heroShare={beat === 'equipment' ? 0.56 : 0}
      onBack={pager.atStart ? leaveStage : pager.back}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id={beat} {...intake.cta(beat, story)} onPress={advance} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'equipment' ? <PhotoListChoice label="Equipment" options={EQUIPMENT} value={kit} onChange={setKit} sex={story.sex} /> : null}
        {beat === 'days' ? (
          <NumeralChoice label="Training days per week" options={DAYS} value={days} onChange={setDays} caption="days a week" describe={(value) => `${value} days a week`} />
        ) : null}
        {beat === 'minutes' ? (
          <NumeralChoice label="Session length" options={MINUTES} value={minutes} onChange={setMinutes} caption="minutes a session" describe={(value) => `${value} minutes`} />
        ) : null}
        {beat === 'experience' ? <MarqueeChoice label="Experience" options={EXPERIENCE} value={experience} onChange={setExperience} /> : null}
      </Beat>
    </Stage>
  );
}
