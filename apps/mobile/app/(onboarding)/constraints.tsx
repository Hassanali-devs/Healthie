import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, PosterChoice, Stage, StageCTA, intake, leaveStage, storyOf, type PosterOption } from '@/src/ui/cinematic';

/** Each still shows the joint it protects: bent knees over a bar, a loaded hinge, an overhead reach, weight on the hands. */
const TAGS: PosterOption<string>[] = [
  { value: 'knee', label: 'Knees', detail: 'Avoid deep knee bending', photo: 'kettlebell' },
  { value: 'back', label: 'Lower back', detail: 'Avoid loaded hinging', photo: 'deadlift' },
  { value: 'shoulder', label: 'Shoulders', detail: 'Avoid overhead pressing', photo: 'join_gates' },
  { value: 'wrist', label: 'Wrists', detail: 'Avoid loaded wrists', photo: 'coach_hd' },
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
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('guardrails', story)}
      echo={intake.echo('guardrails', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id="guardrails" {...intake.cta('guardrails', story)} onPress={next} />}
    >
      <PosterChoice label="Movements to avoid" options={TAGS} value={tags} onChange={toggle} multiple />
      <FinePrint title="Pain is a stop sign">If a movement hurts, skip it. This screen does not clear you to train.</FinePrint>
    </Stage>
  );
}
