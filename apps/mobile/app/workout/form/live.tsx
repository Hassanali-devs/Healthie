import { router } from 'expo-router';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function FormLive() {
  return (
    <Screen footer={<Button label="Log the set manually" onPress={() => router.back()} />}>
      <StackHeader title="Form coach" />
      <Title>Camera stays off</Title>
      <Note title="Unsupported in this build" body="No frames are captured, stored, or sent. Rep counts are not estimated. Use the set logger." />
    </Screen>
  );
}
