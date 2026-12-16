import type { Equipment, Experience } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import {
  Beat,
  MarqueeChoice,
  NumeralChoice,
  PosterChoice,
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
  type PosterOption,
} from '@/src/ui/cinematic';
import { GoalGlyph } from '@/src/ui/media';
import { equipmentPhotoKey } from '@/src/ui/photos';

const BEATS: readonly IntakeBeat[] = ['equipment', 'days', 'minutes', 'experience'];

const EQUIPMENT: (PosterOption<Kit> & { equipment: Equipment[] })[] = [
  { value: 'gym', equipment: ['dumbbells', 'barbell', 'kettlebell', 'machines'], label: 'Full gym', detail: 'Barbells, kettlebells, machines, and free weights', photo: equipmentPhotoKey('gym'), glyph: (color) => <GoalGlyph kind="gym" color={color} size={18} /> },
  { value: 'dumbbells', equipment: ['dumbbells', 'kettlebell'], label: 'Dumbbells / KB', detail: 'Home or hotel-friendly loads', photo: equipmentPhotoKey('dumbbells'), glyph: (color) => <GoalGlyph kind="dumbbells" color={color} size={18} /> },
  { value: 'bodyweight', equipment: [], label: 'Bodyweight', detail: 'No gear required', photo: equipmentPhotoKey('bodyweight'), glyph: (color) => <GoalGlyph kind="bodyweight" color={color} size={18} /> },
  { value: 'bands', equipment: ['bands'], label: 'Bands', detail: 'Light resistance anywhere', photo: equipmentPhotoKey('bands'), glyph: (color) => <GoalGlyph kind="bands" color={color} size={18} /> },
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
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id={beat} {...intake.cta(beat, story)} onPress={advance} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'equipment' ? <PosterChoice label="Equipment" options={EQUIPMENT} value={kit} onChange={setKit} /> : null}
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
