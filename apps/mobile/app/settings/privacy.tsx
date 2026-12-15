import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, Text } from 'react-native';
import { deleteAccount, exportAccount, setHealthStatus } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Field, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Privacy() {
  const theme = useTheme();
  const { db, account, setSession } = useApp();
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function exportData() {
    if (!db || !account) return;
    const payload = await exportAccount(db, account.id);
    await Share.share({ message: JSON.stringify(payload, null, 2) });
    setStatus('Export shared from this device. It does not include health-store samples.');
  }

  function remove() {
    if (!db || !account) return;
    if (confirm !== 'DELETE') return setStatus('Type DELETE to confirm.');
    Alert.alert('Delete this device account?', 'Local workouts, meals, and the profile will be removed. This does not delete a hosted account because none is connected.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        await deleteAccount(db, account.id);
        await setSession(null);
        router.replace('/(auth)/welcome');
      } },
    ]);
  }

  return (
    <Screen>
      <StackHeader title="Privacy" />
      <Title subtitle="Export and deletion apply to data on this device.">Your data</Title>
      <Button label="Export local data" onPress={exportData} />
      <Button label="Clear saved health status" variant="soft" onPress={async () => { if (!db || !account) return; await setHealthStatus(db, account.id, 'healthkit', 'notRequested', 'Local health status cleared. No third-party health record was deleted.'); setStatus('Local health status cleared.'); }} />
      <Note title="Revoke is separate from delete" body="Clearing status does not delete workouts you logged. There is no health-store permission to revoke in this build." />
      <Field label="Type DELETE to remove the account" value={confirm} onChangeText={setConfirm} />
      <Button label="Delete account" onPress={remove} />
      {status ? <Text style={{ color: theme.muted, marginTop: 8 }}>{status}</Text> : null}
    </Screen>
  );
}
