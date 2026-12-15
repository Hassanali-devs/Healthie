import { EXERCISES } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { swapExercise } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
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
        <PressScale
          key={exercise.id}
          accessibilityRole="button"
          sense="select"
          onPress={async () => {
            if (!db || !sessionExerciseId) return;
            const result = await swapExercise(db, String(sessionExerciseId), exercise.id);
            if (!result.ok) return;
            void sense.play('success');
            router.replace(`/workout/active/${sessionId}`);
          }}
        >
          <Card><Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text><Text style={{ color: theme.muted }}>{exercise.equipment.join(', ')}</Text></Card>
        </PressScale>
      ))}
    </Screen>
  );
}
