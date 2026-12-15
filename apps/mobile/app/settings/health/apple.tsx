import { Platform } from 'react-native';
import { setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function AppleHealth() {
  const { db, account } = useApp();
  const status = unavailableStatus('healthkit');
  return (
    <Screen footer={<Button label="Record that access was not requested" onPress={async () => { if (!db || !account) return; const next = unavailableStatus('healthkit'); await setHealthStatus(db, account.id, 'healthkit', next.state, next.detail); }} />}>
      <StackHeader title="Apple Health" />
      <Title subtitle={Platform.OS === 'ios' ? 'HealthKit is not linked in this build.' : 'Apple Health is only available on iPhone.'}>Setup</Title>
      <Note title={status.state} body={status.detail + ' Read access cannot be inferred from an empty result, so this screen does not claim a grant.'} />
      <Note title="Glucose stays manual" body="Fingerstick logging works without HealthKit. CGM import is reserved for a future native build." />
    </Screen>
  );
}
