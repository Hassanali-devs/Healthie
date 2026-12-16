import { router } from 'expo-router';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function FormSetup() {
  return (
    <Screen footer={<Button label="Back to manual logging" onPress={() => router.back()} />}>
      <StackHeader title="Camera setup" />
      <Title>Form coach</Title>
      <Note title="Coming soon" body="Live form cues aren’t available yet. Log sets manually for now." />
    </Screen>
  );
}
