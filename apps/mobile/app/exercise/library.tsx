import { EXERCISES } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { useUiStore } from '@/src/state/ui';
import { Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useApp } from '@/src/state/app';
import { ExercisePreviewCard } from '@/src/ui/workout';
import { useTheme } from '@/src/ui/theme';

export default function Library() {
  const theme = useTheme();
  const { profile } = useApp();
  const equipment = useUiStore((state) => state.equipment);
  const muscle = useUiStore((state) => state.muscle);
  const [query, setQuery] = useState('');
  const filters = Number(equipment !== 'any') + Number(muscle !== 'any');
  const results = EXERCISES.filter((exercise) => {
    const matchesQuery = exercise.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesEquipment = equipment === 'any' || exercise.equipment.includes(equipment as never);
    const matchesMuscle = muscle === 'any' || exercise.primaryMuscle === muscle;
    return matchesQuery && matchesEquipment && matchesMuscle;
  });
  return (
    <Screen>
      <StackHeader
        title="Library"
        right={
          <PressScale accessibilityRole="button" onPress={() => router.push('/exercise/filters')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>{filters ? `Filter · ${filters}` : 'Filter'}</Text>
          </PressScale>
        }
      />
      <Title>Exercises</Title>
      <TextInput accessibilityLabel="Search exercises" value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={theme.muted} style={{ minHeight: 48, borderRadius: 14, backgroundColor: theme.input, color: theme.ink, paddingHorizontal: 14, marginBottom: 12 }} />
      {results.length === 0 ? <Text style={{ color: theme.muted }}>No exercises match.</Text> : null}
      {results.map((exercise, index) => (
        <ExercisePreviewCard
          key={exercise.id}
          exercise={exercise}
          index={index}
          sex={profile?.sex}
          detail={`${exercise.primaryMuscle} · ${exercise.equipment.join(', ') || 'bodyweight'}`}
          onPress={() => router.push(`/exercise/${exercise.id}`)}
        />
      ))}
    </Screen>
  );
}
