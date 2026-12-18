import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Text } from 'react-native';
import { getProviderScopes } from '@/src/data/db';
import { getHealthAdapter } from '@/src/health/provider';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { ConnectHealthBanner } from '@/src/ui/ConnectHealthBanner';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function AppleHealth() {
  const theme = useTheme();
  const { db, account } = useApp();
  const health = useConnectHealth();
  const [scopes, setScopes] = useState<{ metric: string; detail: string }[]>([]);

  const load = useCallback(() => {
    void health.refresh();
    if (!db || !account) return;
    getProviderScopes(db, account.id).then((rows) => {
      setScopes(
        rows
          .filter((row) => row.provider === 'healthkit' && row.state !== 'notRequested')
          .map((row) => ({ metric: row.metric, detail: row.detail })),
      );
    });
  }, [db, account, health.refresh]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (Platform.OS !== 'ios') {
    return (
      <Screen>
        <StackHeader title="Apple Health" />
        <Title>iPhone only</Title>
        <Note title="Not available" body="Apple Health and Apple Watch data sync through HealthKit on iPhone." />
      </Screen>
    );
  }

  async function connect() {
    await health.connect();
    load();
  }

  return (
    <Screen
      footer={
        health.needsConnect ? null : (
          <>
            <Button label={health.busy ? 'Syncing…' : 'Sync now'} onPress={() => void connect()} disabled={health.busy} />
            <Button label="Open Apple Health" variant="soft" onPress={() => void getHealthAdapter()?.openSettings()} />
          </>
        )
      }
    >
      <StackHeader title="Apple Health" />
      <Title subtitle="Watch steps and Health app totals stay on this phone. Nothing goes to the coach API.">
        {health.needsConnect ? 'Connect in one tap' : 'Connected'}
      </Title>

      {health.needsConnect ? (
        <ConnectHealthBanner
          providerLabel="Apple Health"
          busy={health.busy}
          detail="Allow steps, energy, sleep, workouts, and weight when iOS asks."
          onConnect={() => void connect()}
        />
      ) : (
        <Note
          title={health.state === 'connected' ? 'You’re linked' : 'Linked'}
          body={health.detail ?? 'Totals refresh when you open Progress. You can change access in the Health app anytime.'}
        />
      )}

      {!health.needsConnect && scopes.length > 0
        ? scopes.map((scope) => (
            <Text key={scope.metric} style={{ color: theme.muted, marginBottom: 8, lineHeight: 18 }}>
              {scope.metric}: {scope.detail}
            </Text>
          ))
        : null}
    </Screen>
  );
}
