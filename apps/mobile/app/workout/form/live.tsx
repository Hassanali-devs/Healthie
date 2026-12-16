import { router } from 'expo-router';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function FormLive() {
  return (
    <Screen footer={<Button label="Log the set manually" onPress={() => router.back()} />}>
      <StackHeader title="Form coach" />
      <Title>Camera stays off</Title>
      <Note title="Coming soon" body="Live form cues aren’t available yet. Use the set logger." />
    </Screen>
  );
}
