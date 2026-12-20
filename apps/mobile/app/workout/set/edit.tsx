import { displayWeight, lbToKg } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getSession, updateSetValues, type SessionRecord } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Stage, StageCTA, StageError, leaveStage } from '@/src/ui/cinematic';
import { SetEntry, blockPhoto, targetRange } from '@/src/ui/workout';
import { UnitPills } from '@/src/units/UnitPills';
import { useUnits } from '@/src/units/useUnits';

const CHAPTERS = [{ id: 'set', label: 'Edit set' }];

export default function EditSet() {
  const { setId, sessionId } = useLocalSearchParams<{ setId: string; sessionId: string }>();
  const { db, profile } = useApp();
  const units = useUnits();
  const unit = units.weightUnit === 'lb' ? 'imperial' : 'metric';
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<SessionRecord | null | undefined>(undefined);
  const block = session?.exercises.find((exercise) => exercise.sets.some((set) => set.id === setId));
  const set = block?.sets.find((item) => item.id === setId);

  useEffect(() => {
    if (!db || !sessionId) return;
    let live = true;
    getSession(db, String(sessionId)).then((loaded) => {
      if (!live) return;
      setSession(loaded);
      const found = loaded?.exercises.flatMap((exercise) => exercise.sets).find((item) => item.id === setId);
      if (found?.weightKg != null) setWeight((current) => current || String(displayWeight(found.weightKg ?? 0, unit)));
      if (found?.reps != null) setReps((current) => current || String(found.reps));
    });
    return () => {
      live = false;
    };
  }, [db, sessionId, setId, unit]);

  if (!sessionId) {
    return <View style={styles.blank} />;
  }

  async function save() {
    if (!db || !setId) return;
    const parsedReps = Number(reps);
    const parsedWeight = weight.trim() ? Number(weight) : 0;
    if (!Number.isInteger(parsedReps) || parsedReps < 0 || !Number.isFinite(parsedWeight) || parsedWeight < 0) return setError('Use a whole rep count and a weight of zero or more.');
    const weightKg = unit === 'imperial' && parsedWeight > 0 ? lbToKg(parsedWeight) : parsedWeight;
    await updateSetValues(db, String(setId), weightKg, parsedReps);
    router.dismissTo(`/workout/active/${sessionId}`);
  }

  if (session === undefined) return <View style={styles.blank} />;

  return (
    <Stage
      photo={blockPhoto(block)}
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: 'edit',
        eyebrow: block ? `${block.name}${set ? ` · Set ${set.setIndex} of ${block.sets.length}` : ''}` : 'Edit set',
        title: set ? `Edit *set ${set.setIndex}*.` : 'Edit *set*.',
        subtitle: undefined,
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA id="save" label="Save set" onPress={save} />
        </>
      }
    >
      <UnitPills
        label="Weight unit"
        value={units.weightUnit}
        options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
        onChange={(next) => {
          const parsed = Number(weight);
          if (Number.isFinite(parsed) && parsed > 0) {
            const kg = unit === 'imperial' ? lbToKg(parsed) : parsed;
            setWeight(String(displayWeight(kg, next === 'lb' ? 'imperial' : 'metric')));
          }
          void units.patchUnits({ weightUnit: next });
        }}
      />
      <SetEntry
        weight={weight}
        reps={reps}
        onWeight={setWeight}
        onReps={setReps}
        unit={unit}
        measure={block?.measure ?? 'reps'}
        target={block ? targetRange(block) : undefined}
      />
    </Stage>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: '#000000' },
});
