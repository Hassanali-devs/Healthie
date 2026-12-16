import { setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function SamsungHealth() {
  const { db, account } = useApp();
  const connect = unavailableStatus('health_connect');
  const direct = unavailableStatus('samsung_direct');
  return (
    <Screen
      footer={
        <Button
          label="Save status"
          onPress={async () => {
            if (!db || !account) return;
            await setHealthStatus(db, account.id, 'health_connect', connect.state, connect.detail);
            await setHealthStatus(db, account.id, 'samsung_direct', direct.state, direct.detail);
          }}
        />
      }
    >
      <StackHeader title="Samsung Health" />
      <Title>Android setup</Title>
      <Note title="Coming soon" body="Health Connect and Samsung Health aren’t connected yet. Manual logging still works." />
    </Screen>
  );
}
