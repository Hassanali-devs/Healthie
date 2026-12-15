import { EXERCISES } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { swapExercise } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Swap() {
  const theme = useTheme();
  const { sessionExerciseId, sessionId } = useLocalSearchParams<{ sessionExerciseId: string; sessionId: string }>();
  const { db } = useApp();
  return (
    <Screen>
      <StackHeader title="Swap" />
      <Title subtitle="Completed sets on the current exercise stay. If any set is done, the new exercise is added after it.">Replace exercise</Title>
      {EXERCISES.map((exercise) => (
        <Pressable key={exercise.id} accessibilityRole="button" onPress={async () => {
          if (!db || !sessionExerciseId) return;
          const result = await swapExercise(db, String(sessionExerciseId), exercise.id);
          if (!result.ok) return;
          router.replace(`/workout/active/${sessionId}`);
        }}>
          <Card><Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text><Text style={{ color: theme.muted }}>{exercise.equipment.join(', ')}</Text></Card>
        </Pressable>
      ))}
    </Screen>
  );
}
