import { CONDITIONS, normalizeConditions, type ConditionId } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, PhotoListChoice, Stage, StageCTA, intake, leaveStage, storyOf, type PhotoListOption } from '@/src/ui/cinematic';
import { CONDITION_PHOTO } from '@/src/ui/photos';

const NONE: PhotoListOption<ConditionId> = { value: 'none', label: 'None of these', detail: 'You can add one later in Settings' };

/** "None" leads the list, so most people can answer without scrolling past nine conditions. */
const OPTIONS: PhotoListOption<ConditionId>[] = [
  NONE,
  ...CONDITIONS.flatMap(({ id, label, detail }) => (id === 'none' ? [] : [{ value: id, label, detail, photo: CONDITION_PHOTO[id] }])),
];

export default function ConditionsScreen() {
  const { db, account, profile, refresh } = useApp();
  const [ids, setIds] = useState<ConditionId[]>(() => normalizeConditions(profile?.conditionIds ?? []));
  const story = { ...storyOf(profile, account), conditionIds: ids };
  const { chapter, step } = intake.position('conditions');

  function toggle(id: ConditionId) {
    setIds((current) => {
      if (id === 'none') return current.includes('none') ? [] : ['none'];
      const withoutNone = current.filter((item) => item !== 'none');
      return withoutNone.includes(id) ? withoutNone.filter((item) => item !== id) : [...withoutNone, id];
    });
  }

  async function next() {
    if (!db || !account || !ids.length) return;
    await saveProfile(db, {
      ...(profile ?? emptyProfile(account.id)),
      conditionIds: normalizeConditions(ids),
    });
    await refresh();
    if (profile?.onboardingComplete) {
      leaveStage();
      return;
    }
    router.push('/(onboarding)/medications');
  }

  return (
    <Stage
      photo={intake.backdrop('conditions', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('conditions', story)}
      echo={intake.echo('conditions', story)}
      onBack={leaveStage}
      heroShare={0.66}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id="conditions" {...intake.cta('conditions', story)} onPress={next} disabled={!ids.length} />}
    >
      <PhotoListChoice label="Health conditions" options={OPTIONS} value={ids} onChange={toggle} multiple sex={story.sex} />
      <FinePrint title="Lifestyle context only">
        FLEX uses this to shape training, fuel and coaching. It does not diagnose, treat, or replace your clinician.
      </FinePrint>
    </Stage>
  );
}
