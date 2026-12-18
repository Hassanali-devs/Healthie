import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { setHealthStatus } from '@/src/data/db';
import { unavailableStatus } from '@/src/health/provider';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { ConnectHealthBanner } from '@/src/ui/ConnectHealthBanner';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function SamsungHealth() {
  const { db, account } = useApp();
  const health = useConnectHealth();

  useFocusEffect(
    useCallback(() => {
      void health.refresh();
    }, [health.refresh]),
  );

  if (Platform.OS !== 'android') {
    return (
      <Screen>
        <StackHeader title="Health Connect" />
        <Title>Android only</Title>
        <Note title="Not available" body="Health Connect and Samsung Health sync on Android devices." />
      </Screen>
    );
  }

  async function connect() {
    if (db && account) {
      const direct = unavailableStatus('samsung_direct');
      await setHealthStatus(db, account.id, 'samsung_direct', direct.state, direct.detail);
    }
    await health.connect();
  }

  return (
    <Screen
      footer={
        health.needsConnect ? null : (
          <Button label={health.busy ? 'Syncing…' : 'Sync now'} onPress={() => void connect()} disabled={health.busy} />
        )
      }
    >
      <StackHeader title="Health Connect" />
      <Title subtitle="On Samsung phones, enable Samsung Health → Health Connect sync, then connect here.">
        {health.needsConnect ? 'Connect in one tap' : 'Connected'}
      </Title>

      {health.needsConnect ? (
        <ConnectHealthBanner
          providerLabel="Health Connect"
          busy={health.busy}
          detail="One tap opens the system permission sheet. Direct Samsung SDK stays off."
          onConnect={() => void connect()}
        />
      ) : (
        <Note title="You’re linked" body={health.detail ?? 'Totals refresh when you open Progress.'} />
      )}
    </Screen>
  );
}
