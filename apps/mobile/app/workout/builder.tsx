import { EXERCISES, exerciseById } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { listTemplates, saveTemplate } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Button, Field, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { ExercisePreviewCard } from '@/src/ui/workout';

export default function Builder() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, account, profile } = useApp();
  const [name, setName] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !account || !id) return;
    void listTemplates(db, account.id).then((rows) => {
      const saved = rows.find((row) => row.id === id);
      if (!saved) return;
      setName(saved.name);
      setIds(saved.items.map((item) => item.exerciseId));
    });
  }, [db, account, id]);

  const options = useMemo(() => {
    const word = query.trim().toLowerCase();
    return EXERCISES.filter((exercise) => `${exercise.name} ${exercise.primaryMuscle} ${exercise.equipment.join(' ')}`.toLowerCase().includes(word));
  }, [query]);

  const toggle = (exerciseId: string) => {
    setError(null);
    setIds((current) => (current.includes(exerciseId) ? current.filter((item) => item !== exerciseId) : [...current, exerciseId]));
  };

  async function save() {
    if (!db || !account) return;
    if (!ids.length) return setError('Add at least one exercise.');
    const saved = await saveTemplate(
      db,
      account.id,
      name.trim() || 'My workout',
      ids.map((exerciseId) => {
        const exercise = exerciseById(exerciseId);
        return { exerciseId, sets: exercise?.sets ?? 3, repLow: exercise?.repLow ?? 8, repHigh: exercise?.repHigh ?? 12 };
      }),
      id,
    );
    void sense.play('success');
    if (id) router.back();
    else router.replace(`/workout/custom/${saved}`);
  }

  return (
    <Screen
      footer={
        <>
          {error ? <Text style={{ color: theme.warning, textAlign: 'center' }}>{error}</Text> : null}
          <Button label={ids.length ? `Save workout · ${ids.length} exercise${ids.length === 1 ? '' : 's'}` : 'Save workout'} onPress={save} disabled={!ids.length} />
        </>
      }
    >
      <StackHeader title={id ? 'Edit workout' : 'New workout'} />
      <Title subtitle="Pick your moves. They run in the order you add them.">Build a workout</Title>
      <Field label="Name" value={name} onChangeText={setName} placeholder="My workout" />

      {ids.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
          {ids.map((exerciseId, index) => (
            <PressScale
              key={exerciseId}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${exerciseById(exerciseId)?.name ?? exerciseId}`}
              sense="select"
              onPress={() => toggle(exerciseId)}
              style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: theme.primarySoft }}
            >
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                {index + 1}. {exerciseById(exerciseId)?.name ?? exerciseId}  ×
              </Text>
            </PressScale>
          ))}
        </View>
      ) : null}

      <Section title="Exercises" />
      <TextInput
        accessibilityLabel="Search exercises"
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, muscle or equipment"
        placeholderTextColor={theme.muted}
        style={{ minHeight: 48, borderRadius: 18, backgroundColor: theme.input, color: theme.ink, paddingHorizontal: 16, marginBottom: 12, fontSize: 15 }}
      />
      {options.length === 0 ? <Text style={{ color: theme.muted }}>No exercises match.</Text> : null}
      {options.map((exercise, index) => {
        const selected = ids.includes(exercise.id);
        return (
          <ExercisePreviewCard
            key={exercise.id}
            exercise={exercise}
            index={index}
            sex={profile?.sex}
            selected={selected}
            cta={selected ? 'Added' : 'Add'}
            detail={`${exercise.sets} sets · ${exercise.equipment.join(', ') || 'bodyweight'}`}
            onPress={() => toggle(exercise.id)}
          />
        );
      })}
    </Screen>
  );
}
