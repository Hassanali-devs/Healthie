import { router } from 'expo-router';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function Activity() {
  return (
    <Screen footer={<Button label="Health connections" onPress={() => router.push('/settings/health')} />}>
      <StackHeader title="Activity" />
      <Title subtitle="Totals appear only after a source is connected and returns data.">Today</Title>
      <Note title="No source" body="Steps, distance, and active energy are unavailable. They are not shown as zero from a missing wearable. Manual workouts are in history." />
    </Screen>
  );
}
