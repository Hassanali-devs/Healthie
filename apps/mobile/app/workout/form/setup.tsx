import { router } from 'expo-router';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function FormSetup() {
  return (
    <Screen footer={<Button label="Back to manual logging" onPress={() => router.back()} />}>
      <StackHeader title="Camera setup" />
      <Title subtitle="Nothing is recorded by default.">Form coach</Title>
      <Note title="Not enabled" body="Live cues are limited to movements that pass a labeled test. Bodyweight squat and push-up are candidates only. The barbell squat in the design reference is not available. Camera permission is not requested." />
      <Button label="Why it is off" variant="soft" onPress={() => router.push('/workout/form/live')} />
    </Screen>
  );
}
