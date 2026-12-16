import { Platform } from 'react-native';
import { setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function AppleHealth() {
  const { db, account } = useApp();
  return (
    <Screen footer={<Button label="Save status" onPress={async () => { if (!db || !account) return; const next = unavailableStatus('healthkit'); await setHealthStatus(db, account.id, 'healthkit', next.state, next.detail); }} />}>
      <StackHeader title="Apple Health" />
      <Title subtitle={Platform.OS === 'ios' ? 'Coming soon on iPhone.' : 'Apple Health is only available on iPhone.'}>Setup</Title>
      <Note title="Not connected yet" body="Manual glucose, workouts, and food logging still work without Apple Health." />
    </Screen>
  );
}
