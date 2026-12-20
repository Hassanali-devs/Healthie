import { EXERCISES, exerciseById, type Exercise } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { getSession, swapExercise } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';
import { ExercisePreviewCard } from '@/src/ui/workout';

export default function Swap() {
  const theme = useTheme();
  const { sessionExerciseId, sessionId } = useLocalSearchParams<{ sessionExerciseId: string; sessionId: string }>();
  const { db, profile } = useApp();
  const [current, setCurrent] = useState<Exercise | undefined>();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !sessionId) return;
    void getSession(db, String(sessionId)).then((session) => {
      const block = session?.exercises.find((exercise) => exercise.id === sessionExerciseId);
      setCurrent(block ? exerciseById(block.exerciseId) : undefined);
    });
  }, [db, sessionId, sessionExerciseId]);

  const { close, rest } = useMemo(() => {
    const word = query.trim().toLowerCase();
    const options = EXERCISES.filter(
      (exercise) => exercise.id !== current?.id && `${exercise.name} ${exercise.primaryMuscle} ${exercise.equipment.join(' ')}`.toLowerCase().includes(word),
    );
    // The catalog's own alternatives first, then anything else for the same muscle.
    const closeness = (exercise: Exercise) =>
      current?.alternatives.includes(exercise.id) ? 0 : exercise.primaryMuscle === current?.primaryMuscle ? 1 : 2;
    return {
      close: options.filter((exercise) => closeness(exercise) < 2).sort((a, b) => closeness(a) - closeness(b)),
      rest: options.filter((exercise) => closeness(exercise) === 2),
    };
  }, [current, query]);

  async function choose(exercise: Exercise) {
    if (!db || !sessionExerciseId) return;
    const result = await swapExercise(db, String(sessionExerciseId), exercise.id);
    if (!result.ok) return setError(result.reason);
    void sense.play('success');
    router.dismissTo(`/workout/active/${sessionId}`);
  }

  const list = (exercises: Exercise[]) =>
    exercises.map((exercise, index) => (
      <ExercisePreviewCard
        key={exercise.id}
        exercise={exercise}
        index={index}
        sex={profile?.sex}
        cta="Choose"
        detail={`${exercise.sets} sets · ${exercise.equipment.join(', ') || 'bodyweight'}`}
        onPress={() => void choose(exercise)}
      />
    ));

  return (
    <Screen>
      <StackHeader title="Swap" />
      <Title subtitle={current ? `Instead of ${current.name}` : undefined}>Replace exercise</Title>
      <TextInput
        accessibilityLabel="Search exercises"
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, muscle or equipment"
        placeholderTextColor={theme.muted}
        style={{ minHeight: 48, borderRadius: 18, backgroundColor: theme.input, color: theme.ink, paddingHorizontal: 16, marginBottom: 12, fontSize: 15 }}
      />
      {error ? <Text style={{ color: theme.warning, marginBottom: 12 }}>{error}</Text> : null}
      {close.length ? <Section title="Closest match" /> : null}
      {list(close)}
      {rest.length ? <Section title={close.length ? 'Everything else' : 'Exercises'} /> : null}
      {list(rest)}
      {!close.length && !rest.length ? <Text style={{ color: theme.muted }}>No exercises match.</Text> : null}
    </Screen>
  );
}
