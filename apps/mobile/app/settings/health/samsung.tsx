import { Platform, Text } from 'react-native';
import { setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SamsungHealth() {
  const theme = useTheme();
  const { db, account } = useApp();
  const connect = unavailableStatus('health_connect');
  const direct = unavailableStatus('samsung_direct');
  return (
    <Screen footer={<Button label="Save this status" onPress={async () => { if (!db || !account) return; await setHealthStatus(db, account.id, 'health_connect', connect.state, connect.detail); await setHealthStatus(db, account.id, 'samsung_direct', direct.state, direct.detail); }} />}>
      <StackHeader title="Samsung Health" />
      <Title subtitle="The standard Android path is Health Connect. Direct Samsung SDK is a separate, approval-gated adapter.">Android setup</Title>
      <Text style={{ color: theme.muted, marginBottom: 8 }}>This device reports {Platform.OS}. Android 14 includes Health Connect; older versions need the Health Connect app. That check is not running here.</Text>
      <Note title="Health Connect" body={connect.detail} />
      <Note title="Direct Samsung SDK" body={direct.detail} />
    </Screen>
  );
}
