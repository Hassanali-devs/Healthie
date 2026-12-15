import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { getHealthStatus, setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SyncStatus() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [rows, setRows] = useState<{ provider: string; state: string; detail: string; updatedAt: string }[]>([]);
  const load = useCallback(() => { if (db && account) getHealthStatus(db, account.id).then(setRows); }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen footer={<Button label="Retry" onPress={async () => {
      if (!db || !account) return;
      const status = unavailableStatus('healthkit');
      await setHealthStatus(db, account.id, status.provider, 'error', status.detail);
      load();
    }} />}>
      <StackHeader title="Sync" />
      <Title subtitle="Retries do not invent samples. A failed sync leaves local workouts, meals, and glucose logs in place.">Status</Title>
      {rows.length === 0 ? <Text style={{ color: theme.muted }}>No sync has been attempted.</Text> : rows.map((row) => (
        <Card key={row.provider}><Text style={{ color: theme.ink, fontWeight: '700' }}>{row.provider} · {row.state}</Text><Text style={{ color: theme.muted, marginTop: 6 }}>{row.detail}</Text><Text style={{ color: theme.muted, marginTop: 6 }}>{row.updatedAt}</Text></Card>
      ))}
    </Screen>
  );
}
