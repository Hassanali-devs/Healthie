import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Text } from 'react-native';
import { getHealthStatus, getProviderScopes } from '@/src/data/db';
import { getHealthAdapter } from '@/src/health/provider';
import { runHealthSync } from '@/src/health/sync';
import { liveActivities } from '@/src/liveActivities';
import { useApp } from '@/src/state/app';
import { Button, Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SyncStatus() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [rows, setRows] = useState<{ provider: string; state: string; detail: string; updatedAt: string }[]>([]);
  const [scopes, setScopes] = useState<{ provider: string; metric: string; state: string; detail: string }[]>([]);

  const load = useCallback(() => {
    if (!db || !account) return;
    getHealthStatus(db, account.id).then(setRows);
    getProviderScopes(db, account.id).then(setScopes);
  }, [db, account]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function retry() {
    if (!db || !account) return;
    setBusy(true);
    setMessage(null);
    const provider = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
    void liveActivities.startHealth({
      provider,
      title: 'Syncing',
      detail: 'Pulling recent metrics…',
      done: false,
    });
    try {
      const adapter = getHealthAdapter();
      if (!adapter) {
        setMessage('No native health adapter on this platform.');
        void liveActivities.endHealth(undefined, true);
        return;
      }
      // Force so error / revoked states still re-query after Connect.
      const result = await runHealthSync(db, account.id, { force: true });
      setMessage(result.detail);
      void liveActivities.endHealth(
        { provider, title: 'Synced', detail: result.detail || 'Health sync finished', done: true },
        false,
      );
      load();
    } catch {
      void liveActivities.endHealth(
        { provider, title: 'Sync failed', detail: 'Try again', done: true },
        true,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button label={busy ? 'Syncing…' : 'Sync now'} onPress={retry} disabled={busy} />}>
      <StackHeader title="Sync" />
      <Title>Status</Title>
      <Note
        title="On-device only"
        body="Totals refresh when you open the app, visit Today or Progress, or tap Sync. Wearable samples stay on this device and are never sent to the coach API."
      />
      {rows.length === 0 ? (
        <Text style={{ color: theme.muted }}>No sync has been attempted. Connect Apple Health or Health Connect first.</Text>
      ) : (
        rows.map((row) => (
          <Card key={row.provider}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>
              {row.provider} · {row.state}
            </Text>
            <Text style={{ color: theme.muted, marginTop: 6 }}>{row.detail}</Text>
            <Text style={{ color: theme.muted, marginTop: 6 }}>{new Date(row.updatedAt).toLocaleString()}</Text>
          </Card>
        ))
      )}
      {scopes.map((scope) => (
        <Text key={`${scope.provider}-${scope.metric}`} style={{ color: theme.muted, marginBottom: 6 }}>
          {scope.metric}: {scope.state}
        </Text>
      ))}
      {message ? <Text style={{ color: theme.ink, marginTop: 8 }}>{message}</Text> : null}
    </Screen>
  );
}
