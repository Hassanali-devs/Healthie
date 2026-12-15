import { CONDITIONS, normalizeConditions, type ConditionId } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, PosterChoice, Stage, StageCTA, intake, leaveStage, storyOf, type PosterOption } from '@/src/ui/cinematic';
import { CONDITION_PHOTO } from '@/src/ui/photos';

const OPTIONS: PosterOption<ConditionId>[] = CONDITIONS.map((item) => ({
  value: item.id,
  label: item.label,
  detail: item.detail,
  photo: CONDITION_PHOTO[item.id],
}));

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
      router.back();
      return;
    }
    router.push('/(onboarding)/medications');
  }

  return (
    <Stage
      photo={intake.backdrop('conditions', story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('conditions', story)}
      echo={intake.echo('conditions', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id="conditions" {...intake.cta('conditions', story)} onPress={next} disabled={!ids.length} />}
    >
      <PosterChoice label="Health conditions" options={OPTIONS} value={ids} onChange={toggle} multiple />
      <FinePrint title="Lifestyle context only">
        FORMIQ uses this to shape training, fuel and coaching. It does not diagnose, treat, or replace your clinician.
      </FinePrint>
    </Stage>
  );
}
