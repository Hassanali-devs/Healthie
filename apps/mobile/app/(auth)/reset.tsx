import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { hashPassword, localCode, newSalt, passwordProblem } from '@/src/data/auth';
import { checkCode, findUserAuth, saveVerifyCode, updatePassword } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Field, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Reset() {
  const theme = useTheme();
  const { db } = useApp();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [devCode, setDevCode] = useState('');
  const [message, setMessage] = useState('If an account exists on this device, a reset code can be created for it.');
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (!db) return;
    setError(null);
    const found = await findUserAuth(db, email);
    setMessage('If an account exists on this device, a reset code can be created for it.');
    if (!found) {
      setDevCode('');
      return;
    }
    const next = await localCode();
    const saved = await saveVerifyCode(db, email, next, 'reset');
    if (!saved.ok) return setError(saved.reason);
    setDevCode(next);
  }

  async function submit() {
    if (!db) return;
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    const checked = await checkCode(db, email, code, 'reset');
    if (!checked.ok) return setError(checked.reason);
    const salt = newSalt();
    await updatePassword(db, email, await hashPassword(password, salt), salt);
    router.replace('/(auth)/sign-in');
  }

  return (
    <Screen footer={<Button label="Save new password" onPress={submit} />}>
      <StackHeader title="Reset password" />
      <Title subtitle="The response does not say whether the email exists.">Reset</Title>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Button label="Create reset code" variant="soft" onPress={send} />
      <Text style={{ color: theme.muted, marginVertical: 8 }}>{message}</Text>
      {devCode ? <Note title="Local reset code" body={`Development code: ${devCode}. Email delivery is not configured.`} /> : null}
      <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" />
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry />
      {error ? <Text style={{ color: theme.warning }}>{error}</Text> : null}
    </Screen>
  );
}
