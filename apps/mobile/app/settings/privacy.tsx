import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, Text } from 'react-native';
import { cloudDeleteAccount } from '@/src/data/cloudAuth';
import { clearImportedHealth, deleteAccount, exportAccount } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Field, Screen, StackHeader, Title } from '@/src/ui/kit';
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
    setStatus('Export shared.');
  }

  function remove() {
    if (!db || !account) return;
    if (confirm !== 'DELETE') return setStatus('Type DELETE to confirm.');
    Alert.alert('Delete account?', 'Your account, workouts, meals, coach chat and profile will be removed, on this phone and in the cloud.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setStatus('Deleting…');
        const cloud = await cloudDeleteAccount(db, account.id);
        if (!cloud.ok) return setStatus(cloud.message);
        await deleteAccount(db, account.id);
        await setSession(null);
        router.replace('/(auth)/welcome');
      } },
    ]);
  }

  return (
    <Screen>
      <StackHeader title="Privacy" />
      <Title>Your data</Title>
      <Button label="Export data" onPress={exportData} />
      <Button
        label="Clear imported health data"
        variant="soft"
        onPress={async () => {
          if (!db || !account) return;
          await clearImportedHealth(db, account.id);
          setStatus('Imported wearable data cleared. Manual glucose, BP, and sleep logs were kept.');
        }}
      />
      <Field label="Type DELETE to remove the account" value={confirm} onChangeText={setConfirm} />
      <Button label="Delete account" onPress={remove} />
      {status ? <Text style={{ color: theme.muted, marginTop: 8 }}>{status}</Text> : null}
    </Screen>
  );
}
