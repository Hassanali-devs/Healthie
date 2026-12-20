import { COMMON_MEDICATIONS, type MedicationEntry, type MedicationId } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { BigInput, FinePrint, Stage, StageCTA, TagChoice, intake, leaveStage, storyOf } from '@/src/ui/cinematic';

const TAGS: { value: MedicationId; label: string }[] = COMMON_MEDICATIONS.map((item) => ({
  value: item.id,
  label: item.label,
}));

export default function MedicationsScreen() {
  const { db, account, profile, refresh } = useApp();
  const initial = useMemo(() => {
    const ids = profile?.medications.map((item) => item.id) ?? [];
    const known = ids.filter((id): id is MedicationId => COMMON_MEDICATIONS.some((med) => med.id === id));
    const other = profile?.medications.find((item) => item.id === 'other');
    return {
      picked: known.length ? known : ([] as MedicationId[]),
      otherNote: other?.name?.replace(/^Other:\s*/i, '') ?? '',
    };
  }, [profile?.medications]);

  const [picked, setPicked] = useState<MedicationId[]>(initial.picked);
  const [otherNote, setOtherNote] = useState(initial.otherNote);

  const medications: MedicationEntry[] = useMemo(() => {
    if (picked.includes('none')) return [];
    const rows: MedicationEntry[] = picked
      .filter((id) => id !== 'none' && id !== 'other')
      .map((id) => ({ id, name: COMMON_MEDICATIONS.find((item) => item.id === id)?.label ?? id }));
    if (picked.includes('other') && otherNote.trim()) {
      rows.push({ id: 'other', name: `Other: ${otherNote.trim()}` });
    }
    return rows;
  }, [picked, otherNote]);

  const story = { ...storyOf(profile, account), medicationNames: medications.map((item) => item.name) };
  const { chapter, step } = intake.position('medications');
  const needsOtherName = picked.includes('other') && !otherNote.trim() && !picked.includes('none');
  const canContinue = !needsOtherName;

  function toggle(id: MedicationId) {
    setPicked((current) => {
      if (id === 'none') return current.includes('none') ? [] : ['none'];
      const withoutNone = current.filter((item) => item !== 'none');
      return withoutNone.includes(id) ? withoutNone.filter((item) => item !== id) : [...withoutNone, id];
    });
  }

  async function next() {
    if (!db || !account || !canContinue) return;
    await saveProfile(db, {
      ...(profile ?? emptyProfile(account.id)),
      medications: picked.includes('none') ? [] : medications,
    });
    await refresh();
    if (profile?.onboardingComplete) {
      leaveStage();
      return;
    }
    router.push('/(onboarding)/goal');
  }

  return (
    <Stage
      photo={intake.backdrop('medications', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('medications', story)}
      echo={intake.echo('medications', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={
        <StageCTA
          id="medications"
          {...(needsOtherName
            ? { label: 'Name the other med', tone: 'skip' as const }
            : intake.cta('medications', story))}
          onPress={next}
          disabled={!canContinue}
        />
      }
    >
      <TagChoice label="Medications" options={TAGS} value={picked.includes('none') ? (['none'] as MedicationId[]) : picked} onChange={toggle} />
      {picked.includes('other') && !picked.includes('none') ? (
        <BigInput
          label="Other medication"
          value={otherNote}
          onChangeText={setOtherNote}
          placeholder="e.g. Jardiance"
          autoCapitalize="words"
        />
      ) : null}
      <FinePrint title="Never dosing advice">
        FLEX will not tell you to start, stop, or change a medication. Emergencies go to local care — not this app.
      </FinePrint>
    </Stage>
  );
}
