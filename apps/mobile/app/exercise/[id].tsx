import { exerciseById } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { DemoStill } from '@/src/ui/media';
import { exerciseStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function ExerciseDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = exerciseById(String(id));
  if (!exercise) return <Screen><StackHeader title="Exercise" /><Title>Exercise not found.</Title></Screen>;
  return (
    <Screen>
      <StackHeader title="Exercise" />
      <DemoStill
        source={exerciseStill(exercise.name, exercise.primaryMuscle)}
        label="Preview still · video not licensed"
        height={220}
      />
      <Title subtitle={`${exercise.primaryMuscle} · ${exercise.equipment.join(', ')}`}>{exercise.name}</Title>
      <Note title="Video unavailable" body="No licensed video is attached. These cues are draft text and have not been reviewed by a trainer." />
      <Card>
        {exercise.setup.concat(exercise.execution, exercise.tips).map((line) => <Text key={line} style={{ color: theme.ink, marginBottom: 8, lineHeight: 20 }}>{line}</Text>)}
        <Text style={{ color: theme.muted }}>Common mistakes: {exercise.mistakes.join(' ')}</Text>
      </Card>
      {exercise.cameraMode === 'pending' ? <Note title="Form camera not enabled" body="Bodyweight squat and push-up are the only candidates, and neither has passed a validation gate." /> : null}
      <Text style={{ color: theme.primary }} onPress={() => router.push('/workout/form/setup')}>Camera setup</Text>
    </Screen>
  );
}
