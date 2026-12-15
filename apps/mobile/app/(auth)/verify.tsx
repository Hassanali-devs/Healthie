import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { localCode } from '@/src/data/auth';
import { checkCode, markVerified, saveVerifyCode } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Field, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Verify() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ devCode?: string }>();
  const { db, account, refresh } = useApp();
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(params.devCode ?? '');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!db || !account) return;
    const result = await checkCode(db, account.email, code, 'verify');
    if (!result.ok) return setError(result.reason);
    await markVerified(db, account.email);
    await refresh();
    router.replace('/(onboarding)/sex');
  }

  async function resend() {
    if (!db || !account) return;
    const next = await localCode();
    const saved = await saveVerifyCode(db, account.email, next, 'verify');
    if (!saved.ok) return setError(saved.reason);
    setDevCode(next);
    setError(null);
  }

  return (
    <Screen footer={<Button label="Verify" onPress={submit} />}>
      <StackHeader title="Verify email" />
      <Title subtitle="No email provider is configured. The code is shown here so you can finish setup on this device.">Check your code</Title>
      <Note title="Local verification" body={devCode ? `Development code: ${devCode}` : 'Request a code. It stays on this device.'} />
      <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" />
      {error ? <Text style={{ color: theme.warning }}>{error}</Text> : null}
      <Button label="Resend code" variant="soft" onPress={resend} />
    </Screen>
  );
}
