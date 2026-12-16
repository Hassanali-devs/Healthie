import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { hashPassword, localCode, newSalt, passwordProblem } from '@/src/data/auth';
import { cloudAuthEnabled, cloudRequestPasswordReset } from '@/src/data/cloudAuth';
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
  const [message, setMessage] = useState('If an account exists for that email, a reset can be started.');
  const [error, setError] = useState<string | null>(null);
  const cloud = cloudAuthEnabled();

  async function send() {
    if (!db) return;
    setError(null);

    if (cloud) {
      const result = await cloudRequestPasswordReset(email);
      if (!result.ok) return setError(result.message);
      setDevCode('');
      setMessage('If that email has a cloud account, Supabase sent a reset link. Open it on this device, then sign in with the new password.');
      return;
    }

    const found = await findUserAuth(db, email);
    setMessage('If an account exists for that email, a reset code can be created.');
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
    if (cloud) {
      setError('Use the reset link from your email, then sign in with the new password.');
      return;
    }
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    const checked = await checkCode(db, email, code, 'reset');
    if (!checked.ok) return setError(checked.reason);
    const salt = newSalt();
    await updatePassword(db, email, await hashPassword(password, salt), salt);
    router.replace('/(auth)/sign-in');
  }

  return (
    <Screen footer={cloud ? <Button label="Back to sign in" onPress={() => router.replace('/(auth)/sign-in')} /> : <Button label="Save new password" onPress={submit} />}>
      <StackHeader title="Reset password" />
      <Title>Reset</Title>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Button label={cloud ? 'Send reset email' : 'Create reset code'} variant="soft" onPress={send} />
      <Text style={{ color: theme.muted, marginVertical: 8 }}>{message}</Text>
      {!cloud ? (
        <>
          {devCode ? <Note title="Your code" body={devCode} /> : null}
          <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry />
        </>
      ) : null}
      {error ? <Text style={{ color: theme.warning }}>{error}</Text> : null}
    </Screen>
  );
}
