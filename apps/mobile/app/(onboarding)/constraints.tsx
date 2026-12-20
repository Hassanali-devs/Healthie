import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, PhotoListChoice, Stage, StageCTA, intake, leaveStage, storyOf, type PhotoListOption } from '@/src/ui/cinematic';

/** Each photo shows a hand on the exact spot being protected. */
const TAGS: PhotoListOption<string>[] = [
  { value: 'knee', label: 'Knees', detail: 'Avoid deep knee bending', photo: 'row_knee' },
  { value: 'back', label: 'Lower back', detail: 'Avoid loaded hinging', photo: 'row_back' },
  { value: 'shoulder', label: 'Shoulders', detail: 'Avoid overhead pressing', photo: 'row_shoulder' },
  { value: 'wrist', label: 'Wrists', detail: 'Avoid loaded wrists', photo: 'row_wrist' },
];

export default function Constraints() {
  const { db, account, profile, refresh } = useApp();
  const [tags, setTags] = useState<string[]>(profile?.limitationTags ?? []);
  const story = { ...storyOf(profile, account), limitationTags: tags };
  const { chapter, step } = intake.position('guardrails');

  function toggle(id: string) {
    setTags((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function next() {
    if (!db || !account) return;
    await saveProfile(db, { ...(profile ?? emptyProfile(account.id)), limitationTags: tags });
    await refresh();
    router.push('/(onboarding)/nutrition');
  }

  return (
    <Stage
      photo={intake.backdrop('guardrails', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('guardrails', story)}
      echo={intake.echo('guardrails', story)}
      onBack={leaveStage}
      heroShare={0.56}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id="guardrails" {...intake.cta('guardrails', story)} onPress={next} />}
    >
      <PhotoListChoice label="Movements to avoid" options={TAGS} value={tags} onChange={toggle} multiple sex={story.sex} />
      <FinePrint title="Pain is a stop sign">If a movement hurts, skip it. This screen does not clear you to train.</FinePrint>
    </Stage>
  );
}
